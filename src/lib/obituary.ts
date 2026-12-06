import { THRESHOLDS as T } from "@/lib/analysis/config";
import type { PoolResource } from "@/lib/coingecko/types";
import { cleanText, hasHiddenChars } from "@/lib/format";

/** A token that collapsed in the last 24 hours after real trading. */
export interface ObituaryEntry {
  mint: string;
  pool: string;
  symbol: string;
  quote: string;
  dex: string | null;
  /** 24-hour price change as a fraction, e.g. -0.97. */
  change24h: number;
  volume24hUsd: number;
  liquidityUsd: number | null;
  poolCreatedAt: string | null;
  /** The name used hidden direction or zero-width characters. */
  hiddenChars: boolean;
}

// Base tokens that are never "the token that died" in a pair.
const NOT_SUBJECTS = new Set([
  "So11111111111111111111111111111111111111112", // wrapped SOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

const mintOf = (id: string | undefined): string | null => {
  if (!id) return null;
  const i = id.indexOf("_");
  return i >= 0 ? id.slice(i + 1) : id;
};

/**
 * Picks tokens that lost at least 90% in 24 hours while still trading at least
 * $20K in that time, one entry per token (its busiest pool), biggest first.
 * Pure: takes pool lists, returns entries. No network calls.
 */
export function screenDeaths(pools: PoolResource[]): ObituaryEntry[] {
  const best = new Map<string, ObituaryEntry>();
  for (const p of pools) {
    const a = p.attributes ?? {};
    const mint = mintOf(p.relationships?.base_token?.data?.id);
    if (!mint || NOT_SUBJECTS.has(mint)) continue;
    const change = num(a.price_change_percentage?.h24);
    const volume = num(a.volume_usd?.h24);
    if (change === null || volume === null) continue;
    if (change / 100 > -T.obituary.minDrop24h) continue;
    if (volume < T.obituary.minVolume24hUsd) continue;

    const rawName = a.name ?? "";
    const [base = "?", quote = "?"] = cleanText(rawName).split(" / ");
    const entry: ObituaryEntry = {
      mint,
      pool: a.address ?? mintOf(p.id) ?? "",
      symbol: base.trim() || "?",
      quote: quote.trim(),
      dex: p.relationships?.dex?.data?.id ?? null,
      change24h: Math.max(-1, change / 100),
      volume24hUsd: volume,
      liquidityUsd: num(a.reserve_in_usd),
      poolCreatedAt: a.pool_created_at ?? null,
      hiddenChars: hasHiddenChars(rawName),
    };
    const prev = best.get(mint);
    if (!prev || entry.volume24hUsd > prev.volume24hUsd) best.set(mint, entry);
  }
  return [...best.values()].sort((x, y) => y.volume24hUsd - x.volume24hUsd).slice(0, T.obituary.maxEntries);
}
