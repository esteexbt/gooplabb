import "server-only";

/**
 * Server-only CoinGecko client.
 * - The API key is read from the environment and only ever sent as a request header.
 * - Never log the key, headers or full request URLs with credentials.
 * - Every call is cached, retried on 429/5xx with backoff, and counted against a budget.
 *   The budget protects the hackathon key; it is not a way around rate limits.
 */

export type CgPlan = "demo" | "pro";

export type CgErrorKind =
  | "no_key" // key not configured
  | "plan" // endpoint needs a higher plan than the configured key
  | "not_found"
  | "unsupported" // 400: e.g. liquidity events on an unsupported DEX
  | "rate_limited"
  | "budget" // our own request budget is spent
  | "upstream" // 5xx after retries
  | "network"; // timeout / connection error

export type CgResult<T> =
  | { ok: true; data: T; fetchedAt: string; endpoint: string; status: number }
  | { ok: false; error: CgErrorKind; fetchedAt: string; endpoint: string; status?: number; message: string };

interface CgConfig {
  plan: CgPlan;
  key: string | null;
  baseUrl: string;
  header: string;
  budgetPerHour: number;
}

export function getConfig(): CgConfig {
  const plan: CgPlan = process.env.COINGECKO_PLAN === "demo" ? "demo" : "pro";
  const key = process.env.COINGECKO_API_KEY?.trim() || null;
  const budget = Number(process.env.COINGECKO_REQUEST_BUDGET);
  return {
    plan,
    key,
    baseUrl: plan === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3",
    header: plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key",
    budgetPerHour: Number.isFinite(budget) && budget > 0 ? budget : 600,
  };
}

export function isConfigured(): boolean {
  return getConfig().key !== null;
}

export function currentPlan(): CgPlan {
  return getConfig().plan;
}

// ---- budget -------------------------------------------------------------
const budgetState = { windowStart: Date.now(), used: 0 };

function takeBudget(limit: number): boolean {
  const now = Date.now();
  if (now - budgetState.windowStart > 3_600_000) {
    budgetState.windowStart = now;
    budgetState.used = 0;
  }
  if (budgetState.used >= limit) return false;
  budgetState.used += 1;
  return true;
}

export function budgetUsage() {
  return { used: budgetState.used, limit: getConfig().budgetPerHour };
}

// ---- in-memory cache (per server instance) ------------------------------
const memo = new Map<string, { expires: number; value: CgResult<unknown> }>();
const inflight = new Map<string, Promise<CgResult<unknown>>>();
const MEMO_MAX = 500;

function remember(key: string, value: CgResult<unknown>, ttlSeconds: number) {
  if (memo.size >= MEMO_MAX) {
    const first = memo.keys().next().value;
    if (first) memo.delete(first);
  }
  memo.set(key, { expires: Date.now() + ttlSeconds * 1000, value });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface RequestOptions {
  /** Human-readable endpoint template for provenance, e.g. "/onchain/networks/solana/pools/{pool}/ohlcv/hour". */
  endpoint: string;
  /** Seconds to cache a successful response. */
  ttl?: number;
  /** True when the endpoint is Analyst plan and above. */
  analystOnly?: boolean;
}

/**
 * GET a CoinGecko path (starting with "/onchain/...") with query params.
 * Never throws; always returns a CgResult.
 */
export async function cgGet<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
  opts: RequestOptions,
): Promise<CgResult<T>> {
  const cfg = getConfig();
  const fetchedAt = new Date().toISOString();
  const endpoint = opts.endpoint;

  if (!cfg.key) {
    return { ok: false, error: "no_key", fetchedAt, endpoint, message: "CoinGecko API key is not configured." };
  }
  if (opts.analystOnly && cfg.plan !== "pro") {
    return { ok: false, error: "plan", fetchedAt, endpoint, message: "This data needs an Analyst plan key." };
  }

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, String(v));
  const url = `${cfg.baseUrl}${path}${qs.size ? `?${qs.toString()}` : ""}`;
  const ttl = opts.ttl ?? 300;

  const hit = memo.get(url);
  if (hit && hit.expires > Date.now()) return hit.value as CgResult<T>;
  const pending = inflight.get(url);
  if (pending) return (await pending) as CgResult<T>;

  const run = (async (): Promise<CgResult<unknown>> => {
    let lastStatus: number | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!takeBudget(cfg.budgetPerHour)) {
        return { ok: false, error: "budget", fetchedAt, endpoint, message: "Request budget for this hour is spent." };
      }
      try {
        const res = await fetch(url, {
          headers: { accept: "application/json", [cfg.header]: cfg.key as string },
          signal: AbortSignal.timeout(15_000),
          next: { revalidate: ttl },
        });
        lastStatus = res.status;
        if (res.ok) {
          const data = (await res.json()) as unknown;
          const result: CgResult<unknown> = { ok: true, data, fetchedAt: new Date().toISOString(), endpoint, status: res.status };
          remember(url, result, ttl);
          return result;
        }
        if (res.status === 404) {
          const r: CgResult<unknown> = { ok: false, error: "not_found", fetchedAt, endpoint, status: 404, message: "Not found." };
          remember(url, r, 120);
          return r;
        }
        if (res.status === 400 || res.status === 422) {
          const r: CgResult<unknown> = { ok: false, error: "unsupported", fetchedAt, endpoint, status: res.status, message: "Request not supported for this token or pool." };
          remember(url, r, 600);
          return r;
        }
        if (res.status === 401 || res.status === 403) {
          return { ok: false, error: "plan", fetchedAt, endpoint, status: res.status, message: "The API key was rejected or lacks access to this endpoint." };
        }
        if (res.status === 429 || res.status >= 500) {
          const retryAfter = Number(res.headers.get("retry-after"));
          await sleep(Math.min(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 600 * 3 ** attempt, 5_000));
          continue;
        }
        return { ok: false, error: "upstream", fetchedAt, endpoint, status: res.status, message: `Unexpected status ${res.status}.` };
      } catch {
        if (attempt === 2) return { ok: false, error: "network", fetchedAt, endpoint, message: "Could not reach CoinGecko." };
        await sleep(600 * 3 ** attempt);
      }
    }
    return {
      ok: false,
      error: lastStatus === 429 ? "rate_limited" : "upstream",
      fetchedAt,
      endpoint,
      status: lastStatus,
      message: lastStatus === 429 ? "CoinGecko rate limit reached. Try again in a minute." : "CoinGecko returned an error.",
    };
  })();

  inflight.set(url, run);
  try {
    return (await run) as CgResult<T>;
  } finally {
    inflight.delete(url);
  }
}
