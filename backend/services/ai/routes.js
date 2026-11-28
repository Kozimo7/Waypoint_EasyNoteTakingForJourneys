const express = require("express");
const { authenticateToken } = require("../../utilities");
const { sendChatMessage } = require("./service");

function createAiRouter() {
  const router = express.Router();

  router.post("/api/ai/chat", authenticateToken, async (req, res) => {
    try {
      const { message, history } = req.body;
      const reply = await sendChatMessage({ message, history });
      return res.json({ error: false, reply });
    } catch (error) {
      return res.status(500).json({
        error: true,
        message: error.message || "Failed to communicate with AI service",
      });
    }
  });

  return router;
}

module.exports = { createAiRouter };
