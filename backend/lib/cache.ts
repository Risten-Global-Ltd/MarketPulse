// Shared query cache + in-flight de-duplication.
// Identical queries within the freshness window return the cached result and do
// NOT consume provider quota. Simultaneous identical queries share one request.
//
// In-memory default; swap for Redis in production for cross-instance sharing.

type Entry = { ts: number; data: any };

const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<any>>();

export function cacheFreshnessMs(): number {
  const mins = Number(process.env.CACHE_FRESHNESS_MINUTES);
  return (Number.isFinite(mins) && mins > 0 ? mins : 10) * 60 * 1000;
}

export function cacheKey(parts: Record<string, unknown>): string {
  return JSON.stringify(parts, Object.keys(parts).sort());
}

export function getCached<T>(key: string): T | null {
  const e = cache.get(key);
  if (e && Date.now() - e.ts < cacheFreshnessMs()) return e.data as T;
  return null;
}

export function setCached(key: string, data: any): void {
  cache.set(key, { ts: Date.now(), data });
}

/** Ensure only one request runs per key at a time. */
export async function dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const p = fn().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
