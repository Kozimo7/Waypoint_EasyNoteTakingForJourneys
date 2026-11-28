const express = require("express");
const { authenticateToken } = require("../../utilities");
const { getWeatherForecast } = require("./service");

function createWeatherRouter() {
  const router = express.Router();

  async function handleWeather(req, res) {
    try {
      const payload = req.method === "GET" ? req.query : req.body;
      const data = await getWeatherForecast({
        location: payload.location,
        lat: payload.lat,
        lon: payload.lon,
        timeContext: payload.timeContext,
      });
      return res.json(data);
    } catch (error) {
      return res.status(400).json({
        error: true,
        message: error.message || "Failed to fetch weather data",
        icon: "50d",
      });
    }
  }

  router.get("/api/weather", authenticateToken, handleWeather);
  router.post("/api/weather", authenticateToken, handleWeather);

  return router;
}

module.exports = { createWeatherRouter };
