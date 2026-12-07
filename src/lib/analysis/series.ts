import type { Candle, Unix } from "./types";

/** Sort by time and drop duplicate timestamps and unusable rows. */
export function clean(candles: Candle[]): Candle[] {
  const seen = new Set<number>();
  return candles
    .filter((c) => Number.isFinite(c.t) && Number.isFinite(c.c) && c.c > 0 && !seen.has(c.t) && (seen.add(c.t), true))
    .sort((a, b) => a.t - b.t);
}

interface CollapseFinding {
  peakIdx: number;
  peakT: Unix;
  peakClose: number;
  /** Largest fall within one collapse window after the peak (0..1). */
  drop: number;
  /** Start of that window (close of the candle before it). */
  windowStart: Unix | null;
  /** Candle with the largest single fall inside that window. */
  deathT: Unix | null;
}

/**
 * Find the peak (highest close, so single-trade wicks don't count) and the
 * sharpest fall after it. windowSec is the length of the window a fall is
 * measured over; for daily candles pass 86400.
 */
export function locateCollapse(series: Candle[], windowSec: number): CollapseFinding | null {
  if (series.length === 0) return null;
  let peakIdx = 0;
  series.forEach((c, i) => {
    if (c.c > series[peakIdx]!.c) peakIdx = i;
  });
  const peak = series[peakIdx]!;
  let best = { drop: 0, startIdx: -1, endIdx: -1 };

  for (let i = peakIdx + 1; i < series.length; i++) {
    const ref = series[i - 1]!.c;
    const limit = series[i - 1]!.t + windowSec;
    let min = Infinity;
    let j = i;
    let endIdx = i;
    while (j < series.length && series[j]!.t <= limit) {
      if (series[j]!.c < min) {
        min = series[j]!.c;
        endIdx = j;
      }
      j++;
    }
    if (min === Infinity) continue;
    const drop = 1 - min / ref;
    if (drop > best.drop) best = { drop, startIdx: i, endIdx };
  }

  if (best.startIdx < 0) {
    return { peakIdx, peakT: peak.t, peakClose: peak.c, drop: 0, windowStart: null, deathT: null };
  }

  let deathIdx = best.startIdx;
  let worst = -Infinity;
  for (let k = best.startIdx; k <= best.endIdx; k++) {
    const fall = 1 - series[k]!.c / series[k - 1]!.c;
    if (fall > worst) {
      worst = fall;
      deathIdx = k;
    }
  }
  return {
    peakIdx,
    peakT: peak.t,
    peakClose: peak.c,
    drop: best.drop,
    windowStart: series[best.startIdx - 1]!.t,
    deathT: series[deathIdx]!.t,
  };
}

/** Within [from, to], the start of the fine candle with the largest single fall. */
export function refineDeath(fine: Candle[], from: Unix, to: Unix): Unix | null {
  const inside = fine.filter((c) => c.t >= from && c.t <= to);
  if (inside.length < 2) return null;
  let bestT: Unix | null = null;
  let worst = 0;
  for (let k = 1; k < inside.length; k++) {
    const fall = 1 - inside[k]!.c / inside[k - 1]!.c;
    if (fall > worst) {
      worst = fall;
      bestT = inside[k]!.t;
    }
  }
  return bestT;
}

/** First time after the peak that price closes at or below (1 - fraction) of the peak. */
export function firstBelow(series: Candle[], peakIdx: number, fraction: number): Unix | null {
  const peak = series[peakIdx];
  if (!peak) return null;
  for (let i = peakIdx + 1; i < series.length; i++) {
    if (series[i]!.c <= peak.c * (1 - fraction)) return series[i]!.t;
  }
  return null;
}

/** Sum volume into UTC days. */
export function dailyVolumes(candles: Candle[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const c of candles) {
    const day = Math.floor(c.t / 86_400) * 86_400;
    out.set(day, (out.get(day) ?? 0) + c.v);
  }
  return out;
}

type Resolution = "minute" | "hour" | "day";

/**
 * The window searched for trades and liquidity changes around the time of death.
 * A candle's timestamp is its start, so for daily candles the fall happened some
 * time during that day: search the whole day plus the margin on each side.
 */
export function evidenceWindow(deathT: Unix, resolution: Resolution, marginHours: number): { from: Unix; to: Unix } {
  const margin = marginHours * 3600;
  const candle = resolution === "day" ? 86_400 : resolution === "hour" ? 3600 : 300;
  return { from: deathT - margin, to: deathT + candle + margin };
}

/**
 * The fall itself: from just before the sharpest drop began to just after the time of death.
 * Selling is measured here, not in a wide window, so the trades that caused the drop aren't
 * buried under the panic selling and bots that follow it.
 */
export function fallWindow(windowStart: Unix, deathT: Unix, resolution: Resolution, marginHours: number): { from: Unix; to: Unix } {
  const margin = marginHours * 3600;
  const candle = resolution === "day" ? 86_400 : resolution === "hour" ? 3600 : 300;
  return { from: Math.min(windowStart, deathT) - margin, to: deathT + candle + margin };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/**
 * One-candle price spikes on almost no volume are usually a few odd trades in a thin
 * pool, not a real top (a stablecoin printing $4.80 for one day). A candle is treated
 * as a spike when its close is more than `factor` times the typical close on both sides
 * AND it traded no more than the candles around it. Real pumps come with volume and are kept.
 */
export function removeSpikes(series: Candle[], factor = 3, k = 3): { candles: Candle[]; spikes: Candle[] } {
  const spikes: Candle[] = [];
  const out = series.map((c, i) => {
    const before = series.slice(Math.max(0, i - k), i);
    const after = series.slice(i + 1, i + 1 + k);
    if (before.length < 2 || after.length < 2) return c;
    const ref = Math.max(median(before.map((x) => x.c)), median(after.map((x) => x.c)));
    const typicalVolume = median([...before, ...after].map((x) => x.v));
    if (c.c > factor * ref && c.v <= typicalVolume * 1.5) {
      spikes.push(c);
      const level = median([...before, ...after].map((x) => x.c));
      return { ...c, o: level, h: level, l: level, c: level };
    }
    return c;
  });
  return { candles: out, spikes };
}

/**
 * The part of a life worth drawing in a small chart: launch to a little after death.
 * Without this, a token that died within hours and then sat flat for days becomes a
 * thin spike against the left edge.
 */
export function zoomToDeath(candles: Candle[], deathT: number | null): Candle[] {
  if (!deathT || candles.length < 2) return candles;
  const life = Math.max(deathT - candles[0]!.t, 6 * 3600);
  const zoomed = candles.filter((c) => c.t <= deathT + life * 1.4);
  return zoomed.length >= 4 ? zoomed : candles;
}
