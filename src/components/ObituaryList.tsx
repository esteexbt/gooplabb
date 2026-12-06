import Link from "next/link";
import { Suspense } from "react";
import { VERDICT_TONE } from "@/components/ReportView";
import { THRESHOLDS as T } from "@/lib/analysis/config";
import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { pct, shortAddress, usd } from "@/lib/format";
import type { ObituaryEntry } from "@/lib/obituary";
import type { Obituary } from "@/lib/obituaryData";
import { getReport } from "@/lib/reportCache";

const DEX: Record<string, string> = {
  "pump-fun": "pump.fun",
  pumpswap: "PumpSwap",
  raydium: "Raydium",
  "raydium-clmm": "Raydium CLMM",
  "meteora-damm-v2": "Meteora DAMM v2",
  meteora: "Meteora",
  orca: "Orca",
};

function ago(iso: string | null, now: number): string {
  if (!iso) return "–";
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400 * 2) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

/** The cause of death, from the full report. Streams in after the list. */
async function Cause({ mint }: { mint: string }) {
  const report = await getReport(getChain(DEFAULT_CHAIN)!, mint, { long: true });
  if ("error" in report) return <span className="faint">Report unavailable</span>;
  const tone = VERDICT_TONE[report.verdict.cls];
  return (
    <Link href={`/token/${mint}`} className="ob-cause" data-tone={tone === "neutral" ? undefined : tone}>
      {report.verdict.headline}
    </Link>
  );
}

function Row({ e, rank, now, sharedTicker }: { e: ObituaryEntry; rank: number; now: number; sharedTicker: boolean }) {
  return (
    <tr>
      <td className="ob-token">
        <Link href={`/token/${e.mint}`}>
          <span className="strong">{e.symbol}</span>
          <span className="faint"> / {e.quote}</span>
        </Link>
        <span className="ob-sub faint">
          <span className="mono">{shortAddress(e.mint)}</span>, {e.dex ? (DEX[e.dex] ?? e.dex) : "unknown DEX"}
        </span>
        {sharedTicker || e.hiddenChars ? (
          <span className="ob-flags">
            {sharedTicker ? <span className="ob-flag">Duplicate ticker</span> : null}
            {e.hiddenChars ? <span className="ob-flag">Hidden characters in its name</span> : null}
          </span>
        ) : null}
      </td>
      <td className="num" data-tone="bad" data-label="Fell in 24 h">{Math.abs(e.change24h) >= 0.999 ? "over 99.9%" : pct(Math.abs(e.change24h), 1)}</td>
      <td className="num" data-label="Traded in 24 h">{usd(e.volume24hUsd)}</td>
      <td className="num" data-label="Liquidity left">{e.liquidityUsd == null ? "–" : e.liquidityUsd < 1 ? "under $1" : usd(e.liquidityUsd)}</td>
      <td className="num" data-label="Pool created">{ago(e.poolCreatedAt, now)}</td>
      <td className="ob-cause-cell">
        {rank < T.obituary.reportsShown ? (
          <Suspense fallback={<span className="faint ob-reading">Reading the evidence…</span>}>
            <Cause mint={e.mint} />
          </Suspense>
        ) : (
          <Link href={`/token/${e.mint}`} className="ob-run">Run the report</Link>
        )}
      </td>
    </tr>
  );
}

export function ObituaryList({ data, limit }: { data: Obituary | null; limit?: number }) {
  if (!data) return <p className="ob-empty">Couldn&apos;t reach CoinGecko just now. Try again in a minute.</p>;
  const entries = limit ? data.entries.slice(0, limit) : data.entries;
  const now = Date.parse(data.checkedAt);
  // Copycats reuse famous tickers; flag a ticker that appears more than once so nobody mistakes one for the other.
  const tickerCount = new Map<string, number>();
  for (const e of data.entries) tickerCount.set(e.symbol.toLowerCase(), (tickerCount.get(e.symbol.toLowerCase()) ?? 0) + 1);
  if (!entries.length)
    return (
      <p className="ob-empty">
        No token met the bar in the last 24 hours. Checked {data.poolsScanned} pools at {new Date(data.checkedAt).toISOString().slice(11, 16)} UTC.
      </p>
    );
  return (
    <div className="table-wrap">
      <table className="data obituary">
        <thead>
          <tr>
            <th scope="col">Token</th>
            <th scope="col" className="num">Fell in 24 h</th>
            <th scope="col" className="num">Traded in 24 h</th>
            <th scope="col" className="num">Liquidity left</th>
            <th scope="col" className="num">Pool created</th>
            <th scope="col">Cause of death</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e, i) => (
            <Row key={e.mint} e={e} rank={i} now={now} sharedTicker={(tickerCount.get(e.symbol.toLowerCase()) ?? 0) > 1} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ObituarySkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="table-wrap" aria-busy="true">
      <table className="data obituary">
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              <td><span className="ph" /></td>
              <td className="num"><span className="ph short" /></td>
              <td className="num"><span className="ph short" /></td>
              <td className="num"><span className="ph short" /></td>
              <td className="num"><span className="ph short" /></td>
              <td><span className="ph" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
