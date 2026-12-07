/**
 * Every threshold the verdict engine uses lives here.
 * These are starting values for method v0.1, to be tuned against real
 * tokens in the gallery. Change METHOD_VERSION whenever a rule changes.
 */
export const METHOD_VERSION = "method v1.0";

export const THRESHOLDS = {
  /** The Obituary: tokens that collapsed in the last 24 hours after real trading. */
  obituary: {
    minDrop24h: 0.9,
    minVolume24hUsd: 20_000,
    maxEntries: 15,
    reportsShown: 5,
  },
  /** Minimum candles before we analyse anything. */
  minCandles: 6,

  status: {
    /** Drawdown from peak close at which a token counts as dead (with low activity). */
    deadDrawdown: 0.9,
    /** Recent average daily volume / peak daily volume at or below this = activity is gone. */
    deadVolumeRatio: 0.02,
    /** Days without a trade that also count as "activity is gone". */
    deadQuietDays: 7,
    /** Drawdown at which a token counts as dead regardless of remaining activity. */
    totalLossDrawdown: 0.99,
    /** Drawdown at which a token counts as dying. */
    dyingDrawdown: 0.7,
  },

  /** A "sharp collapse" is a fall of at least this much within the collapse window. */
  sharpDrop: 0.5,
  /** Length of the collapse window used to measure sharp drops, in hours. */
  collapseWindowHours: 6,
  /** Hours either side of the time of death searched for liquidity removals (and trades, when only daily prices exist). */
  evidenceWindowHours: 6,
  /** Hours added before and after the fall when measuring who sold during it. */
  fallMarginHours: 1,

  rug: {
    /** Share of all liquidity ever added that was removed near the collapse. */
    removalShare: 0.5,
    strongRemovalShare: 0.8,
    /** At most this many wallets did the removing. */
    maxRemovers: 2,
    /** Price must fall at least this much in the collapse window. */
    minDrop: 0.6,
  },

  insider: {
    /** Share of collapse-window sell volume from the top 3 sellers. */
    top3Share: 0.5,
    strongTop3Share: 0.7,
    minDrop: 0.5,
    /** Ignore windows with less sell volume than this (USD). */
    minSellUsd: 1_000,
    /**
     * Share of collapse-window sell volume from wallets that bought in the first minutes after
     * launch. Catches dumps spread over many wallets, which the top-3 share misses.
     */
    launchBuyerShare: 0.5,
    strongLaunchBuyerShare: 0.7,
    /**
     * The developer address (as CoinGecko lists it) selling this share of all selling during the
     * fall, and at least devMinUsd, counts on its own: it's direct evidence, not a pattern.
     */
    devShare: 0.1,
    devMinUsd: 5_000,
  },

  /** Health check for tokens that are still trading. Each is a condition seen in a documented collapse. */
  health: {
    /** Top 10 wallets hold this share of supply or more. */
    top10: 0.5,
    /** The developer address holds this percent of supply or more. */
    developerPct: 5,
    /** Liquidity below this share of market cap. */
    depthRatio: 0.02,
    /** Three wallets made this share of the last 24 hours' selling or more... */
    sellingTop3: 0.5,
    /** ...with at least this much sold (USD). */
    sellingMinUsd: 1_000,
    /** Liquidity removed in the last week, as a share of what was there. */
    liquidityOut: 0.25,
    liquidityOutDays: 7,
    /** Holders fell this much over 30 days or more. */
    holderDrop: -0.1,
    /** Fetch the last 24 hours of trades when at least this much traded (USD). */
    minVolumeUsd: 1_000,
  },

  /** Minutes after the first pool opened that count as "bought at launch". */
  launchWindowMinutes: 15,
  /** Pages of launch-window trades to fetch at most (300 per page). */
  maxLaunchTradePages: 2,
  /** Six-month pages of daily candles to fetch per pool, going back towards launch. */
  maxDailyPages: 5,

  bleed: {
    drawdown: 0.9,
    /** Largest collapse-window fall must stay below this. */
    maxSharpDrop: 0.4,
    /** Days from peak until price first closes 90% below peak. */
    minDaysToNinety: 7,
  },

  fade: {
    drawdown: 0.7,
    /** Recent volume / peak volume at or below this. */
    volumeRatio: 0.1,
    maxSharpDrop: 0.4,
    /** Top-3 seller share must stay below this when we can see trades. */
    maxTop3Share: 0.3,
  },

  /** Minimum trade size fetched in the collapse window (USD), to keep calls bounded. */
  minTradeUsd: 50,
  /** When the window has more trades than the page limit, fetch again with only trades above this. */
  busyWindowMinTradeUsd: 1_000,
  /** Pages of collapse-window trades to fetch at most (300 per page). */
  maxTradePages: 8,
  /** Pages of liquidity events to fetch at most (50 per page). */
  maxLiquidityPages: 6,
} as const;
