import "server-only";
import type { ChainConfig } from "@/lib/chains";
import type { CgResult } from "@/lib/coingecko/client";
import * as cg from "@/lib/coingecko/endpoints";
import type { OhlcvResponse, PoolResource, TradesResponse } from "@/lib/coingecko/types";
import { THRESHOLDS as T } from "@/lib/analysis/config";
import { cleanText, hasHiddenChars } from "@/lib/format";
import { idAddress, num } from "@/lib/parse";
import { clean, evidenceWindow, fallWindow, locateCollapse, removeSpikes } from "@/lib/analysis/series";
import type { Candle, Coverage, CoverageStatus, Dossier, LiquidityEvent, PoolSummary, Trade } from "@/lib/analysis/types";

const HOUR = 3600;
const DAY = 86_400;

export type CollectError = { error: "no_key" | "not_found" | "upstream" | "rate_limited" | "budget"; message: string };

const toUnix = (v: unknown): number | null => {
  if (typeof v === "number") return v > 1e12 ? Math.floor(v / 1000) : v;
  if (typeof v === "string" && v) {
    const asNum = Number(v);
    if (Number.isFinite(asNum)) return asNum > 1e12 ? Math.floor(asNum / 1000) : asNum;
    const ms = Date.parse(v);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  }
  return null;
};

function cov<T>(r: CgResult<T>, count?: number, okStatus: CoverageStatus = "ok"): Coverage {
  if (r.ok) return { status: count === 0 ? "empty" : okStatus, endpoint: r.endpoint, fetchedAt: r.fetchedAt, count };
  const map: Record<string, CoverageStatus> = {
    no_key: "missing",
    plan: "plan",
    not_found: "empty",
    unsupported: "unsupported",
    rate_limited: "error",
    budget: "error",
    upstream: "error",
    network: "error",
  };
  return { status: map[r.error] ?? "error", endpoint: r.endpoint, fetchedAt: r.fetchedAt, note: r.error === "plan" || r.error === "unsupported" ? undefined : r.message };
}

const candlesOf = (r: CgResult<OhlcvResponse>): Candle[] =>
  r.ok ? (r.data.data?.attributes?.ohlcv_list ?? []).map(([t, o, h, l, c, v]) => ({ t, o: +o, h: +h, l: +l, c: +c, v: +v })) : [];

/**
 * Whether a trade sold or bought this token. The token addresses on the trade say it
 * directly; "kind" is the fallback (it's relative to the token asked for in the request).
 */
function tradeSide(a: { kind?: string; from_token_address?: string; to_token_address?: string }, token: string): "buy" | "sell" {
  if (a.from_token_address === token) return "sell";
  if (a.to_token_address === token) return "buy";
  return a.kind === "sell" ? "sell" : "buy";
}

/** The token on the other side of a pool from ours, from the pool's relationships. */
function otherSide(p: PoolResource, token: string): string | null {
  const base = p.relationships?.base_token?.data?.id;
  const quote = p.relationships?.quote_token?.data?.id;
  const other = base && idAddress(base) === token ? quote : quote && idAddress(quote) === token ? base : null;
  return other ? idAddress(other) : null;
}

/** Trades from one page of results, with the side taken relative to this token. */
function tradesOf(page: TradesResponse, token: string): Trade[] {
  const out: Trade[] = [];
  for (const row of page.data ?? []) {
    const a = row.attributes;
    const t = toUnix(a.block_timestamp);
    const usdValue = num(a.volume_in_usd);
    if (!t || usdValue === null || !a.tx_from_address || a.is_anomalous) continue;
    out.push({ t, txHash: a.tx_hash ?? "", wallet: a.tx_from_address, side: tradeSide(a, token), usd: usdValue });
  }
  return out;
}

/** Merge candles from several pools: volumes add up, price comes from the busiest pool in that interval. */
function mergeCandles(lists: Candle[][]): Candle[] {
  const by = new Map<number, { best: Candle; v: number }>();
  for (const list of lists) {
    for (const c of list) {
      const cur = by.get(c.t);
      if (!cur) by.set(c.t, { best: c, v: c.v });
      else {
        if (c.v > cur.best.v) cur.best = c;
        cur.v += c.v;
      }
    }
  }
  return clean([...by.values()].map(({ best, v }) => ({ ...best, v })));
}

/**
 * Fetch everything Gooplabb needs about one token from CoinGecko, within a
 * bounded number of calls (about 20 for a typical token), and normalise it.
 */
export async function collect(chain: ChainConfig, address: string): Promise<Dossier | CollectError> {
  const net = chain.networkId;
  const coverage: Dossier["coverage"] = {};
  const collectedAt = new Date().toISOString();
  const nowSec = Math.floor(Date.now() / 1000);

  // 1. Token, its pools and token-level context, all at once: none of them depends on another.
  const [tokenRes, poolsRes, infoRes, holdersRes, tradersRes, chartRes] = await Promise.all([
    cg.getToken(net, address),
    cg.getTokenPools(net, address),
    cg.getTokenInfo(net, address),
    cg.getTopHolders(net, address),
    cg.getTopTraders(net, address),
    cg.getHoldersChart(net, address),
  ]);
  if (!tokenRes.ok) {
    if (tokenRes.error === "no_key") return { error: "no_key", message: tokenRes.message };
    if (tokenRes.error === "not_found" || tokenRes.error === "unsupported") return { error: "not_found", message: "CoinGecko has no data for this token address." };
    if (tokenRes.error === "rate_limited" || tokenRes.error === "budget") return { error: tokenRes.error, message: tokenRes.message };
    return { error: "upstream", message: tokenRes.message };
  }
  coverage.token = cov(tokenRes);
  const ta = tokenRes.data.data.attributes;
  // The token lookup only includes its top few pools. The full list also has old pools, which is
  // often where a dead token actually died.
  const included: PoolResource[] = [...(tokenRes.data.included ?? []).filter((p) => p.type === "pool"), ...(poolsRes.ok ? poolsRes.data.data ?? [] : [])].filter(
    (p, i, all) => all.findIndex((q) => (q.attributes.address ?? q.id) === (p.attributes.address ?? p.id)) === i,
  );
  coverage.pools = { status: included.length ? "ok" : "empty", endpoint: tokenRes.endpoint, fetchedAt: tokenRes.fetchedAt, count: included.length };

  const pools: PoolSummary[] = included.map((p) => ({
    address: p.attributes.address ?? idAddress(p.id),
    name: cleanText(p.attributes.name ?? "Pool"),
    dex: p.relationships?.dex?.data?.id ?? null,
    createdAt: toUnix(p.attributes.pool_created_at),
    reserveUsd: num(p.attributes.reserve_in_usd),
    pairedWith: otherSide(p, address),
  }));
  // Follow a launchpad migration (e.g. pump.fun bonding curve to PumpSwap) if the destination pool isn't listed.
  const migrated = ta.launchpad_details?.migrated_destination_pool_address ?? included.find((p) => p.attributes.launchpad_details?.migrated_destination_pool_address)?.attributes.launchpad_details?.migrated_destination_pool_address;
  if (migrated && !pools.some((p) => p.address === migrated)) pools.push({ address: migrated, name: "Migrated pool", dex: null, createdAt: null, reserveUsd: null });

  const token: Dossier["token"] = {
    address,
    name: cleanText(ta.name ?? "") || "Unknown token",
    symbol: cleanText(ta.symbol ?? "") || "?",
    hiddenChars: hasHiddenChars(ta.name) || hasHiddenChars(ta.symbol),
    imageUrl: ta.image_url && !ta.image_url.includes("missing") ? ta.image_url : null,
    priceUsd: num(ta.price_usd),
    reserveUsd: num(ta.total_reserve_in_usd),
    marketCapUsd: num(ta.market_cap_usd) ?? num(ta.fdv_usd),
    volume24hUsd: num(ta.volume_usd?.h24),
    lastTradeAt: toUnix(ta.last_trade_timestamp),
  };

  // 2. Token-level context (fetched above)
  coverage.info = cov(infoRes);
  const ia = infoRes.ok ? infoRes.data.data.attributes : null;
  const dist = ia?.holders?.distribution_percentage ?? null;
  const info: Dossier["info"] = ia
    ? {
        holdersCount: num(ia.holders?.count),
        top10Pct: dist && num(dist.top_10) !== null ? num(dist.top_10)! / 100 : null,
        mintAuthority: ia.mint_authority && ia.mint_authority !== "no" ? ia.mint_authority : null,
        freezeAuthority: ia.freeze_authority && ia.freeze_authority !== "no" ? ia.freeze_authority : null,
        developerAddress: ia.developer_address ?? null,
        developerHoldingPct: num(ia.developer_holding_percentage),
        launchpadCompleted: ia.launchpad_details?.completed ?? null,
      }
    : null;
  if (!token.imageUrl && ia?.image_url && !ia.image_url.includes("missing")) token.imageUrl = ia.image_url;

  const holders = holdersRes.ok ? holdersRes.data.data.attributes.holders ?? [] : null;
  coverage.topHolders = cov(holdersRes, holders?.length);
  const traders = tradersRes.ok ? tradersRes.data.data.attributes.traders ?? [] : null;
  coverage.topTraders = cov(tradersRes, traders?.length);
  if (!tradersRes.ok && tradersRes.error === "not_found") {
    coverage.topTraders.note = "CoinGecko only has top-trader data for tokens created after 1 Sept 2023.";
  }
  const chartRows = chartRes.ok ? chartRes.data.data.attributes.token_holders_list ?? [] : null;
  coverage.holdersChart = cov(chartRes, chartRows?.length);

  // 3. Daily candles for up to 3 pools (two six-month pages each), merged into one life series
  // Price comes from pools paired with SOL or a dollar stablecoin when there are any. A pool
  // paired with another small token gives a USD price that is only as good as that token's,
  // and can show a fake peak long after the real one.
  const byReserve = [...pools].sort((a, b) => (b.reserveUsd ?? -1) - (a.reserveUsd ?? -1));
  const priced = byReserve.filter((p) => p.pairedWith && chain.priceAnchors.includes(p.pairedWith));
  const candidates = (priced.length ? priced : byReserve).slice(0, 3);
  if (migrated && !candidates.some((p) => p.address === migrated)) candidates[candidates.length > 2 ? 2 : candidates.length] = pools.find((p) => p.address === migrated)!;

  // Each call covers at most six months, so page back until the pool's launch. Without this,
  // a token that died more than a year ago is judged on its afterlife, not its death.
  const dailyPerPool = await Promise.all(
    candidates.map(async (p) => {
      const first = await cg.getPoolOhlcv(net, p.address, "day", { limit: 1000, token: address });
      let rows = candlesOf(first);
      let page = candlesOf(first);
      for (let n = 1; first.ok && page.length && n < T.maxDailyPages; n++) {
        const oldest = rows.reduce((m, c) => Math.min(m, c.t), Infinity);
        // Stop at the launch day, or when the pool's creation date is unknown, at a page that wasn't full.
        const reachedLaunch = p.createdAt !== null ? oldest <= p.createdAt + DAY : page.length < 150;
        if (reachedLaunch) break;
        const next = await cg.getPoolOhlcv(net, p.address, "day", { limit: 1000, beforeTimestamp: oldest, token: address });
        page = candlesOf(next);
        rows = rows.concat(page);
      }
      return { pool: p, res: first, rows: clean(rows) };
    }),
  );
  const daily = mergeCandles(dailyPerPool.map((x) => x.rows));
  const firstDaily = dailyPerPool[0]?.res;
  coverage.ohlcvDaily = firstDaily ? cov(firstDaily, daily.length) : { status: "missing", endpoint: `/onchain/networks/${net}/pools/{pool}/ohlcv/day` };

  const volumeOf = (rows: Candle[]) => rows.reduce((s, c) => s + c.v, 0);
  const primary = [...dailyPerPool].sort((a, b) => volumeOf(b.rows) - volumeOf(a.rows))[0]?.pool ?? candidates[0] ?? null;

  const empty: Dossier = {
    chain: chain.id,
    collectedAt,
    token,
    info,
    pools,
    primaryPool: primary?.address ?? null,
    candles: { daily, hourly: [], fine: [] },
    collapseTrades: null,
    liquidity: null,
    topHolders: holders?.map((x) => ({ address: x.address, label: x.label ?? null, pct: num(x.percentage), realizedPnlUsd: num(x.realized_pnl_usd) })) ?? null,
    topTraders: traders?.map((x) => ({ address: x.address, label: x.label ?? x.name ?? null, totalSellUsd: num(x.total_sell_usd), totalBuyUsd: num(x.total_buy_usd), realizedPnlUsd: num(x.realized_pnl_usd) })) ?? null,
    holdersChart: chartRows
      ? chartRows.map(([t, c]) => [toUnix(t) ?? 0, num(c) ?? 0] as [number, number]).filter(([t]) => t > 0).sort((a, b) => a[0] - b[0])
      : null,
    coverage,
  };
  if (!primary) return empty;

  // 4. Hourly candles around the peak, for every candidate pool. Tokens often move pools
  //    (pump.fun bonding curve, then PumpSwap), and intervals without trades are skipped,
  //    so one pool alone can have too few candles to read.
  const dailyPeak = locateCollapse(removeSpikes(daily).candles, DAY);
  const launch = Math.min(primary.createdAt ?? Infinity, daily[0]?.t ?? Infinity);
  const lifeEnd = daily.at(-1)?.t ?? nowSec;
  const before = !dailyPeak || !Number.isFinite(launch) || lifeEnd - launch <= 40 * DAY ? undefined : Math.min(dailyPeak.peakT + 30 * DAY, nowSec);
  const hourlyPerPool = await Promise.all(
    candidates.map(async (p) => {
      const res = await cg.getPoolOhlcv(net, p.address, "hour", { limit: 1000, beforeTimestamp: before, token: address });
      return { pool: p, res, rows: clean(candlesOf(res)) };
    }),
  );
  const hourly = mergeCandles(hourlyPerPool.map((x) => x.rows));
  const firstHourly = hourlyPerPool.find((x) => x.res.ok)?.res ?? hourlyPerPool[0]?.res;
  coverage.ohlcvHourly = firstHourly ? cov(firstHourly, hourly.length) : { status: "missing", endpoint: `/onchain/networks/${net}/pools/{pool}/ohlcv/hour` };
  empty.candles.hourly = hourly;

  const useHourly = hourly.length >= T.minCandles;

  // 4b. A token only a few hours old has too few hourly candles to read. Fetch 5-minute
  //     candles for its whole life instead (1000 of them cover about 3.5 days).
  let finePerPool: typeof hourlyPerPool = [];
  if (!useHourly && launch > nowSec - 3 * DAY) {
    finePerPool = await Promise.all(
      candidates.map(async (p) => {
        const res = await cg.getPoolOhlcv(net, p.address, "minute", { aggregate: 5, limit: 1000, token: address });
        return { pool: p, res, rows: clean(candlesOf(res)) };
      }),
    );
    empty.candles.fine = mergeCandles(finePerPool.map((x) => x.rows));
    const firstFine = finePerPool.find((x) => x.res.ok)?.res ?? finePerPool[0]?.res;
    if (firstFine) coverage.ohlcvFine = cov(firstFine, empty.candles.fine.length);
  }
  const useFine = !useHourly && empty.candles.fine.length >= T.minCandles;
  const intraday = useHourly || useFine;

  // Last 24 hours of trades from the deepest pool, for the health check of a token still trading.
  // It runs alongside everything below.
  const recentDone = (async () => {
    if ((empty.token.volume24hUsd ?? 0) < T.health.minVolumeUsd || !candidates[0]) return;
    const rFrom = nowSec - DAY;
    const rTo = nowSec - 300;
    const recent: Trade[] = [];
    let rCursor: string | undefined;
    let rComplete = false;
    let rFirst: CgResult<TradesResponse> | null = null;
    for (let page = 0; page < 2; page++) {
      const r = await cg.getPoolTradesRange(net, candidates[0].address, rFrom, rTo, { minUsd: T.minTradeUsd, cursor: rCursor, token: address });
      rFirst ??= r;
      if (!r.ok) break;
      recent.push(...tradesOf(r.data, address));
      rCursor = r.data.meta?.next_cursor ?? undefined;
      if (!rCursor) {
        rComplete = true;
        break;
      }
    }
    if (rFirst) {
      coverage.recentTrades = rFirst.ok
        ? { status: recent.length ? (rComplete ? "ok" : "partial") : "empty", endpoint: rFirst.endpoint, fetchedAt: rFirst.fetchedAt, count: recent.length }
        : cov(rFirst);
      if (rFirst.ok) empty.recentTrades = { from: rFrom, to: rTo, trades: recent, complete: rComplete };
    }
  })();

  const detection = removeSpikes(useHourly ? hourly : useFine ? empty.candles.fine : daily).candles;
  const windowSec = intraday ? T.collapseWindowHours * HOUR : DAY;
  const found = locateCollapse(detection, windowSec);
  if (!found?.deathT || !found.windowStart || found.drop < T.sharpDrop * 0.6) {
    coverage.trades = { status: "missing", endpoint: `/onchain/networks/${net}/pools/{pool}/trades/range`, note: "No sharp collapse to investigate." };
    await Promise.all([recentDone, attachLiquidity(empty, net, candidates, null)]);
    return empty;
  }

  const resolution = useHourly ? "hour" : useFine ? "minute" : "day";
  const window = intraday ? fallWindow(found.windowStart, found.deathT, resolution, T.fallMarginHours) : evidenceWindow(found.deathT, resolution, T.evidenceWindowHours);
  const from = window.from;
  // CoinGecko rejects a "to" that is even slightly in the future (clock skew), so stay 5 minutes behind now.
  const to = Math.min(window.to, nowSec - 300);

  // Which pools actually traded around the collapse? Rank by volume in the window.
  const volumeIn = (rows: Candle[]) => rows.filter((c) => c.t >= from && c.t <= to).reduce((sum, c) => sum + c.v, 0);
  const source = useHourly ? hourlyPerPool : useFine ? finePerPool : dailyPerPool;
  const activePools = source
    .map((x) => ({ pool: x.pool, vol: volumeIn(x.rows) }))
    .filter((x) => x.vol > 0)
    .sort((a, b) => b.vol - a.vol)
    .map((x) => x.pool);
  const tradePools = activePools.length ? activePools : [primary];
  empty.primaryPool = tradePools[0]!.address;

  // Steps 5 to 8 don't depend on each other, so they run at the same time.
  const liquidityDone = attachLiquidity(empty, net, candidates, from);

  // 5. Five-minute candles across the collapse window, from the busiest pool at that time
  const fineBefore = found.windowStart + windowSec + 2 * HOUR;
  const fineDone = (async () => {
    if (!useHourly) return;
    const fineRes = await cg.getPoolOhlcv(net, tradePools[0]!.address, "minute", { aggregate: 5, limit: 300, beforeTimestamp: fineBefore, token: address });
    empty.candles.fine = clean(candlesOf(fineRes));
    coverage.ohlcvFine = cov(fineRes, empty.candles.fine.length);
  })();

  // 6. Trades in the evidence window from every pool that traded then (paginated, bounded overall).
  //    A busy crash can have more small trades than the page limit allows, and a partial list
  //    misses whole stretches of the window. Then fetch again counting only larger trades, which
  //    is where concentrated selling shows up anyway.
  const tradesDone = (async () => {
    let trades: Trade[] = [];
    let complete = false;
    let minUsd: number = T.minTradeUsd;
    let firstTradeRes: CgResult<unknown> | null = null;
    for (const threshold of [T.minTradeUsd, T.busyWindowMinTradeUsd]) {
      minUsd = threshold;
      trades = [];
      complete = true;
      let pagesLeft = T.maxTradePages;
      for (const pool of tradePools) {
        let cursor: string | undefined;
        let poolDone = false;
        while (pagesLeft > 0) {
          pagesLeft--;
          const r = await cg.getPoolTradesRange(net, pool.address, from, to, { minUsd: threshold, cursor, token: address });
          if (!firstTradeRes || (!firstTradeRes.ok && r.ok)) firstTradeRes = r;
          if (!r.ok) break;
          trades.push(...tradesOf(r.data, address));
          cursor = r.data.meta?.next_cursor ?? undefined;
          if (!cursor) {
            poolDone = true;
            break;
          }
        }
        if (!poolDone) complete = false;
      }
      if (complete || !firstTradeRes?.ok) break;
    }
    if (firstTradeRes) {
      coverage.trades = firstTradeRes.ok
        ? {
            status: trades.length === 0 ? "empty" : complete ? "ok" : "partial",
            endpoint: firstTradeRes.endpoint,
            fetchedAt: firstTradeRes.fetchedAt,
            count: trades.length,
            note: [
              minUsd > T.minTradeUsd ? `Trades over $${minUsd.toLocaleString("en-US")} only; the window was too busy to fetch every trade.` : null,
              complete ? (tradePools.length > 1 ? `From ${tradePools.length} pools.` : null) : `Stopped after ${T.maxTradePages} pages of trades over $${minUsd.toLocaleString("en-US")}.`,
            ].filter(Boolean).join(" ") || undefined,
          }
        : cov(firstTradeRes);
    }
    if (firstTradeRes?.ok) empty.collapseTrades = { from, to, trades, complete };
  })();

  // 7. Trades in the first minutes after the first pool opened: who bought before most people
  //    could have known about it. Their share of the collapse selling is a separate signal.
  const launchDone = (async () => {
    const launchPool = [...candidates].filter((p) => p.createdAt !== null).sort((a, b) => a.createdAt! - b.createdAt!)[0];
    if (launchPool) {
      const lFrom = launchPool.createdAt!;
      const lTo = Math.min(lFrom + T.launchWindowMinutes * 60, nowSec - 300);
      if (lTo > lFrom) {
        const launchTrades: Trade[] = [];
        let lCursor: string | undefined;
        let lComplete = false;
        let lFirst: CgResult<TradesResponse> | null = null;
        for (let page = 0; page < T.maxLaunchTradePages; page++) {
          const r = await cg.getPoolTradesRange(net, launchPool.address, lFrom, lTo, { minUsd: T.minTradeUsd, cursor: lCursor, token: address });
          lFirst ??= r;
          if (!r.ok) break;
          launchTrades.push(...tradesOf(r.data, address));
          lCursor = r.data.meta?.next_cursor ?? undefined;
          if (!lCursor) {
            lComplete = true;
            break;
          }
        }
        if (lFirst) {
          coverage.launchTrades = lFirst.ok
            ? { status: launchTrades.length === 0 ? "empty" : lComplete ? "ok" : "partial", endpoint: lFirst.endpoint, fetchedAt: lFirst.fetchedAt, count: launchTrades.length }
            : cov(lFirst);
          if (lFirst.ok) empty.launchTrades = { from: lFrom, to: lTo, trades: launchTrades, complete: lComplete };
        }
      }
    }

  })();

  await Promise.all([recentDone, liquidityDone, fineDone, tradesDone, launchDone]);
  return empty;
}

/** Liquidity adds/removes across candidate pools. Only PumpSwap and Meteora DAMM v2 are covered on Solana. */
async function attachLiquidity(d: Dossier, net: string, pools: PoolSummary[], windowFrom: number | null) {
  const events: LiquidityEvent[] = [];
  let supported = 0;
  let allComplete = true;
  let lastRes: CgResult<unknown> | null = null;
  let firstError: CgResult<unknown> | null = null;

  for (const p of pools) {
    let cursor: string | undefined;
    for (let page = 0; page < T.maxLiquidityPages; page++) {
      const r = await cg.getLiquidityEvents(net, p.address, { cursor });
      lastRes = r;
      if (!r.ok) {
        if (page === 0) firstError ??= r;
        else allComplete = false;
        break;
      }
      if (page === 0) supported++;
      for (const row of r.data.data ?? []) {
        const a = row.attributes;
        const t = toUnix(a.block_timestamp);
        const usdValue = num(a.volume_in_usd);
        if (!t || usdValue === null || !a.tx_from_address) continue;
        events.push({ t, txHash: a.tx_hash ?? "", wallet: a.tx_from_address, kind: a.kind === "remove" ? "remove" : "add", usd: usdValue });
      }
      cursor = r.data.meta?.next_cursor ?? undefined;
      if (!cursor) break;
      if (page === T.maxLiquidityPages - 1) allComplete = false;
      // Pages run newest first; once we're older than the evidence window we have what we need for the verdict.
      const oldest = Math.min(...events.map((e) => e.t));
      if (windowFrom && oldest < windowFrom - 30 * DAY) {
        allComplete = false;
        break;
      }
    }
  }

  const endpoint = `/onchain/networks/${net}/pools/{pool}/liquidity_events`;
  if (supported === 0) {
    const r = firstError;
    d.coverage.liquidity =
      r && !r.ok && r.error === "unsupported"
        ? { status: "unsupported", endpoint, fetchedAt: r.fetchedAt, note: "CoinGecko covers PumpSwap and Meteora DAMM v2 pools on Solana; this token's pools are on other exchanges." }
        : r
          ? cov(r)
          : { status: "missing", endpoint };
    return;
  }
  d.liquidity = { events: events.sort((a, b) => a.t - b.t), complete: allComplete };
  d.coverage.liquidity = {
    status: events.length === 0 ? "empty" : allComplete ? "ok" : "partial",
    endpoint,
    fetchedAt: lastRes?.fetchedAt,
    count: events.length,
    note: allComplete ? undefined : "Older liquidity events were not fetched; totals may undercount early liquidity.",
  };
}
