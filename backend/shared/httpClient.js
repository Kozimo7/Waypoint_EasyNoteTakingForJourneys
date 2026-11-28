const { log, recordSuccess, recordFailure } = require("./observability");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableStatus(status) {
  return status === 429 || status >= 500;
}

/**
 * Uniform external HTTP client with timeout, retries, and observability (NFR-04, NFR-07).
 */
async function fetchWithRetry(
  provider,
  url,
  options = {},
  { retries = 2, baseDelayMs = 250, timeoutMs = 10000, fetchImpl = fetch } = {}
) {
  let attempt = 0;
  let lastError;

  while (attempt <= retries) {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(url, {
        ...options,
        signal: controller.signal,
      });
      clearTimeout(timer);

      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        const err = new Error(`HTTP ${response.status}: ${bodyText || response.statusText}`);
        err.status = response.status;
        err.body = bodyText;

        if (isRetryableStatus(response.status) && attempt < retries) {
          recordFailure(provider, latencyMs, err.message);
          log("warn", provider, "Retryable HTTP error", { attempt: attempt + 1, status: response.status });
          await sleep(baseDelayMs * Math.pow(2, attempt));
          attempt += 1;
          lastError = err;
          continue;
        }

        recordFailure(provider, latencyMs, err.message);
        throw err;
      }

      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

      recordSuccess(provider, latencyMs);
      return data;
    } catch (err) {
      clearTimeout(timer);
      const latencyMs = Date.now() - startedAt;
      lastError = err;

      const isNetworkOrAbort = !err.status;
      if ((isNetworkOrAbort || isRetryableStatus(err.status)) && attempt < retries) {
        recordFailure(provider, latencyMs, err.message);
        log("warn", provider, "Retrying after request failure", {
          attempt: attempt + 1,
          error: err.message,
        });
        await sleep(baseDelayMs * Math.pow(2, attempt));
        attempt += 1;
        continue;
      }

      recordFailure(provider, latencyMs, err.message);
      throw err;
    }
  }

  throw lastError;
}

module.exports = {
  fetchWithRetry,
};
