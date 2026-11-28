const express = require("express");
const { authenticateToken } = require("../../utilities");
const { getFoodSuggestions } = require("./service");

function createFoodRouter() {
  const router = express.Router();

  router.get("/api/food", authenticateToken, async (req, res) => {
    try {
      const { location = "Paris", cuisine = "" } = req.query;
      const result = await getFoodSuggestions({ location, cuisine });
      return res.json({ error: false, ...result });
    } catch (error) {
      return res.status(400).json({ error: true, message: error.message });
    }
  });

  return router;
}

module.exports = { createFoodRouter };
