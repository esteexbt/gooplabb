/**
 * A small per-caller limit for the public JSON endpoints, so one script can't spend the whole
 * CoinGecko allowance. It's kept in memory, so each server instance counts on its own; the
 * CoinGecko client's own hourly budget is the hard stop behind it.
 */
const hits = new Map<string, number[]>();

export const API_LIMIT = { requests: 20, windowSec: 600 } as const;

export function rateLimit(key: string, now = Date.now()): { ok: true; remaining: number } | { ok: false; retryAfterSec: number } {
  // Requests with no forwarding header come from this machine (npm run dev, the test scripts).
  if (key === LOCAL) return { ok: true, remaining: API_LIMIT.requests };
  const windowMs = API_LIMIT.windowSec * 1000;
  const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (recent.length >= API_LIMIT.requests) {
    hits.set(key, recent);
    return { ok: false, retryAfterSec: Math.ceil((recent[0]! + windowMs - now) / 1000) };
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5_000) for (const [k, v] of hits) if (!v.some((t) => t > now - windowMs)) hits.delete(k);
  return { ok: true, remaining: API_LIMIT.requests - recent.length };
}

const LOCAL = "local";

/** The caller's address as seen by the host. Vercel always sets x-forwarded-for. */
export function callerKey(from: Request | Headers): string {
  const h = from instanceof Headers ? from : from.headers;
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || LOCAL;
}
