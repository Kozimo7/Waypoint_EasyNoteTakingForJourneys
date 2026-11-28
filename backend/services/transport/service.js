const { sharedCache } = require("../../shared/cache");
const { recordCacheHit } = require("../../shared/observability");
const { geocodeLocation, getDirections } = require("../maps/service");

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDurationMinutes(totalMinutes) {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = Math.round(totalMinutes % 60);
  if (hrs === 0) return `${mins} mins`;
  return `${hrs}h ${mins}m`;
}

function buildFlightOption({ from, to, date, distanceKm }) {
  // Average commercial jet cruise + boarding/taxi overhead
  const flightMinutes = Math.round((distanceKm / 780) * 60 + 55);
  const estimatedCost = Math.max(45, Math.round(35 + distanceKm * 0.085));
  return {
    mode: "flight",
    duration: formatDurationMinutes(flightMinutes),
    cost: estimatedCost,
    currency: "EUR",
    provider: "Flight Aggregator (Distance + Route)",
    departure: date ? `${date} 09:30` : "09:30",
    arrival: date ? `${date} (${formatDurationMinutes(flightMinutes)})` : formatDurationMinutes(flightMinutes),
    distanceText: `${Math.round(distanceKm)} km`,
  };
}

/**
 * Aggregates Google Maps Directions (driving, transit) with Flight route estimation.
 */
async function getTransportOptions({ from = "Bucharest", to, date = "" }) {
  if (!to || !String(to).trim()) {
    throw new Error("Destination (to) is required");
  }

  const origin = String(from || "Bucharest").trim();
  const destination = String(to).trim();
  const cacheKey = `transport:${origin.toLowerCase()}->${destination.toLowerCase()}:${date}`;
  const cached = sharedCache.get(cacheKey);
  if (cached) {
    recordCacheHit("transport-aggregator");
    return cached;
  }

  const [originGeoRes, destGeoRes, drivingRes, transitRes] = await Promise.allSettled([
    geocodeLocation(origin),
    geocodeLocation(destination),
    getDirections({ origin, destination, mode: "driving" }),
    getDirections({ origin, destination, mode: "transit" }),
  ]);

  const options = [];

  // 1. Flight option (computed when both endpoints geocode successfully and distance > 120 km)
  if (originGeoRes.status === "fulfilled" && destGeoRes.status === "fulfilled") {
    const distKm = haversineKm(
      originGeoRes.value.lat,
      originGeoRes.value.lon,
      destGeoRes.value.lat,
      destGeoRes.value.lon
    );
    if (distKm > 120) {
      options.push(buildFlightOption({ from: origin, to: destination, date, distanceKm: distKm }));
    }
  } else {
    // Fallback flight estimate if geocoding is unavailable
    options.push(buildFlightOption({ from: origin, to: destination, date, distanceKm: 1100 }));
  }

  // 2. Google Maps Driving
  if (drivingRes.status === "fulfilled" && drivingRes.value.available) {
    const d = drivingRes.value;
    const km = (d.distanceMeters || 0) / 1000;
    const fuelAndTollEur = Math.max(10, Math.round(km * 0.11));
    options.push({
      mode: "driving",
      duration: d.durationText,
      cost: fuelAndTollEur,
      currency: "EUR",
      provider: "Google Maps Directions",
      departure: date ? `${date} Flexible` : "Flexible",
      arrival: d.durationText,
      distanceText: d.distanceText,
    });
  }

  // 3. Google Maps Transit (rail/bus)
  if (transitRes.status === "fulfilled" && transitRes.value.available) {
    const t = transitRes.value;
    const km = (t.distanceMeters || 0) / 1000;
    const ticketEur = Math.max(8, Math.round(km * 0.07));
    options.push({
      mode: "transit",
      duration: t.durationText,
      cost: ticketEur,
      currency: "EUR",
      provider: "Google Maps Transit",
      departure: date ? `${date} 08:00` : "08:00",
      arrival: t.durationText,
      distanceText: t.distanceText,
    });
  }

  const result = {
    from: origin,
    to: destination,
    date,
    options,
  };

  sharedCache.set(cacheKey, result, 30 * 60 * 1000);
  return result;
}

module.exports = {
  getTransportOptions,
  haversineKm,
};
