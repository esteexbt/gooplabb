import type { Report } from "@/lib/analysis/types";
import { SITE_URL } from "@/lib/share";

/**
 * The compact, stable answer for trading agents and other programs: the token's state, the
 * cause if it's dead, the health checks if it's still trading, and the evidence behind both.
 * Field names only change with a new schema version.
 */
export interface AgentView {
  schema: "gooplabb.token.v1";
  token: { chain: string; address: string; name: string; symbol: string };
  /** "dead", "dying" (down 70%+), "alive", or "too_new" (not enough price history to judge a life). */
  state: "dead" | "dying" | "alive" | "too_new";
  verdict: {
    /** rug_pull, insider_dump, slow_bleed, organic_fade, still_alive or inconclusive. */
    cause: string;
    headline: string;
    /** high, medium or low; null when no cause is named. */
    confidence: string | null;
    explanation: string;
    time_of_death: string | null;
  };
  price: { now_usd: number | null; peak_usd: number | null; peak_at: string | null; below_peak: number | null };
  /** Null for dead tokens. */
  health: {
    watch: number;
    known: number;
    checks: { id: string; label: string; flag: "watch" | "clear" | "unknown"; finding: string; precedent: { text: string; source: string } | null }[];
  } | null;
  evidence: { id: string; label: string; value: number | null; display: string; used_in_verdict: boolean }[];
  /** What the report couldn't see. Read these before trusting a "clear". */
  gaps: string[];
  method: string;
  generated_at: string;
  report_url: string;
  data_source: "Data by Coingecko API";
  disclaimer: string;
}

const iso = (t: number | null) => (t ? new Date(t * 1000).toISOString() : null);

export function toAgentView(r: Report): AgentView {
  return {
    schema: "gooplabb.token.v1",
    token: { chain: r.chain, address: r.token.address, name: r.token.name, symbol: r.token.symbol },
    state: r.status === "insufficient" ? "too_new" : r.status,
    verdict: {
      cause: r.verdict.cls,
      headline: r.verdict.headline,
      confidence: r.verdict.confidence,
      explanation: r.verdict.explanation,
      time_of_death: iso(r.verdict.timeOfDeath),
    },
    price: { now_usd: r.stats.currentPrice, peak_usd: r.stats.peakPrice, peak_at: iso(r.stats.peakAt), below_peak: r.stats.drawdown },
    health: r.health
      ? {
          watch: r.health.watch,
          known: r.health.known,
          checks: r.health.checks.map((c) => ({
            id: c.id,
            label: c.label,
            flag: c.flag,
            finding: c.finding,
            precedent: c.precedent ? { text: c.precedent.text, source: c.precedent.source } : null,
          })),
        }
      : null,
    evidence: r.signals.map((s) => ({ id: s.id, label: s.label, value: s.value, display: s.display, used_in_verdict: !!s.supportsVerdict })),
    gaps: r.gaps.map((g) => g.message),
    method: r.method,
    generated_at: r.generatedAt,
    report_url: `${SITE_URL}/token/${r.token.address}`,
    data_source: "Data by Coingecko API",
    disclaimer: "Describes on-chain activity, not intent. Not financial advice.",
  };
}
