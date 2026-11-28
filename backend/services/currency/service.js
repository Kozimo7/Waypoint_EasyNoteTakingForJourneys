const { fetchWithRetry } = require("../../shared/httpClient");
const { sharedCache } = require("../../shared/cache");
const { recordCacheHit } = require("../../shared/observability");

const EXCHANGE_API_BASE = "https://open.er-api.com/v6/latest";

async function getExchangeRates(baseCurrency = "EUR") {
  const base = String(baseCurrency || "EUR").toUpperCase();
  const cacheKey = `currency:rates:${base}`;
  const cached = sharedCache.get(cacheKey);
  if (cached) {
    recordCacheHit("open.er-api.com");
    return cached;
  }

  const data = await fetchWithRetry("open.er-api.com", `${EXCHANGE_API_BASE}/${encodeURIComponent(base)}`);
  if (data.result !== "success" || !data.rates) {
    throw new Error(`Failed to fetch exchange rates for ${base}`);
  }

  const payload = {
    base,
    rates: data.rates,
    timestamp: data.time_last_update_utc ? new Date(data.time_last_update_utc).toISOString() : new Date().toISOString(),
    provider: "open.er-api.com",
  };

  sharedCache.set(cacheKey, payload, 60 * 60 * 1000);
  return payload;
}

async function convertCurrency({ amount = 100, from = "EUR", to = "RON" }) {
  const numericAmount = Number(amount);
  if (Number.isNaN(numericAmount) || numericAmount < 0) {
    throw new Error("Amount must be a non-negative number");
  }

  const fromCode = String(from || "EUR").toUpperCase();
  const toCode = String(to || "RON").toUpperCase();

  if (fromCode === toCode) {
    return {
      from: fromCode,
      to: toCode,
      amount: numericAmount,
      convertedAmount: Number(numericAmount.toFixed(2)),
      rate: 1,
      timestamp: new Date().toISOString(),
      provider: "open.er-api.com",
    };
  }

  const rateData = await getExchangeRates(fromCode);
  const rate = rateData.rates[toCode];
  if (!rate) {
    throw new Error(`Unsupported target currency: ${toCode}`);
  }

  return {
    from: fromCode,
    to: toCode,
    amount: numericAmount,
    convertedAmount: Number((numericAmount * rate).toFixed(2)),
    rate: Number(rate.toFixed(6)),
    timestamp: rateData.timestamp,
    provider: rateData.provider,
  };
}

module.exports = {
  getExchangeRates,
  convertCurrency,
};
