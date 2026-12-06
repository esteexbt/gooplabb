import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyse } from "@/lib/analysis/analyse";
import { CHAINS } from "@/lib/chains";

// Responses shaped like the examples on docs.coingecko.com. Synthetic values.
const TOKEN = "So1Synthetic1111111111111111111111111111111";
const POOL = "Poo1Synthetic111111111111111111111111111111";
const H = 3600;
const START = 1_780_000_000;

const hourly = Array.from({ length: 200 }, (_, i) => {
  const c = i < 100 ? 0.001 + i * 0.00002 : i === 100 ? 0.003 : 0.0001;
  return [START + i * H, c, c * 1.01, c * 0.99, c, i < 101 ? 50_000 : 10];
});

function route(url: string): { status: number; body: unknown } {
  const u = new URL(url);
  const p = u.pathname.replace("/api/v3", "");
  if (p === `/onchain/networks/solana/tokens/${TOKEN}`)
    return {
      status: 200,
      body: {
        data: { id: `solana_${TOKEN}`, type: "token", attributes: { address: TOKEN, name: "Synthetic", symbol: "SYN", price_usd: "0.0001", volume_usd: { h24: "12" }, last_trade_timestamp: START + 199 * H } },
        included: [{ id: `solana_${POOL}`, type: "pool", attributes: { address: POOL, name: "SYN / SOL", pool_created_at: new Date(START * 1000).toISOString(), reserve_in_usd: "900" }, relationships: { dex: { data: { id: "raydium", type: "dex" } } } }],
      },
    };
  if (p.endsWith("/info")) return { status: 200, body: { data: { id: "x", attributes: { holders: { count: 50, distribution_percentage: { top_10: "41.5" } }, mint_authority: "no", freeze_authority: "no", developer_address: "Dev1111111111111111111111111111111111111111" } } } };
  if (p.endsWith("/ohlcv/day")) return { status: 200, body: { data: { attributes: { ohlcv_list: [[START, 0.001, 0.003, 0.001, 0.002, 1_000_000], [START + 86_400 * 4, 0.002, 0.003, 0.0001, 0.0001, 2_000_000], [START + 86_400 * 8, 0.0001, 0.0001, 0.0001, 0.0001, 20]] } } } };
  if (p.endsWith("/ohlcv/hour")) return { status: 200, body: { data: { attributes: { ohlcv_list: [...hourly].reverse() } } } };
  if (p.endsWith("/ohlcv/minute")) return { status: 200, body: { data: { attributes: { ohlcv_list: [] } } } };
  if (p.endsWith("/trades/range"))
    return {
      status: 200,
      body: {
        data: [
          { id: "1", type: "trade", attributes: { block_timestamp: new Date((START + 100 * H) * 1000).toISOString(), tx_hash: "t1", tx_from_address: "Whale1", kind: "sell", volume_in_usd: "90000" } },
          { id: "2", type: "trade", attributes: { block_timestamp: new Date((START + 101 * H) * 1000).toISOString(), tx_hash: "t2", tx_from_address: "Small1", kind: "sell", volume_in_usd: "5000" } },
          { id: "3", type: "trade", attributes: { block_timestamp: new Date((START + 101 * H) * 1000).toISOString(), tx_hash: "t3", tx_from_address: "Small2", kind: "buy", volume_in_usd: "4000", is_anomalous: true } },
        ],
        meta: { next_cursor: null },
      },
    };
  if (p.endsWith("/liquidity_events")) return { status: 400, body: { error: "unsupported dex" } };
  if (p.endsWith("/top_holders")) return { status: 200, body: { data: { attributes: { holders: [{ address: "Whale1", percentage: "3.2" }] } } } };
  if (p.endsWith("/top_traders")) return { status: 200, body: { data: { attributes: { traders: [{ address: "Whale1", total_sell_usd: "120000", realized_pnl_usd: "80000" }] } } } };
  if (p.endsWith("/holders_chart")) return { status: 200, body: { data: { attributes: { token_holders_list: [["2026-05-28T00:00:00Z", 10], ["2026-06-05T00:00:00Z", 900], ["2026-06-20T00:00:00Z", 50]] } } } };
  return { status: 404, body: {} };
}

describe("collect", () => {
  beforeEach(() => {
    vi.stubEnv("COINGECKO_API_KEY", "test-key-not-real");
    vi.stubEnv("COINGECKO_PLAN", "pro");
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      expect((init.headers as Record<string, string>)["x-cg-pro-api-key"]).toBe("test-key-not-real");
      const r = route(url);
      return new Response(JSON.stringify(r.body), { status: r.status, headers: { "content-type": "application/json" } });
    }));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("builds a dossier from docs-shaped responses and marks unsupported liquidity as a gap", async () => {
    const { collect } = await import("./collect");
    const d = await collect(CHAINS.solana, TOKEN);
    if ("error" in d) throw new Error(d.message);

    expect(d.primaryPool).toBe(POOL);
    expect(d.candles.hourly).toHaveLength(200);
    expect(d.candles.hourly[0]!.t).toBeLessThan(d.candles.hourly[1]!.t);
    expect(d.collapseTrades?.trades).toHaveLength(2); // anomalous trade dropped
    expect(d.coverage.liquidity?.status).toBe("unsupported");
    expect(d.info?.top10Pct).toBeCloseTo(0.415);
    expect(d.info?.mintAuthority).toBeNull();
    expect(d.holdersChart?.[1]?.[1]).toBe(900);

    const r = analyse(d);
    expect(r.verdict.cls).toBe("insider_dump");
    expect(r.verdict.confidence).toBe("medium"); // capped: no liquidity visibility
    expect(r.gaps.some((g) => g.source === "liquidity")).toBe(true);
  });

  it("reports a missing key without calling the API", async () => {
    vi.stubEnv("COINGECKO_API_KEY", "");
    const { collect } = await import("./collect");
    const d = await collect(CHAINS.solana, "So1Other111111111111111111111111111111111111");
    expect("error" in d && d.error).toBe("no_key");
  });
});
