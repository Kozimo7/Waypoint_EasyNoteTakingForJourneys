import React, { useRef, useEffect } from "react";
import { GoogleMap, useJsApiLoader, Marker } from "@react-google-maps/api";
import { MdLocationOn } from "react-icons/md";

// Helper functions for location detection and map interactions
const MapHelper = {
  // Load Google Maps with Places library
  useGoogleMapsLoader: () => {
    return useJsApiLoader({
      id: "google-map-script",
      googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API,
      libraries: ["places"],
    });
  },

  // Initialize services when maps are loaded
  useMapServices: (isLoaded) => {
    const autocompleteService = useRef(null);
    const placesService = useRef(null);

    useEffect(() => {
      if (isLoaded && window.google) {
        autocompleteService.current =
          new window.google.maps.places.AutocompleteService();
        placesService.current = new window.google.maps.places.PlacesService(
          document.createElement("div")
        );
      }
    }, [isLoaded]);

    return { autocompleteService, placesService };
  },

  // Get location suggestions from Google Places API
  getLocationSuggestions: async (searchTerm, autocompleteService) => {
    if (!searchTerm || searchTerm.length < 2 || !autocompleteService.current) {
      return [];
    }

    return new Promise((resolve) => {
      autocompleteService.current.getPlacePredictions(
        { input: searchTerm, types: ["geocode"] },
        (predictions, status) => {
          if (
            status === window.google.maps.places.PlacesServiceStatus.OK &&
            predictions
          ) {
            resolve(
              predictions.map((prediction) => ({
                description: prediction.description,
                placeId: prediction.place_id,
              }))
            );
          } else {
            resolve([]);
          }
        }
      );
    });
  },

  // Detect locations in text using @ symbol
  detectLocations: (text) => {
    // Enhanced regex to handle more complex location names with apostrophes, dashes, and multiple words
    const locationRegex =
      /@([A-Za-z][a-zA-Z0-9\s.,'\-()&]+?)(?=\s|$|,|\.|;|\n)/g;

    const matches = [];
    let match;

    while ((match = locationRegex.exec(text)) !== null) {
      const location = match[1].trim();

      // Only add if the location isn't empty after trimming
      if (location) {
        matches.push({
          name: location,
          start: match.index, // Start at the @ symbol
          end: match.index + match[0].length, // End at the space or other terminating character
          type: "tagged",
        });
      }
    }

    return matches;
  },

  // Get coordinates for a location name
  geocodeLocation: async (locationName, geocodingCache, setGeocodingCache) => {
    // Check cache first
    if (geocodingCache[locationName]) {
      return geocodingCache[locationName];
    }

    try {
      const apiKey =
        import.meta.env.VITE_GOOGLE_MAPS_API || process.env.GOOGLE_MAPS_API;
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
          locationName
        )}&key=${apiKey}`
      );

      if (!response.ok) {
        throw new Error("Geocoding API call failed");
      }

      const data = await response.json();

      if (data.results && data.results.length > 0) {
        const coordinates = {
          lat: data.results[0].geometry.location.lat,
          lng: data.results[0].geometry.location.lng,
        };

        // Update cache
        setGeocodingCache((prev) => ({
          ...prev,
          [locationName]: coordinates,
        }));

        return coordinates;
      }

      return null;
    } catch (error) {
      console.error("Geocoding error:", error);
      return null;
    }
  },

  // Process all detected locations to get their coordinates
  processDetectedLocations: async (
    locations,
    geocodingCache,
    setGeocodingCache
  ) => {
    const processedLocations = [];

    for (const location of locations) {
      const coordinates = await MapHelper.geocodeLocation(
        location.name,
        geocodingCache,
        setGeocodingCache
      );
      
      if (coordinates) {
        processedLocations.push({
          ...location,
          coordinates,
        });
      } else {
        // Keep locations without coordinates too
        processedLocations.push(location);
      }
    }

    return processedLocations;
  },

  // Utility function for debouncing
  debounce: (func, wait) => {
    let timeout;
    return (...args) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => func(...args), wait);
    };
  },

  // Helper to get cursor coordinates in textarea
  getCaretCoordinates: (element, position) => {
    const div = document.createElement("div");
    const style = getComputedStyle(element);

    div.style.position = "absolute";
    div.style.top = "0";
    div.style.left = "0";
    div.style.visibility = "hidden";
    div.style.pointerEvents = "none";
    div.style.whiteSpace = "pre-wrap";
    div.style.height = "auto";
    div.style.width = element.clientWidth + "px";
    div.style.padding = style.padding;
    div.style.border = style.border;
    div.style.fontFamily = style.fontFamily;
    div.style.fontSize = style.fontSize;
    div.style.lineHeight = style.lineHeight;

    // Add text content up to cursor
    div.textContent = element.value.substring(0, position);

    // Add a span to mark cursor position
    const span = document.createElement("span");
    span.textContent = ".";
    div.appendChild(span);

    document.body.appendChild(div);

    // Get position relative to textarea
    const { top, left } = span.getBoundingClientRect();
    const textareaRect = element.getBoundingClientRect();

    document.body.removeChild(div);

    return {
      top: top - textareaRect.top,
      left: left - textareaRect.left,
    };
  },

  // React component for rendering the Google Map with markers
MapView: ({ 
    isLoaded, 
    mapCenter, 
    mapZoom, 
    locations 
  }) => {
    return (
      <div className="h-full">
        {isLoaded ? (
          <GoogleMap
            mapContainerStyle={{ width: "100%", height: "100%" }}
            center={mapCenter}
            zoom={mapZoom}
            options={{
              mapTypeControl: true,
              streetViewControl: true,
              fullscreenControl: true,
            }}
          >
            {locations
              .filter((loc) => loc.coordinates)
              .map((location, idx) => (
                <Marker
                  key={idx}
                  position={location.coordinates}
                  title={location.fullName || location.name} // Use full name for tooltip if available
                  animation={
                    location.isActive &&
                    window.google?.maps.Animation.BOUNCE
                  }
                  icon={{
                    url: "http://maps.google.com/mapfiles/ms/icons/blue-dot.png",
                    // Make active marker slightly larger
                    scaledSize: location.isActive
                      ? new window.google.maps.Size(42, 42)
                      : undefined,
                  }}
                />
              ))}
          </GoogleMap>
        ) : (
          <div className="flex items-center justify-center h-full text-slate-400 dark:text-slate-500">
            <p>Loading map...</p>
          </div>
        )}
      </div>
    );
  },

  // Component for location suggestions dropdown
  SuggestionsDropdown: ({ 
    visible, 
    suggestions, 
    textareaRef, 
    position, 
    onSelect 
  }) => {
    if (!visible || !suggestions.length) return null;
    
    // Improved click handling
    const handleSuggestionClick = (suggestion, e) => {
      e.preventDefault(); // Prevent default to avoid losing focus
      e.stopPropagation(); // Stop propagation to avoid closing dropdown
      onSelect(suggestion);
    };
    
    return (
      <div
        className="autocomplete-dropdown absolute z-[9999] bg-white dark:bg-slate-800 shadow-lg rounded border border-slate-200 dark:border-slate-700 max-h-48 overflow-y-auto"
        style={{
          top: `${position.top}px`,
          left: `${position.left}px`,
          width: "280px",
        }}
      >
        {suggestions.map((suggestion, index) => (
          <div
            key={index}
            className="px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer text-sm text-slate-800 dark:text-slate-200"
            onMouseDown={(e) => handleSuggestionClick(suggestion, e)}
          >
            <div className="flex items-center">
              <MdLocationOn className="text-blue-500 mr-2" />
              <span>{suggestion.description}</span>
            </div>
          </div>
        ))}
      </div>
    );
  }
};

export default MapHelper;