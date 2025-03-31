import React, { useState, useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from "react";
import {
  GoogleMap,
  useJsApiLoader,
  Marker,
  InfoWindow,
  DirectionsRenderer,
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

export const MapView = forwardRef(({ content, onLocationClick, onRouteChange }, ref) => {
  const [locations, setLocations] = useState([]);
  const [selectedMarker, setSelectedMarker] = useState(null);
  const mapRef = useRef(null);
  const markersRef = useRef({});
  const [mapReady, setMapReady] = useState(false);
  const [routeData, setRouteData] = useState(null);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
  const [routeInfo, setRouteInfo] = useState(null);

  // Expose methods to parent components
  useImperativeHandle(ref, () => ({
    // Method to highlight a location on the map
    highlightLocation: (location) => {
      // Find the matching marker
      const foundLocation = locations.find(loc => 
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
    }
  }));

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API,
    libraries,
  });

  // Extract and geocode locations from content
  useEffect(() => {
    if (!isLoaded || !mapReady || !content) return;

    const mentionedLocations = extractLocationMentions(content);

    if (mentionedLocations.length > 0) {
      const placesService = new window.google.maps.places.PlacesService(
        mapRef.current
      );

      // Geocode all mentioned locations
      const promises = mentionedLocations.map((loc) => {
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
                name: result.name,
                photo: result.photos?.[0]?.getUrl({
                  maxWidth: 200,
                  maxHeight: 200,
                }),
                address: result.formatted_address,
              });
            } else {
              resolve(loc); // Keep original without coordinates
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

  // Calculate route between locations
  const calculateRouteForLocations = async () => {
    if (locations.length < 2) {
      alert("You need at least two locations to create a route");
      return;
    }

    setIsCalculatingRoute(true);

    try {
      // For multiple locations, we'll create a route that visits them in order
      const origin = locations[0].location;
      const destination = locations[locations.length - 1].location;
      
      // Create waypoints for locations in between (if any)
      const waypoints = locations.slice(1, -1).map(loc => ({
        location: loc.location,
        stopover: true
      }));
      
      const directionsService = new window.google.maps.DirectionsService();
      
      const result = await directionsService.route({
        origin,
        destination,
        waypoints,
        travelMode: window.google.maps.TravelMode.DRIVING,
        optimizeWaypoints: false, // Keep the order as mentioned in the note
      });
      
      if (result.status === "OK") {
        // Store route for rendering
        setRouteData(result);
        
        // Extract route information (distance, duration)
        const route = result.routes[0];
        let totalDistance = 0;
        let totalDuration = 0;
        
        route.legs.forEach((leg) => {
          totalDistance += leg.distance.value;
          totalDuration += leg.duration.value;
        });
        
        // Create location pairings and individual leg info
        const routeLegs = route.legs.map((leg, idx) => {
          const startLoc = idx === 0 ? locations[0] : locations[idx];
          const endLoc = locations[idx + 1];
          
          return {
            from: startLoc.name || startLoc.locationName,
            to: endLoc.name || endLoc.locationName,
            distance: leg.distance.text,
            duration: leg.duration.text,
          };
        });
        
        // Format total distance and duration
        const formattedTotalDistance = (totalDistance / 1000).toFixed(1) + " km";
        const formattedTotalDuration = formatDuration(totalDuration);
        
        const routeInfoData = {
          legs: routeLegs,
          total: {
            distance: formattedTotalDistance,
            duration: formattedTotalDuration
          }
        };
        
        setRouteInfo(routeInfoData);
        
        // Fit map to show the entire route
        if (mapRef.current && route.bounds) {
          mapRef.current.fitBounds(route.bounds);
        }
        
        // Add a small delay before notifying parent to ensure state is updated
        setTimeout(() => {
          if (onRouteChange) {
            onRouteChange(true);
          }
        }, 50);
      }
    } catch (error) {
      console.error("Error calculating route:", error);
      alert("Could not calculate route between these locations");
    } finally {
      setIsCalculatingRoute(false);
    }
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
  const fitMapBounds = useCallback((locationsToFit) => {
    if (!mapRef.current) return;

    const bounds = new window.google.maps.LatLngBounds();
    locationsToFit.forEach((location) => {
      if (location.location) {
        bounds.extend(location.location);
      }
    });

    mapRef.current.fitBounds(bounds);

    // Don't zoom in too far on small areas
    const listener = window.google.maps.event.addListener(
      mapRef.current,
      "idle",
      () => {
        if (mapRef.current.getZoom() > 15) {
          mapRef.current.setZoom(15);
        }
        window.google.maps.event.removeListener(listener);
      }
    );
  }, []);

  const onMapLoad = useCallback((map) => {
    mapRef.current = map;
    setMapReady(true);
  }, []);

  // Add animation to markers
  const handleMarkerClick = (location) => {
    setSelectedMarker(location);

    // Bounce animation
    if (markersRef.current[location.placeId]) {
      const marker = markersRef.current[location.placeId];
      marker.setAnimation(window.google.maps.Animation.BOUNCE);
      setTimeout(() => {
        marker.setAnimation(null);
      }, 1500);
    }
  };

  // Clear the current route
  const clearRoute = () => {
    setRouteData(null);
    setRouteInfo(null);
    
    // Reset the map view to show all markers
    if (locations.length > 0) {
      fitMapBounds(locations);
    }
    
    // Add a small delay before notifying parent
    setTimeout(() => {
      if (onRouteChange) {
        onRouteChange(false);
      }
    }, 50);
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
          <p className="text-slate-500 dark:text-slate-400">Loading maps...</p>
        </div>
      </div>
    );

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 min-h-0">
        <GoogleMap
          mapContainerStyle={mapContainerStyle}
          center={defaultCenter}
          zoom={10}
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
          {locations.map((location, idx) => (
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
                color: "#00008B",
                fontWeight: "bold",
              }}
              icon={{
                path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
                fillColor: "#3B82F6",
                fillOpacity: 1,
                strokeWeight: 2,
                strokeColor: "#00008B",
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
                      src={selectedMarker.photo}
                      alt={selectedMarker.name || selectedMarker.locationName}
                      className="w-full h-full object-cover"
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

          {/* Render the route if available */}
          {routeData && (
            <DirectionsRenderer
              directions={routeData}
              options={{
                polylineOptions: {
                  strokeColor: "#22c55e", // Green color for route
                  strokeWeight: 5,
                },
                suppressMarkers: true, // We already have our own markers
              }}
            />
          )}
        </GoogleMap>
      </div>

      {/* Location list below map for quick access */}
      {locations.length > 0 ? (
        <div className="mt-4 bg-white dark:bg-slate-700 rounded-lg overflow-hidden shadow">
          <div className="p-3 bg-slate-50 dark:bg-slate-600 border-b dark:border-slate-500 flex justify-between items-center">
            <h3 className="font-medium text-sm dark:text-white">
              Mentioned Locations ({locations.length})
            </h3>

            {locations.length <= 1 && (
              <h3 className="font-small text-sm dark:text-white text-slate-400">
                Add more locations to create a route
              </h3>
            )}

            {locations.length >= 2 && (
              <div className="flex items-center gap-2">
                {routeData ? (
                  <button
                    onClick={clearRoute}
                    className="text-xs px-2 py-1 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded hover:bg-slate-300 dark:hover:bg-slate-600"
                  >
                    Clear Route
                  </button>
                ) : (
                  <button
                    onClick={calculateRouteForLocations}
                    disabled={isCalculatingRoute}
                    className="flex items-center gap-1 text-xs px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded hover:bg-green-200 dark:hover:bg-green-800/40 disabled:opacity-50"
                  >
                    <MdDirections className="text-sm" />
                    {isCalculatingRoute ? "Calculating..." : "Create Route"}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Route summary section */}
          {routeInfo && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 border-b dark:border-slate-700">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="text-sm font-medium text-green-700 dark:text-green-400">
                    Route: {locations[0].name || locations[0].locationName} →{" "}
                    {locations[locations.length - 1].name ||
                      locations[locations.length - 1].locationName}
                  </h4>
                  <p className="text-xs text-green-600 dark:text-green-500 mt-1">
                    Total: {routeInfo.total.distance} (
                    {routeInfo.total.duration})
                  </p>
                </div>
              </div>
            </div>
          )}

          <ul className="divide-y divide-slate-100 dark:divide-slate-600 max-h-52 overflow-y-auto">
            {locations.map((location, idx) => (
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
                {routeInfo && idx < locations.length - 1 && (
                  <div className="text-right ml-2">
                    <div className="text-xs text-green-600 dark:text-green-500">
                      {routeInfo.legs[idx].distance}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {routeInfo.legs[idx].duration}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : content ? (
        <div className="mt-4 bg-white dark:bg-slate-700 rounded-lg p-4 text-center text-slate-500 dark:text-slate-400">
          No locations mentioned in your note. Type @ to add locations.
        </div>
      ) : null}
    </div>
  );
});

export default MapView;