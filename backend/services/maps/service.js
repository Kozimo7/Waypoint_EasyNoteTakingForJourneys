const env = require("../../shared/env");
const { fetchWithRetry } = require("../../shared/httpClient");
const { sharedCache } = require("../../shared/cache");
const { recordCacheHit } = require("../../shared/observability");

const MAPS_BASE = "https://maps.googleapis.com/maps/api";

function preprocessLocation(location) {
  if (!location || typeof location !== "string") return "";
  return location
    .replace(/\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function geocodeLocation(locationInput) {
  const query = preprocessLocation(
    typeof locationInput === "object"
      ? locationInput.address || locationInput.formattedAddress || locationInput.name
      : locationInput
  );
  if (!query) {
    throw new Error("Location query is required");
  }

  const cacheKey = `geocode:${query.toLowerCase()}`;
  const cached = sharedCache.get(cacheKey);
  if (cached) {
    recordCacheHit("google-maps");
    return cached;
  }

  const apiKey = env.googleMapsApiKey;
  if (!apiKey) {
    throw new Error("Google Maps API key is not configured");
  }

  const url = `${MAPS_BASE}/geocode/json?address=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`;
  const data = await fetchWithRetry("google-maps", url);

  if (data.status !== "OK" || !data.results || data.results.length === 0) {
    throw new Error(`Location not found: ${query}`);
  }

  const first = data.results[0];
  const result = {
    lat: first.geometry.location.lat,
    lon: first.geometry.location.lng,
    formattedAddress: first.formatted_address,
    placeId: first.place_id,
    source: "google-maps-geocode",
  };

  sharedCache.set(cacheKey, result, 24 * 60 * 60 * 1000);
  return result;
}

async function autocompletePlaces(input) {
  if (!input || !input.trim()) return [];
  const apiKey = env.googleMapsApiKey;
  if (!apiKey) throw new Error("Google Maps API key is not configured");

  const cacheKey = `places-ac:${input.trim().toLowerCase()}`;
  const cached = sharedCache.get(cacheKey);
  if (cached) {
    recordCacheHit("google-maps");
    return cached;
  }

  const url = `${MAPS_BASE}/place/autocomplete/json?input=${encodeURIComponent(input)}&key=${encodeURIComponent(apiKey)}`;
  const data = await fetchWithRetry("google-maps", url);

  const predictions = (data.predictions || []).map((p) => ({
    description: p.description,
    placeId: p.place_id,
    mainText: p.structured_formatting?.main_text || p.description,
    secondaryText: p.structured_formatting?.secondary_text || "",
  }));

  sharedCache.set(cacheKey, predictions, 15 * 60 * 1000);
  return predictions;
}

async function getPlaceDetails(placeId) {
  if (!placeId) throw new Error("placeId is required");
  const apiKey = env.googleMapsApiKey;
  if (!apiKey) throw new Error("Google Maps API key is not configured");

  const cacheKey = `place-details:${placeId}`;
  const cached = sharedCache.get(cacheKey);
  if (cached) {
    recordCacheHit("google-maps");
    return cached;
  }

  const fields = "name,formatted_address,geometry,rating,opening_hours,photos,website,formatted_phone_number";
  const url = `${MAPS_BASE}/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=${fields}&key=${encodeURIComponent(apiKey)}`;
  const data = await fetchWithRetry("google-maps", url);

  if (data.status !== "OK" || !data.result) {
    throw new Error("Place details not found");
  }

  sharedCache.set(cacheKey, data.result, 60 * 60 * 1000);
  return data.result;
}

async function getDirections({ origin, destination, mode = "driving" }) {
  if (!origin || !destination) {
    throw new Error("Both origin and destination are required");
  }
  const apiKey = env.googleMapsApiKey;
  if (!apiKey) throw new Error("Google Maps API key is not configured");

  const cacheKey = `directions:${origin.toLowerCase()}->${destination.toLowerCase()}:${mode}`;
  const cached = sharedCache.get(cacheKey);
  if (cached) {
    recordCacheHit("google-maps");
    return cached;
  }

  const url = `${MAPS_BASE}/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&mode=${encodeURIComponent(mode)}&key=${encodeURIComponent(apiKey)}`;
  const data = await fetchWithRetry("google-maps", url);

  if (data.status !== "OK" || !data.routes || data.routes.length === 0) {
    return { available: false, status: data.status, routes: [] };
  }

  const leg = data.routes[0].legs[0];
  const result = {
    available: true,
    mode,
    origin: leg.start_address,
    destination: leg.end_address,
    distanceText: leg.distance?.text || "",
    distanceMeters: leg.distance?.value || 0,
    durationText: leg.duration?.text || "",
    durationSeconds: leg.duration?.value || 0,
    overviewPolyline: data.routes[0].overview_polyline?.points || "",
  };

  sharedCache.set(cacheKey, result, 30 * 60 * 1000);
  return result;
}

function buildPlacePhotoUrl(photoReference, maxWidth = 400) {
  const apiKey = env.googleMapsApiKey;
  if (!apiKey || !photoReference) return null;
  return `${MAPS_BASE}/place/photo?maxwidth=${Number(maxWidth) || 400}&photo_reference=${encodeURIComponent(photoReference)}&key=${encodeURIComponent(apiKey)}`;
}

module.exports = {
  geocodeLocation,
  autocompletePlaces,
  getPlaceDetails,
  getDirections,
  buildPlacePhotoUrl,
};
