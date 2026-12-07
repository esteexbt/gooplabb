import { date, dateTime, duration, pct, price, usd } from "@/lib/format";
import { METHOD_VERSION, THRESHOLDS as T } from "./config";
import { healthChecks } from "./health";
import { clean, dailyVolumes, evidenceWindow, fallWindow, firstBelow, locateCollapse, refineDeath, removeSpikes } from "./series";
import type {
  StoryStep,
  Tone,
  Candle,
  Confidence,
  Coverage,
  Dossier,
  Gap,
  Report,
  Signal,
  SourceKey,
  Status,
  TimelineEvent,
  Trade,
  VerdictClass,
  WalletFinding,
  WalletRole,
} from "./types";

const HOUR = 3600;
const DAY = 86_400;

/**
 * Turn a Dossier into a Report. Pure and deterministic: no network, no clock
 * except the `now` argument. Every number in the output comes from the Dossier.
 */
export function analyse(d: Dossier, now: Date = new Date(d.collectedAt)): Report {
  const nowSec = Math.floor(now.getTime() / 1000);
  const dailyClean = removeSpikes(clean(d.candles.daily));
  const hourlyClean = removeSpikes(clean(d.candles.hourly));
  const daily = dailyClean.candles;
  const hourly = hourlyClean.candles;
  const fine = clean(d.candles.fine);
  const primaryPool = d.pools.find((p) => p.address === d.primaryPool) ?? null;
  const gaps = coverageGaps(d.coverage);
  const spikes = [...dailyClean.spikes, ...hourlyClean.spikes];
  if (spikes.length) {
    const top = spikes.reduce((m, c) => (c.c > m.c ? c : m), spikes[0]!);
    gaps.push({
      source: daily.length ? "ohlcvDaily" : "ohlcvHourly",
      message: `Ignored ${spikes.length === 1 ? "a one-candle price spike" : `${spikes.length} one-candle price spikes`} on very low volume (the largest, ${price(top.c)} on ${date(top.t)}). Spikes like this come from a few odd trades in a thin pool, not a real peak.`,
    });
  }

  const base = {
    method: METHOD_VERSION,
    chain: d.chain,
    generatedAt: now.toISOString(),
    collectedAt: d.collectedAt,
    synthetic: d.synthetic === true,
    token: d.token,
    primaryPool,
    coverage: d.coverage,
  };

  // Hourly candles when there are enough. A token only a few hours old has too few,
  // so its price is read from 5-minute candles covering its whole life instead.
  const useHourly = hourly.length >= T.minCandles;
  const lifeStart = Math.min(primaryPool?.createdAt ?? Infinity, hourly[0]?.t ?? Infinity);
  const fineLife = removeSpikes(fine).candles;
  const useFine = !useHourly && fineLife.length >= T.minCandles && fineLife[0]!.t <= lifeStart + HOUR;
  const intraday = useHourly || useFine;
  const detection = useHourly ? hourly : useFine ? fineLife : daily;
  const detectionSource: SourceKey = useHourly ? "ohlcvHourly" : useFine ? "ohlcvFine" : "ohlcvDaily";

  if (detection.length < T.minCandles) {
    const most = Math.max(daily.length, hourly.length, fine.length);
    return {
      ...base,
      status: "insufficient",
      verdict: {
        cls: "inconclusive",
        confidence: null,
        headline: "Not enough price history to analyse",
        explanation:
          most === 0
            ? "CoinGecko returned no price history for this token's pools, so there is nothing to reconstruct yet."
            : `Only ${most} price candles are available. Gooplabb needs at least ${T.minCandles} before it says anything.`,
        timeOfDeath: null,
        deathPrecision: null,
      },
      story: [],
      stats: { peakPrice: null, peakAt: null, currentPrice: d.token.priceUsd, drawdown: null, launchedAt: primaryPool?.createdAt ?? null, lifespanDays: null },
      series: { resolution: hourly.length ? "hour" : "day", candles: hourly.length ? hourly : daily },
      events: [],
      signals: [],
      // Too young to judge a life, but not too young to check what it looks like right now.
      health: summarise(healthChecks(d, nowSec)),
      wallets: [],
      gaps,
    };
  }

  // ---- price shape ------------------------------------------------------
  const windowSec = intraday ? T.collapseWindowHours * HOUR : DAY;
  const col = locateCollapse(detection, windowSec)!;
  if (!intraday) gaps.push({ source: "ohlcvHourly", message: "Hourly prices weren't available, so the collapse is measured per day and its exact hour is unknown." });

  let deathT = col.deathT;
  let deathPrecision: "minute" | "hour" | "day" = useFine ? "minute" : useHourly ? "hour" : "day";
  if (deathT && col.windowStart && fine.length && useHourly) {
    const refined = refineDeath(fine, col.windowStart, col.windowStart + windowSec + HOUR);
    if (refined) {
      deathT = refined;
      deathPrecision = "minute";
    }
  }

  const lastCandle = [daily.at(-1), hourly.at(-1)].filter(Boolean).sort((a, b) => b!.t - a!.t)[0] as Candle;
  const currentPrice = d.token.priceUsd ?? lastCandle.c;
  const drawdown = clamp01(1 - currentPrice / col.peakClose);
  // Hourly candles only cover the weeks around the peak, so a slow fall can reach 90% after
  // they end. Look in the daily candles too before saying it never got there.
  const ninetyT = firstBelow(detection, col.peakIdx, 0.9) ?? firstCloseAtOrBelow(daily, col.peakT, col.peakClose * 0.1);
  const daysToNinety = ninetyT ? (ninetyT - col.peakT) / DAY : null;

  const firstT = Math.min(...[daily[0]?.t, hourly[0]?.t].filter((x): x is number => typeof x === "number"));
  // Candles start on the hour, so the first one can begin before the pool was created. Take the earlier.
  const createdAt = primaryPool?.createdAt ?? null;
  const launchedAt = createdAt ? Math.min(createdAt, hourly[0]?.t ?? createdAt) : firstT;
  const lastActivity = Math.max(d.token.lastTradeAt ?? 0, lastCandle.t);
  const quietDays = Math.max(0, (nowSec - lastActivity) / DAY);

  const vols = daily.length ? new Map(daily.map((c) => [Math.floor(c.t / DAY) * DAY, c.v])) : dailyVolumes(hourly);
  const peakDayVol = Math.max(0, ...vols.values());
  let recentSum = 0;
  for (const [day, v] of vols) if (day >= nowSec - 7 * DAY) recentSum += v;
  const recentDailyVol = recentSum / 7;
  const volRatio = peakDayVol > 0 ? recentDailyVol / peakDayVol : null;

  const activityGone = (volRatio !== null && volRatio <= T.status.deadVolumeRatio) || quietDays >= T.status.deadQuietDays;
  const status: Status =
    drawdown >= T.status.totalLossDrawdown || (drawdown >= T.status.deadDrawdown && activityGone) ? "dead" : drawdown >= T.status.dyingDrawdown ? "dying" : "alive";

  // ---- collapse-window evidence -----------------------------------------
  const win = deathT ? evidenceWindow(deathT, deathPrecision, T.evidenceWindowHours) : null;
  const winFrom = win?.from ?? null;
  const winTo = win?.to ?? null;

  // Who sold is measured over the fall itself (see fallWindow), not the wider window.
  const fall = deathT && col.windowStart && intraday ? fallWindow(col.windowStart, deathT, deathPrecision, T.fallMarginHours) : win;
  const fallHours = fall ? Math.max(1, Math.round((fall.to - fall.from) / 3600)) : T.evidenceWindowHours * 2;
  const trades = d.collapseTrades?.trades ?? null;
  const sells = trades ? trades.filter((t) => t.side === "sell" && inWindow(t.t, fall?.from ?? winFrom, fall?.to ?? winTo)) : null;
  const sellers = sells ? groupByWallet(sells) : null;
  const totalSellUsd = sells ? sells.reduce((s, t) => s + t.usd, 0) : null;
  const top3Usd = sellers ? sellers.slice(0, 3).reduce((s, w) => s + w.usd, 0) : null;
  const top3Share = sellers && totalSellUsd ? top3Usd! / totalSellUsd : null;

  // Wallets that bought in the first minutes after launch, and how much of the collapse selling
  // was theirs. A dump spread over dozens of wallets slips past the top-3 share but shows up here.
  const launchBuyers = d.launchTrades ? new Set(d.launchTrades.trades.filter((t) => t.side === "buy").map((t) => t.wallet)) : null;
  const launchSells = sells && launchBuyers?.size ? sells.filter((t) => launchBuyers.has(t.wallet)) : null;
  const launchSellUsd = launchSells ? launchSells.reduce((s, t) => s + t.usd, 0) : null;
  const launchSellers = launchSells ? new Set(launchSells.map((t) => t.wallet)).size : null;
  const launchShare = launchSellUsd !== null && totalSellUsd ? launchSellUsd / totalSellUsd : null;

  const liq = d.liquidity?.events ?? null;
  const added = liq ? liq.filter((e) => e.kind === "add").reduce((s, e) => s + e.usd, 0) : null;
  const removalsNear = liq ? liq.filter((e) => e.kind === "remove" && inWindow(e.t, winFrom, winTo)) : null;
  const removedNear = removalsNear ? removalsNear.reduce((s, e) => s + e.usd, 0) : null;
  const removers = removalsNear ? new Set(removalsNear.map((e) => e.wallet)).size : null;
  // Share of liquidity removed. Preferably against everything ever added; when the pool's
  // starting liquidity wasn't recorded as an "add" event (common for launchpad migrations),
  // estimate it against what was in the pool: the removal itself, what is left now, and later removals.
  const reserveNow = primaryPool?.reserveUsd ?? d.token.reserveUsd ?? null;
  const removedAfter = liq && winTo !== null ? liq.filter((e) => e.kind === "remove" && e.t > winTo).reduce((s, e) => s + e.usd, 0) : 0;
  const removalEstimated = !added && !!removedNear && reserveNow !== null;
  const removalShare = added && removedNear !== null ? removedNear / added : removalEstimated ? removedNear! / (removedNear! + reserveNow! + removedAfter) : null;
  const devRemoved = !!dev0(d) && !!removalsNear?.some((e) => e.wallet === dev0(d));

  const dev = d.info?.developerAddress ?? null;
  const devSoldUsd = dev && sells ? sells.filter((t) => t.wallet === dev).reduce((s, t) => s + t.usd, 0) : null;

  const holdersPeak = (d.holdersChart?.length ?? 0) >= 2 ? Math.max(...d.holdersChart!.map((h) => h[1])) : null;
  const holdersNow = (d.holdersChart?.length ?? 0) >= 2 ? d.holdersChart!.at(-1)![1] : null;
  const holdersChange = holdersPeak && holdersNow !== null ? holdersNow / holdersPeak - 1 : null;

  // ---- verdict ----------------------------------------------------------
  // "Seen" means we actually have records to judge by, not just a successful empty call.
  const tradesSeen = sells !== null && sells.length > 0;
  const liqSeen = liq !== null && liq.length > 0;
  const supports = new Set<string>();
  let cls: VerdictClass;
  let confidence: Confidence | null;
  let headline: string;
  let explanation: string;
  const h = T.evidenceWindowHours;

  const rugMatch =
    status !== "alive" && removalShare !== null && removers !== null &&
    removalShare >= T.rug.removalShare && removers > 0 && removers <= T.rug.maxRemovers && col.drop >= T.rug.minDrop;
  const enoughSelling = status !== "alive" && totalSellUsd !== null && totalSellUsd >= T.insider.minSellUsd && col.drop >= T.insider.minDrop;
  const top3Match = enoughSelling && top3Share !== null && top3Share >= T.insider.top3Share;
  const launchMatch = enoughSelling && launchShare !== null && launchShare >= T.insider.launchBuyerShare;
  const devShare = devSoldUsd !== null && totalSellUsd ? devSoldUsd / totalSellUsd : null;
  const devMatch = enoughSelling && devSoldUsd !== null && devShare !== null && devSoldUsd >= T.insider.devMinUsd && devShare >= T.insider.devShare;
  const insiderMatch = top3Match || launchMatch || devMatch;
  const bleedMatch =
    status !== "alive" && drawdown >= T.bleed.drawdown && col.drop < T.bleed.maxSharpDrop &&
    daysToNinety !== null && daysToNinety >= T.bleed.minDaysToNinety;
  const fadeMatch =
    status !== "alive" && drawdown >= T.fade.drawdown && volRatio !== null && volRatio <= T.fade.volumeRatio &&
    col.drop < T.fade.maxSharpDrop && (top3Share === null || top3Share < T.fade.maxTop3Share) &&
    (removalShare === null || removalShare < T.rug.removalShare);

  if (status === "alive") {
    cls = "still_alive";
    confidence = null;
    headline = "Still alive";
    explanation = `Trading at ${pct(1 - drawdown)} of its peak price, with recent volume at ${pct(volRatio)} of its busiest day. The health check below shows whether it has any of the conditions seen in tokens that collapsed.`;
  } else if (rugMatch) {
    cls = "rug_pull";
    supports.add("removal_share").add("removers").add("collapse_drop");
    confidence =
      removalShare! >= T.rug.strongRemovalShare && d.liquidity?.complete && intraday ? "high" : removalShare! >= T.rug.removalShare ? "medium" : "low";
    if (removalEstimated) confidence = capAt(confidence, devRemoved ? "high" : "medium");
    headline = "Liquidity pull";
    explanation = removalEstimated
      ? `${removalShare! >= 0.99 ? "Nearly all" : `About ${pct(removalShare)}`} of the pool's liquidity (${usd(removedNear)}) was removed within ${h} hours of the collapse, by ${removers === 1 ? "a single wallet" : `${removers} wallets`}. Price fell ${pct(col.drop)} in the same window.`
      : `${pct(removalShare)} of all liquidity ever added to the pool (${usd(removedNear)}) was removed within ${h} hours of the collapse, by ${removers === 1 ? "a single wallet" : `${removers} wallets`}. Price fell ${pct(col.drop)} in the same window.`;
    if (devRemoved) explanation += ` ${removers === 1 ? "That wallet is" : "One of them is"} the developer address listed by CoinGecko.`;
    if (top3Match) {
      supports.add("top3_share");
      explanation += ` The three largest sellers also accounted for ${pct(top3Share)} of sell volume around the collapse.`;
    }
  } else if (insiderMatch) {
    cls = "insider_dump";
    supports.add("collapse_sells").add("collapse_drop");
    headline = "Insider dump";
    const early = `wallets that bought in the first ${T.launchWindowMinutes} minutes after launch`;
    if (top3Match) {
      supports.add("top3_share");
      const overlap = sellers!.slice(0, 3).some((w) => w.wallet === dev || d.topHolders?.some((x) => x.address === w.wallet));
      confidence = top3Share! >= T.insider.strongTop3Share && d.collapseTrades?.complete && intraday ? "high" : "medium";
      explanation = `Three wallets sold ${pct(top3Share)} of everything sold in the ${fallHours} hour${fallHours === 1 ? "" : "s"} of the fall (${usd(top3Usd)} of ${usd(totalSellUsd)}), and price fell ${pct(col.drop)}.${overlap ? " At least one of them is the developer address or a top holder." : ""}`;
      if (launchMatch) {
        supports.add("launch_buyer_share");
        explanation += ` ${launchSellers} ${early} sold ${pct(launchShare)} of it.`;
      }
      if (devMatch) {
        supports.add("dev_sold");
        explanation += ` The developer address sold ${usd(devSoldUsd)} of it.`;
      }
    } else if (devMatch) {
      // The developer address selling into the fall is direct evidence, even when panic selling
      // from many other wallets keeps it from being most of the volume.
      supports.add("dev_sold");
      confidence = devShare! >= 0.3 && d.collapseTrades?.complete && intraday ? "high" : "medium";
      explanation = `The developer address sold ${usd(devSoldUsd)} during the ${fallHours}-hour fall, ${pct(devShare)} of all selling (${usd(totalSellUsd)} from ${sellers!.length} wallets), and price fell ${pct(col.drop)}. The rest came from many wallets selling at once.`;
      if (launchMatch) {
        supports.add("launch_buyer_share");
        explanation += ` ${launchSellers} ${early} sold ${pct(launchShare)} of it.`;
      }
    } else {
      // Many wallets, one pattern: they all bought right at launch. That links them by timing only,
      // so this never goes above medium.
      supports.add("launch_buyer_share");
      confidence = launchShare! >= T.insider.strongLaunchBuyerShare && d.collapseTrades?.complete && d.launchTrades?.complete ? "medium" : "low";
      explanation = `${launchSellers} ${early} sold ${pct(launchShare)} of everything sold in the ${fallHours} hour${fallHours === 1 ? "" : "s"} of the fall (${usd(launchSellUsd)} of ${usd(totalSellUsd)}), and price fell ${pct(col.drop)}. No three wallets stand out on their own; the selling came from early buyers as a group.`;
    }
    if (!liqSeen) confidence = capAt(confidence, "medium");
    if (removalShare) explanation += ` Liquidity removed in the same window: ${pct(removalShare)} of all liquidity added.`;
    if (d.coverage.liquidity?.status === "unsupported") explanation += " CoinGecko has no liquidity records for this exchange, so a liquidity pull can't be ruled out.";
  } else if (bleedMatch) {
    cls = "slow_bleed";
    supports.add("days_to_ninety").add("collapse_drop").add("drawdown");
    confidence = drawdown >= 0.97 && daysToNinety! >= 14 ? "high" : "medium";
    if (!tradesSeen && !liqSeen) confidence = capAt(confidence, "medium");
    headline = "Slow bleed";
    explanation = `Price took ${Math.round(daysToNinety!)} days to fall 90% from its peak, and no single ${intraday ? `${T.collapseWindowHours}-hour` : "one-day"} window lost more than ${pct(col.drop)}. It is now ${pct(drawdown)} below its high.`;
  } else if (fadeMatch) {
    cls = "organic_fade";
    supports.add("volume_ratio").add("collapse_drop").add("drawdown");
    confidence = tradesSeen && liqSeen ? "medium" : "low";
    headline = "Faded out";
    explanation = `Trading faded to ${pct(volRatio, 1)} of its busiest day and price is ${pct(drawdown)} below its high, without a sharp crash${tradesSeen ? " or concentrated selling" : ""}.`;
  } else {
    cls = "inconclusive";
    confidence = null;
    if (col.drop >= T.sharpDrop && !tradesSeen && !liqSeen) {
      headline = "Sharp collapse, cause not visible";
      explanation = `Price fell ${pct(col.drop)} within ${intraday ? `${T.collapseWindowHours} hours` : "a day"} around ${deathPrecision === "day" ? date(deathT) : dateTime(deathT)}, but no trades or liquidity changes were found for that window, so there's nothing to say why.`;
    } else if (col.drop >= T.sharpDrop && (totalSellUsd ?? 0) < T.insider.minSellUsd) {
      headline = "Sharp collapse on thin trading";
      explanation = `Price fell ${pct(col.drop)} around ${deathPrecision === "day" ? date(deathT) : dateTime(deathT)}, but only ${usd(totalSellUsd)} of selling was recorded then. That is too little to point at anyone; the pool was likely too thin for prices to hold.`;
    } else if (col.drop >= T.sharpDrop) {
      headline = "Sharp collapse, no single culprit";
      // Say what was seen, not only that it didn't add up to a cause.
      explanation = `Price fell ${pct(col.drop)} around ${deathPrecision === "day" ? date(deathT) : dateTime(deathT)}. ${sellers!.length} wallets sold ${usd(totalSellUsd)} in the ${fallHours} hour${fallHours === 1 ? "" : "s"} of the fall, and the three biggest made only ${pct(top3Share)} of it, so no small group explains it.`;
      if (dev && devSoldUsd !== null) explanation += devSoldUsd > 0 ? ` The developer address sold ${usd(devSoldUsd)} (${pct(devShare)}).` : " The developer address didn't sell during it.";
      if (launchShare !== null && launchShare > 0) explanation += ` Wallets that bought at launch made ${pct(launchShare)} of the selling.`;
      if (d.collapseTrades && !d.collapseTrades.complete) explanation += " Not every trade in the fall could be fetched, so a large seller may be missing.";
    } else {
      headline = status === "dead" ? "Dead, cause unclear" : `Down ${pct(drawdown)}, cause unclear`;
      explanation = "The signals point in different directions, so Gooplabb won't name a cause. The evidence below shows what was measured.";
    }
  }

  // ---- signals ----------------------------------------------------------
  const signals: Signal[] = [];
  const add = (s: Signal) => signals.push({ ...s, supportsVerdict: supports.has(s.id), tone: s.tone ?? toneFor(s.id, s.value, s.display) });
  add({ id: "drawdown", label: "Below peak price", value: drawdown, display: pct(drawdown, 1), kind: "derived", sources: ["ohlcvHourly", "token"] });
  add({
    id: "collapse_drop",
    label: intraday ? `Largest ${T.collapseWindowHours}-hour fall after peak` : "Largest one-day fall after peak",
    value: col.drop,
    display: pct(col.drop, 1),
    kind: "derived",
    sources: [detectionSource],
    rule: `A sharp collapse is ${pct(T.sharpDrop)} or more`,
  });
  add({ id: "days_to_ninety", label: "Time from peak to 90% down", value: daysToNinety, display: daysToNinety === null ? "Never reached" : duration(daysToNinety * DAY), kind: "derived", sources: [detectionSource], rule: `Slow bleed: ${T.bleed.minDaysToNinety} days or more` });
  add({ id: "volume_ratio", label: "Recent volume vs busiest day", value: volRatio, display: pct(volRatio, 1), kind: "derived", sources: [daily.length ? "ohlcvDaily" : "ohlcvHourly"], rule: `Activity gone at ${pct(T.status.deadVolumeRatio)} or less` });
  add({ id: "quiet_days", label: "Since last trade", value: quietDays, display: duration(quietDays * DAY), kind: "observed", sources: ["token"] });
  if (liqSeen) {
    add({ id: "liquidity_added", label: "Liquidity ever added", value: added, display: added ? usd(added) : "Not recorded", kind: "observed", sources: ["liquidity"] });
    add({
      id: "removal_share",
      label: removalEstimated ? "Share of pool liquidity removed around the collapse (estimated)" : "Liquidity removed around the collapse",
      value: removalShare,
      display: removalShare === null ? (removedNear ? usd(removedNear) : "None") : `${pct(removalShare)} (${usd(removedNear)})`,
      kind: "derived",
      sources: ["liquidity", "pools"],
      rule: `Liquidity pull: ${pct(T.rug.removalShare)} or more`,
    });
    if (devRemoved) add({ id: "dev_removed", label: "Developer address removed liquidity", value: 1, display: "Yes", kind: "observed", sources: ["liquidity", "info"], tone: "bad" });
    add({ id: "removers", label: "Wallets that removed it", value: removers, display: String(removers ?? 0), kind: "observed", sources: ["liquidity"], rule: `Liquidity pull: ${T.rug.maxRemovers} or fewer` });
  }
  if (tradesSeen) {
    add({ id: "collapse_sells", label: "Sold around the collapse", value: totalSellUsd, display: `${usd(totalSellUsd)} by ${sellers!.length} wallet${sellers!.length === 1 ? "" : "s"}`, kind: "observed", sources: ["trades"] });
    add({
      id: "top3_share",
      label: "Share sold by top 3 sellers",
      value: top3Share,
      display: pct(top3Share),
      kind: "derived",
      sources: ["trades"],
      rule: `Insider dump: ${pct(T.insider.top3Share)} or more, with at least ${usd(T.insider.minSellUsd)} sold`,
      // A high share of almost nothing isn't a warning sign.
      tone: (totalSellUsd ?? 0) < T.insider.minSellUsd ? "neutral" : undefined,
    });
  }
  if (tradesSeen && launchShare !== null)
    add({
      id: "launch_buyer_share",
      label: `Sold by wallets that bought in the first ${T.launchWindowMinutes} minutes`,
      value: launchShare,
      display: `${pct(launchShare)} (${usd(launchSellUsd)} by ${launchSellers} wallet${launchSellers === 1 ? "" : "s"})`,
      kind: "derived",
      sources: ["launchTrades", "trades"],
      rule: `Insider dump: ${pct(T.insider.launchBuyerShare)} or more, with at least ${usd(T.insider.minSellUsd)} sold`,
      tone: (totalSellUsd ?? 0) < T.insider.minSellUsd ? "neutral" : undefined,
    });
  if (tradesSeen && devSoldUsd !== null)
    add({
      id: "dev_sold",
      label: "Developer address sold during the fall",
      value: devSoldUsd,
      display: devSoldUsd > 0 ? `${usd(devSoldUsd)}${devShare ? ` (${pct(devShare)} of all selling)` : ""}` : "Nothing",
      kind: "observed",
      sources: ["trades", "info"],
      rule: `Insider dump: ${pct(T.insider.devShare)} or more of the selling, and at least ${usd(T.insider.devMinUsd)}`,
    });
  if (holdersChange !== null) add({ id: "holders_change", label: "Holders now vs peak", value: holdersChange, display: `${holdersNow!.toLocaleString("en-US")} (${holdersChange >= 0 ? "+" : ""}${pct(holdersChange)})`, kind: "derived", sources: ["holdersChart"] });
  const lookalike = lookalikeChars(`${d.token.symbol} ${d.token.name}`);
  if (d.token.hiddenChars)
    add({ id: "hidden_chars", label: "Name or ticker hides text-direction characters", value: 1, display: "Yes, removed for display", kind: "observed", sources: ["token"], tone: "bad" });
  if (lookalike) add({ id: "lookalike", label: "Ticker or name uses look-alike letters", value: 1, display: lookalike, kind: "observed", sources: ["token"], tone: "bad" });
  if (d.info?.top10Pct != null) add({ id: "top10", label: "Supply held by top 10 wallets", value: d.info.top10Pct, display: pct(d.info.top10Pct, 1), kind: "observed", sources: ["info"] });
  if (d.info && d.coverage.info?.status === "ok") {
    add({ id: "mint_authority", label: "Mint authority", value: null, display: d.info.mintAuthority ? "Active" : "Revoked", kind: "observed", sources: ["info"] });
    add({ id: "freeze_authority", label: "Freeze authority", value: null, display: d.info.freezeAuthority ? "Active" : "Revoked", kind: "observed", sources: ["info"] });
  }

  // ---- timeline events ----------------------------------------------------
  const events: TimelineEvent[] = [];
  const firstCandle = [daily[0], hourly[0]].filter((c): c is Candle => !!c).sort((a, b) => a.t - b.t)[0];
  const launchDex = dexName(primaryPool?.dex ?? null);
  if (launchedAt)
    events.push({
      t: launchedAt,
      kind: "launch",
      label: launchDex ? `Pool created on ${launchDex}` : "Pool created",
      amount: firstCandle ? `Opened at ${price(firstCandle.o)}` : undefined,
      pool: primaryPool?.address,
      source: primaryPool?.createdAt ? "pools" : "ohlcvDaily",
    });
  events.push({ t: col.peakT, kind: "peak", label: "Peak", detail: `Closed at its highest price`, amount: price(col.peakClose), source: detectionSource });
  if (deathT && col.drop >= T.sharpDrop)
    events.push({ t: deathT, kind: "death", label: "Time of death", detail: `Sharpest fall: ${pct(col.drop)} in the window`, amount: `Fell ${pct(col.drop)}`, source: fine.length && intraday ? "ohlcvFine" : detectionSource });
  if (ninetyT && !(deathT && col.drop >= T.sharpDrop && Math.abs(ninetyT - deathT) <= windowSec)) {
    const at = detection.find((c) => c.t === ninetyT) ?? daily.find((c) => c.t === ninetyT);
    events.push({ t: ninetyT, kind: "ninety", label: "90% below peak", amount: at ? price(at.c) : undefined, source: detectionSource });
  }
  if (liq) {
    [...liq].filter((e) => e.kind === "remove").sort((a, b) => b.usd - a.usd).slice(0, 3).forEach((e) =>
      events.push({ t: e.t, kind: "removal", label: "Liquidity removed", detail: usd(e.usd), amount: usd(e.usd), wallet: e.wallet, txHash: e.txHash, usd: e.usd, source: "liquidity" }),
    );
  }
  if (sells) {
    [...sells].sort((a, b) => b.usd - a.usd).slice(0, 3).forEach((t) =>
      events.push({ t: t.t, kind: "big_sell", label: "Large sell", detail: usd(t.usd), amount: usd(t.usd), wallet: t.wallet, txHash: t.txHash, usd: t.usd, source: "trades" }),
    );
  }
  events.sort((a, b) => a.t - b.t);

  // ---- wallets ------------------------------------------------------------
  const wallets = buildWallets(d, { sellers, removalsNear: removalsNear ?? [], dev, launchBuyers });

  const seriesOut = useFine
    ? { resolution: "minute" as const, candles: fineLife }
    : useHourly && (!daily.length || hourly[0]!.t <= (launchedAt ?? 0) + 2 * DAY)
      ? { resolution: "hour" as const, candles: hourly }
      : { resolution: daily.length ? ("day" as const) : ("hour" as const), candles: daily.length ? daily : hourly };

  // Warning signs for a token that's still trading (alive or dying). A dead token gets none.
  const health = status === "dead" ? null : summarise(healthChecks(d, nowSec));

  return {
    ...base,
    status,
    verdict: {
      cls,
      confidence,
      headline,
      explanation,
      timeOfDeath: col.drop >= T.sharpDrop ? deathT : null,
      deathPrecision: col.drop >= T.sharpDrop && deathT ? deathPrecision : null,
    },
    story: buildStory({
      d,
      primaryDex: primaryPool?.dex ?? null,
      launchedAt,
      peakT: col.peakT,
      peakClose: col.peakClose,
      deathT: col.drop >= T.sharpDrop ? deathT : null,
      deathPrecision,
      drop: col.drop,
      useHourly: intraday,
      cls,
      removedNear,
      removers,
      top3Share,
      launchShare,
      devShare,
      daysToNinety,
      drawdown,
      volRatio,
      quietDays,
      holdersChange,
      status,
    }),
    stats: {
      peakPrice: col.peakClose,
      peakAt: col.peakT,
      currentPrice,
      drawdown,
      launchedAt,
      lifespanDays: launchedAt ? (lastActivity - launchedAt) / DAY : null,
    },
    series: seriesOut,
    events,
    signals,
    health,
    wallets,
    gaps,
  };
}

// ---- helpers --------------------------------------------------------------

const dev0 = (d: Dossier) => d.info?.developerAddress ?? null;

function summarise(checks: ReturnType<typeof healthChecks>): Report["health"] {
  return { checks, watch: checks.filter((c) => c.flag === "watch").length, known: checks.filter((c) => c.flag !== "unknown").length };
}

/** The first candle after `after` that closed at or below `level`. */
function firstCloseAtOrBelow(series: Candle[], after: number, level: number): number | null {
  return series.find((c) => c.t > after && c.c <= level)?.t ?? null;
}

/** Non-Latin letters that look like Latin ones, a common trick in tickers that imitate real tokens (USDT with a Cyrillic S). */
function lookalikeChars(text: string): string | null {
  const found = new Set<string>();
  for (const ch of text) {
    if (/[\u0370-\u03FF\u0400-\u04FF\u0500-\u052F]/.test(ch)) found.add(ch);
  }
  if (!found.size) return null;
  const names = [...found].map((c) => `${c} (U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")})`);
  return names.slice(0, 3).join(", ");
}

/** How a measurement reads for the token's health. Used only for colour; the rules above decide the verdict. */
function toneFor(id: string, v: number | null, display: string): Tone {
  const band = (bad: boolean, warn: boolean): Tone => (bad ? "bad" : warn ? "warn" : "good");
  switch (id) {
    case "drawdown":
      return v === null ? "neutral" : band(v >= T.status.deadDrawdown, v >= 0.5);
    case "collapse_drop":
      return v === null ? "neutral" : band(v >= T.sharpDrop, v >= 0.3);
    case "days_to_ninety":
      return v === null ? "good" : "neutral";
    case "volume_ratio":
      return v === null ? "neutral" : band(v <= T.status.deadVolumeRatio, v <= T.fade.volumeRatio);
    case "quiet_days":
      return v === null ? "neutral" : band(v >= T.status.deadQuietDays, v >= 1);
    case "removal_share":
      return v === null ? "good" : band(v >= T.rug.removalShare, v >= 0.1);
    case "top3_share":
      return v === null ? "neutral" : band(v >= T.insider.top3Share, v >= T.fade.maxTop3Share);
    case "dev_sold":
      return v && v > 0 ? "bad" : "good";
    case "holders_change":
      return v === null ? "neutral" : band(v <= -0.3, v < 0);
    case "top10":
      return v === null ? "neutral" : band(v >= 0.5, v >= 0.3);
    case "mint_authority":
    case "freeze_authority":
      return display === "Active" ? "bad" : "good";
    default:
      return "neutral";
  }
}

const clamp01 = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
const inWindow = (t: number, from: number | null, to: number | null) => from === null || to === null || (t >= from && t <= to);
const ORDER: Confidence[] = ["low", "medium", "high"];
const capAt = (c: Confidence, cap: Confidence): Confidence => (ORDER.indexOf(c) > ORDER.indexOf(cap) ? cap : c);

function groupByWallet(trades: Trade[]) {
  const m = new Map<string, { wallet: string; usd: number; count: number }>();
  for (const t of trades) {
    const w = m.get(t.wallet) ?? { wallet: t.wallet, usd: 0, count: 0 };
    w.usd += t.usd;
    w.count += 1;
    m.set(t.wallet, w);
  }
  return [...m.values()].sort((a, b) => b.usd - a.usd);
}

function buildWallets(
  d: Dossier,
  ctx: {
    sellers: { wallet: string; usd: number; count: number }[] | null;
    removalsNear: { wallet: string; usd: number; t: number }[];
    dev: string | null;
    launchBuyers: Set<string> | null;
  },
): WalletFinding[] {
  const map = new Map<string, WalletFinding & { weight: number }>();
  const get = (address: string) => {
    let w = map.get(address);
    if (!w) {
      w = { address, roles: [], facts: [], weight: 0 };
      map.set(address, w);
    }
    return w;
  };
  const role = (w: WalletFinding, r: WalletRole) => {
    if (!w.roles.includes(r)) w.roles.push(r);
  };

  if (ctx.dev) {
    const w = get(ctx.dev);
    role(w, "developer");
    w.facts.push(
      d.info?.developerHoldingPct != null
        ? `Listed by CoinGecko as the developer address, holding ${pct(d.info.developerHoldingPct / 100, 2)} of supply now`
        : "Listed by CoinGecko as the developer address",
    );
  }
  for (const r of ctx.removalsNear) {
    const w = get(r.wallet);
    role(w, "liquidity_remover");
    w.facts.push(`Removed ${usd(r.usd)} of liquidity at ${dateTime(r.t)}`);
    w.weight += r.usd * 2;
  }
  const early = (ctx.sellers ?? []).filter((s) => ctx.launchBuyers?.has(s.wallet)).slice(0, 5);
  for (const s of [...(ctx.sellers ?? []).slice(0, 5), ...early]) {
    if (map.get(s.wallet)?.roles.includes("collapse_seller")) continue;
    const w = get(s.wallet);
    role(w, "collapse_seller");
    w.facts.push(`Sold ${usd(s.usd)} in ${s.count} trade${s.count === 1 ? "" : "s"} around the collapse`);
    w.weight += s.usd;
    if (ctx.launchBuyers?.has(s.wallet)) {
      role(w, "launch_buyer");
      w.facts.push(`Bought within ${T.launchWindowMinutes} minutes of launch`);
    }
  }
  for (const t of (d.topTraders ?? []).filter((x) => (x.totalSellUsd ?? 0) > 0).slice(0, 5)) {
    const w = get(t.address);
    role(w, "top_seller_lifetime");
    w.label ??= t.label;
    w.facts.push(`Sold ${usd(t.totalSellUsd)} over the token's life${t.realizedPnlUsd != null ? `, realised PnL ${usd(t.realizedPnlUsd)}` : ""}`);
    w.weight += (t.totalSellUsd ?? 0) / 4;
  }
  for (const hld of d.topHolders ?? []) {
    const w = map.get(hld.address);
    if (w && hld.pct != null && hld.pct >= 0.01 && !w.roles.includes("developer")) {
      role(w, "top_holder");
      w.label ??= hld.label;
      w.facts.push(`Holds ${pct(hld.pct / 100, 2)} of supply now`);
    }
  }
  return [...map.values()]
    .sort((a, b) => b.roles.length - a.roles.length || b.weight - a.weight)
    .slice(0, 10)
    .map((w) => ({ address: w.address, roles: w.roles, facts: w.facts, label: w.label ?? null }));
}

const SOURCE_NAMES: Record<SourceKey, string> = {
  token: "Token data",
  pools: "Pools",
  info: "Token info",
  ohlcvDaily: "Daily prices",
  ohlcvHourly: "Hourly prices",
  ohlcvFine: "5-minute prices",
  trades: "Trades around the collapse",
  launchTrades: "Trades in the first minutes",
  recentTrades: "Trades in the last 24 hours",
  liquidity: "Liquidity events",
  topHolders: "Top holders",
  topTraders: "Top traders",
  holdersChart: "Holder count history",
};

export function sourceName(key: SourceKey): string {
  return SOURCE_NAMES[key];
}

function coverageGaps(coverage: Dossier["coverage"]): Gap[] {
  const gaps: Gap[] = [];
  for (const [key, cov] of Object.entries(coverage) as [SourceKey, Coverage][]) {
    if (!cov || cov.status === "ok") continue;
    const name = SOURCE_NAMES[key];
    const msg: Record<Exclude<Coverage["status"], "ok">, string> = {
      partial: `${name}: only part of the data was retrieved.`,
      empty: `${name}: CoinGecko returned no records.`,
      unsupported: `${name}: not available for this token or pool.`,
      plan: `${name}: needs an Analyst plan key.`,
      missing: `${name}: not fetched.`,
      error: `${name}: couldn't be loaded.`,
    };
    gaps.push({ source: key, message: cov.note ? `${msg[cov.status]} ${cov.note}` : msg[cov.status] });
  }
  return gaps;
}

const DEX_NAMES: Record<string, string> = {
  "pump-fun": "pump.fun",
  pumpswap: "PumpSwap",
  raydium: "Raydium",
  "raydium-clmm": "Raydium CLMM",
  "raydium-cpmm": "Raydium CPMM",
  meteora: "Meteora",
  "meteora-damm-v2": "Meteora DAMM v2",
  orca: "Orca",
};

export function dexName(id: string | null): string | null {
  if (!id) return null;
  return DEX_NAMES[id] ?? id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** A short, plain account of what happened, built only from measured values. */
function buildStory(x: {
  d: Dossier;
  primaryDex: string | null;
  launchedAt: number | null;
  peakT: number;
  peakClose: number;
  deathT: number | null;
  deathPrecision: "minute" | "hour" | "day";
  drop: number;
  useHourly: boolean;
  cls: VerdictClass;
  removedNear: number | null;
  removers: number | null;
  top3Share: number | null;
  launchShare: number | null;
  devShare: number | null;
  daysToNinety: number | null;
  drawdown: number;
  volRatio: number | null;
  quietDays: number;
  holdersChange: number | null;
  status: Status;
}): StoryStep[] {
  const steps: StoryStep[] = [];
  const sym = x.d.token.symbol;
  const venue = dexName(x.primaryDex);
  if (x.launchedAt) {
    steps.push({ stage: "launch", label: "Launch", t: x.launchedAt, text: `${sym} started trading${venue ? ` on ${venue}` : ""}.` });
  }
  const climb = x.launchedAt ? x.peakT - x.launchedAt : null;
  steps.push({
    stage: "peak",
    label: "Peak",
    t: x.peakT,
    text:
      climb !== null && climb > 2 * HOUR
        ? `It climbed for ${duration(climb)} and peaked at ${price(x.peakClose)}.`
        : `It peaked almost straight away, at ${price(x.peakClose)}.`,
  });
  if (x.deathT) {
    let text = `The price fell ${pct(x.drop)} ${x.useHourly ? `within ${T.collapseWindowHours} hours` : "in a single day"}.`;
    if (x.cls === "rug_pull" && x.removedNear) text += ` In the same hours, ${usd(x.removedNear)} of liquidity was pulled by ${x.removers === 1 ? "one wallet" : `${x.removers} wallets`}.`;
    if (x.cls === "insider_dump" && x.top3Share && x.top3Share >= T.insider.top3Share) text += ` Three wallets made ${pct(x.top3Share)} of the selling.`;
    else if (x.cls === "insider_dump" && x.devShare && x.devShare >= T.insider.devShare) text += ` The developer address made ${pct(x.devShare)} of the selling.`;
    else if (x.cls === "insider_dump" && x.launchShare && x.launchShare >= T.insider.launchBuyerShare) text += ` Wallets that bought at launch made ${pct(x.launchShare)} of the selling.`;
    steps.push({ stage: "collapse", label: "Collapse", t: x.deathT, text });
  } else if (x.cls === "slow_bleed" && x.daysToNinety) {
    steps.push({ stage: "decline", label: "Decline", t: null, text: `There was no single crash. It lost value steadily and took ${Math.round(x.daysToNinety)} days to fall 90%.` });
  } else if (x.cls === "organic_fade") {
    steps.push({ stage: "decline", label: "Decline", t: null, text: "There was no crash. Trading slowly dried up and the price drifted down with it." });
  }
  let today = x.status === "alive" ? `It now trades at ${pct(1 - x.drawdown)} of its peak price.` : `It now trades ${pct(x.drawdown)} below its peak`;
  if (x.status !== "alive") {
    const quiet = x.quietDays >= T.status.deadQuietDays ? ` and hasn't traded for ${duration(x.quietDays * DAY)}` : x.volRatio !== null && x.volRatio <= T.status.deadVolumeRatio ? ", with almost no trading left" : "";
    today += `${quiet}.`;
  }
  if (x.holdersChange !== null && x.holdersChange <= -0.3) today += ` Holders are down ${pct(-x.holdersChange)} from their peak.`;
  steps.push({ stage: "today", label: "Today", t: null, text: today });
  return steps;
}
