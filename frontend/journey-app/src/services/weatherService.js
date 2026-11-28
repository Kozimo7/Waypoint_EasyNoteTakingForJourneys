import axiosInstance from "../utils/axiosInstance";

/**
 * Fetches weather via the backend Weather Service (/api/weather),
 * keeping OpenWeather API keys and geocoding decoupled from the frontend.
 */
export const getWeatherForecast = async (location, timeContext) => {
  try {
    if (!location) {
      throw new Error("Invalid location name");
    }

    const payload = { timeContext };
    if (typeof location === "object") {
      if (location.coordinates?.lat && location.coordinates?.lng) {
        payload.lat = location.coordinates.lat;
        payload.lon = location.coordinates.lng;
      } else if (location.lat && location.lng) {
        payload.lat = location.lat;
        payload.lon = location.lng;
      } else if (location.location?.lat && location.location?.lng) {
        payload.lat = location.location.lat;
        payload.lon = location.location.lng;
      }
      payload.location = location;
    } else {
      payload.location = location;
    }

    const response = await axiosInstance.post("/api/weather", payload);
    return response.data;
  } catch (error) {
    console.error("Weather forecast error:", error);
    return {
      error: true,
      message: error.response?.data?.message || error.message || "Failed to fetch weather data",
      icon: "50d",
    };
  }
};
