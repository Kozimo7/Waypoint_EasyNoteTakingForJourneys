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
  lat: 44.439663, 
  lng: 26.096306,
};

export const extractLocationMentions = (text) => {
  if (!text) return [];

  const regex = /@location\{([^}]+)\}/g;
  const matches = [...text.matchAll(regex)];
  return matches.map((match) => ({
    fullMatch: match[0],
    locationName: match[1],
    location: null, 
  }));
};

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

  if (dayName === "All days") return "#3B82F6"; 
  if (dayName === "Before trip") return "#64748B"; 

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
    const [showMapTools, setShowMapTools] = useState(true);

    useImperativeHandle(ref, () => ({
      highlightLocation: (location) => {
        const foundLocation = locations.find(
          (loc) =>
            loc.locationName === location.locationName ||
            loc.name === location.locationName
        );

        if (foundLocation) {
          if (mapRef.current) {
            mapRef.current.panTo(foundLocation.location);
            mapRef.current.setZoom(15);
          }

          handleMarkerClick(foundLocation);
        }
      },
      getRouteInformation: () => {
        return routeInfo;
      },
      getLocations: () => {
        const transformedLocations = locations.map((location) => {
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
            lat: coordinates ? coordinates.lat : null,
            lng: coordinates ? coordinates.lng : null,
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

    useEffect(() => {
      if (!isLoaded || !mapReady || !content) return;

      const mentionedLocations = extractLocationMentions(content);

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
                  opening_hours: result.opening_hours, 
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

          setRouteData(null);
          setRouteInfo(null);

          if (validLocations.length > 0 && mapRef.current) {
            if (validLocations.length === 1) {
              mapRef.current.panTo(validLocations[0].location);
              mapRef.current.setZoom(14);
            } else {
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

    const onMapClick = useCallback(() => {
      if (selectedMarker) {
        setSelectedMarker(null);
      }
    }, [selectedMarker]);

    const createDaySpecificLocations = (dayLocations, dayName) => {
      return dayLocations.map((location, index) => ({
        ...location,
        uniqueId: `${
          location.name || location.locationName
        }-${dayName}-${index}`,
        dayName: dayName,
      }));
    };

    const calculateRouteForLocations = async () => {
      let locationsToRoute = [];
      let dayToUse = null;

      if (showAllLocations) {
        let allDayLocationsOrdered = [];
        
        days.forEach(day => {
          const dayLocationNames = day.locations || [];
          
          if (!dayToUse && dayLocationNames.length > 0) {
            dayToUse = day.date;
          }
          
          dayLocationNames.forEach(locationName => {
            const matchingLocation = locations.find(loc => {
              const locName = loc.name || "";
              const locInputName = loc.locationName || "";
              return locationName === locName || locationName === locInputName;
            });
            
            if (matchingLocation) {
              const locationWithDay = {
                ...matchingLocation,
                day: day.date
              };
              allDayLocationsOrdered.push(locationWithDay);
            }
          });
        });
        
        const seen = new Set();
        allDayLocationsOrdered.forEach(location => {
          const key = location.uniqueId || location.placeId || 
                      (location.locationName).toLowerCase().trim();
          if (!seen.has(key)) {
            seen.add(key);
            locationsToRoute.push(location);
          }
        });
        
        dayToUse = "All days";
      } else {
        const currentDay = days[currentDayIndex];
        if (!currentDay) {
          alert("No day selected");
          return;
        }
        dayToUse = currentDay.date;
        
        const dayLocationNames = currentDay.locations || [];

        if (!dayLocationNames || dayLocationNames.length < 2) {
          alert(`You need at least two locations on "${currentDay.date}" to create a route`);
          return;
        }

        dayLocationNames.forEach((locationName) => {
          const matchingLocation = locations.find((loc) => {
            const locInputName = loc.locationName;
            return locationName === locInputName;
          });

          if (matchingLocation) {
            locationsToRoute.push(matchingLocation);
          }
        });
        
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

      setShowPolylines(false);
      setRoutePaths([]);
      setRouteData(null);
      setMultipleRouteData([]);
      setRouteInfo(null);

      const daySpecificLocations = createDaySpecificLocations(
        locationsToRoute,
        dayToUse
      );

      setIsCalculatingRoute(true);
      setMultipleRouteData([]);
      setRouteData(null);

      try {
        const directionsService = new window.google.maps.DirectionsService();

        let allRouteLegs = [];
        let totalDistance = 0;
        let totalDuration = 0;
        let allBounds = new window.google.maps.LatLngBounds();
        let allRouteResults = [];

        for (let i = 0; i < daySpecificLocations.length - 1; i++) {
          const origin = daySpecificLocations[i].location;
          const destination = daySpecificLocations[i + 1].location;

          if (
            travelMode === "TRANSIT" &&
            origin.lat === destination.lat &&
            origin.lng === destination.lng
          ) {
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

        const formattedTotalDistance =
          (totalDistance / 1000).toFixed(1) + " km";
        const formattedTotalDuration = formatDuration(totalDuration);

        const routeInfoData = {
          legs: daySpecificLocations
            .map((loc, index) => {
              if (index >= daySpecificLocations.length - 1) return null; 

              const routeLeg = allRouteLegs[index];
              if (!routeLeg) return null;

              return {
                from: routeLeg.from,
                to: routeLeg.to,
                distance: routeLeg.distance,
                duration: routeLeg.duration,
              };
            })
            .filter(Boolean), 
          total: {
            distance: formattedTotalDistance,
            duration: formattedTotalDuration,
            mode: travelMode,
            day: dayToUse,
            locations: daySpecificLocations.map(
              (loc) => loc.locationName
            ),
          },
        };

        setMultipleRouteData(allRouteResults);
        setRouteInfo(routeInfoData);

        if (mapRef.current) {
          if (allBounds && !allBounds.isEmpty()) {
            daySpecificLocations.forEach((location) => {
              if (location.location) {
                allBounds.extend(location.location);
              }
            });

            const mapDiv = mapRef.current.getDiv();
            const mapWidth = mapDiv.offsetWidth;
            const mapHeight = mapDiv.offsetHeight;

            const paddingPercent = Math.min(
              20,
              Math.max(10, 15 - Math.min(mapWidth, mapHeight) / 100)
            );

            const padding = {
              top: (mapHeight * paddingPercent) / 100,
              right: (mapWidth * paddingPercent) / 100,
              bottom: (mapHeight * paddingPercent) / 100,
              left: (mapWidth * paddingPercent) / 100,
            };

            mapRef.current.fitBounds(allBounds, padding);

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

          mapRef.current.routeDisplayed = true;
        }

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
      setRouteRenderKey((prev) => prev + 1);
    };

    const formatDuration = (seconds) => {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);

      if (hours > 0) {
        return `${hours} hr ${minutes} min`;
      }
      return `${minutes} min`;
    };

    const fitMapBounds = useCallback((locationsToFit, paddingPercent = 20) => {
      if (!mapRef.current || !locationsToFit?.length) return;

      const bounds = new window.google.maps.LatLngBounds();
      let validLocationCount = 0;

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

      if (validLocationCount > 0) {
        const mapDiv = mapRef.current.getDiv();
        const mapWidth = mapDiv.offsetWidth;
        const mapHeight = mapDiv.offsetHeight;
        const padding = {
          top: (mapHeight * paddingPercent) / 100,
          right: (mapWidth * paddingPercent) / 100,
          bottom: (mapHeight * paddingPercent) / 100,
          left: (mapWidth * paddingPercent) / 100,
        };

        mapRef.current.fitBounds(bounds, padding);

        const listener = window.google.maps.event.addListener(
          mapRef.current,
          "idle",
          () => {
            const zoom = mapRef.current.getZoom();

            if (validLocationCount === 1) {
              mapRef.current.setZoom(15);
            } else if (validLocationCount === 2) {
              if (zoom < 9) mapRef.current.setZoom(9);
              if (zoom > 14) mapRef.current.setZoom(14);
            } else if (validLocationCount <= 5) {
              if (zoom < 8) mapRef.current.setZoom(8);
              if (zoom > 13) mapRef.current.setZoom(13);
            } else {
              if (zoom > 12) mapRef.current.setZoom(12);
            }

            window.google.maps.event.removeListener(listener);
          }
        );
      }
    }, []);

    const onMapLoad = useCallback((map) => {
      mapRef.current = map;
      setMapReady(true);
    }, []);

    const handleMarkerClick = (location) => {
      setSelectedMarker(location);

      const markerId = location.uniqueId || location.placeId;
      if (markerId && markersRef.current[markerId]) {
        const marker = markersRef.current[markerId];
        marker.setAnimation(window.google.maps.Animation.BOUNCE);
        setTimeout(() => {
          marker.setAnimation(null);
        }, 1500);
      }
    };

    const clearRoute = () => {
      setRouteData(null);
      setStableRouteData(null);
      setMultipleRouteData([]);
      setStableMultipleRouteData([]);
      setRouteInfo(null);

      setShowPolylines(false);
      setRoutePaths([]);

      setRouteRenderKey((prev) => prev + 10);

      if (!showAllLocations && days.length > 0 && days[currentDayIndex]) {
        const currentDayLocations = getLocationsForDay(days[currentDayIndex]);
        if (currentDayLocations.length > 0) {
          setTimeout(() => {
            fitMapBounds(currentDayLocations, 15);
          }, 50);
        }
      } else {
        if (locations.length > 0) {
          fitMapBounds(locations, 20);
        }
      }

      if (mapRef.current) {
        const currentCenter = mapRef.current.getCenter();
        const currentZoom = mapRef.current.getZoom();

        setTimeout(() => {
          if (mapRef.current) {
            mapRef.current.setCenter(currentCenter);
            mapRef.current.setZoom(currentZoom);
          }
        }, 50);
      }

      setTimeout(() => {
        if (onRouteChange) {
          onRouteChange(false, days[currentDayIndex]?.date);
        }
      }, 100);
    };

    const organizeLocationsByDay = useCallback(() => {
      if (!content) return [];

      const dateRegex = /!date\{([^}]+)\}/g;
      const locationRegex = /@location\{([^}]+)\}/g;

      const dates = [...content.matchAll(dateRegex)].map((match) => ({
        value: match[1],
        position: match.index,
      }));

      const contentLocations = [...content.matchAll(locationRegex)].map(
        (match) => ({
          locationName: match[1],
          position: match.index,
        })
      );

      if (dates.length === 0) {
        return contentLocations.length > 0
          ? [
              {
                date: "All days",
                locations: contentLocations.map((loc) => loc.locationName),
              },
            ]
          : [];
      }

      dates.sort((a, b) => a.position - b.position);

      const daysArray = [];

      const beforeTripLocations = contentLocations
        .filter((loc) => loc.position < dates[0].position)
        .map((loc) => loc.locationName); 

      if (beforeTripLocations.length > 0) {
        daysArray.push({
          date: "Before trip",
          locations: beforeTripLocations,
        });
      }

      for (let i = 0; i < dates.length; i++) {
        const currentDate = dates[i];
        const nextDate = i < dates.length - 1 ? dates[i + 1] : null;

        const dayLocations = contentLocations
          .filter(
            (loc) =>
              loc.position > currentDate.position &&
              (!nextDate || loc.position < nextDate.position)
          )
          .map((loc) => loc.locationName); 

        daysArray.push({
          date: currentDate.value,
          locations: dayLocations,
        });
      }

      return daysArray;
    }, [content]);

    useEffect(() => {
      const newDays = organizeLocationsByDay();
      setDays(newDays);
      setCurrentDayIndex(0); 
    }, [content, organizeLocationsByDay]);

    const goToPreviousDay = () => {
      if (currentDayIndex > 0) {
        const newIndex = currentDayIndex - 1;

        setRouteData(null);
        setStableRouteData(null);
        setMultipleRouteData([]);
        setStableMultipleRouteData([]);
        setRouteInfo(null);

        setShowPolylines(false);
        setRoutePaths([]);

        setRouteRenderKey((prev) => prev + 10);

        setShowAllLocations(false);

        setCurrentDayIndex(newIndex);

        const newDayLocations = getLocationsForDay(days[newIndex]);
        if (newDayLocations.length > 0) {
          setTimeout(() => {
            fitMapBounds(newDayLocations, 15);
          }, 50);
        }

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

        setRouteData(null);
        setStableRouteData(null);
        setMultipleRouteData([]);
        setStableMultipleRouteData([]);
        setRouteInfo(null);

        setShowPolylines(false);
        setRoutePaths([]);

        setRouteRenderKey((prev) => prev + 10);

        setShowAllLocations(false);

        setCurrentDayIndex(newIndex);

        const newDayLocations = getLocationsForDay(days[newIndex]);
        if (newDayLocations.length > 0) {
          setTimeout(() => {
            fitMapBounds(newDayLocations, 15);
          }, 50);
        }

        if (onRouteChange) {
          setTimeout(() => {
            onRouteChange(false, days[newIndex].date);
          }, 50);
        }
      }
    };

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

    useEffect(() => {}, [days, locations]);

    useEffect(() => {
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

              const route = segment.directions.routes[0];
              const path = route.overview_path || [];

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
    }, [multipleRouteData]); 

    useEffect(() => {
      if (routeData) {
        setStableRouteData(routeData);
      }

      if (multipleRouteData.length > 0) {
        setStableMultipleRouteData(multipleRouteData);
      }
    }, [routeData, multipleRouteData]);

    useEffect(() => {
      if (!mapRef.current || locations.length === 0) return;

      if (showAllLocations) {
        fitMapBounds(locations, 15);
      } else {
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

    useEffect(() => {
      if (days.length > 1) {
        let daysWithLocations = 0;

        days.forEach((day) => {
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

        const location = note.locations[0];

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
                        color: "#000000", 
                        fontWeight: "bold",
                      }}
                      icon={{
                        path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
                        fillColor: markerColor,
                        fillOpacity: 1,
                        strokeWeight: 2,
                        strokeColor: "#000000", 
                        scale: 1.5,
                        anchor: new window.google.maps.Point(12, 24),
                      }}
                    />
                  );
                })
              : days.length > 0 && days[currentDayIndex]
              ? (() => {
                  // Ordered day locations
                  const dayLocationNames =
                    days[currentDayIndex].locations || [];
                  const orderedDayLocations = [];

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

                  return uniqueOrderedLocations.map((location, idx) => {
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
                          text: `${idx + 1}`, 
                          color: "#000000", 
                          fontWeight: "bold",
                        }}
                        icon={{
                          path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
                          fillColor: markerColor,
                          fillOpacity: 1,
                          strokeWeight: 2,
                          strokeColor: "#000000", 
                          scale: 1.5,
                          anchor: new window.google.maps.Point(12, 24),
                        }}
                      />
                    );
                  });
                })()
              : locations.map((location, idx) => (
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
                      fillColor: "#3B82F6", 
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
                          e.target.parentElement.style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                  <button
                    onClick={() => onLocationClick(selectedMarker)}
                    className="mt-1 text-xs sm:text-xxs bg-primary text-white px-2 py-1 sm:px-1.5 sm:py-0.5 rounded hover:bg-blue-600 w-full"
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
                    strokeColor: "#2BE92B", 
                    strokeWeight: 5,
                    clickable: true, 
                    zIndex: 10, // Ensure high z-index to prevent disappearing
                  },
                  suppressMarkers: true, 
                  preserveViewport: true, 
                  routeIndex: 0, 
                }}
              />
            )}

            {/* Instead, only render when multipleRouteData changes */}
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
                        strokeOpacity: 0.9, 
                        clickable: true,
                        zIndex: 10 + index, 
                      },
                      suppressMarkers: true,
                      preserveViewport: true, 
                      routeIndex: 0, 
                    }}
                  />
                );
              })}

            {/* Polyline rendering*/}
            {showPolylines && routePaths.length > 0 && (
              <>
                {routePaths.map((routePath, index) => (
                  <Polyline
                    key={`polyline-${index}`} 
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

        {/* Toggle button for mobile - only show on small screens */}
        <div className="sm:hidden fixed bottom-4 right-4 z-50">
          <button
            onClick={() => setShowMapTools(!showMapTools)}
            className="w-10 h-10 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-blue-600 transition-colors"
            title={showMapTools ? "Hide map tools" : "Show map tools"}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`h-5 w-5 transition-transform ${showMapTools ? 'rotate-180' : ''}`}
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Only render locations list if hideLocationsList is false */}
        {!hideLocationsList && locations.length > 0 && (showMapTools || window.innerWidth >= 640) && (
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
                      className={`text-xs sm:text-xxs px-2 py-1 sm:px-2 sm:py-0.5 rounded-full flex items-center gap-1 self-center transition-all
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
                        className={`h-3.5 w-3.5 sm:h-3.5 sm:w-3.5 transition-transform ${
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
                      <span className="hidden sm:inline">
                        {showAllLocations
                          ? "Show Current Day Only"
                          : "Show All Locations"}
                      </span>
                      <span className="sm:hidden">
                        {showAllLocations ? "Day" : "All"}
                      </span>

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
                        className="text-xs sm:text-xxs px-2 py-1 sm:px-1.5 sm:py-0.5 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded hover:bg-slate-300 dark:hover:bg-slate-600"
                      >
                        Clear Route
                      </button>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-1 sm:gap-2 items-center sm:items-start">
                        {/* Transportation mode selection - horizontal on mobile, vertical on desktop */}
                        <div className="flex sm:flex-col bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden justify-center sm:justify-start">
                          <button
                            onClick={() => setTravelMode("DRIVING")}
                            className={`flex items-center justify-center sm:justify-start text-xs sm:text-xxs px-1.5 py-1 sm:px-1.5 sm:py-0.5 transition-colors ${
                              travelMode === "DRIVING"
                                ? "bg-green-100 hover:bg-green-200 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                            title="Driving"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-3 w-3 sm:h-2.5 sm:w-2.5 sm:mr-1"
                              viewBox="0 0 512 512"
                              fill="currentColor"
                            >
                              <path d="M499.99 176h-59.87l-16.64-41.6C406.38 91.63 365.57 64 319.5 64h-127c-46.06 0-86.88 27.63-103.99 70.4L71.87 176H12.01C4.2 176-1.53 183.34.37 190.91l6 24C7.7 220.25 12.5 224 18.01 224h20.07C24.65 235.73 16 252.78 16 272v48c0 16.12 6.16 30.67 16 41.93V416c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-32h256v32c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-54.07c9.84-11.25 16-25.8 16-41.93v-48c0-19.22-8.65-36.27-22.07-48H494c5.51 0 10.31-3.75 11.64-9.09l6-24c1.89-7.57-3.84-14.91-11.65-14.91zm-352.06-17.83c7.29-18.22 24.94-30.17 44.57-30.17h127c19.63 0 37.28 11.95 44.57 30.17L384 208H128l19.93-49.83zM96 319.8c-19.2 0-32-12.76-32-31.9S76.8 256 96 256s48 28.71 48 47.85-28.8 15.95-48 15.95zm320 0c-19.2 0-48 3.19-48-15.95S396.8 256 416 256s32 12.76 32 31.9-12.8 31.9-32 31.9z" />
                            </svg>
                            <span className="hidden sm:inline">Car</span>
                          </button>
                          <button
                            onClick={() => setTravelMode("TRANSIT")}
                            className={`flex items-center justify-center sm:justify-start text-xs sm:text-xxs px-1.5 py-1 sm:px-1.5 sm:py-0.5 transition-colors ${
                              travelMode === "TRANSIT"
                                ? "bg-green-100 hover:bg-green-200 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                            title="Public Transit"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-3 w-3 sm:h-2.5 sm:w-2.5 sm:mr-1"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm1.5-6h-5V6h5v5z" />
                            </svg>
                            <span className="hidden sm:inline">Transit</span>
                          </button>
                          <button
                            onClick={() => setTravelMode("WALKING")}
                            className={`flex items-center justify-center sm:justify-start text-xs sm:text-xxs px-1.5 py-1 sm:px-1.5 sm:py-0.5 transition-colors ${
                              travelMode === "WALKING"
                                ? "bg-green-100 hover:bg-green-200 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                            title="Walking"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-3 w-3 sm:h-2.5 sm:w-2.5 sm:mr-1"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7" />
                            </svg>
                            <span className="hidden sm:inline">Walk</span>
                          </button>
                        </div>

                        <div className="flex gap-1 sm:gap-2">
                          {/* Create Route button */}
                          <div className="flex flex-col">
                            <button
                              onClick={calculateRouteForLocations}
                              disabled={isCalculatingRoute}
                              className="flex items-center justify-center gap-1 text-xs sm:text-xxs h-full px-2 py-1 sm:px-1.5 sm:py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded hover:bg-green-200 dark:hover:bg-green-800/40 disabled:opacity-50"
                            >
                              <MdDirections className="text-sm sm:text-xs" />
                              <span className="whitespace-nowrap">
                                {isCalculatingRoute ? (
                                  "Calculating..."
                                ) : (
                                  <>
                                    {travelMode === "DRIVING" ? (
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-3 w-3 sm:h-2.5 sm:w-2.5 mr-1 inline-block"
                                        viewBox="0 0 512 512"
                                        fill="currentColor"
                                      >
                                        <path d="M499.99 176h-59.87l-16.64-41.6C406.38 91.63 365.57 64 319.5 64h-127c-46.06 0-86.88 27.63-103.99 70.4L71.87 176H12.01C4.2 176-1.53 183.34.37 190.91l6 24C7.7 220.25 12.5 224 18.01 224h20.07C24.65 235.73 16 252.78 16 272v48c0 16.12 6.16 30.67 16 41.93V416c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-32h256v32c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-54.07c9.84-11.25 16-25.8 16-41.93v-48c0-19.22-8.65-36.27-22.07-48H494c5.51 0 10.31-3.75 11.64-9.09l6-24c1.89-7.57-3.84-14.91-11.65-14.91zm-352.06-17.83c7.29-18.22 24.94-30.17 44.57-30.17h127c19.63 0 37.28 11.95 44.57 30.17L384 208H128l19.93-49.83zM96 319.8c-19.2 0-32-12.76-32-31.9S76.8 256 96 256s48 28.71 48 47.85-28.8 15.95-48 15.95zm320 0c-19.2 0-48 3.19-48-15.95S396.8 256 416 256s32 12.76 32 31.9-12.8 31.9-32 31.9z" />
                                      </svg>
                                    ) : travelMode === "TRANSIT" ? (
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 mr-1 inline-block"
                                        viewBox="0 0 24 24"
                                        fill="currentColor"
                                      >
                                        <path d="M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm1.5-6h-5V6h5v5z" />
                                      </svg>
                                    ) : (
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 mr-1 inline-block"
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

                          {/* Day navigation */}
                          {days.length > 1 && (
                            <div className="flex items-center">
                              <button
                                onClick={goToPreviousDay}
                                disabled={
                                  currentDayIndex <= 0 || isCalculatingRoute
                                }
                                className="flex items-center px-1.5 py-1 sm:px-1.5 sm:py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-l hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-50 text-xs sm:text-xxs"
                              >
                                ◀
                              </button>
                              <span className="px-1.5 py-1 sm:px-1.5 sm:py-0.5 bg-slate-50 dark:bg-slate-800 text-xs sm:text-xxs text-slate-600 dark:text-slate-300 text-center min-w-[60px] sm:min-w-[80px]">
                                {days[currentDayIndex]?.date || "All days"}
                              </span>
                              <button
                                onClick={goToNextDay}
                                disabled={
                                  currentDayIndex >= days.length - 1 ||
                                  isCalculatingRoute
                                }
                                className="flex items-center px-1.5 py-1 sm:px-1.5 sm:py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-r hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-50 text-xs sm:text-xxs"
                              >
                                ▶
                              </button>
                            </div>
                          )}
                        </div>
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
                          className="h-4 w-4 sm:h-3.5 sm:w-3.5 mr-1 inline-block"
                          viewBox="0 0 512 512"
                          fill="currentColor"
                        >
                          <path d="M499.99 176h-59.87l-16.64-41.6C406.38 91.63 365.57 64 319.5 64h-127c-46.06 0-86.88 27.63-103.99 70.4L71.87 176H12.01C4.2 176-1.53 183.34.37 190.91l6 24C7.7 220.25 12.5 224 18.01 224h20.07C24.65 235.73 16 252.78 16 272v48c0 16.12 6.16 30.67 16 41.93V416c0 17.67 14.33 32 32h32c17.67 0 32-14.33 32-32v-32h256v32c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-54.07c9.84-11.25 16-25.8 16-41.93v-48c0-19.22-8.65-36.27-22.07-48H494c5.51 0 10.31-3.75 11.64-9.09l6-24c1.89-7.57-3.84-14.91-11.65-14.91zm-352.06-17.83c7.29-18.22 24.94-30.17 44.57-30.17h127c19.63 0 37.28 11.95 44.57 30.17L384 208H128l19.93-49.83zM96 319.8c-19.2 0-32-12.76-32-31.9S76.8 256 96 256s48 28.71 48 47.85-28.8 15.95-48 15.95zm320 0c-19.2 0-48 3.19-48-15.95S396.8 256 416 256s32 12.76 32 31.9-12.8 31.9-32 31.9z" />
                        </svg>
                      ) : routeInfo.total.mode === "TRANSIT" ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 sm:h-3.5 sm:w-3.5 mr-1 inline-block"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M12 2c-4.42 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-1.12 1.5-2.5 1.5zm1.5-6h-5V6h5v5z" />
                        </svg>
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 sm:h-3.5 sm:w-3.5 mr-1 inline-block"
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
              {/* Show all locations or just the current day based on toggle */}
              {showAllLocations
                ? 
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
                            {/* Same route info */}
                          </div>
                        )}
                      </li>
                    ));
                  })()
                : locations.map((location, idx) => (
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
