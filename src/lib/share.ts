import type { Report, VerdictClass } from "@/lib/analysis/types";

/** Where the site lives. Share links and preview images must use the public domain, not a Vercel preview URL. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.gooplabb.com").replace(/\/$/, "");

/** Plain decimals, no subscript zeros: card fonts don't carry those glyphs. */
export function cardPrice(p: number | null | undefined): string {
  if (p == null || !Number.isFinite(p) || p <= 0) return "–";
  if (p >= 1000) return `$${Math.round(p).toLocaleString("en-US")}`;
  if (p >= 1) return `$${p.toFixed(2)}`;
  const decimals = Math.min(14, Math.ceil(-Math.log10(p)) + 1);
  return `$${p.toFixed(decimals).replace(/0+$/, "").replace(/\.$/, "")}`;
}


export function cardPct(v: number | null | undefined): string {
  if (v == null) return "–";
  if (v >= 0.999) return "over 99.9%";
  return `${Math.round(v * 100)}%`;
}

/** Words for a post on X. Plain, factual, and credits the data. */
export function shareText(report: Report): string {
  const { verdict, stats, token } = report;
  const tag = /^[A-Za-z0-9_]{1,12}$/.test(token.symbol) ? `$${token.symbol}` : token.name;
  const below = stats.drawdown != null && stats.drawdown >= 0.05 ? `, ${cardPct(stats.drawdown)} below its peak` : "";
  const lines: Record<VerdictClass, string> = {
    rug_pull: `${tag} died of a liquidity pull${below}.`,
    insider_dump: `${tag} died in an insider dump${below}.`,
    slow_bleed: `${tag} bled out slowly${below}.`,
    organic_fade: `${tag} faded out${below}.`,
    still_alive: `${tag} is still alive${below}.`,
    inconclusive: `${tag}: ${verdict.headline.toLowerCase()}${below}. The evidence doesn't point to one cause.`,
  };
  return `${lines[verdict.cls]}\n\nFull report on Gooplabb. Data by Coingecko API.`;
}

/** A link that opens X with the post written and the report link attached. */
export function shareOnXUrl(report: Report, path: string): string {
  const params = new URLSearchParams({ text: shareText(report), url: `${SITE_URL}${path}` });
  return `https://x.com/intent/post?${params.toString()}`;
}

/** File name for a downloaded card, e.g. gooplabb-QRL-report.png */
export function cardFileName(report: Report): string {
  const tag = (report.token.symbol || report.token.name).replace(/[^A-Za-z0-9]+/g, "").slice(0, 20) || report.token.address.slice(0, 6);
  return `gooplabb-${tag}-report.png`;
}
