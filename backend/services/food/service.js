const env = require("../../shared/env");
const { fetchWithRetry } = require("../../shared/httpClient");
const { sharedCache } = require("../../shared/cache");
const { recordCacheHit, log } = require("../../shared/observability");

const SPOONACULAR_BASE = "https://api.spoonacular.com/recipes/complexSearch";

function inferCuisineFromLocation(location = "") {
  const lower = location.toLowerCase();
  if (lower.includes("paris") || lower.includes("lyon") || lower.includes("france")) return "French";
  if (lower.includes("rome") || lower.includes("milan") || lower.includes("italy") || lower.includes("venice")) return "Italian";
  if (lower.includes("tokyo") || lower.includes("kyoto") || lower.includes("japan")) return "Japanese";
  if (lower.includes("madrid") || lower.includes("barcelona") || lower.includes("spain")) return "Spanish";
  if (lower.includes("athens") || lower.includes("greece")) return "Greek";
  if (lower.includes("london") || lower.includes("uk")) return "British";
  if (lower.includes("berlin") || lower.includes("munich") || lower.includes("germany")) return "German";
  return "";
}

function buildFallbackMeals(location, cuisine) {
  const label = cuisine || "Local";
  return [
    {
      name: `${label} Tasting Platter`,
      cuisine: label,
      location,
      priceRange: "$$",
      image: "",
      sourceUrl: "",
    },
    {
      name: `Traditional ${location} Bistro Dish`,
      cuisine: label,
      location,
      priceRange: "$$",
      image: "",
      sourceUrl: "",
    },
    {
      name: `${label} Street Food & Pastry`,
      cuisine: label,
      location,
      priceRange: "$",
      image: "",
      sourceUrl: "",
    },
  ];
}

function mapPriceRange(pricePerServingCents) {
  if (!pricePerServingCents) return "$$";
  const dollars = pricePerServingCents / 100;
  if (dollars < 5) return "$";
  if (dollars < 15) return "$$";
  return "$$$";
}

async function getFoodSuggestions({ location = "Paris", cuisine = "" }) {
  const cleanLocation = String(location || "Paris").trim();
  const resolvedCuisine = cuisine || inferCuisineFromLocation(cleanLocation);
  const cacheKey = `food:${cleanLocation.toLowerCase()}:${resolvedCuisine.toLowerCase()}`;

  const cached = sharedCache.get(cacheKey);
  if (cached) {
    recordCacheHit("spoonacular");
    return cached;
  }

  const apiKey = env.spoonacularApiKey;
  if (!apiKey) {
    const fallback = {
      location: cleanLocation,
      cuisine: resolvedCuisine || "Local",
      meals: buildFallbackMeals(cleanLocation, resolvedCuisine),
      provider: "fallback",
      isFallback: true,
    };
    sharedCache.set(cacheKey, fallback, 15 * 60 * 1000);
    return fallback;
  }

  try {
    const params = new URLSearchParams({
      number: "6",
      addRecipeInformation: "true",
      apiKey,
    });
    if (resolvedCuisine) {
      params.set("cuisine", resolvedCuisine);
    } else {
      params.set("query", cleanLocation);
    }

    const data = await fetchWithRetry("spoonacular", `${SPOONACULAR_BASE}?${params.toString()}`);
    const meals = (data.results || []).map((r) => ({
      name: r.title,
      cuisine: r.cuisines?.[0] || resolvedCuisine || "Local",
      location: cleanLocation,
      priceRange: mapPriceRange(r.pricePerServing),
      image: r.image || "",
      sourceUrl: r.sourceUrl || "",
    }));

    const result = {
      location: cleanLocation,
      cuisine: resolvedCuisine || "Local",
      meals: meals.length > 0 ? meals : buildFallbackMeals(cleanLocation, resolvedCuisine),
      provider: "spoonacular",
      isFallback: meals.length === 0,
    };

    sharedCache.set(cacheKey, result, 30 * 60 * 1000);
    return result;
  } catch (error) {
    log("warn", "spoonacular", "Falling back to local food suggestions", { error: error.message });
    return {
      location: cleanLocation,
      cuisine: resolvedCuisine || "Local",
      meals: buildFallbackMeals(cleanLocation, resolvedCuisine),
      provider: "spoonacular-fallback",
      isFallback: true,
    };
  }
}

module.exports = {
  getFoodSuggestions,
  inferCuisineFromLocation,
};
