const path = require("path");
const fs = require("fs");
const dotenv = require("dotenv");

const backendEnvPath = path.resolve(__dirname, "../.env");
const frontendEnvPath = path.resolve(__dirname, "../../frontend/journey-app/.env");

if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}
if (fs.existsSync(frontendEnvPath)) {
  // Fallback without overriding backend/.env values
  dotenv.config({ path: frontendEnvPath, override: false });
}

const env = {
  get port() {
    return process.env.PORT || 8000;
  },
  get mongoUri() {
    return process.env.MONGODB_CONNECTION_STRING;
  },
  get accessTokenSecret() {
    return process.env.ACCESS_TOKEN_SECRET;
  },
  get refreshTokenSecret() {
    return process.env.REFRESH_TOKEN_SECRET || `${process.env.ACCESS_TOKEN_SECRET}_refresh`;
  },
  get openWeatherApiKey() {
    return process.env.OPEN_WEATHER_API_KEY || process.env.VITE_OPEN_WEATHER_API || "";
  },
  get googleMapsApiKey() {
    return process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API || "";
  },
  get geminiApiKey() {
    return process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "";
  },
  get spoonacularApiKey() {
    return process.env.SPOONACULAR_API_KEY || "";
  },
};

module.exports = env;
