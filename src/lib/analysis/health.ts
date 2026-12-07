import { pct, usd } from "@/lib/format";
import { THRESHOLDS as T } from "./config";
import type { Dossier, HealthCheck } from "./types";

/**
 * Documented collapses where each condition mattered. Every one has a public source, and the same
 * tokens are in the accuracy test (data/accuracy/cases.json). Shown only next to a "watch" flag.
 */
const PRECEDENT: Partial<Record<HealthCheck["id"], HealthCheck["precedent"]>> = {
  holders: {
    text: "Insiders and snipers held 80–90% of Hawk Tuah's supply at launch. It fell 91% in under three hours.",
    source: "https://cointelegraph.com/news/hawk-tuah-memecoin-dumps-90-percent-outrage-token-launch-insider",
    sourceLabel: "Cointelegraph",
  },
  developer: {
    text: "DJT's largest holder sold everything in one transaction, and the price fell 90% in seconds.",
    source: "https://coindesk.com/markets/2024/08/06/trump-themed-djt-token-issued-by-martin-shkreli-suddenly-dives-90",
    sourceLabel: "CoinDesk",
  },
  depth: {
    text: "Doraemon's pool was thin enough that one wallet selling its 2.5M tokens took the price down 99% within minutes.",
    source: "https://cryptopotato.com/was-doraemon-dorae-the-latest-solana-based-meme-coin-to-be-rug-pulled/",
    sourceLabel: "CryptoPotato",
  },
  selling: {
    text: "One wallet sold 7.68M Ralph tokens within an hour, and the price fell about 80% in four hours.",
    source: "https://ambcrypto.com/ralph-memecoin-collapses-by-97-after-developer-sale-sparks-backlash-details/",
    sourceLabel: "AMBCrypto",
  },
  liquidity: {
    text: "Wallets tied to LIBRA's creator pulled about $99M of liquidity within hours of launch.",
    source: "https://www.benzinga.com/25/02/43839293/entitied-tied-to-libra-token-creator-reportedly-removed-99-million-in-liquiditytraders-lost-over-250-million-in-scam",
    sourceLabel: "Benzinga",
  },
};

const DAY = 86_400;

/**
 * Warning-sign checks for a token that is still trading: conditions that were present in
 * documented collapses, measured on this token. They describe the token; they don't predict.
 */
export function healthChecks(d: Dossier, nowSec: number): HealthCheck[] {
  const H = T.health;
  const checks: HealthCheck[] = [];
  const push = (c: Omit<HealthCheck, "precedent">) => checks.push(c.flag === "watch" && PRECEDENT[c.id] ? { ...c, precedent: PRECEDENT[c.id] } : c);

  // Who holds it
  const top10 = d.info?.top10Pct ?? null;
  push(
    top10 === null
      ? { id: "holders", label: "Who holds it", finding: "CoinGecko has no holder breakdown for this token.", flag: "unknown", sources: ["info"] }
      : {
          id: "holders",
          label: "Who holds it",
          finding: `The top 10 wallets hold ${pct(top10, 1)} of supply.${top10 >= H.top10 ? " Some of these can be pools or exchange wallets, which don't sell like people do." : ""}`,
          flag: top10 >= H.top10 ? "watch" : "clear",
          sources: ["info"],
        },
  );

  // The developer's share
  const devPct = d.info?.developerHoldingPct ?? null;
  push(
    devPct === null
      ? { id: "developer", label: "The developer's share", finding: "CoinGecko doesn't list a developer address for this token.", flag: "unknown", sources: ["info"] }
      : {
          id: "developer",
          label: "The developer's share",
          finding: `The developer address holds ${pct(devPct / 100, 2)} of supply.`,
          flag: devPct >= H.developerPct ? "watch" : "clear",
          sources: ["info"],
        },
  );

  // What the token's code allows
  if (d.info) {
    const mint = !!d.info.mintAuthority;
    const freeze = !!d.info.freezeAuthority;
    push({
      id: "authority",
      label: "What the code allows",
      finding:
        mint && freeze
          ? "Mint and freeze authority are both active: someone can create new tokens and freeze any wallet's tokens."
          : mint
            ? "Mint authority is active: someone can create new tokens at any time."
            : freeze
              ? "Freeze authority is active: someone can freeze any wallet's tokens so they can't be sold."
              : "Mint and freeze authority are both revoked: no one can create new tokens or freeze wallets.",
      flag: mint || freeze ? "watch" : "clear",
      sources: ["info"],
    });
  } else {
    push({ id: "authority", label: "What the code allows", finding: "CoinGecko has no mint or freeze details for this token.", flag: "unknown", sources: ["info"] });
  }

  // How deep the pools are
  const reserve = d.token.reserveUsd;
  const cap = d.token.marketCapUsd ?? null;
  if (reserve !== null && cap && cap > 0) {
    const ratio = reserve / cap;
    push({
      id: "depth",
      label: "How deep the pools are",
      finding: `${usd(reserve)} of liquidity against a ${usd(cap)} market cap (${pct(ratio, ratio < 0.01 ? 2 : 1)}).${ratio < H.depthRatio ? " Selling a small slice of supply would move the price a lot." : ""}`,
      flag: ratio < H.depthRatio ? "watch" : "clear",
      sources: ["token", "pools"],
    });
  } else {
    push({ id: "depth", label: "How deep the pools are", finding: "CoinGecko has no market cap for this token, so liquidity can't be compared with it.", flag: "unknown", sources: ["token"] });
  }

  // Who is selling now
  const recent = d.recentTrades;
  if (recent) {
    const sells = recent.trades.filter((t) => t.side === "sell");
    const total = sells.reduce((s, t) => s + t.usd, 0);
    const byWallet = new Map<string, number>();
    for (const t of sells) byWallet.set(t.wallet, (byWallet.get(t.wallet) ?? 0) + t.usd);
    const top3 = [...byWallet.values()].sort((a, b) => b - a).slice(0, 3).reduce((s, v) => s + v, 0);
    const share = total > 0 ? top3 / total : null;
    const watch = share !== null && total >= H.sellingMinUsd && share >= H.sellingTop3;
    push({
      id: "selling",
      label: "Who is selling now",
      finding:
        total === 0
          ? "No sales over $50 in the last 24 hours."
          : `${usd(total)} sold in the last 24 hours by ${byWallet.size} wallet${byWallet.size === 1 ? "" : "s"}; the three biggest made ${pct(share)} of it.${recent.complete ? "" : " Busy day: only part of the trades were fetched."}`,
      flag: watch ? "watch" : "clear",
      sources: ["recentTrades"],
    });
  } else {
    push({ id: "selling", label: "Who is selling now", finding: "Too little traded in the last 24 hours to check.", flag: "unknown", sources: ["recentTrades"] });
  }

  // Liquidity leaving
  const liqCov = d.coverage.liquidity?.status;
  if (d.liquidity && liqCov !== "unsupported") {
    const since = nowSec - H.liquidityOutDays * DAY;
    const removed = d.liquidity.events.filter((e) => e.kind === "remove" && e.t >= since).reduce((s, e) => s + e.usd, 0);
    const before = (reserve ?? 0) + removed;
    const share = before > 0 ? removed / before : null;
    push({
      id: "liquidity",
      label: "Liquidity leaving",
      finding:
        removed === 0
          ? `No liquidity removed in the last ${H.liquidityOutDays} days.`
          : `${usd(removed)} of liquidity removed in the last ${H.liquidityOutDays} days${share !== null ? `, about ${pct(share)} of what was there` : ""}.`,
      flag: share !== null && share >= H.liquidityOut ? "watch" : "clear",
      sources: ["liquidity"],
    });
  } else {
    push({
      id: "liquidity",
      label: "Liquidity leaving",
      finding: liqCov === "unsupported" ? "CoinGecko has no liquidity records for this token's exchanges, so a pull wouldn't show here." : "No liquidity records were returned.",
      flag: "unknown",
      sources: ["liquidity"],
    });
  }

  // Holders coming or going
  const chart = d.holdersChart;
  if (chart && chart.length >= 2) {
    const [lastT, now] = chart.at(-1)!;
    const past = [...chart].reverse().find(([t]) => t <= lastT - 30 * DAY) ?? chart[0]!;
    const change = past[1] > 0 ? now / past[1] - 1 : null;
    const days = Math.max(1, Math.round((lastT - past[0]) / DAY));
    push({
      id: "holder_trend",
      label: "Holders coming or going",
      finding:
        change === null
          ? `${now.toLocaleString("en-US")} holders.`
          : `${now.toLocaleString("en-US")} holders, ${change >= 0 ? "up" : "down"} ${pct(Math.abs(change))} in ${days} days.`,
      flag: change !== null && change <= H.holderDrop ? "watch" : "clear",
      sources: ["holdersChart"],
    });
  } else {
    push({ id: "holder_trend", label: "Holders coming or going", finding: "CoinGecko has no holder history for this token.", flag: "unknown", sources: ["holdersChart"] });
  }

  return checks;
}
