import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from "react";
import {
  GoogleMap,
  useJsApiLoader,
  Marker,
  InfoWindow,
  DirectionsRenderer,
  Polyline,
  InfoBox,
} from "@react-google-maps/api";
import { MdDirections } from "react-icons/md";

const libraries = ["places", "directions"];
const mapContainerStyle = {
  width: "100%",
  height: "100%",
  borderRadius: "8px",
};

const defaultCenter = {
  lat: 44.439663, // Default location (adjust as needed)
  lng: 26.096306,
};

// Helper to extract mentions from text
export const extractLocationMentions = (text) => {
  if (!text) return [];

  const regex = /@location\{([^}]+)\}/g;
  const matches = [...text.matchAll(regex)];
  return matches.map((match) => ({
    fullMatch: match[0],
    locationName: match[1],
    location: null, // Will be populated with Google Places data
  }));
};

// Helper to calculate route between two locations
export const calculateRoute = async (origin, destination) => {
  if (!window.google || !origin || !destination) return null;

  const directionsService = new window.google.maps.DirectionsService();

  try {
    const result = await directionsService.route({
      origin,
      destination,
      travelMode: window.google.maps.TravelMode.DRIVING,
    });

    return result;
  } catch (error) {
    console.error("Error calculating route:", error);
    return null;
  }
};

const getRouteColor = (index) => {
  // Array of distinct colors for different route segments
  const colors = [
    "#2BE92B", // Green
    "#3B82F6", // Blue
    "#EC4899", // Pink
    "#F59E0B", // Amber
    "#10B981", // Emerald
    "#6366F1", // Indigo
    "#8B5CF6", // Violet
    "#F97316", // Orange
    "#EF4444", // Red
    "#06B6D4", // Cyan
    "#14B8A6", // Teal
    "#A855F7", // Purple
    "#D946EF", // Fuchsia
    "#F43F5E", // Rose
    "#84CC16", // Lime
    "#64748B", // Slate
    "#0EA5E9", // Sky
    "#22D3EE", // Cyan (lighter)
    "#FCD34D", // Yellow
    "#FBBF24", // Amber (lighter)
    "#FB7185", // Rose (lighter)
    "#C084FC", // Purple (lighter)
    "#2DD4BF", // Teal (lighter)
  ];

  return colors[index % colors.length];
};

const getDayMarkerColor = (dayName, index = 0) => {
  // Array of distinct colors for different days
  const colors = [
    "#EC4899", // Pink (default)
    "#3B82F6", // Blue
    "#F59E0B", // Amber
    "#10B981", // Emerald
    "#EF4444", // Red
    "#8B5CF6", // Violet
    "#F97316", // Orange
    "#06B6D4", // Cyan
    "#D946EF", // Fuchsia
    "#84CC16", // Lime
    "#6366F1", // Indigo
    "#14B8A6", // Teal
    "#A855F7", // Purple
    "#F43F5E", // Rose
    "#64748B", // Slate
    "#0EA5E9", // Sky
    "#22D3EE", // Cyan (lighter)
    "#FCD34D", // Yellow
    "#FBBF24", // Amber (lighter)
    "#FB7185", // Rose (lighter)
    "#C084FC", // Purple (lighter)
    "#2DD4BF", // Teal (lighter)
  ];

  // For special day names, use specific colors
  if (dayName === "All days") return "#3B82F6"; // Default blue
  if (dayName === "Before trip") return "#64748B"; // Slate gray

  // If we have an index (e.g., from days array), use that
  return colors[(index + 1) % colors.length];
};

export const MapView = forwardRef(
  ({
    content,
    onLocationClick,
    onRouteChange,
    fullMapMode = false,
    notes = [],
    onNoteClick,
    showCustomMarkers = false,
    hideLocationsList = false 
  }, ref) => {
    const [locations, setLocations] = useState([]);
    const [selectedMarker, setSelectedMarker] = useState(null);
    const mapRef = useRef(null);
    const markersRef = useRef({});
    const [mapReady, setMapReady] = useState(false);
    const [routeData, setRouteData] = useState(null);
    const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
    const [routeInfo, setRouteInfo] = useState(null);
    const [travelMode, setTravelMode] = useState("DRIVING");
    const [multipleRouteData, setMultipleRouteData] = useState([]);
    const [days, setDays] = useState([]);
    const [currentDayIndex, setCurrentDayIndex] = useState(0);
    const [routeRenderKey, setRouteRenderKey] = useState(0);
    const [routePaths, setRoutePaths] = useState([]);
    const [showPolylines, setShowPolylines] = useState(false);
    const [stableRouteData, setStableRouteData] = useState(null);
    const [stableMultipleRouteData, setStableMultipleRouteData] = useState([]);
    const [showAllLocations, setShowAllLocations] = useState(false);
    const [noteMarkers, setNoteMarkers] = useState([]);

    // Expose methods to parent components
    useImperativeHandle(ref, () => ({
      // Method to highlight a location on the map
      highlightLocation: (location) => {
        // Find the matching marker
        const foundLocation = locations.find(
          (loc) =>
            loc.locationName === location.locationName ||
            loc.name === location.locationName
        );

        if (foundLocation) {
          // Center map on this location
          if (mapRef.current) {
            mapRef.current.panTo(foundLocation.location);
            mapRef.current.setZoom(15);
          }

          // Call handleMarkerClick to show infoWindow and animate
          handleMarkerClick(foundLocation);
        }
      },
      // Get route information between locations
      getRouteInformation: () => {
        return routeInfo;
      },
      // Add this new method to expose locations
      getLocations: () => {
        // Transform the locations array to match the format expected by weatherService.js
        const transformedLocations = locations.map((location) => {
          // Ensure we extract all possible coordinate formats
          const coordinates = location.location
            ? {
                lat: location.location.lat,
                lng: location.location.lng,
              }
            : null;

          return {
            name: location.locationName || location.name,
            locationName: location.locationName,
            address: location.address || location.formatted_address,
            coordinates: coordinates,
            // Keep original lat/lng too for direct access
            lat: coordinates ? coordinates.lat : null,
            lng: coordinates ? coordinates.lng : null,
            // Keep original properties for backward compatibility
            formattedAddress: location.address || location.formatted_address,
            location: location.location,
          };
        });

        return transformedLocations;
      },
    }));

    const { isLoaded, loadError } = useJsApiLoader({
      googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API,
      libraries,
    });

    // Extract and geocode locations from content
    useEffect(() => {
      if (!isLoaded || !mapReady || !content) return;

      // Extract unique locations by name
      const mentionedLocations = extractLocationMentions(content);

      // Create a map to deduplicate locations by name
      const uniqueLocations = new Map();

      mentionedLocations.forEach((loc) => {
        const locationKey = loc.locationName.toLowerCase().trim();
        if (!uniqueLocations.has(locationKey)) {
          uniqueLocations.set(locationKey, loc);
        }
      });

      if (uniqueLocations.size > 0) {
        const placesService = new window.google.maps.places.PlacesService(
          mapRef.current
        );

        // Geocode all unique locations
        const promises = Array.from(uniqueLocations.values()).map((loc) => {
          return new Promise((resolve) => {
            const request = {
              query: loc.locationName,
              fields: [
                "name",
                "geometry",
                "place_id",
                "photos",
                "formatted_address",
              ],
            };

            placesService.findPlaceFromQuery(request, (results, status) => {
              if (
                status === window.google.maps.places.PlacesServiceStatus.OK &&
                results &&
                results.length > 0
              ) {
                const result = results[0];
                resolve({
                  ...loc,
                  location: {
                    lat: result.geometry.location.lat(),
                    lng: result.geometry.location.lng(),
                  },
                  placeId: result.place_id,
                  uniqueId: result.place_id || loc.locationName.toLowerCase().trim(),
                  name: result.name,
                  photo: result.photos?.[0] ? {
                    photoReference: result.photos[0].photo_reference,
                    attributions: result.photos[0].html_attributions,
                    getUrl: result.photos[0].getUrl.bind(result.photos[0]) 
                  } : null,
                  address: result.formatted_address,
                  opening_hours: result.opening_hours, // Add this line
                });
              } else {
                resolve({
                  ...loc,
                  uniqueId: loc.locationName.toLowerCase().trim(),
                });
              }
            });
          });
        });

        Promise.all(promises).then((updatedLocations) => {
          const validLocations = updatedLocations.filter((loc) => loc.location);
          setLocations(validLocations);

          // Clear any previous routes when locations change
          setRouteData(null);
          setRouteInfo(null);

          // Center map on the valid locations
          if (validLocations.length > 0 && mapRef.current) {
            if (validLocations.length === 1) {
              // If only one location, center on it with closer zoom
              mapRef.current.panTo(validLocations[0].location);
              mapRef.current.setZoom(14);
            } else {
              // If multiple locations, fit bounds to show all
              fitMapBounds(validLocations);
            }
          }
        });
      } else {
        setLocations([]);
        setRouteData(null);
        setRouteInfo(null);
      }
    }, [content, isLoaded, mapReady]);

    // Handle map click to close info window
    const onMapClick = useCallback(() => {
      // Close the info window when clicking on the map
      if (selectedMarker) {
        setSelectedMarker(null);
      }
    }, [selectedMarker]);

    // Add this function to the MapView component to create unique locations for each day
    const createDaySpecificLocations = (dayLocations, dayName) => {
      // Create a copy of each location with a day-specific identifier
      return dayLocations.map((location, index) => ({
        ...location,
        // Create a unique ID by combining the location name with the day and position
        uniqueId: `${
          location.name || location.locationName
        }-${dayName}-${index}`,
        // Keep track of which day this instance belongs to
        dayName: dayName,
      }));
    };

    // Update the calculateRouteForLocations function to work with all locations when showAllLocations is true
    const calculateRouteForLocations = async () => {
      let locationsToRoute = [];
      let dayToUse = null;

      // Different behavior based on "Show All Locations" toggle
      if (showAllLocations) {
        // If showing all locations, find all locations across all days in order
        let allDayLocationsOrdered = [];
        
        // Process each day in order and collect locations
        days.forEach(day => {
          const dayLocationNames = day.locations || [];
          
          // Store the day name for the first day with locations
          if (!dayToUse && dayLocationNames.length > 0) {
            dayToUse = day.date;
          }
          
          // Find matching locations from our geocoded locations array
          dayLocationNames.forEach(locationName => {
            const matchingLocation = locations.find(loc => {
              const locName = loc.name || "";
              const locInputName = loc.locationName || "";
              return locationName === locName || locationName === locInputName;
            });
            
            if (matchingLocation) {
              // Add day information to the location for display in the route
              const locationWithDay = {
                ...matchingLocation,
                day: day.date
              };
              allDayLocationsOrdered.push(locationWithDay);
            }
          });
        });
        
        // Deduplicate while preserving order
        const seen = new Set();
        allDayLocationsOrdered.forEach(location => {
          const key = location.uniqueId || location.placeId || 
                      (location.locationName).toLowerCase().trim();
          if (!seen.has(key)) {
            seen.add(key);
            locationsToRoute.push(location);
          }
        });
        
        // Use "All days" as the day name for the route info
        dayToUse = "All days";
      } else {
        // Original behavior for single day routes
        const currentDay = days[currentDayIndex];
        if (!currentDay) {
          alert("No day selected");
          return;
        }
        dayToUse = currentDay.date;
        
        // Get locations from the current day IN ORDER from the content
        const dayLocationNames = currentDay.locations || [];

        if (!dayLocationNames || dayLocationNames.length < 2) {
          alert(`You need at least two locations on "${currentDay.date}" to create a route`);
          return;
        }

        // Create an ordered array that preserves the sequence from the content
        dayLocationNames.forEach((locationName) => {
          const matchingLocation = locations.find((loc) => {
            const locInputName = loc.locationName;
            return locationName === locInputName;
          });

          if (matchingLocation) {
            // Add to our ordered array if we found a match
            locationsToRoute.push(matchingLocation);
          }
        });
        
        // Deduplicate while preserving order - use a Map with uniqueId as key
        const uniqueOrderedLocations = [];
        const seen = new Set();

        locationsToRoute.forEach((location) => {
          const key = location.uniqueId || location.placeId || 
                     (location.locationName).toLowerCase().trim();
          if (!seen.has(key)) {
            seen.add(key);
            uniqueOrderedLocations.push(location);
          }
        });
        
        locationsToRoute = uniqueOrderedLocations;
      }

      if (locationsToRoute.length < 2) {
        alert(`Could not find enough valid locations${showAllLocations ? "" : ` for "${dayToUse}"`}`);
        return;
      }

      // Clear any existing routes first
      setShowPolylines(false);
      setRoutePaths([]);
      setRouteData(null);
      setMultipleRouteData([]);
      setRouteInfo(null);

      // Create day-specific copies of locations
      const daySpecificLocations = createDaySpecificLocations(
        locationsToRoute,
        dayToUse
      );

      // Continue with the rest of the route calculation
      setIsCalculatingRoute(true);
      setMultipleRouteData([]);
      setRouteData(null);

      try {
        const directionsService = new window.google.maps.DirectionsService();

        // Create individual route legs
        let allRouteLegs = [];
        let totalDistance = 0;
        let totalDuration = 0;
        let allBounds = new window.google.maps.LatLngBounds();
        let allRouteResults = [];

        // Process each pair of locations to create a leg
        for (let i = 0; i < daySpecificLocations.length - 1; i++) {
          const origin = daySpecificLocations[i].location;
          const destination = daySpecificLocations[i + 1].location;

          // Add a slight offset to coordinates when using transit mode if locations are identical
          if (
            travelMode === "TRANSIT" &&
            origin.lat === destination.lat &&
            origin.lng === destination.lng
          ) {
            // Add a very small offset to the destination (0.0001 degree ≈ 10 meters)
            destination.lat += 0.0001;
            destination.lng += 0.0001;
          }

          const legResult = await directionsService.route({
            origin,
            destination,
            travelMode: window.google.maps.TravelMode[travelMode],
          });

          if (legResult.status === "OK") {
            if (legResult.routes[0].bounds) {
              allBounds.union(legResult.routes[0].bounds);
            }

            const leg = legResult.routes[0].legs[0];
            totalDistance += leg.distance.value;
            totalDuration += leg.duration.value;

            // Add the day information to the route leg if we're showing all days
            const fromDay = showAllLocations && daySpecificLocations[i].day ? 
                          `[${daySpecificLocations[i].day}] ` : '';
            const toDay = showAllLocations && daySpecificLocations[i+1].day ? 
                         `[${daySpecificLocations[i+1].day}] ` : '';

            allRouteLegs.push({
              from: `${fromDay}${daySpecificLocations[i].locationName}`,
              to: `${toDay}${daySpecificLocations[i + 1].locationName}`,
              distance: leg.distance.text,
              duration: leg.duration.text,
            });

            allRouteResults.push({
              directions: legResult,
              index: i,
              fromLocation: daySpecificLocations[i],
              toLocation: daySpecificLocations[i + 1],
            });
          } else {
            throw new Error(
              `Could not calculate ${travelMode.toLowerCase()} route for leg ${
                i + 1
              }`
            );
          }
        }

        // Format total distance and duration
        const formattedTotalDistance =
          (totalDistance / 1000).toFixed(1) + " km";
        const formattedTotalDuration = formatDuration(totalDuration);

        // Create a more detailed route info object
        const routeInfoData = {
          legs: daySpecificLocations
            .map((loc, index) => {
              if (index >= daySpecificLocations.length - 1) return null; // Skip last location

              // Find the corresponding route leg
              const routeLeg = allRouteLegs[index];
              if (!routeLeg) return null;

              return {
                from: routeLeg.from,
                to: routeLeg.to,
                distance: routeLeg.distance,
                duration: routeLeg.duration,
              };
            })
            .filter(Boolean), // Remove null entries
          total: {
            distance: formattedTotalDistance,
            duration: formattedTotalDuration,
            mode: travelMode,
            day: dayToUse,
            // Add a list of all locations involved for easier matching
            locations: daySpecificLocations.map(
              (loc) => loc.locationName
            ),
          },
        };

        // Store all route legs for rendering
        setMultipleRouteData(allRouteResults);
        setRouteInfo(routeInfoData);

        // Fit map to show all locations
        if (mapRef.current) {
          if (allBounds && !allBounds.isEmpty()) {
            // Create a temporary marker for each location to ensure we include all points
            daySpecificLocations.forEach((location) => {
              if (location.location) {
                allBounds.extend(location.location);
              }
            });

            // Calculate appropriate padding based on map size
            const mapDiv = mapRef.current.getDiv();
            const mapWidth = mapDiv.offsetWidth;
            const mapHeight = mapDiv.offsetHeight;

            const paddingPercent = Math.min(
              20,
              Math.max(10, 15 - Math.min(mapWidth, mapHeight) / 100)
            );

            // Convert percent to pixels (padding on all sides)
            const padding = {
              top: (mapHeight * paddingPercent) / 100,
              right: (mapWidth * paddingPercent) / 100,
              bottom: (mapHeight * paddingPercent) / 100,
              left: (mapWidth * paddingPercent) / 100,
            };

            // First fit to bounds with padding
            mapRef.current.fitBounds(allBounds, padding);

            // After bounds are fitted, give the map a moment to update, then fine-tune the zoom
            setTimeout(() => {
              if (mapRef.current) {
                const currentZoom = mapRef.current.getZoom();
                const numLocations = daySpecificLocations.length;

                if (numLocations <= 2) {
                  const newZoom = Math.min(currentZoom + 0.5, 15);
                  mapRef.current.setZoom(newZoom);
                } else if (numLocations > 10) {
                  mapRef.current.setZoom(currentZoom - 0.5);
                }
              }
            }, 300);
          } else {
            fitMapBounds(daySpecificLocations, 15);
          }

          // Set a flag to indicate that a route has been calculated
          mapRef.current.routeDisplayed = true;
        }

        // Notify parent with more detailed information
        setTimeout(() => {
          if (onRouteChange) {
            onRouteChange(true, dayToUse, routeInfoData);
          }
        }, 50);
      } catch (error) {
        console.error("Error calculating route:", error);
        alert(
          "Could not calculate route between these locations. " +
            (travelMode === "TRANSIT"
              ? "Public transportation might not be available for some legs of this journey."
              : "Please try a different travel mode or locations.")
        );
      } finally {
        setIsCalculatingRoute(false);
      }
      // After success, explicitly increment the routeRenderKey once
      setRouteRenderKey((prev) => prev + 1);
    };

    // Helper function to format duration in seconds to hours and minutes
    const formatDuration = (seconds) => {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);

      if (hours > 0) {
        return `${hours} hr ${minutes} min`;
      }
      return `${minutes} min`;
    };

    // Fit map to show all markers
    const fitMapBounds = useCallback((locationsToFit, paddingPercent = 20) => {
      if (!mapRef.current || !locationsToFit?.length) return;

      const bounds = new window.google.maps.LatLngBounds();
      let validLocationCount = 0;

      // Add all valid locations to bounds
      locationsToFit.forEach((location) => {
        if (
          location.location &&
          location.location.lat &&
          location.location.lng
        ) {
          bounds.extend(location.location);
          validLocationCount++;
        }
      });

      // Only fit bounds if we have valid locations
      if (validLocationCount > 0) {
        // Calculate padding as percentage of map width/height
        const mapDiv = mapRef.current.getDiv();
        const mapWidth = mapDiv.offsetWidth;
        const mapHeight = mapDiv.offsetHeight;
        const padding = {
          top: (mapHeight * paddingPercent) / 100,
          right: (mapWidth * paddingPercent) / 100,
          bottom: (mapHeight * paddingPercent) / 100,
          left: (mapWidth * paddingPercent) / 100,
        };

        // Fit bounds with padding
        mapRef.current.fitBounds(bounds, padding);

        // Add a listener to adjust zoom level once bounds are set
        const listener = window.google.maps.event.addListener(
          mapRef.current,
          "idle",
          () => {
            const zoom = mapRef.current.getZoom();

            // Adjust zoom level based on number of locations and map size
            if (validLocationCount === 1) {
              // For a single location, zoom in closer
              mapRef.current.setZoom(15);
            } else if (validLocationCount === 2) {
              // For two locations, don't zoom out too far
              if (zoom < 9) mapRef.current.setZoom(9);
              if (zoom > 14) mapRef.current.setZoom(14);
            } else if (validLocationCount <= 5) {
              // For a few locations, ensure reasonable zoom
              if (zoom < 8) mapRef.current.setZoom(8);
              if (zoom > 13) mapRef.current.setZoom(13);
            } else {
              // For many locations, ensure everything fits
              if (zoom > 12) mapRef.current.setZoom(12);
            }

            // Remove this listener after first run to avoid infinite loops
            window.google.maps.event.removeListener(listener);
          }
        );
      }
    }, []);

    const onMapLoad = useCallback((map) => {
      mapRef.current = map;
      setMapReady(true);
    }, []);

    // Add animation to markers
    const handleMarkerClick = (location) => {
      setSelectedMarker(location);

      // Bounce animation - use uniqueId for consistent reference
      const markerId = location.uniqueId || location.placeId;
      if (markerId && markersRef.current[markerId]) {
        const marker = markersRef.current[markerId];
        marker.setAnimation(window.google.maps.Animation.BOUNCE);
        setTimeout(() => {
          marker.setAnimation(null);
        }, 1500);
      }
    };

    // Update the clearRoute function
    const clearRoute = () => {
      // Clear all route data
      setRouteData(null);
      setStableRouteData(null);
      setMultipleRouteData([]);
      setStableMultipleRouteData([]);
      setRouteInfo(null);

      // Clear polylines
      setShowPolylines(false);
      setRoutePaths([]);

      // Force a re-render of the map by updating the route render key
      // And increment by a larger amount to ensure DOM state changes
      setRouteRenderKey((prev) => prev + 10);

      // Instead of showing all locations, adjust the map to show only current day's locations
      // (but only if we're not in "showAllLocations" mode)
      if (!showAllLocations && days.length > 0 && days[currentDayIndex]) {
        const currentDayLocations = getLocationsForDay(days[currentDayIndex]);
        if (currentDayLocations.length > 0) {
          // Use a slight delay to ensure state is updated
          setTimeout(() => {
            fitMapBounds(currentDayLocations, 15);
          }, 50);
        }
      } else {
        // If we're showing all locations, then fit to all locations
        if (locations.length > 0) {
          fitMapBounds(locations, 20);
        }
      }

      // Clean up any remaining polylines by re-loading the map
      if (mapRef.current) {
        const currentCenter = mapRef.current.getCenter();
        const currentZoom = mapRef.current.getZoom();

        // Force the map to reset its internal state
        setTimeout(() => {
          if (mapRef.current) {
            mapRef.current.setCenter(currentCenter);
            mapRef.current.setZoom(currentZoom);
          }
        }, 50);
      }

      // Add a small delay before notifying parent
      setTimeout(() => {
        if (onRouteChange) {
          onRouteChange(false, days[currentDayIndex]?.date);
        }
      }, 100);
    };

    // Fix for the organizeLocationsByDay function
    const organizeLocationsByDay = useCallback(() => {
      if (!content) return [];

      // Extract dates and locations with their positions
      const dateRegex = /!date\{([^}]+)\}/g;
      const locationRegex = /@location\{([^}]+)\}/g;

      const dates = [...content.matchAll(dateRegex)].map((match) => ({
        value: match[1],
        position: match.index,
      }));

      const contentLocations = [...content.matchAll(locationRegex)].map(
        (match) => ({
          // Store the locationName as it appears in content, not name
          locationName: match[1],
          position: match.index,
        })
      );

      // If no dates, all locations belong to one day
      if (dates.length === 0) {
        return contentLocations.length > 0
          ? [
              {
                date: "All days",
                // Store locationName instead of name
                locations: contentLocations.map((loc) => loc.locationName),
              },
            ]
          : [];
      }

      // Sort dates by position
      dates.sort((a, b) => a.position - b.position);

      // Create days array
      const daysArray = [];

      // Add locations before first date as "Before trip"
      const beforeTripLocations = contentLocations
        .filter((loc) => loc.position < dates[0].position)
        .map((loc) => loc.locationName); // Use locationName

      if (beforeTripLocations.length > 0) {
        daysArray.push({
          date: "Before trip",
          locations: beforeTripLocations,
        });
      }

      // Add locations between dates
      for (let i = 0; i < dates.length; i++) {
        const currentDate = dates[i];
        const nextDate = i < dates.length - 1 ? dates[i + 1] : null;

        const dayLocations = contentLocations
          .filter(
            (loc) =>
              loc.position > currentDate.position &&
              (!nextDate || loc.position < nextDate.position)
          )
          .map((loc) => loc.locationName); // Use locationName consistently

        daysArray.push({
          date: currentDate.value,
          locations: dayLocations,
        });
      }

      return daysArray;
    }, [content]);

    // Add this effect to update days when content changes
    useEffect(() => {
      const newDays = organizeLocationsByDay();
      setDays(newDays);
      setCurrentDayIndex(0); // Reset to first day when content changes
    }, [content, organizeLocationsByDay]);

    // Fix for goToPreviousDay function
    const goToPreviousDay = () => {
      if (currentDayIndex > 0) {
        const newIndex = currentDayIndex - 1;

        // Clear any existing routes
        setRouteData(null);
        setStableRouteData(null);
        setMultipleRouteData([]);
        setStableMultipleRouteData([]);
        setRouteInfo(null);

        // Clear polylines
        setShowPolylines(false);
        setRoutePaths([]);

        // Force a re-render of the map by updating the route render key
        setRouteRenderKey((prev) => prev + 10);

        // Always disable "show all locations" when changing days
        setShowAllLocations(false);

        // Update the day index before fitting to new day's locations
        setCurrentDayIndex(newIndex);

        // Get locations for the new day and fit map bounds to them
        const newDayLocations = getLocationsForDay(days[newIndex]);
        if (newDayLocations.length > 0) {
          // Use a slight delay to ensure state is updated
          setTimeout(() => {
            fitMapBounds(newDayLocations, 15);
          }, 50);
        }

        // Notify parent component about day change
        if (onRouteChange) {
          setTimeout(() => {
            onRouteChange(false, days[newIndex].date);
          }, 50);
        }
      }
    };

    const goToNextDay = () => {
      if (currentDayIndex < days.length - 1) {
        const newIndex = currentDayIndex + 1;

        // Clear any existing routes
        setRouteData(null);
        setStableRouteData(null);
        setMultipleRouteData([]);
        setStableMultipleRouteData([]);
        setRouteInfo(null);

        // Clear polylines
        setShowPolylines(false);
        setRoutePaths([]);

        // Force a re-render of the map by updating the route render key
        setRouteRenderKey((prev) => prev + 10);

        // Always disable "show all locations" when changing days
        setShowAllLocations(false);

        // Update the day index before fitting to new day's locations
        setCurrentDayIndex(newIndex);

        // Get locations for the new day and fit map bounds to them
        const newDayLocations = getLocationsForDay(days[newIndex]);
        if (newDayLocations.length > 0) {
          // Use a slight delay to ensure state is updated
          setTimeout(() => {
            fitMapBounds(newDayLocations, 15);
          }, 50);
        }

        // Notify parent component about day change
        if (onRouteChange) {
          setTimeout(() => {
            onRouteChange(false, days[newIndex].date);
          }, 50);
        }
      }
    };

    // Add this helper function to get locations for a specific day
    const getLocationsForDay = (day) => {
      if (!day || !day.locations) return [];
      
      const dayLocationNames = day.locations || [];
      return locations.filter(location => {
        const locName = location.name || "";
        const locInputName = location.locationName || "";
        return dayLocationNames.some(
          dayLoc => dayLoc === locName || dayLoc === locInputName
        );
      });
    };

    // Additional debug function
    useEffect(() => {}, [days, locations]);

    useEffect(() => {
      // Extract polyline paths from multipleRouteData
      if (multipleRouteData.length > 0) {
        try {
          const paths = multipleRouteData
            .map((segment, index) => {
              if (
                !segment.directions ||
                !segment.directions.routes ||
                !segment.directions.routes[0]
              ) {
                console.error("Invalid route segment data:", segment);
                return null;
              }

              // Get the path from the route
              const route = segment.directions.routes[0];
              const path = route.overview_path || [];

              // Convert to plain objects to avoid reference issues
              const pathArray = path.map((point) => ({
                lat: point.lat(),
                lng: point.lng(),
              }));

              return {
                path: pathArray,
                color: getRouteColor(index),
                index: index,
                from:
                  segment.fromLocation?.locationName ||
                  "Unknown",
                to:
                  segment.toLocation?.locationName ||
                  "Unknown",
              };
            })
            .filter(Boolean);

          setRoutePaths(paths);

          // Wait a moment for the map to be ready - but don't continuously update
          if (paths.length > 0 && !showPolylines) {
            setTimeout(() => {
              setShowPolylines(true);
            }, 200);
          }
        } catch (err) {
          console.error("Failed to extract polyline paths:", err);
        }
      } else {
        setRoutePaths([]);
        setShowPolylines(false);
      }
    }, [multipleRouteData]); // Only depends on multipleRouteData which is set by button click

    useEffect(() => {
      // Store route data in stable references when they change
      if (routeData) {
        setStableRouteData(routeData);
      }

      if (multipleRouteData.length > 0) {
        setStableMultipleRouteData(multipleRouteData);
      }
    }, [routeData, multipleRouteData]);

    // Add effect to adjust map bounds when toggling between all locations and current day
    useEffect(() => {
      if (!mapRef.current || locations.length === 0) return;

      // If showing all locations, fit the map to show all of them
      if (showAllLocations) {
        fitMapBounds(locations, 15);
      } else {
        // Otherwise fit only to the current day's locations
        if (days.length > 0 && days[currentDayIndex]) {
          const dayLocationNames = days[currentDayIndex].locations || [];
          const currentDayLocations = locations.filter((location) => {
            const locName = location.name || "";
            const locInputName = location.locationName || "";
            return dayLocationNames.some(
              (dayName) => dayName === locName || dayName === locInputName
            );
          });

          if (currentDayLocations.length > 0) {
            fitMapBounds(currentDayLocations, 15);
          }
        }
      }
    }, [showAllLocations, locations, days, currentDayIndex, fitMapBounds]);

    // Add this effect to automatically set showAllLocations when days contain multiple locations
    useEffect(() => {
      if (days.length > 1) {
        // Check if we have locations across multiple days
        let daysWithLocations = 0;

        days.forEach((day) => {
          // Count only days that actually have locations that match with our geocoded locations
          const hasMatchingLocations = day.locations?.some((locationName) =>
            locations.some(
              (loc) =>
                loc.name === locationName || loc.locationName === locationName
            )
          );

          if (hasMatchingLocations) {
            daysWithLocations++;
          }
        });

        // If we have locations across multiple days, show all locations automatically
        if (daysWithLocations > 1) {
          setShowAllLocations(true);
        }
      }
    }, [days, locations]);

    useEffect(() => {
      if (fullMapMode && notes.length > 0 && mapReady) {
        processNoteLocations();
      }
    }, [fullMapMode, notes, mapReady]);

    const processNoteLocations = async () => {
      if (!window.google || !mapRef.current) return;

      const placesService = new window.google.maps.places.PlacesService(
        mapRef.current
      );
      const processedMarkers = [];

      for (const note of notes) {
        if (!note.locations || note.locations.length === 0) continue;

        // Use first location from each note
        const location = note.locations[0];

        // Get geocoding data
        try {
          const result = await new Promise((resolve) => {
            placesService.findPlaceFromQuery(
              {
                query: location.locationName,
                fields: ["geometry", "name", "formatted_address"],
              },
              (results, status) => {
                if (
                  status === window.google.maps.places.PlacesServiceStatus.OK &&
                  results &&
                  results.length > 0
                ) {
                  resolve(results[0]);
                } else {
                  resolve(null);
                }
              }
            );
          });

          if (result) {
            processedMarkers.push({
              noteId: note._id,
              title: note.title,
              content: note.content,
              locationName: location.locationName,
              position: {
                lat: result.geometry.location.lat(),
                lng: result.geometry.location.lng(),
              },
              address: result.formatted_address,
            });
          }
        } catch (error) {
          console.error("Error geocoding note location:", error);
        }
      }

      setNoteMarkers(processedMarkers);

      // Fit map bounds if we have markers
      if (processedMarkers.length > 0) {
        const bounds = new window.google.maps.LatLngBounds();
        processedMarkers.forEach((marker) => {
          bounds.extend(marker.position);
        });
        mapRef.current.fitBounds(bounds);
      }
    };

    if (loadError)
      return (
        <div className="h-full flex items-center justify-center bg-slate-50 dark:bg-slate-700 rounded-lg">
          <div className="text-center p-4">
            <p className="text-red-500 font-medium">Error loading maps</p>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-2">
              Please check your internet connection or API key configuration.
            </p>
          </div>
        </div>
      );

    if (!isLoaded)
      return (
        <div className="h-full flex items-center justify-center bg-slate-50 dark:bg-slate-700 rounded-lg">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary mb-2"></div>
            <p className="text-slate-500 dark:text-slate-400">
              Loading maps...
            </p>
          </div>
        </div>
      );

    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 min-h-0">
          <GoogleMap
            key={`map-container-${routeRenderKey}`}
            mapContainerStyle={mapContainerStyle}
            // Only use defaultCenter for initial render, not when locations exist
            center={locations.length === 0 ? defaultCenter : undefined}
            zoom={locations.length === 0 ? 10 : undefined}
            onLoad={onMapLoad}
            onClick={onMapClick}
            options={{
              fullscreenControl: false,
              streetViewControl: true,
              mapTypeControlOptions: {
                position: window.google.maps.ControlPosition.TOP_RIGHT,
              },
              styles: [
                {
                  featureType: "poi",
                  elementType: "labels.icon",
                  stylers: [{ visibility: "off" }],
                },
              ],
            }}
          >
            {/* Show either all markers or only current day markers based on the toggle */}
            {showAllLocations
              ? // Show all locations when toggle is on
                locations.map((location, idx) => {
                  // Find which day this location belongs to
                  let dayIndex = -1;
                  let dayName = "All days";

                  for (let i = 0; i < days.length; i++) {
                    const day = days[i];
                    const locName = location.name || "";
                    const locInputName = location.locationName || "";

                    if (
                      day.locations &&
                      day.locations.some(
                        (dayLoc) =>
                          dayLoc === locName || dayLoc === locInputName
                      )
                    ) {
                      dayIndex = i;
                      dayName = day.date;
                      break;
                    }
                  }

                  // If location appears before any date tag
                  if (
                    dayIndex === -1 &&
                    days.length > 0 &&
                    days[0].date === "Before trip"
                  ) {
                    const beforeTripLocations = days[0].locations || [];
                    const locName = location.name || "";
                    const locInputName = location.locationName || "";

                    if (
                      beforeTripLocations.some(
                        (dayLoc) =>
                          dayLoc === locName || dayLoc === locInputName
                      )
                    ) {
                      dayName = "Before trip";
                    }
                  }

                  // Get color based on day
                  const markerColor = getDayMarkerColor(dayName, dayIndex);

                  return (
                    <Marker
                      key={`${
                        location.uniqueId ||
                        location.placeId ||
                        location.locationName
                      }-${dayName}`}
                      position={location.location}
                      title={location.name || location.locationName}
                      onClick={() => handleMarkerClick(location)}
                      onLoad={(marker) => {
                        if (location.uniqueId) {
                          markersRef.current[location.uniqueId] = marker;
                        }
                      }}
                      animation={window.google.maps.Animation.DROP}
                      label={{
                        text: `${idx + 1}`,
                        color: "#000000", // Black text for better contrast on colored markers
                        fontWeight: "bold",
                      }}
                      icon={{
                        path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
                        fillColor: markerColor,
                        fillOpacity: 1,
                        strokeWeight: 2,
                        strokeColor: "#000000", // Black border for better contrast
                        scale: 1.5,
                        anchor: new window.google.maps.Point(12, 24),
                      }}
                    />
                  );
                })
              : days.length > 0 && days[currentDayIndex]
              ? (() => {
                  // Same logic used for the location list - get ordered day locations
                  const dayLocationNames =
                    days[currentDayIndex].locations || [];
                  const orderedDayLocations = [];

                  // For each location mentioned in the content (in order), find its full data
                  dayLocationNames.forEach((locationName) => {
                    const matchingLocation = locations.find((loc) => {
                      const locName = loc.name || "";
                      const locInputName = loc.locationName || "";
                      return (
                        locationName === locName ||
                        locationName === locInputName
                      );
                    });

                    if (matchingLocation) {
                      orderedDayLocations.push(matchingLocation);
                    }
                  });

                  // Deduplicate while preserving order
                  const uniqueOrderedLocations = [];
                  const seen = new Set();

                  orderedDayLocations.forEach((location) => {
                    const key =
                      location.uniqueId ||
                      location.placeId ||
                      (location.name || location.locationName)
                        .toLowerCase()
                        .trim();
                    if (!seen.has(key)) {
                      seen.add(key);
                      uniqueOrderedLocations.push(location);
                    }
                  });

                  // Now render the markers in the correct order
                  return uniqueOrderedLocations.map((location, idx) => {
                    // Get color based on current day
                    const dayName = days[currentDayIndex].date;
                    const markerColor = getDayMarkerColor(
                      dayName,
                      currentDayIndex
                    );

                    return (
                      <Marker
                        key={`${
                          location.uniqueId ||
                          location.placeId ||
                          location.locationName
                        }-${dayName}`}
                        position={location.location}
                        title={location.name || location.locationName}
                        onClick={() => handleMarkerClick(location)}
                        onLoad={(marker) => {
                          if (location.uniqueId) {
                            markersRef.current[location.uniqueId] = marker;
                          }
                        }}
                        animation={window.google.maps.Animation.DROP}
                        label={{
                          text: `${idx + 1}`, // Index reflects the order in content
                          color: "#000000", // Black text
                          fontWeight: "bold",
                        }}
                        icon={{
                          path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
                          fillColor: markerColor,
                          fillOpacity: 1,
                          strokeWeight: 2,
                          strokeColor: "#000000", // Black border
                          scale: 1.5,
                          anchor: new window.google.maps.Point(12, 24),
                        }}
                      />
                    );
                  });
                })()
              : locations.map((location, idx) => (
                  // Original marker rendering for when no days are defined - keep blue
                  <Marker
                    key={`${location.placeId || location.locationName}-${idx}`}
                    position={location.location}
                    title={location.name || location.locationName}
                    onClick={() => handleMarkerClick(location)}
                    onLoad={(marker) => {
                      if (location.placeId) {
                        markersRef.current[location.placeId] = marker;
                      }
                    }}
                    animation={window.google.maps.Animation.DROP}
                    label={{
                      text: `${idx + 1}`,
                      color: "#FFFFFF",
                      fontWeight: "bold",
                    }}
                    icon={{
                      path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
                      fillColor: "#3B82F6", // Default blue
                      fillOpacity: 1,
                      strokeWeight: 2,
                      strokeColor: "#FFFFFF",
                      scale: 1.5,
                      anchor: new window.google.maps.Point(12, 24),
                    }}
                  />
                ))}

            {selectedMarker && (
              <InfoWindow
                position={selectedMarker.location}
                onCloseClick={() => setSelectedMarker(null)}
              >
                <div className="max-w-[250px]">
                  <h3 className="font-medium text-sm">
                    {selectedMarker.name || selectedMarker.locationName}
                  </h3>
                  {selectedMarker.address && (
                    <p className="text-xs mt-1 text-slate-600">
                      {selectedMarker.address}
                    </p>
                  )}
                  {selectedMarker.photo && (
                    <div className="mt-2 h-24 w-full overflow-hidden rounded">
                      <img
                        src={
                          selectedMarker.photo.getUrl 
                            ? selectedMarker.photo.getUrl({ maxWidth: 300, maxHeight: 200 })
                            : selectedMarker.photo.photoReference 
                              ? `https://maps.googleapis.com/maps/api/place/photo?maxwidth=300&photo_reference=${selectedMarker.photo.photoReference}&key=${import.meta.env.VITE_GOOGLE_MAPS_API}` 
                              : null
                        }
                        alt={selectedMarker.name || selectedMarker.locationName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          console.log('Image failed to load');
                          // Hide the entire container div instead of just the image
                          e.target.parentElement.style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                  <button
                    onClick={() => onLocationClick(selectedMarker)}
                    className="mt-2 text-xs bg-primary text-white px-2 py-1 rounded hover:bg-blue-600 w-full"
                  >
                    View details
                  </button>
                </div>
              </InfoWindow>
            )}

            {/* Render the route if available - single route */}
            {(routeData || stableRouteData) && (
              <DirectionsRenderer
                directions={routeData || stableRouteData}
                options={{
                  polylineOptions: {
                    strokeColor: "#2BE92B", // Green color for route
                    strokeWeight: 5,
                    clickable: true, // Make lines clickable
                    zIndex: 10, // Ensure high z-index to prevent disappearing
                  },
                  suppressMarkers: true, // We already have our own markers
                  preserveViewport: true, // Add this to prevent zoom affecting routes
                  routeIndex: 0, // Explicitly set route index
                }}
              />
            )}

            {/* Instead, only render when multipleRouteData changes (via button click) */}
            {(multipleRouteData.length > 0 ||
              stableMultipleRouteData.length > 0) &&
              (multipleRouteData.length > 0
                ? multipleRouteData
                : stableMultipleRouteData
              ).map((routeSegment, index) => {
                if (!routeSegment.directions?.routes?.[0]) return null;

                return (
                  <DirectionsRenderer
                    key={`route-renderer-${index}-${
                      routeSegment.fromLocation?.uniqueId || index
                    }`}
                    directions={routeSegment.directions}
                    options={{
                      polylineOptions: {
                        strokeColor: getRouteColor(index),
                        strokeWeight: 5,
                        strokeOpacity: 0.9, // Increased opacity
                        clickable: true,
                        zIndex: 10 + index, // Ensure high z-index with increment for each route
                      },
                      suppressMarkers: true,
                      preserveViewport: true, // This prevents zoom changes from affecting routes
                      routeIndex: 0, // Explicitly set route index
                    }}
                  />
                );
              })}

            {/* Update polyline rendering to be more stable */}
            {showPolylines && routePaths.length > 0 && (
              <>
                {routePaths.map((routePath, index) => (
                  <Polyline
                    key={`polyline-${index}`} // Remove routeRenderKey to prevent continuous updates
                    path={routePath.path}
                    options={{
                      strokeColor: routePath.color,
                      strokeWeight: 5,
                      strokeOpacity: 0.8,
                      clickable: true,
                    }}
                    onClick={() => {
                      console.log(
                        `Route clicked: ${routePath.from} → ${routePath.to}`
                      );
                    }}
                  />
                ))}
              </>
            )}

            {showCustomMarkers &&
              noteMarkers.map((marker, index) => (
                <InfoBox
                  key={`note-marker-${marker.noteId}-${index}`}
                  position={marker.position}
                  options={{
                    closeBoxURL: "",
                    enableEventPropagation: true,
                    pixelOffset: new window.google.maps.Size(-75, -45),
                    boxStyle: {
                      width: "150px",
                    },
                  }}
                >
                  <div
                    onClick={() => onNoteClick(marker.noteId)}
                    className="bg-white dark:bg-slate-800 shadow-md rounded-md p-2 cursor-pointer 
                  border-l-4 border-primary hover:shadow-lg transition-shadow"
                  >
                    <h4 className="text-xs font-medium text-slate-800 dark:text-white truncate">
                      {marker.title}
                    </h4>
                    <p className="text-xxs text-slate-500 dark:text-slate-400 truncate">
                      {marker.locationName}
                    </p>
                  </div>
                </InfoBox>
              ))}
          </GoogleMap>
        </div>

        {/* Only render locations list if hideLocationsList is false */}
        {!hideLocationsList && locations.length > 0 && (
          <div className="mt-4 bg-white dark:bg-slate-700 rounded-lg overflow-hidden shadow">
            <div className="p-3 bg-slate-50 dark:bg-slate-600 border-b dark:border-slate-500 flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <div className="">
                  <h3 className="font-medium text-sm dark:text-white py-3">
                    Mentioned Locations (
                    {showAllLocations
                      ? locations.length
                      : days[currentDayIndex]
                      ? (() => {
                          const dayLocationNames =
                            days[currentDayIndex].locations || [];
                          const filteredLocations = dayLocationNames.filter(
                            (locationName) =>
                              locations.some(
                                (loc) =>
                                  loc.name === locationName ||
                                  loc.locationName === locationName
                              )
                          );
                          // Create a set for unique location names
                          return new Set(filteredLocations).size;
                        })()
                      : locations.length}
                    )
                  </h3>
                  {days.length > 1 && (
                    <button
                      onClick={() => setShowAllLocations(!showAllLocations)}
                      disabled={
                        multipleRouteData.length > 0 || routeData !== null
                      }
                      className={`text-xs px-4 py-1.5 rounded-full flex items-center gap-1 self-center transition-all
                    ${
                      showAllLocations
                        ? "bg-primary hover:bg-blue-700 text-white shadow-md shadow-primary/20"
                        : "bg-slate-200 hover:bg-slate-300 dark:bg-slate-600 text-slate-600 dark:text-slate-300"
                    }
                    ${
                      multipleRouteData.length > 0 || routeData !== null
                        ? "opacity-50 cursor-not-allowed"
                        : "hover:bg-opacity-80 hover:shadow-sm hover:translate-y-[-1px]"
                    }
                  `}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className={`h-3.5 w-3.5 transition-transform ${
                          showAllLocations ? "rotate-180" : ""
                        }`}
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                      {showAllLocations
                        ? "Show Current Day Only"
                        : "Show All Locations"}

                      {(multipleRouteData.length > 0 || routeData !== null) && (
                        <span className="ml-1 text-xs opacity-80">
                          (route active)
                        </span>
                      )}
                    </button>
                  )}
                </div>
                {locations.length <= 1 && (
                  <h3 className="font-small text-sm dark:text-white text-slate-400">
                    Add more locations to create a route
                  </h3>
                )}

                {locations.length >= 2 && (
                  <div className="flex items-start gap-2">
                    {multipleRouteData.length > 0 || routeData ? (
                      <button
                        onClick={clearRoute}
                        className="text-xs px-3 py-2 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded hover:bg-slate-300 dark:hover:bg-slate-600"
                      >
                        Clear Route
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        {/* Transportation mode selection (vertically stacked) */}
                        <div className="flex flex-col bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden">
                          <button
                            onClick={() => setTravelMode("DRIVING")}
                            className={`flex items-center justify-start text-xs px-3 py-1.5 transition-colors ${
                              travelMode === "DRIVING"
                                ? "bg-green-100 hover:bg-green-200 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                            title="Driving"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-3.5 w-3.5 mr-1.5"
                              viewBox="0 0 512 512"
                              fill="currentColor"
                            >
                              <path d="M499.99 176h-59.87l-16.64-41.6C406.38 91.63 365.57 64 319.5 64h-127c-46.06 0-86.88 27.63-103.99 70.4L71.87 176H12.01C4.2 176-1.53 183.34.37 190.91l6 24C7.7 220.25 12.5 224 18.01 224h20.07C24.65 235.73 16 252.78 16 272v48c0 16.12 6.16 30.67 16 41.93V416c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-32h256v32c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-54.07c9.84-11.25 16-25.8 16-41.93v-48c0-19.22-8.65-36.27-22.07-48H494c5.51 0 10.31-3.75 11.64-9.09l6-24c1.89-7.57-3.84-14.91-11.65-14.91zm-352.06-17.83c7.29-18.22 24.94-30.17 44.57-30.17h127c19.63 0 37.28 11.95 44.57 30.17L384 208H128l19.93-49.83zM96 319.8c-19.2 0-32-12.76-32-31.9S76.8 256 96 256s48 28.71 48 47.85-28.8 15.95-48 15.95zm320 0c-19.2 0-48 3.19-48-15.95S396.8 256 416 256s32 12.76 32 31.9-12.8 31.9-32 31.9z" />
                            </svg>
                            Car
                          </button>
                          <button
                            onClick={() => setTravelMode("TRANSIT")}
                            className={`flex items-center justify-start text-xs px-3 py-1.5 transition-colors ${
                              travelMode === "TRANSIT"
                                ? "bg-green-100 hover:bg-green-200 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                            title="Public Transit"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-3.5 w-3.5 mr-1.5"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm1.5-6h-5V6h5v5z" />
                            </svg>
                            Transit
                          </button>
                          <button
                            onClick={() => setTravelMode("WALKING")}
                            className={`flex items-center justify-start text-xs px-3 py-1.5 transition-colors ${
                              travelMode === "WALKING"
                                ? "bg-green-100 hover:bg-green-200 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                            title="Walking"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-3.5 w-3.5 mr-1.5"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7" />
                            </svg>
                            Walk
                          </button>
                        </div>

                        <div className="flex flex-col">
                          {/* Create Route button - smaller size and width */}
                          <button
                            onClick={calculateRouteForLocations}
                            disabled={isCalculatingRoute}
                            className="flex items-center justify-center gap-1 text-xs h-full px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded hover:bg-green-200 dark:hover:bg-green-800/40 disabled:opacity-50"
                          >
                            <MdDirections className="text-sm" />
                            <span className="whitespace-nowrap">
                              {isCalculatingRoute ? (
                                "Calculating..."
                              ) : (
                                <>
                                  {travelMode === "DRIVING" ? (
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-3.5 w-3.5 mr-1 inline-block"
                                      viewBox="0 0 512 512"
                                      fill="currentColor"
                                    >
                                      <path d="M499.99 176h-59.87l-16.64-41.6C406.38 91.63 365.57 64 319.5 64h-127c-46.06 0-86.88 27.63-103.99 70.4L71.87 176H12.01C4.2 176-1.53 183.34.37 190.91l6 24C7.7 220.25 12.5 224 18.01 224h20.07C24.65 235.73 16 252.78 16 272v48c0 16.12 6.16 30.67 16 41.93V416c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-32h256v32c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-54.07c9.84-11.25 16-25.8 16-41.93v-48c0-19.22-8.65-36.27-22.07-48H494c5.51 0 10.31-3.75 11.64-9.09l6-24c1.89-7.57-3.84-14.91-11.65-14.91zm-352.06-17.83c7.29-18.22 24.94-30.17 44.57-30.17h127c19.63 0 37.28 11.95 44.57 30.17L384 208H128l19.93-49.83zM96 319.8c-19.2 0-32-12.76-32-31.9S76.8 256 96 256s48 28.71 48 47.85-28.8 15.95-48 15.95zm320 0c-19.2 0-48 3.19-48-15.95S396.8 256 416 256s32 12.76 32 31.9-12.8 31.9-32 31.9z" />
                                    </svg>
                                  ) : travelMode === "TRANSIT" ? (
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-3.5 w-3.5 mr-1 inline-block"
                                      viewBox="0 0 24 24"
                                      fill="currentColor"
                                    >
                                      <path d="M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm1.5-6h-5V6h5v5z" />
                                    </svg>
                                  ) : (
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-3.5 w-3.5 mr-1 inline-block"
                                      viewBox="0 0 24 24"
                                      fill="currentColor"
                                    >
                                      <path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7" />
                                    </svg>
                                  )}
                                  Route
                                </>
                              )}
                            </span>
                          </button>
                        </div>

                        {/* Day navigation - moved below the route controls */}
                        {days.length > 1 && (
                          <div className="flex items-center">
                            <button
                              onClick={goToPreviousDay}
                              disabled={
                                currentDayIndex <= 0 || isCalculatingRoute
                              }
                              className="flex items-center px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-l hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-50"
                            >
                              ◀
                            </button>
                            <span className="px-2 py-1 bg-slate-50 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
                              {days[currentDayIndex]?.date || "All days"}
                            </span>
                            <button
                              onClick={goToNextDay}
                              disabled={
                                currentDayIndex >= days.length - 1 ||
                                isCalculatingRoute
                              }
                              className="flex items-center px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-r hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-50"
                            >
                              ▶
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Route summary section */}
            {routeInfo && (
              <div className="p-3 bg-green-50 dark:bg-green-900/20 border-b dark:border-slate-700">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="text-sm font-medium text-green-700 dark:text-green-400">
                      {routeInfo.total.mode === "DRIVING" ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-3.5 w-3.5 mr-1 inline-block"
                          viewBox="0 0 512 512"
                          fill="currentColor"
                        >
                          <path d="M499.99 176h-59.87l-16.64-41.6C406.38 91.63 365.57 64 319.5 64h-127c-46.06 0-86.88 27.63-103.99 70.4L71.87 176H12.01C4.2 176-1.53 183.34.37 190.91l6 24C7.7 220.25 12.5 224 18.01 224h20.07C24.65 235.73 16 252.78 16 272v48c0 16.12 6.16 30.67 16 41.93V416c0 17.67 14.33 32 32h32c17.67 0 32-14.33 32-32v-32h256v32c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-54.07c9.84-11.25 16-25.8 16-41.93v-48c0-19.22-8.65-36.27-22.07-48H494c5.51 0 10.31-3.75 11.64-9.09l6-24c1.89-7.57-3.84-14.91-11.65-14.91zm-352.06-17.83c7.29-18.22 24.94-30.17 44.57-30.17h127c19.63 0 37.28 11.95 44.57 30.17L384 208H128l19.93-49.83zM96 319.8c-19.2 0-32-12.76-32-31.9S76.8 256 96 256s48 28.71 48 47.85-28.8 15.95-48 15.95zm320 0c-19.2 0-48 3.19-48-15.95S396.8 256 416 256s32 12.76 32 31.9-12.8 31.9-32 31.9z" />
                        </svg>
                      ) : routeInfo.total.mode === "TRANSIT" ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-3.5 w-3.5 mr-1 inline-block"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm1.5-6h-5V6h5v5z" />
                        </svg>
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-3.5 w-3.5 mr-1 inline-block"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7" />
                        </svg>
                      )}
                      {routeInfo.total.day && `${routeInfo.total.day}: `}
                      Route: {routeInfo.legs[0].from} →{" "}
                      {routeInfo.legs[routeInfo.legs.length - 1].to}
                    </h4>
                    <p className="text-xs text-green-600 dark:text-green-500 mt-1">
                      Total: {routeInfo.total.distance} (
                      {routeInfo.total.duration})
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Modify the locations list rendering to conditionally show all locations */}
            <ul className="divide-y divide-slate-100 dark:divide-slate-600 max-h-52 overflow-y-auto">
              {/* Show either all locations or just those for current day based on toggle */}
              {showAllLocations
                ? // Create a deduplication system for the list too
                  (() => {
                    const uniqueLocations = new Map();
                    locations.forEach((location) => {
                      const key =
                        location.uniqueId ||
                        location.placeId ||
                        (location.name || location.locationName)
                          .toLowerCase()
                          .trim();
                      if (!uniqueLocations.has(key)) {
                        uniqueLocations.set(key, location);
                      }
                    });

                    return Array.from(uniqueLocations.values()).map(
                      (location, idx) => (
                        <li
                          key={idx}
                          className="p-3 hover:bg-slate-50 dark:hover:bg-slate-600 cursor-pointer flex items-center"
                          onClick={() => {
                            if (mapRef.current) {
                              mapRef.current.panTo(location.location);
                              mapRef.current.setZoom(15);
                            }
                            handleMarkerClick(location);
                          }}
                        >
                          <span className="w-6 h-6 bg-primary text-white flex items-center justify-center rounded-full text-xs mr-3">
                            {idx + 1}
                          </span>
                          <div className="flex-grow">
                            <span className="text-sm dark:text-white font-medium">
                              {location.locationName}
                            </span>
                            {location.address && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[220px]">
                                {location.address}
                              </p>
                            )}
                          </div>
                        </li>
                      )
                    );
                  })()
                : days[currentDayIndex]
                ? (() => {
                    const dayLocationNames =
                      days[currentDayIndex].locations || [];
                    const orderedDayLocations = [];

                    // For each location in content (in order), find its matching full data
                    dayLocationNames.forEach((locationName) => {
                      const matchingLocation = locations.find((loc) => {
                        const locName = loc.name || "";
                        const locInputName = loc.locationName || "";
                        return (
                          locationName === locName ||
                          locationName === locInputName
                        );
                      });

                      if (matchingLocation) {
                        orderedDayLocations.push(matchingLocation);
                      }
                    });

                    // Deduplicate while preserving order
                    const uniqueOrderedLocations = [];
                    const seen = new Set();

                    orderedDayLocations.forEach((location) => {
                      const key =
                        location.uniqueId ||
                        location.placeId ||
                        (location.name || location.locationName)
                          .toLowerCase()
                          .trim();
                      if (!seen.has(key)) {
                        seen.add(key);
                        uniqueOrderedLocations.push(location);
                      }
                    });

                    return uniqueOrderedLocations.map((location, idx) => (
                      <li
                        key={idx}
                        className="p-3 hover:bg-slate-50 dark:hover:bg-slate-600 cursor-pointer flex items-center"
                        onClick={() => {
                          // Center map on this location
                          if (mapRef.current) {
                            mapRef.current.panTo(location.location);
                            mapRef.current.setZoom(15);
                          }
                          handleMarkerClick(location);
                        }}
                      >
                        <span className="w-6 h-6 bg-primary text-white flex items-center justify-center rounded-full text-xs mr-3">
                          {idx + 1}
                        </span>
                        <div className="flex-grow">
                          <span className="text-sm dark:text-white font-medium">
                            {location.name || location.locationName}
                          </span>
                          {location.address && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[220px]">
                              {location.address}
                            </p>
                          )}
                        </div>

                        {/* Show leg information if route is calculated */}
                        {routeInfo && multipleRouteData.length > 0 && (
                          <div className="text-right ml-2">
                            {/* Same route info as before */}
                          </div>
                        )}
                      </li>
                    ));
                  })()
                : locations.map((location, idx) => (
                    // Original rendering for when no days are defined
                    <li
                      key={idx}
                      className="p-3 hover:bg-slate-50 dark:hover:bg-slate-600 cursor-pointer flex items-center"
                      onClick={() => {
                        if (mapRef.current) {
                          mapRef.current.panTo(location.location);
                          mapRef.current.setZoom(15);
                        }
                        handleMarkerClick(location);
                      }}
                    >
                      <span className="w-6 h-6 bg-primary text-white flex items-center justify-center rounded-full text-xs mr-3">
                        {idx + 1}
                      </span>
                      <div className="flex-grow">
                        <span className="text-sm dark:text-white font-medium">
                          {location.name || location.locationName}
                        </span>
                        {location.address && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[220px]">
                            {location.address}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
            </ul>
          </div>
        )}

        {!hideLocationsList && content && locations.length === 0 && (
          <div className="mt-4 bg-white dark:bg-slate-700 rounded-lg p-4 text-center text-slate-500 dark:text-slate-400">
            No locations mentioned in your note. Type @ to add locations.
          </div>
        )}
      </div>
    );
  }
);

export default MapView;
