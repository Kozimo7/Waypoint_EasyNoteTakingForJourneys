const express = require("express");
const { authenticateToken } = require("../../utilities");
const { convertCurrency, getExchangeRates } = require("./service");

function createCurrencyRouter() {
  const router = express.Router();

  router.get("/api/currency", authenticateToken, async (req, res) => {
    try {
      const { amount = 100, from = "EUR", to = "RON" } = req.query;
      const result = await convertCurrency({ amount, from, to });
      return res.json({ error: false, ...result });
    } catch (error) {
      return res.status(400).json({ error: true, message: error.message });
    }
  });

  router.get("/api/currency/rates", authenticateToken, async (req, res) => {
    try {
      const { base = "EUR" } = req.query;
      const result = await getExchangeRates(base);
      return res.json({ error: false, ...result });
    } catch (error) {
      return res.status(400).json({ error: true, message: error.message });
    }
  });

  return router;
}

module.exports = { createCurrencyRouter };
