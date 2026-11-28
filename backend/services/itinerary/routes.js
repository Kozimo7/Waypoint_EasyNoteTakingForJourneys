const express = require("express");
const Itinerary = require("../../models/itinerary.model");
const { authenticateToken } = require("../../utilities");
const { generateItineraryForNote, formatItineraryForNote } = require("./service");

function createItineraryRouter() {
  const router = express.Router();

  router.post("/api/itineraries", authenticateToken, async (req, res) => {
    try {
      const { noteId, from, to, startDate, endDate, targetCurrency, budget, cuisine } = req.body;
      if (!noteId) {
        return res.status(400).json({ error: true, message: "noteId is required" });
      }
      const { user } = req.user;
      const itinerary = await generateItineraryForNote({
        noteId,
        userId: user._id,
        from,
        to,
        startDate,
        endDate,
        targetCurrency,
        budget,
        cuisine,
      });
      return res.json({ error: false, itinerary });
    } catch (error) {
      return res.status(error.status || 500).json({
        error: true,
        message: error.message || "Failed to generate itinerary",
      });
    }
  });

  router.post("/api/itineraries/:id/export-note", authenticateToken, async (req, res) => {
    try {
      const { user } = req.user;
      const { useLlm = true } = req.body || {};
      const itinerary = await Itinerary.findOne({ _id: req.params.id, userId: user._id });
      if (!itinerary) {
        return res.status(404).json({ error: true, message: "Itinerary not found" });
      }
      const result = await formatItineraryForNote(itinerary, { useLlm });
      return res.json({ error: false, ...result });
    } catch (error) {
      return res.status(500).json({ error: true, message: error.message || "Failed to export itinerary" });
    }
  });

  router.get("/api/itineraries/note/:noteId", authenticateToken, async (req, res) => {
    try {
      const { user } = req.user;
      const itinerary = await Itinerary.findOne({
        noteId: req.params.noteId,
        userId: user._id,
      }).sort({ createdOn: -1 });

      return res.json({ error: false, itinerary: itinerary || null });
    } catch (error) {
      return res.status(500).json({ error: true, message: error.message });
    }
  });

  router.get("/api/itineraries/:id", authenticateToken, async (req, res) => {
    try {
      const { user } = req.user;
      const itinerary = await Itinerary.findOne({
        _id: req.params.id,
        userId: user._id,
      });
      if (!itinerary) {
        return res.status(404).json({ error: true, message: "Itinerary not found" });
      }
      return res.json({ error: false, itinerary });
    } catch (error) {
      return res.status(500).json({ error: true, message: error.message });
    }
  });

  return router;
}

module.exports = { createItineraryRouter };
