const env = require("../../shared/env");
const { fetchWithRetry } = require("../../shared/httpClient");
const { sharedCache } = require("../../shared/cache");
const { recordCacheHit } = require("../../shared/observability");
const { geocodeLocation } = require("../maps/service");

function parseTime(timeContext) {
  if (!timeContext) return new Date();
  if (timeContext instanceof Date) return timeContext;

  const str = String(timeContext).replace(" at ", " ").trim();
  // Match DD/MM/YYYY with optional HH:MM AM/PM before Date() so day/month aren't swapped
  const ddmmyyyy = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?)?$/i);
  if (ddmmyyyy) {
    const [, day, month, year, rawHour = "12", rawMin = "0", ampm] = ddmmyyyy;
    let hour = Number(rawHour);
    if (ampm) {
      const upper = ampm.toUpperCase();
      if (upper === "PM" && hour < 12) hour += 12;
      if (upper === "AM" && hour === 12) hour = 0;
    }
    return new Date(Number(year), Number(month) - 1, Number(day), hour, Number(rawMin), 0);
  }

  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function formatWeatherData(data) {
  const weather = data.weather?.[0] || {};
  const main = data.main || {};
  return {
    temperature: Math.round(main.temp ?? 0),
    feelsLike: Math.round(main.feels_like ?? main.temp ?? 0),
    description: weather.description || "clear sky",
    condition: weather.main || "Clear",
    icon: weather.icon || "01d",
    humidity: main.humidity ?? 0,
    windSpeed: data.wind?.speed ?? 0,
    locationName: data.name || "",
  };
}

async function resolveCoordinates(location, lat, lon) {
  if (lat !== undefined && lon !== undefined && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lon))) {
    return { lat: Number(lat), lon: Number(lon), source: "direct" };
  }

  if (typeof location === "object" && location !== null) {
    if (location.coordinates?.lat && location.coordinates?.lng) {
      return { lat: location.coordinates.lat, lon: location.coordinates.lng, source: "map-coordinates" };
    }
    if (location.lat && location.lng) {
      return { lat: location.lat, lon: location.lng, source: "direct" };
    }
    if (location.location?.lat && location.location?.lng) {
      return { lat: location.location.lat, lon: location.location.lng, source: "map-location" };
    }
  }

  // Decoupled geocoding: delegate to Maps Service first, fallback to OpenWeather Geo API
  try {
    return await geocodeLocation(location);
  } catch (mapsErr) {
    const apiKey = env.openWeatherApiKey;
    const query = typeof location === "object" ? location.name || location.address : location;
    if (!apiKey || !query) throw mapsErr;

    const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=1&appid=${encodeURIComponent(apiKey)}`;
    const geoData = await fetchWithRetry("openweather", geoUrl);
    if (!Array.isArray(geoData) || geoData.length === 0) {
      throw new Error("Location not found");
    }
    return { lat: geoData[0].lat, lon: geoData[0].lon, source: "openweather-geo-fallback" };
  }
}

async function getWeatherForecast({ location, lat, lon, timeContext }) {
  const apiKey = env.openWeatherApiKey;
  if (!apiKey) {
    return { error: true, message: "OpenWeather API key is not configured", icon: "11d" };
  }

  const coords = await resolveCoordinates(location, lat, lon);
  const timeDate = parseTime(timeContext);
  const now = new Date();
  const diffHours = (timeDate - now) / (1000 * 60 * 60);
  const diffDays = Math.round(diffHours / 24);

  const cacheKey = `weather:${coords.lat.toFixed(2)},${coords.lon.toFixed(2)}:${timeDate.toISOString().slice(0, 13)}`;
  const cached = sharedCache.get(cacheKey);
  if (cached) {
    recordCacheHit("openweather");
    return cached;
  }

  let result;

  if (timeDate < now && Math.abs(diffHours) > 1) {
    const targetTs = Math.floor(timeDate.getTime() / 1000);
    try {
      const historyUrl = `https://history.openweathermap.org/data/2.5/history/city?lat=${coords.lat}&lon=${coords.lon}&type=hour&start=${targetTs - 1800}&end=${targetTs + 1800}&units=metric&appid=${apiKey}`;
      const histData = await fetchWithRetry("openweather", historyUrl, {}, { retries: 1 });
      if (histData.list?.length > 0) {
        const closest = histData.list.reduce((best, cur) =>
          Math.abs(cur.dt - targetTs) < Math.abs(best.dt - targetTs) ? cur : best
        );
        result = {
          ...formatWeatherData(closest),
          historical: true,
          note: `Historical data from ${new Date(closest.dt * 1000).toLocaleString()}`,
        };
      }
    } catch {
      // Fallback to current weather if historical endpoint is unavailable on plan
    }
  }

  if (!result && diffHours > 1 && diffDays <= 5) {
    try {
      const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${coords.lat}&lon=${coords.lon}&units=metric&appid=${apiKey}`;
      const forecastData = await fetchWithRetry("openweather", forecastUrl);
      if (forecastData.list?.length > 0) {
        const targetTs = timeDate.getTime() / 1000;
        const closest = forecastData.list.reduce((best, cur) =>
          Math.abs(cur.dt - targetTs) < Math.abs(best.dt - targetTs) ? cur : best
        );
        result = formatWeatherData(closest);
      }
    } catch {
      // Fallback to current weather
    }
  }

  if (!result) {
    const currentUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${coords.lat}&lon=${coords.lon}&units=metric&appid=${apiKey}`;
    const currentData = await fetchWithRetry("openweather", currentUrl);
    result = formatWeatherData(currentData);
    if (diffDays > 5) {
      result.note = "Based on current weather data (forecast unavailable beyond 5 days)";
    }
  }

  sharedCache.set(cacheKey, result, 10 * 60 * 1000);
  return result;
}

module.exports = {
  getWeatherForecast,
  parseTime,
};
