import type { Candle, Dossier, LiquidityEvent, Trade } from "@/lib/analysis/types";

/**
 * SYNTHETIC data for tests and the /demo page only.
 * These dossiers are generated, not fetched, and are always marked
 * `synthetic: true` so the UI labels them. Never use them as real data.
 */

export type Scenario = "rug_pull" | "insider_dump" | "slow_bleed" | "organic_fade" | "still_alive" | "thin";

/** The sample reports shown at /demo/<id>. ("thin" exists for tests only.) */
export const DEMO_SCENARIOS: { id: Scenario; name: string }[] = [
  { id: "rug_pull", name: "Liquidity pull" },
  { id: "insider_dump", name: "Insider dump" },
  { id: "slow_bleed", name: "Slow bleed" },
  { id: "organic_fade", name: "Faded out" },
  { id: "still_alive", name: "Still alive" },
];
export const isDemoScenario = (id: string): id is Scenario => DEMO_SCENARIOS.some((s) => s.id === id);

/** Made-up names so samples read naturally. None of these are real tokens. */
const SAMPLE_NAMES: Record<Scenario, string> = {
  rug_pull: "Moonwick",
  insider_dump: "Parcel",
  slow_bleed: "Driftfish",
  organic_fade: "Kettle",
  still_alive: "Halcyon",
  thin: "Newborn",
};

const HOUR = 3600;
const DAY = 86_400;
const T0 = 1_780_000_000; // fixed start so output is deterministic

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const wallet = (n: number) => `SampLe${"x".repeat(30)}W${String(n).padStart(4, "0")}`;

/** Build hourly candles from a price path function. */
function hourlyPath(hours: number, priceAt: (h: number) => number, volumeAt: (h: number) => number, seed = 1): Candle[] {
  const r = rng(seed);
  const out: Candle[] = [];
  let prev = priceAt(0);
  for (let h = 0; h < hours; h++) {
    const c = priceAt(h) * (1 + (r() - 0.5) * 0.04);
    const o = prev;
    out.push({ t: T0 + h * HOUR, o, h: Math.max(o, c) * (1 + r() * 0.02), l: Math.min(o, c) * (1 - r() * 0.02), c, v: Math.max(0, volumeAt(h) * (0.7 + r() * 0.6)) });
    prev = c;
  }
  return out;
}

function toDaily(hourly: Candle[]): Candle[] {
  const days = new Map<number, Candle[]>();
  for (const c of hourly) {
    const d = Math.floor(c.t / DAY) * DAY;
    days.set(d, [...(days.get(d) ?? []), c]);
  }
  return [...days.entries()].map(([t, cs]) => ({
    t,
    o: cs[0]!.o,
    h: Math.max(...cs.map((c) => c.h)),
    l: Math.min(...cs.map((c) => c.l)),
    c: cs.at(-1)!.c,
    v: cs.reduce((s, c) => s + c.v, 0),
  }));
}

function base(scenario: Scenario, hourly: Candle[], extra: Partial<Dossier> = {}): Dossier {
  const daily = toDaily(hourly);
  const last = hourly.at(-1)!;
  const collected = last.t + 2 * DAY;
  return {
    chain: "solana",
    collectedAt: new Date(collected * 1000).toISOString(),
    synthetic: true,
    token: {
      address: `Sample${scenario.replace("_", "")}TokenNotReal`,
      name: SAMPLE_NAMES[scenario],
      symbol: SAMPLE_NAMES[scenario].toUpperCase().slice(0, 5),
      imageUrl: null,
      priceUsd: last.c,
      reserveUsd: 1_200,
      volume24hUsd: last.v,
      lastTradeAt: last.t,
    },
    info: { holdersCount: 412, top10Pct: 0.38, mintAuthority: null, freezeAuthority: null, developerAddress: wallet(1), developerHoldingPct: 0.4, launchpadCompleted: true },
    pools: [{ address: "SyntheticPool111", name: `${SAMPLE_NAMES[scenario].toUpperCase().slice(0, 5)} / SOL`, dex: "pumpswap", createdAt: T0, reserveUsd: 1_200 }],
    primaryPool: "SyntheticPool111",
    candles: { daily, hourly, fine: [] },
    collapseTrades: null,
    liquidity: null,
    topHolders: [{ address: wallet(1), pct: 0.4 }, { address: wallet(7), pct: 3.1 }],
    topTraders: null,
    holdersChart: [
      [T0 + DAY, 300],
      [T0 + 3 * DAY, 2_400],
      [collected, 410],
    ],
    coverage: {
      token: { status: "ok", endpoint: "synthetic" },
      info: { status: "ok", endpoint: "synthetic" },
      ohlcvDaily: { status: "ok", endpoint: "synthetic", count: daily.length },
      ohlcvHourly: { status: "ok", endpoint: "synthetic", count: hourly.length },
    },
    ...extra,
  };
}

function sellsAround(t: number, spec: [walletN: number, usd: number][], crowd: number, crowdUsd: number, seed = 3): Trade[] {
  const r = rng(seed);
  const trades: Trade[] = spec.map(([w, usd], i) => ({ t: t + (i - 1) * 600, txHash: `synthtx${i}`, wallet: wallet(w), side: "sell", usd }));
  for (let i = 0; i < crowd; i++) {
    trades.push({ t: t + Math.floor((r() - 0.5) * 6 * HOUR), txHash: `synthcrowd${i}`, wallet: wallet(100 + i), side: r() > 0.3 ? "sell" : "buy", usd: crowdUsd * (0.5 + r()) });
  }
  return trades.sort((a, b) => a.t - b.t);
}

export function syntheticDossier(scenario: Scenario): Dossier {
  switch (scenario) {
    case "rug_pull": {
      const peakH = 80;
      const hourly = hourlyPath(
        24 * 20,
        (h) => (h < peakH ? 0.0001 + (0.0021 - 0.0001) * (h / peakH) : h === peakH ? 0.0021 : 0.00006),
        (h) => (h < peakH ? 20_000 + h * 1_500 : h === peakH ? 140_000 : 40),
      );
      const deathT = T0 + (peakH + 1) * HOUR;
      const liq: LiquidityEvent[] = [
        { t: T0 + 2 * HOUR, txHash: "synthadd1", wallet: wallet(2), kind: "add", usd: 160_000 },
        { t: T0 + 30 * HOUR, txHash: "synthadd2", wallet: wallet(9), kind: "add", usd: 40_000 },
        { t: deathT - 300, txHash: "synthremove1", wallet: wallet(2), kind: "remove", usd: 182_000 },
      ];
      return base(scenario, hourly, {
        liquidity: { events: liq, complete: true },
        collapseTrades: { from: deathT - 6 * HOUR, to: deathT + 6 * HOUR, trades: sellsAround(deathT, [[2, 9_000]], 60, 900), complete: true },
        coverage: { ...base(scenario, hourly).coverage, liquidity: { status: "ok", endpoint: "synthetic" }, trades: { status: "ok", endpoint: "synthetic" } },
      });
    }
    case "insider_dump": {
      const peakH = 120;
      const hourly = hourlyPath(
        24 * 25,
        (h) => (h <= peakH ? 0.0002 + 0.0028 * (h / peakH) : h <= peakH + 3 ? 0.003 * (1 - 0.27 * (h - peakH)) : 0.0004 * Math.exp(-(h - peakH) / 300)),
        (h) => (h <= peakH ? 30_000 + h * 800 : h <= peakH + 3 ? 160_000 : 300),
        5,
      );
      const deathT = T0 + (peakH + 2) * HOUR;
      return base(scenario, hourly, {
        collapseTrades: { from: deathT - 6 * HOUR, to: deathT + 6 * HOUR, trades: sellsAround(deathT, [[1, 61_000], [4, 38_000], [5, 24_000]], 50, 700), complete: true },
        liquidity: { events: [{ t: T0 + HOUR, txHash: "synthadd", wallet: wallet(2), kind: "add", usd: 85_000 }], complete: true },
        coverage: { ...base(scenario, hourly).coverage, liquidity: { status: "ok", endpoint: "synthetic" }, trades: { status: "ok", endpoint: "synthetic" } },
      });
    }
    case "slow_bleed": {
      const peakH = 24 * 5;
      const hourly = hourlyPath(
        24 * 40,
        (h) => (h <= peakH ? 0.001 + 0.004 * (h / peakH) : 0.005 * Math.pow(0.9, (h - peakH) / 24)),
        (h) => (h <= peakH ? 50_000 : 50_000 * Math.pow(0.85, (h - peakH) / 24)),
        7,
      );
      return base(scenario, hourly);
    }
    case "organic_fade": {
      const peakH = 24 * 4;
      const hourly = hourlyPath(
        24 * 45,
        (h) => (h <= peakH ? 0.002 + 0.002 * (h / peakH) : 0.004 * (0.18 + 0.82 * Math.exp(-(h - peakH) / 200))),
        (h) => (h <= peakH ? 40_000 : 40_000 * Math.exp(-(h - peakH) / 90)),
        9,
      );
      return base(scenario, hourly);
    }
    case "still_alive": {
      const hourly = hourlyPath(24 * 14, (h) => 0.001 * (1 + h / 200), () => 30_000, 11);
      return base(scenario, hourly);
    }
    case "thin":
      return base(scenario, hourlyPath(3, () => 0.001, () => 100), { candles: { daily: [], hourly: hourlyPath(3, () => 0.001, () => 100), fine: [] } });
  }
}
