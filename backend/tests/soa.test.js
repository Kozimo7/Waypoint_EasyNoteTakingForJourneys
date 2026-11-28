const buffer = require("buffer");
if (!buffer.SlowBuffer) {
  buffer.SlowBuffer = buffer.Buffer;
}

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

process.env.ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || "test-secret-key";

const { parseNoteSyntax } = require("../shared/noteParser");
const { MemoryCache } = require("../shared/cache");
const { fetchWithRetry } = require("../shared/httpClient");
const { getMetrics, resetMetrics } = require("../shared/observability");
const { hashPassword, verifyPassword, issueTokens, verifyRefreshToken } = require("../services/auth/service");
const { haversineKm } = require("../services/transport/service");
const { inferCuisineFromLocation } = require("../services/food/service");
const { parseTime } = require("../services/weather/service");
const { buildDeterministicNoteText, toWaypointDate } = require("../services/itinerary/service");
const { createApp } = require("../index");

test("parseNoteSyntax extracts dates, times, locations, and files without duplicates", () => {
  const content = `
    !date{15/06/2026} #time{09:00 AM} @location{Eiffel Tower}
    #time{12:30 PM} @location{Louvre Museum} @location{Eiffel Tower}
    Ticket: $file{flight.pdf}
  `;
  const parsed = parseNoteSyntax(content);
  assert.deepEqual(parsed.dates, ["15/06/2026"]);
  assert.deepEqual(parsed.times, ["09:00 AM", "12:30 PM"]);
  assert.deepEqual(parsed.locations, ["Eiffel Tower", "Louvre Museum"]);
  assert.deepEqual(parsed.files, ["flight.pdf"]);
});

test("MemoryCache stores values, tracks hits/misses, and expires TTL", async () => {
  const cache = new MemoryCache();
  assert.equal(cache.get("missing"), null);
  cache.set("k1", { rate: 4.97 }, 40);
  assert.deepEqual(cache.get("k1"), { rate: 4.97 });

  await new Promise((r) => setTimeout(r, 55));
  assert.equal(cache.get("k1"), null);

  const stats = cache.stats();
  assert.equal(stats.hits, 1);
  assert.equal(stats.misses, 2);
});

test("fetchWithRetry retries transient 503 errors and records observability metrics", async () => {
  resetMetrics();
  let calls = 0;
  const mockFetch = async () => {
    calls += 1;
    if (calls < 2) {
      return {
        ok: false,
        status: 503,
        statusText: "Service Unavailable",
        text: async () => "busy",
        headers: new Map([["content-type", "text/plain"]]),
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ result: "success" }),
    };
  };

  const data = await fetchWithRetry("test-provider", "https://example.test", {}, { retries: 2, baseDelayMs: 10, fetchImpl: mockFetch });
  assert.deepEqual(data, { result: "success" });
  assert.equal(calls, 2);

  const metrics = getMetrics();
  assert.equal(metrics["test-provider"].requests, 2);
  assert.equal(metrics["test-provider"].successes, 1);
  assert.equal(metrics["test-provider"].failures, 1);
});

test("Auth service hashes passwords and issues verifiable access/refresh tokens", () => {
  const hash = hashPassword("superSecret123");
  assert.equal(verifyPassword("superSecret123", hash), true);
  assert.equal(verifyPassword("wrongPass", hash), false);

  const tokens = issueTokens({ _id: "507f1f77bcf86cd799439011", fullName: "Ada", email: "ada@test.com" });
  assert.ok(tokens.accessToken);
  assert.ok(tokens.refreshToken);

  const decodedRefresh = verifyRefreshToken(tokens.refreshToken);
  assert.equal(decodedRefresh.userId, "507f1f77bcf86cd799439011");
});

test("Transport haversineKm, Food cuisine inference, and Weather parseTime work accurately", () => {
  const dist = haversineKm(44.4268, 26.1025, 48.8566, 2.3522); // Bucharest -> Paris
  assert.ok(dist > 1800 && dist < 1950);
  assert.equal(inferCuisineFromLocation("Paris, France"), "French");
  assert.equal(inferCuisineFromLocation("Rome"), "Italian");

  const parsedDate = parseTime("15/06/2026 09:30 PM");
  assert.equal(parsedDate.getFullYear(), 2026);
  assert.equal(parsedDate.getMonth(), 5);
  assert.equal(parsedDate.getDate(), 15);
  assert.equal(parsedDate.getHours(), 21);
  assert.equal(parsedDate.getMinutes(), 30);

  assert.equal(toWaypointDate("2026-06-15"), "15/06/2026");
  const noteDraft = buildDeterministicNoteText({
    from: "Bucharest",
    to: "Paris",
    date: "15/06/2026",
    endDate: "18/06/2026",
    transport: [{ mode: "flight", duration: "3h 0m", cost: 180, currency: "EUR", provider: "Flight" }],
    weatherPoints: [{ location: "Paris", temp: 22, condition: "clear sky" }],
    meals: [{ name: "Croissant", cuisine: "French", priceRange: "$" }],
    currency: { from: "EUR", to: "RON", amount: 500, convertedAmount: 2485 },
  });
  assert.ok(noteDraft.includes("!date{15/06/2026}"));
  assert.ok(noteDraft.includes("@location{Paris}"));
});

test("API Gateway exposes /api/health, /api/metrics, and protects /api/itineraries with 401", async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, "ok");

    const metricsRes = await fetch(`http://127.0.0.1:${port}/api/metrics`);
    assert.equal(metricsRes.status, 200);

    const protectedRes = await fetch(`http://127.0.0.1:${port}/api/itineraries`, { method: "POST" });
    assert.equal(protectedRes.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
