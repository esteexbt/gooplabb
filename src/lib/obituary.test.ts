import { describe, expect, it } from "vitest";
import type { PoolResource } from "@/lib/coingecko/types";
import { cleanText, hasHiddenChars } from "@/lib/format";
import { screenDeaths } from "@/lib/obituary";

function pool(mint: string, name: string, change: string, volume: string, opts: { reserve?: string; dex?: string; addr?: string } = {}): PoolResource {
  return {
    id: `solana_${opts.addr ?? mint + "pool"}`,
    type: "pool",
    attributes: {
      address: opts.addr ?? `${mint}pool`,
      name,
      pool_created_at: "2026-12-06T10:00:00Z",
      reserve_in_usd: opts.reserve ?? "100",
      volume_usd: { h24: volume },
      price_change_percentage: { h24: change },
    },
    relationships: { base_token: { data: { id: `solana_${mint}`, type: "token" } }, dex: { data: { id: opts.dex ?? "pumpswap", type: "dex" } } },
  } as PoolResource;
}

describe("screenDeaths", () => {
  it("keeps tokens down 90%+ with real trading, biggest first", () => {
    const out = screenDeaths([
      pool("A", "AAA / SOL", "-97", "150000"),
      pool("B", "BBB / SOL", "-99", "40000"),
      pool("C", "CCC / SOL", "-60", "900000"), // not down enough
      pool("D", "DDD / SOL", "-100", "5000"), // barely traded
    ]);
    expect(out.map((e) => e.symbol)).toEqual(["AAA", "BBB"]);
    expect(out[0]!.change24h).toBeCloseTo(-0.97);
  });

  it("keeps one entry per token, using its busiest pool", () => {
    const out = screenDeaths([pool("A", "AAA / SOL", "-95", "30000", { addr: "p1" }), pool("A", "AAA / USDC", "-96", "80000", { addr: "p2" })]);
    expect(out).toHaveLength(1);
    expect(out[0]!.pool).toBe("p2");
  });

  it("skips SOL and stablecoins as the subject", () => {
    expect(screenDeaths([pool("So11111111111111111111111111111111111111112", "SOL / X", "-99", "999999")])).toHaveLength(0);
  });

  it("strips hidden direction characters and flags them", () => {
    const out = screenDeaths([pool("W", "‮nerraW / SOL", "-100", "50000")]);
    expect(out[0]!.symbol).toBe("nerraW");
    expect(out[0]!.hiddenChars).toBe(true);
  });
});

describe("hidden characters", () => {
  it("detects and removes them", () => {
    expect(hasHiddenChars("‮MUEROL")).toBe(true);
    expect(hasHiddenChars("BONK")).toBe(false);
    expect(cleanText("A​B⁦C")).toBe("ABC");
  });
});
