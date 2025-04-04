import axios from "axios";

const API_KEY = import.meta.env.VITE_OPEN_WEATHER_API;

// Update the getWeatherForecast function to handle enhanced location data
export const getWeatherForecast = async (location, timeContext) => {
  try {
    // Step 1: Get coordinates for the location
    console.log(
      `Fetching weather for location: ${typeof location === 'object' ? location.name : location}, time: ${timeContext}`
    );

    // Handle potential bad location names
    if (!location) {
      console.error("Invalid location");
      throw new Error("Invalid location name");
    }

    let coordinates;

    // Check for all possible coordinate formats comprehensively
    if (typeof location === 'object') {
      
      // Option 1: Use coordinates object
      if (location.coordinates && location.coordinates.lat && location.coordinates.lng) {
        coordinates = {
          lat: location.coordinates.lat,
          lon: location.coordinates.lng,
          source: "map-coordinates"
        };
      }
      // Option 2: Use direct lat/lng properties
      else if (location.lat && location.lng) {
        coordinates = {
          lat: location.lat,
          lon: location.lng,
          source: "direct"
        };
      }
      // Option 3: Use location object (backward compatibility)
      else if (location.location && location.location.lat && location.location.lng) {
        coordinates = {
          lat: location.location.lat,
          lon: location.location.lng,
          source: "map-location"
        };
      }
      // Option 4: Try address-based geocoding
      else if (location.address || location.formattedAddress) {
        const addressToUse = location.address || location.formattedAddress;
        coordinates = await getCoordinates(addressToUse);
      }
      // Option 5: Fall back to name-based geocoding
      else {
        const searchLocation = preprocessLocation(location.name);
        coordinates = await getCoordinates(searchLocation);
      }
    }
    // If location is just a string, geocode it directly
    else {
      coordinates = await getCoordinates(preprocessLocation(location));
    }

    // Step 2: Parse the time to decide which API to use
    const timeDate = parseTime(timeContext);
    const now = new Date();

    // Calculate both day difference and total hour difference for more precise comparison
    const diffDays = Math.round((timeDate - now) / (1000 * 60 * 60 * 24));
    const diffHours = (timeDate - now) / (1000 * 60 * 60);

    console.log("Time difference in days:", diffDays);
    console.log("Time difference in hours:", diffHours);

    // Check if the requested time is in the past
    const isInPast = timeDate < now;
    console.log("Is requested time in the past?", isInPast);

    // For historical data (past dates or today's past times)
    if (isInPast) {
      // Format the requested time for better logging
      const requestedTimeFormatted = timeDate.toLocaleString();
      console.log(`Using historical weather API for ${requestedTimeFormatted} (${diffHours.toFixed(2)} hours ago)`);
      
      // Calculate start and end timestamps (30 minutes before and after the target time)
      const targetTimestamp = Math.floor(timeDate.getTime() / 1000);
      const startTimestamp = targetTimestamp - 1800; // 30 minutes before
      const endTimestamp = targetTimestamp + 1800;   // 30 minutes after
      
      try {
        const historyResponse = await axios.get(
          `https://history.openweathermap.org/data/2.5/history/city?lat=${coordinates.lat}&lon=${coordinates.lon}&type=hour&start=${startTimestamp}&end=${endTimestamp}&units=metric&appid=${API_KEY}`
        );
        
        if (historyResponse.data.list && historyResponse.data.list.length > 0) {
          // Find the closest historical data point to our target time
          let closestHistorical = historyResponse.data.list[0];
          let minDiff = Math.abs(closestHistorical.dt - targetTimestamp);
          
          for (const dataPoint of historyResponse.data.list) {
            const diff = Math.abs(dataPoint.dt - targetTimestamp);
            if (diff < minDiff) {
              minDiff = diff;
              closestHistorical = dataPoint;
            }
          }
          
          return {
            ...formatWeatherData(closestHistorical),
            historical: true,
            note: `Historical data from ${new Date(closestHistorical.dt * 1000).toLocaleString()}`
          };
        }
        
        // Fall back to current weather with a note
      } catch (error) {
        // Handle historical API errors
        console.error("Error fetching historical weather data:", error);
      }
    }

    // For current time (within +/- 1 hour window)
    if (Math.abs(diffHours) <= 1) {
      console.log(`Using current weather API for near-current time (${diffHours.toFixed(2)} hours difference)`);
      const weatherResponse = await axios.get(
        `https://api.openweathermap.org/data/2.5/weather?lat=${coordinates.lat}&lon=${coordinates.lon}&units=metric&appid=${API_KEY}`
      );
      return formatWeatherData(weatherResponse.data);
    }

    // For short-term forecasts (0-4 days ahead), use hourly forecast API
    if (diffHours > 1 && diffDays <= 4) {
      console.log(`Using hourly forecast API for ${timeContext} (${diffHours.toFixed(2)} hours ahead)`);
      
      try {
        const hourlyResponse = await axios.get(
          `https://pro.openweathermap.org/data/2.5/forecast/hourly?lat=${coordinates.lat}&lon=${coordinates.lon}&units=metric&appid=${API_KEY}`
        );
        
        // Find the closest hourly forecast to our target time
        const targetTimestamp = timeDate.getTime() / 1000;
        let closestForecast = null;
        let minDiff = Infinity;
        
        for (const forecast of hourlyResponse.data.list) {
          const diff = Math.abs(forecast.dt - targetTimestamp);
          
          if (diff < minDiff) {
            minDiff = diff;
            closestForecast = forecast;
          }
        }
        
        if (closestForecast) {
          const hoursDifference = Math.abs(Math.round((closestForecast.dt * 1000 - timeDate.getTime()) / (1000 * 60 * 60)));
          console.log(`Found closest hourly forecast at ${new Date(closestForecast.dt * 1000).toLocaleString()}`);
          console.log(`This is ${hoursDifference} hours from the requested time ${timeDate.toLocaleString()}`);
          
          // If the closest forecast is more than 1 hour away from requested time, add a note
          if (hoursDifference > 1) {
            return {
              ...formatWeatherData(closestForecast),
              note: `Hourly forecast ${hoursDifference} hours ${closestForecast.dt * 1000 > timeDate.getTime() ? 'after' : 'before'} requested time`
            };
          }
          
          return formatWeatherData(closestForecast);
        }
        
        // If hourly API fails, fall back to 5-day forecast
      } catch (error) {
        console.error("Error fetching hourly forecast (might require paid subscription):", error);
      }
    }
    
    // For medium-term forecasts (0-5 days), use the standard 5-day forecast API
    if (diffDays == 5) {
      console.log(`Using 5-day forecast API for ${timeContext}`);
      const forecastResponse = await axios.get(
        `https://api.openweathermap.org/data/2.5/forecast?lat=${coordinates.lat}&lon=${coordinates.lon}&units=metric&appid=${API_KEY}`
      );

      // Find the closest time slot to our target time
      const targetTimestamp = timeDate.getTime() / 1000;
      let closestForecast = null;
      let minDiff = Infinity;


      for (const forecast of forecastResponse.data.list) {
        const diff = Math.abs(forecast.dt - targetTimestamp);
        
        if (diff < minDiff) {
          minDiff = diff;
          closestForecast = forecast;
        }
      }

      if (closestForecast) {
        const hoursDifference = Math.abs(Math.round((closestForecast.dt * 1000 - timeDate.getTime()) / (1000 * 60 * 60)));
        console.log(`Found closest forecast at ${new Date(closestForecast.dt * 1000).toLocaleString()}`);
        console.log(`This is ${hoursDifference} hours from the requested time ${timeDate.toLocaleString()}`);
        
        // If the closest forecast is more than 3 hours away from requested time, add a note
        if (hoursDifference > 3) {
          return {
            ...formatWeatherData(closestForecast),
            note: `Forecast ${hoursDifference} hours ${closestForecast.dt * 1000 > timeDate.getTime() ? 'after' : 'before'} requested time`
          };
        }
        
        return formatWeatherData(closestForecast);
      }
    }
    
    // For all other cases, use current weather as a fallback
    console.log(`Using current weather data for ${timeContext}`);
    const weatherResponse = await axios.get(
      `https://api.openweathermap.org/data/2.5/weather?lat=${coordinates.lat}&lon=${coordinates.lon}&units=metric&appid=${API_KEY}`
    );

    if (diffDays > 5) {
      return {
        ...formatWeatherData(weatherResponse.data),
        note: "Based on current weather data (forecast unavailable for dates beyond 5 days)",
      };
    }

    return formatWeatherData(weatherResponse.data);
  } catch (error) {
    console.error("Weather forecast error:", error);

    // More specific error messages
    if (error.response && error.response.status === 401) {
      return {
        error: true,
        message: "API key invalid or expired",
        icon: "11d", // Thunderstorm icon for API errors
      };
    } else if (error.response && error.response.status === 429) {
      return {
        error: true,
        message: "API rate limit exceeded",
        icon: "11d",
      };
    } else if (error.message === "Location not found") {
      return {
        error: true,
        message: "Location not found",
        icon: "50d", // Mist icon for location issues
      };
    }

    return {
      error: true,
      message: error.message || "Failed to fetch weather data",
      icon: "50d",
    };
  }
};

// Function to clean up location names
function preprocessLocation(location) {
  // Remove parentheses and their contents
  let cleaned = location.replace(/\([^)]*\)/g, "").trim();
  
  // Remove special characters that might cause issues with the API
  cleaned = cleaned.replace(/[^\w\s,.'-]/g, " ").trim();
  
  return cleaned;
}

// Multi-stage geocoding with fallbacks
async function getCoordinates(location) {
  try {
    // First attempt: direct geocoding with the full location
    try {
      const response = await axios.get(
        `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
          location
        )}&limit=5&appid=${API_KEY}`,
        { timeout: 10000 }
      );
      
      if (response.data && response.data.length > 0) {
        return {
          lat: response.data[0].lat,
          lon: response.data[0].lon,
          source: "direct"
        };
      }
    } catch (error) {
      console.error("First geocoding attempt failed:", error.message);
    }
    
    // Second attempt: try with just the first word (often the city name)
    if (location.includes(" ")) {
      try {
        const simplifiedLocation = location.split(/[ ,]/)[0];
        
        const response = await axios.get(
          `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
            simplifiedLocation
          )}&limit=5&appid=${API_KEY}`,
          { timeout: 10000 }
        );
        
        if (response.data && response.data.length > 0) {
          return {
            lat: response.data[0].lat,
            lon: response.data[0].lon,
            source: "simplified"
          };
        }
      } catch (error) {
        console.error("Second geocoding attempt failed:", error.message);
      }
    }
    
    // Third attempt: try with just the last word (might be a country or region)
    if (location.includes(" ")) {
      try {
        const parts = location.split(/[ ,]/);
        const lastPart = parts[parts.length - 1].trim();
        
        if (lastPart.length > 1) {
          const response = await axios.get(
            `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
              lastPart
            )}&limit=5&appid=${API_KEY}`,
            { timeout: 10000 }
          );
          
          if (response.data && response.data.length > 0) {
            return {
              lat: response.data[0].lat,
              lon: response.data[0].lon,
              source: "lastPart"
            };
          }
        }
      } catch (error) {
        console.error("Third geocoding attempt failed:", error.message);
      }
    }
    
    // If all attempts failed, throw an error
    throw new Error("Location not found");
  } catch (error) {
    console.error("All geocoding attempts failed:", error.message);
    throw new Error("Could not geocode location");
  }
}

// Helper to parse time strings with improved pattern recognition
function parseTime(timeString) {
  if (!timeString) return new Date();

  try {
    // Initialize date to today
    let date = new Date();
    date.setSeconds(0, 0); // Reset seconds and milliseconds
    
    // Pattern 1: European DD/MM/YYYY
    const europeanDateMatch = timeString.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (europeanDateMatch) {
      console.log("Found European date format (DD/MM/YYYY)");
      const [, day, month, year] = europeanDateMatch;
      date = new Date(year, month - 1, parseInt(day));
    }
    
    // Look for time patterns
    let timeFound = false;
    
    // Pattern 1: 12-hour format (e.g., "9:00 AM", "3 PM")
    const twelveHourMatch = timeString.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
    if (twelveHourMatch) {
      console.log("Found 12-hour time format");
      let [, hours, minutes, period] = twelveHourMatch;
      hours = parseInt(hours);
      minutes = minutes ? parseInt(minutes) : 0;
      period = period.toUpperCase();
      
      if (period === "PM" && hours < 12) hours += 12;
      if (period === "AM" && hours === 12) hours = 0;
      
      date.setHours(hours, minutes);
      timeFound = true;
      console.log(`Time set to: ${hours}:${minutes} (${period})`);
    }
    
    // If no time found, default to noon
    if (!timeFound) {
      date.setHours(12, 0);
      console.log("No specific time found, defaulting to noon (12:00)");
    }

    return date;
  } catch (error) {
    console.error("Error parsing time:", error);
    return new Date(); 
  }
}

// Update the formatWeatherData function to handle both forecast and historical data

function formatWeatherData(data) {
  try {
    console.log("Raw weather data for formatting:", data);
    
    // Determine if this is historical data (structure is different)
    const isHistorical = data.dt && !data.pop && (data.rain || data.main);
    
    // Extract precipitation data from the appropriate source
    let precipitation = 0;
    
    if (data.pop !== undefined) {
      // Forecast data - pop is probability of precipitation (0-1)
      precipitation = Math.round(data.pop * 100);
      console.log("Forecast precipitation probability:", precipitation + "%");
    } else if (data.rain) {
      // Historical data or current weather with rain
      const rainAmount = data.rain['1h'] || data.rain['3h'] || 0;
      // For historical data, convert mm of rain to a percentage value for UI consistency
      precipitation = rainAmount > 0 ? Math.min(100, Math.round(rainAmount * 25)) : 0;
      console.log("Rain amount:", rainAmount + "mm converted to " + precipitation + "% for UI");
    }
    
    const formattedData = {
      type: isHistorical ? "historical" : "forecast",
      temp: Math.round(data.main.temp),
      feels_like: Math.round(data.main.feels_like),
      humidity: data.main.humidity,
      description: data.weather[0].description,
      icon: data.weather[0].icon,
      wind: Math.round(data.wind?.speed || 0),
      precipitation: precipitation, // Always return a number (0-100)
      date: new Date(data.dt * 1000),
    };
    
    console.log("Formatted weather data:", formattedData);
    return formattedData;
  } catch (error) {
    console.error("Error formatting weather data:", error);
    return {
      error: true,
      message: "Error processing weather data",
      icon: "50d",
    };
  }
}
