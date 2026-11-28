const express = require("express");
const { authenticateToken } = require("../../utilities");
const {
  geocodeLocation,
  autocompletePlaces,
  getPlaceDetails,
  getDirections,
  buildPlacePhotoUrl,
} = require("./service");

function createMapsRouter() {
  const router = express.Router();

  router.get("/api/maps/geocode", authenticateToken, async (req, res) => {
    try {
      const { location, address } = req.query;
      const result = await geocodeLocation(location || address);
      return res.json({ error: false, ...result });
    } catch (error) {
      return res.status(400).json({ error: true, message: error.message });
    }
  });

  router.get("/api/maps/places/autocomplete", authenticateToken, async (req, res) => {
    try {
      const predictions = await autocompletePlaces(req.query.input || "");
      return res.json({ error: false, predictions });
    } catch (error) {
      return res.status(500).json({ error: true, message: error.message });
    }
  });

  router.get("/api/maps/places/details", authenticateToken, async (req, res) => {
    try {
      const details = await getPlaceDetails(req.query.placeId);
      return res.json({ error: false, result: details });
    } catch (error) {
      return res.status(400).json({ error: true, message: error.message });
    }
  });

  router.get("/api/maps/directions", authenticateToken, async (req, res) => {
    try {
      const { origin, destination, mode } = req.query;
      const directions = await getDirections({ origin, destination, mode });
      return res.json({ error: false, ...directions });
    } catch (error) {
      return res.status(400).json({ error: true, message: error.message });
    }
  });

  router.get("/api/maps/photo", async (req, res) => {
    try {
      const { photoReference, maxWidth } = req.query;
      const photoUrl = buildPlacePhotoUrl(photoReference, maxWidth);
      if (!photoUrl) {
        return res.status(400).json({ error: true, message: "photoReference or API key missing" });
      }
      const upstream = await fetch(photoUrl);
      if (!upstream.ok) {
        return res.status(upstream.status).json({ error: true, message: "Failed to fetch place photo" });
      }
      const contentType = upstream.headers.get("content-type") || "image/jpeg";
      const arrayBuf = await upstream.arrayBuffer();
      res.set("Content-Type", contentType);
      res.set("Cache-Control", "public, max-age=86400");
      return res.send(Buffer.from(arrayBuf));
    } catch (error) {
      return res.status(500).json({ error: true, message: error.message });
    }
  });

  return router;
}

module.exports = { createMapsRouter };
