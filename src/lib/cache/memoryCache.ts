interface CacheEntry<T> {
  value: T;
  storedAt: number;
  expiresAt: number;
  staleUntil: number;
}

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export async function getOrFetchCached<T>(
  key: string,
  ttlMs: number,
  staleMs: number,
  fetcher: () => Promise<T>
): Promise<{ data: T; isStale: boolean }> {
  const now = Date.now();
  const existing = store.get(key) as CacheEntry<T> | undefined;

  if (existing && now < existing.expiresAt) {
    return { data: existing.value, isStale: false };
  }

  // If stale-but-usable, trigger background refresh and return stale immediately
  if (existing && now < existing.staleUntil) {
    if (!inflight.has(key)) {
      const p = fetcher()
        .then((val) => {
          const ts = Date.now();
          store.set(key, {
            value: val,
            storedAt: ts,
            expiresAt: ts + ttlMs,
            staleUntil: ts + ttlMs + staleMs,
          });
          return val;
        })
        .catch(() => existing.value)
        .finally(() => {
          inflight.delete(key);
        });
      inflight.set(key, p);
    }
    return { data: existing.value, isStale: true };
  }

  // Deduplicate concurrent cold fetches
  if (inflight.has(key)) {
    const val = (await inflight.get(key)) as T;
    return { data: val, isStale: false };
  }

  const p = fetcher()
    .then((val) => {
      const ts = Date.now();
      store.set(key, {
        value: val,
        storedAt: ts,
        expiresAt: ts + ttlMs,
        staleUntil: ts + ttlMs + staleMs,
      });
      return val;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, p);
  const data = await p;
  return { data, isStale: false };
}

// Simple in-memory sliding-window rate limiter per IP
const rateWindows = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  identifier: string,
  maxRequests = 120,
  windowMs = 60_000
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = rateWindows.get(identifier);

  if (!existing || now > existing.resetAt) {
    const resetAt = now + windowMs;
    rateWindows.set(identifier, { count: 1, resetAt });
    return { allowed: true, remaining: maxRequests - 1, resetAt };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= maxRequests,
    remaining: Math.max(0, maxRequests - existing.count),
    resetAt: existing.resetAt,
  };
}
