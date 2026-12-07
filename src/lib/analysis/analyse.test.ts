import { healthChecks } from "./health";
import { describe, expect, it } from "vitest";
import { analyse } from "./analyse";
import { locateCollapse } from "./series";
import { syntheticDossier } from "@/lib/demo/synthetic";
import type { Dossier } from "./types";

describe("analyse (synthetic scenarios)", () => {
  it("names a liquidity pull when most liquidity leaves right before the crash", () => {
    const r = analyse(syntheticDossier("rug_pull"));
    expect(r.status).toBe("dead");
    expect(r.verdict.cls).toBe("rug_pull");
    expect(r.verdict.confidence).toBe("high");
    expect(r.verdict.timeOfDeath).not.toBeNull();
    expect(r.wallets[0]?.roles).toContain("liquidity_remover");
    expect(r.signals.find((s) => s.id === "removal_share")?.supportsVerdict).toBe(true);
  });

  it("names an insider dump when three wallets dominate collapse selling", () => {
    const r = analyse(syntheticDossier("insider_dump"));
    expect(r.verdict.cls).toBe("insider_dump");
    expect(r.signals.find((s) => s.id === "top3_share")!.value!).toBeGreaterThan(0.5);
    expect(r.wallets.some((w) => w.roles.includes("developer") && w.roles.includes("collapse_seller"))).toBe(true);
  });

  it("names a slow bleed for a long, steady decline", () => {
    const r = analyse(syntheticDossier("slow_bleed"));
    expect(r.verdict.cls).toBe("slow_bleed");
    expect(r.verdict.timeOfDeath).toBeNull();
  });

  it("names a fade when activity disappears without a crash", () => {
    const r = analyse(syntheticDossier("organic_fade"));
    expect(r.status).not.toBe("alive");
    expect(r.verdict.cls).toBe("organic_fade");
  });

  it("does not name a cause for a token that is still trading near its high", () => {
    const r = analyse(syntheticDossier("still_alive"));
    expect(r.status).toBe("alive");
    expect(r.verdict.cls).toBe("still_alive");
    expect(r.verdict.confidence).toBeNull();
  });

  it("refuses to analyse when there is too little history", () => {
    const r = analyse(syntheticDossier("thin"));
    expect(r.status).toBe("insufficient");
    expect(r.verdict.cls).toBe("inconclusive");
    expect(r.signals).toHaveLength(0);
  });
});

describe("honesty rules", () => {
  it("returns inconclusive for a sharp crash when trades and liquidity are unavailable", () => {
    const d: Dossier = { ...syntheticDossier("rug_pull"), liquidity: null, collapseTrades: null };
    d.coverage = { ...d.coverage, liquidity: { status: "unsupported", endpoint: "x" }, trades: { status: "plan", endpoint: "x" } };
    const r = analyse(d);
    expect(r.verdict.cls).toBe("inconclusive");
    expect(r.verdict.headline).toMatch(/cause not visible/i);
    expect(r.gaps.map((g) => g.source)).toEqual(expect.arrayContaining(["liquidity", "trades"]));
  });

  it("caps confidence when liquidity data is partial", () => {
    const d = syntheticDossier("rug_pull");
    d.liquidity = { ...d.liquidity!, complete: false };
    expect(analyse(d).verdict.confidence).toBe("medium");
  });

  it("gives every signal at least one source", () => {
    for (const s of ["rug_pull", "insider_dump", "slow_bleed", "organic_fade", "still_alive"] as const) {
      for (const sig of analyse(syntheticDossier(s)).signals) expect(sig.sources.length).toBeGreaterThan(0);
    }
  });

  it("gives every key moment a value to show", () => {
    for (const k of ["rug_pull", "insider_dump", "slow_bleed"] as const) {
      const r = analyse(syntheticDossier(k));
      for (const e of r.events) expect(e.amount, `${k} ${e.kind}`).toBeTruthy();
      expect(r.events.find((e) => e.kind === "launch")?.pool).toBeTruthy();
    }
  });

  it("is deterministic", () => {
    const d = syntheticDossier("insider_dump");
    expect(JSON.stringify(analyse(d))).toBe(JSON.stringify(analyse(d)));
  });

  it("describes wallet behaviour without accusing anyone", () => {
    for (const s of ["rug_pull", "insider_dump"] as const) {
      const text = JSON.stringify(analyse(syntheticDossier(s)).wallets);
      expect(text).not.toMatch(/scam|fraud|criminal|thief|stole/i);
    }
  });
});

describe("real-data cases", () => {
  it("catches a liquidity pull when the pool's starting liquidity was never recorded as an add", () => {
    // Shape seen on a real Meteora DAMM v2 token: one remove event, no adds, a few dollars left in the pool.
    const d = syntheticDossier("rug_pull");
    d.liquidity = { events: d.liquidity!.events.filter((e) => e.kind === "remove").map((e) => ({ ...e, wallet: d.info!.developerAddress! })), complete: true };
    d.pools = d.pools.map((p) => ({ ...p, reserveUsd: 6.25 }));
    const r = analyse(d);
    expect(r.verdict.cls).toBe("rug_pull");
    expect(r.verdict.explanation).toMatch(/(Nearly all|About \d+%) of the pool's liquidity/);
    expect(r.verdict.explanation).toMatch(/developer address/);
    expect(r.signals.find((s) => s.id === "dev_removed")?.tone).toBe("bad");
  });

  it("does not blame 'spread selling' when almost nothing was sold", () => {
    const d = syntheticDossier("rug_pull");
    d.liquidity = null;
    // One small sale right at the time of death, inside the fall.
    const deathT = analyse(d).verdict.timeOfDeath!;
    d.collapseTrades = { ...d.collapseTrades!, trades: [{ t: deathT, txHash: "x", wallet: "W1", side: "sell", usd: 705 }] };
    const r = analyse(d);
    expect(r.verdict.headline).toBe("Sharp collapse on thin trading");
    expect(r.verdict.explanation).not.toMatch(/spread across 1 wallets/);
  });

  it("flags tickers that use look-alike letters", () => {
    const d = syntheticDossier("slow_bleed");
    d.token = { ...d.token, name: "Tether", symbol: "U\u0405DT" };
    expect(analyse(d).signals.find((s) => s.id === "lookalike")?.display).toMatch(/U\+0405/);
  });
});

describe("dumps spread over many wallets", () => {
  // 60 wallets sell about the same amount each, so no three stand out.
  const spread = () => {
    const d = syntheticDossier("insider_dump");
    const from = d.collapseTrades!.from;
    const trades = Array.from({ length: 60 }, (_, i) => ({ t: from + 3 * 3600 + i * 60, txHash: `s${i}`, wallet: `W${i}`, side: "sell" as const, usd: 2_000 }));
    d.collapseTrades = { ...d.collapseTrades!, trades };
    return d;
  };
  const boughtAtLaunch = (wallets: string[]) => ({
    from: 1_700_000_000,
    to: 1_700_000_900,
    trades: wallets.map((w, i) => ({ t: 1_700_000_000 + i, txHash: `b${i}`, wallet: w, side: "buy" as const, usd: 500 })),
    complete: true,
  });

  it("names an insider dump when wallets that bought at launch did most of the selling", () => {
    const d = spread();
    d.launchTrades = boughtAtLaunch(Array.from({ length: 45 }, (_, i) => `W${i}`));
    const r = analyse(d);
    expect(r.signals.find((s) => s.id === "top3_share")!.value!).toBeLessThan(0.5);
    expect(r.verdict.cls).toBe("insider_dump");
    expect(r.verdict.confidence).not.toBe("high");
    expect(r.verdict.explanation).toMatch(/first 15 minutes/);
    expect(r.signals.find((s) => s.id === "launch_buyer_share")?.supportsVerdict).toBe(true);
    expect(r.wallets.some((w) => w.roles.includes("launch_buyer"))).toBe(true);
  });

  it("doesn't when launch buyers sold only a small part", () => {
    const d = spread();
    d.launchTrades = boughtAtLaunch(["W1", "W2", "W3", "W4", "W5"]);
    const r = analyse(d);
    expect(r.verdict.cls).not.toBe("insider_dump");
  });

  it("names an insider dump when the developer address sold a real part of the fall", () => {
    const d = spread();
    const dev = d.info!.developerAddress!;
    const t = d.collapseTrades!.trades[0]!.t;
    d.collapseTrades!.trades.push({ t, txHash: "dev", wallet: dev, side: "sell", usd: 30_000 }); // 20% of $150K
    const r = analyse(d);
    expect(r.verdict.cls).toBe("insider_dump");
    expect(r.verdict.explanation).toMatch(/developer address sold \$30/);
    expect(r.signals.find((s) => s.id === "dev_sold")?.supportsVerdict).toBe(true);
  });

  it("doesn't when the developer sold only a sliver", () => {
    const d = spread();
    const t = d.collapseTrades!.trades[0]!.t;
    d.collapseTrades!.trades.push({ t, txHash: "dev", wallet: d.info!.developerAddress!, side: "sell", usd: 6_000 }); // 5%
    const r = analyse(d);
    expect(r.verdict.cls).not.toBe("insider_dump");
    expect(r.verdict.explanation).toMatch(/developer address sold/);
  });

  it("ignores wallets that only sold in the launch window", () => {
    const d = spread();
    d.launchTrades = { ...boughtAtLaunch([]), trades: Array.from({ length: 45 }, (_, i) => ({ t: 1_700_000_000 + i, txHash: `x${i}`, wallet: `W${i}`, side: "sell" as const, usd: 500 })) };
    expect(analyse(d).verdict.cls).not.toBe("insider_dump");
  });
});

describe("long declines", () => {
  it("finds the 90% point in daily candles when hourly ones end before it", () => {
    // Peak on day 5, then 6% a day down: 90% below the peak around day 42.
    // Hourly candles only cover the first 30 days, like a real fetch around the peak.
    const t0 = 1_700_000_000;
    const day = (i: number) => {
      const close = i <= 5 ? 1 + i * 0.2 : 2 * 0.94 ** (i - 5);
      return { t: t0 + i * 86_400, o: close, h: close, l: close, c: close, v: 10_000 * 0.9 ** Math.max(0, i - 5) };
    };
    const daily = Array.from({ length: 120 }, (_, i) => day(i));
    const hourly = Array.from({ length: 30 * 24 }, (_, h) => {
      const i = Math.floor(h / 24);
      const a = day(i).c;
      const b = day(i + 1).c;
      const close = a + ((b - a) * (h % 24)) / 24;
      return { t: t0 + h * 3600, o: close, h: close, l: close, c: close, v: 400 };
    });
    const d = syntheticDossier("slow_bleed");
    d.candles = { daily, hourly, fine: [] };
    d.collapseTrades = null;
    d.liquidity = null;
    d.token = { ...d.token, priceUsd: daily.at(-1)!.c, lastTradeAt: daily.at(-1)!.t };
    const r = analyse(d, new Date((daily.at(-1)!.t + 3600) * 1000));
    const ninety = r.signals.find((s) => s.id === "days_to_ninety");
    expect(ninety?.value).not.toBeNull();
    expect(ninety!.value!).toBeGreaterThan(30);
    expect(r.verdict.cls).toBe("slow_bleed");
  });
});

describe("price spikes", () => {
  it("ignores a one-day spike on thin volume instead of calling it a peak and a collapse", () => {
    const c = (i: number, close: number, v = 1000) => ({ t: 1_700_000_000 + i * 86_400, o: close, h: close, l: close, c: close, v });
    const daily = Array.from({ length: 40 }, (_, i) => c(i, 1 + (i % 3) * 0.001));
    daily[20] = c(20, 4.8, 50); // stablecoin prints $4.80 for one day on almost nothing
    const d = syntheticDossier("still_alive");
    d.candles = { daily, hourly: [], fine: [] };
    d.token = { ...d.token, priceUsd: 1 };
    const r = analyse(d);
    expect(r.status).toBe("alive");
    expect(r.stats.peakPrice!).toBeLessThan(1.01);
    expect(r.gaps.some((g) => /price spike/.test(g.message))).toBe(true);
  });

  it("keeps a real pump that came with volume", () => {
    const c = (i: number, close: number, v = 1000) => ({ t: 1_700_000_000 + i * 3600, o: close, h: close, l: close, c: close, v });
    const hourly = Array.from({ length: 40 }, (_, i) => c(i, 1));
    hourly[20] = c(20, 6, 90_000);
    const d = syntheticDossier("rug_pull");
    d.candles = { daily: [], hourly, fine: [] };
    expect(analyse(d).stats.peakPrice).toBe(6);
  });
});

describe("story", () => {
  it("tells launch, peak, collapse and today for a rug, without repeating dates", () => {
    const r = analyse(syntheticDossier("rug_pull"));
    expect(r.story.map((s) => s.stage)).toEqual(["launch", "peak", "collapse", "today"]);
    expect(r.story.find((s) => s.stage === "collapse")!.text).toMatch(/liquidity was pulled by one wallet/);
    expect(r.story.some((s) => /\b(19|20)\d{2}\b/.test(s.text))).toBe(false);
  });

  it("describes a decline instead of a collapse for a slow bleed", () => {
    expect(analyse(syntheticDossier("slow_bleed")).story.map((s) => s.stage)).toContain("decline");
  });

  it("does not claim selling evidence when no trades were found", () => {
    const d = syntheticDossier("rug_pull");
    d.liquidity = null;
    d.collapseTrades = { ...d.collapseTrades!, trades: [] };
    const r = analyse(d);
    expect(r.verdict.cls).toBe("inconclusive");
    expect(r.signals.find((s) => s.id === "collapse_sells")).toBeUndefined();
    expect(r.verdict.explanation).not.toMatch(/0 wallets/);
  });
});

describe("locateCollapse", () => {
  it("ignores a one-candle wick when finding the peak", () => {
    const c = (t: number, close: number, high = close) => ({ t, o: close, h: high, l: close, c: close, v: 1 });
    const found = locateCollapse([c(0, 1), c(3600, 2, 50), c(7200, 3), c(10800, 0.5), c(14400, 0.4)], 6 * 3600)!;
    expect(found.peakClose).toBe(3);
    expect(found.drop).toBeCloseTo(1 - 0.4 / 3, 5);
    expect(found.deathT).toBe(10800);
  });
});

describe("young tokens", () => {
  // Seen live on the Obituary: a token four hours old, down 99.9%, reported "Still alive"
  // because its one daily candle was both its peak and its present.
  function youngDossier(withFine: boolean): Dossier {
    const d = syntheticDossier("rug_pull");
    const now = Math.floor(new Date(d.collectedAt).getTime() / 1000);
    const t0 = now - 4 * 3600;
    const fine = Array.from({ length: 48 }, (_, i) => {
      const p = i < 30 ? 0.001 * (1 + i / 5) : 0.000005;
      return { t: t0 + i * 300, o: p, h: p, l: p, c: p, v: 5_000 };
    });
    const hourly = [0, 12, 24, 36].map((i) => ({ ...fine[i + 11]!, t: t0 + (i / 12) * 3600 }));
    d.candles = {
      daily: [{ t: Math.floor(t0 / 86_400) * 86_400, o: 0.001, h: 0.007, l: 0.000005, c: 0.000005, v: 240_000 }],
      hourly,
      fine: withFine ? fine : [],
    };
    d.pools = d.pools.map((p) => ({ ...p, createdAt: t0 }));
    d.token = { ...d.token, priceUsd: 0.000005, lastTradeAt: now - 60 };
    return d;
  }

  it("reads a token that is only hours old from 5-minute candles", () => {
    const r = analyse(youngDossier(true));
    expect(r.status).toBe("dead");
    expect(r.verdict.cls).not.toBe("still_alive");
    expect(r.series.resolution).toBe("minute");
    expect(r.verdict.deathPrecision).toBe("minute");
  });

  it("says there is too little history rather than 'still alive' when only one daily candle exists", () => {
    const r = analyse(youngDossier(false));
    expect(r.status).toBe("insufficient");
  });
});

describe("health check", () => {
  const now = 1_800_000_000;
  const base = () => {
    const d = syntheticDossier("slow_bleed");
    d.token = { ...d.token, reserveUsd: 50_000, marketCapUsd: 1_000_000 };
    d.info = { ...d.info!, top10Pct: 0.3, developerHoldingPct: 1, mintAuthority: null, freezeAuthority: null };
    d.recentTrades = { from: now - 86_400, to: now, trades: [], complete: true };
    d.liquidity = { events: [], complete: true };
    d.coverage = { ...d.coverage, liquidity: { status: "ok", endpoint: "x" } };
    d.holdersChart = [[now - 40 * 86_400, 1000], [now - 30 * 86_400, 1000], [now, 1050]];
    return d;
  };
  const byId = (d: ReturnType<typeof base>) => Object.fromEntries(healthChecks(d, now).map((c) => [c.id, c]));

  it("finds nothing to watch in a healthy-looking token", () => {
    const checks = healthChecks(base(), now);
    expect(checks.filter((c) => c.flag === "watch")).toEqual([]);
    expect(checks.every((c) => !c.precedent)).toBe(true);
  });

  it("flags each condition and cites a documented collapse", () => {
    const d = base();
    d.info = { ...d.info!, top10Pct: 0.82, developerHoldingPct: 12, mintAuthority: "Someone" };
    d.token = { ...d.token, reserveUsd: 8_000 }; // 0.8% of market cap
    d.recentTrades!.trades = [
      { t: now - 100, txHash: "a", wallet: "A", side: "sell", usd: 9_000 },
      { t: now - 90, txHash: "b", wallet: "B", side: "sell", usd: 500 },
      { t: now - 80, txHash: "c", wallet: "C", side: "sell", usd: 400 },
      { t: now - 70, txHash: "d", wallet: "D", side: "sell", usd: 300 },
    ];
    d.liquidity = { events: [{ t: now - 2 * 86_400, txHash: "r", wallet: "X", kind: "remove", usd: 20_000 }], complete: true };
    d.holdersChart = [[now - 30 * 86_400, 1000], [now, 700]];
    const c = byId(d);
    for (const id of ["holders", "developer", "authority", "depth", "selling", "liquidity", "holder_trend"]) expect(c[id]!.flag).toBe("watch");
    expect(c.holders!.precedent?.text).toMatch(/Hawk Tuah/);
    expect(c.liquidity!.precedent?.text).toMatch(/LIBRA/);
    expect(c.authority!.precedent).toBeUndefined(); // no documented case in the set, so none is claimed
  });

  it("says when there's no data instead of guessing", () => {
    const d = base();
    d.info = null;
    d.recentTrades = null;
    d.coverage = { ...d.coverage, liquidity: { status: "unsupported", endpoint: "x" } };
    const c = byId(d);
    expect(c.holders!.flag).toBe("unknown");
    expect(c.selling!.flag).toBe("unknown");
    expect(c.liquidity!.flag).toBe("unknown");
  });

  it("is left out of a dead token's report", () => {
    expect(analyse(syntheticDossier("rug_pull")).health).toBeNull();
  });
});
