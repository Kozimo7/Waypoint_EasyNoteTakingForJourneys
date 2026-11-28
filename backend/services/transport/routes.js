const express = require("express");
const { authenticateToken } = require("../../utilities");
const { getTransportOptions } = require("./service");

function createTransportRouter() {
  const router = express.Router();

  router.get("/api/transport", authenticateToken, async (req, res) => {
    try {
      const { from = "Bucharest", to, date = "" } = req.query;
      const result = await getTransportOptions({ from, to, date });
      return res.json({ error: false, ...result });
    } catch (error) {
      return res.status(400).json({ error: true, message: error.message });
    }
  });

  return router;
}

module.exports = { createTransportRouter };
