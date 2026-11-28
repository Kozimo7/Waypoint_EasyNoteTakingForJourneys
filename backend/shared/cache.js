/**
 * Simple in-memory TTL cache for exchange rates and external provider responses (NFR-05).
 */
class MemoryCache {
  constructor() {
    this.store = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.misses += 1;
      return null;
    }
    this.hits += 1;
    return entry.value;
  }

  set(key, value, ttlMs = 10 * 60 * 1000) {
    const expiresAt = ttlMs > 0 ? Date.now() + ttlMs : null;
    this.store.set(key, { value, expiresAt, cachedAt: Date.now() });
    return value;
  }

  del(key) {
    return this.store.delete(key);
  }

  clear() {
    this.store.clear();
    this.hits = 0;
    this.misses = 0;
  }

  stats() {
    const now = Date.now();
    let activeEntries = 0;
    for (const [k, entry] of this.store.entries()) {
      if (entry.expiresAt && now > entry.expiresAt) {
        this.store.delete(k);
      } else {
        activeEntries += 1;
      }
    }
    return {
      activeEntries,
      hits: this.hits,
      misses: this.misses,
    };
  }
}

module.exports = {
  MemoryCache,
  sharedCache: new MemoryCache(),
};
