/**
 * Structured logging and per-provider observability metrics (NFR-07).
 */
const providerStats = new Map();

function ensureProvider(provider) {
  if (!providerStats.has(provider)) {
    providerStats.set(provider, {
      requests: 0,
      successes: 0,
      failures: 0,
      cacheHits: 0,
      totalLatencyMs: 0,
      lastError: null,
      lastUpdated: null,
    });
  }
  return providerStats.get(provider);
}

function log(level, service, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service,
    message,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

function recordSuccess(provider, latencyMs = 0) {
  const stat = ensureProvider(provider);
  stat.requests += 1;
  stat.successes += 1;
  stat.totalLatencyMs += latencyMs;
  stat.lastUpdated = new Date().toISOString();
}

function recordFailure(provider, latencyMs = 0, errorMessage = "Unknown error") {
  const stat = ensureProvider(provider);
  stat.requests += 1;
  stat.failures += 1;
  stat.totalLatencyMs += latencyMs;
  stat.lastError = errorMessage;
  stat.lastUpdated = new Date().toISOString();
}

function recordCacheHit(provider) {
  const stat = ensureProvider(provider);
  stat.cacheHits += 1;
  stat.lastUpdated = new Date().toISOString();
}

function getMetrics() {
  const providers = {};
  for (const [name, stat] of providerStats.entries()) {
    const successRate =
      stat.requests > 0 ? Number(((stat.successes / stat.requests) * 100).toFixed(2)) : 100;
    const avgLatencyMs =
      stat.requests > 0 ? Math.round(stat.totalLatencyMs / stat.requests) : 0;
    providers[name] = {
      requests: stat.requests,
      successes: stat.successes,
      failures: stat.failures,
      cacheHits: stat.cacheHits,
      successRatePct: successRate,
      avgLatencyMs,
      lastError: stat.lastError,
      lastUpdated: stat.lastUpdated,
    };
  }
  return providers;
}

function resetMetrics() {
  providerStats.clear();
}

module.exports = {
  log,
  recordSuccess,
  recordFailure,
  recordCacheHit,
  getMetrics,
  resetMetrics,
};
