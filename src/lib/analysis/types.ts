import type { ChainId } from "@/lib/chains";

/** Unix seconds. */
export type Unix = number;

export interface Candle {
  t: Unix;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface Trade {
  t: Unix;
  txHash: string;
  wallet: string;
  side: "buy" | "sell";
  usd: number;
}

export interface LiquidityEvent {
  t: Unix;
  txHash: string;
  wallet: string;
  kind: "add" | "remove";
  usd: number;
}

export interface Holder {
  address: string;
  label?: string | null;
  pct: number | null;
  realizedPnlUsd?: number | null;
}

export interface Trader {
  address: string;
  label?: string | null;
  totalSellUsd: number | null;
  totalBuyUsd: number | null;
  realizedPnlUsd: number | null;
}

/** Why a data source is or isn't present. Shown to the reader as provenance. */
export type CoverageStatus = "ok" | "partial" | "empty" | "unsupported" | "plan" | "missing" | "error";

export type SourceKey =
  | "token"
  | "pools"
  | "info"
  | "ohlcvDaily"
  | "ohlcvHourly"
  | "ohlcvFine"
  | "trades"
  | "launchTrades"
  | "recentTrades"
  | "liquidity"
  | "topHolders"
  | "topTraders"
  | "holdersChart";

export interface Coverage {
  status: CoverageStatus;
  endpoint: string;
  fetchedAt?: string;
  note?: string;
  /** Number of records returned, when meaningful. */
  count?: number;
}

export interface PoolSummary {
  address: string;
  name: string;
  dex: string | null;
  createdAt: Unix | null;
  reserveUsd: number | null;
  /** Address of the token on the other side of this pool, when known. */
  pairedWith?: string | null;
}

/**
 * Everything collected about one token, normalised. analyse() is a pure
 * function of this object, so the same Dossier always gives the same Report.
 */
export interface Dossier {
  chain: ChainId;
  collectedAt: string;
  token: {
    address: string;
    /** Display name with hidden direction and zero-width characters removed. */
    name: string;
    symbol: string;
    /** The original name or ticker contained hidden direction or zero-width characters. */
    hiddenChars?: boolean;
    imageUrl: string | null;
    priceUsd: number | null;
    reserveUsd: number | null;
    /** Market cap, or fully diluted value when CoinGecko has no market cap. */
    marketCapUsd?: number | null;
    volume24hUsd: number | null;
    lastTradeAt: Unix | null;
  };
  info: {
    holdersCount: number | null;
    top10Pct: number | null;
    mintAuthority: string | null;
    freezeAuthority: string | null;
    developerAddress: string | null;
    developerHoldingPct: number | null;
    launchpadCompleted: boolean | null;
  } | null;
  pools: PoolSummary[];
  primaryPool: string | null;
  candles: { daily: Candle[]; hourly: Candle[]; fine: Candle[] };
  /** Trades in the collapse window, if fetched. */
  collapseTrades: { from: Unix; to: Unix; trades: Trade[]; complete: boolean } | null;
  /** Trades in the last 24 hours, for the health check of a token that is still trading. */
  recentTrades?: { from: Unix; to: Unix; trades: Trade[]; complete: boolean } | null;
  /** Trades in the first minutes after the first pool opened, if fetched. */
  launchTrades?: { from: Unix; to: Unix; trades: Trade[]; complete: boolean } | null;
  liquidity: { events: LiquidityEvent[]; complete: boolean } | null;
  topHolders: Holder[] | null;
  topTraders: Trader[] | null;
  holdersChart: [Unix, number][] | null;
  coverage: Partial<Record<SourceKey, Coverage>>;
  /** Set when the dossier is synthetic (demo/tests). Never true for real data. */
  synthetic?: boolean;
}

export type Status = "alive" | "dying" | "dead" | "insufficient";

export type VerdictClass =
  | "rug_pull"
  | "insider_dump"
  | "slow_bleed"
  | "organic_fade"
  | "still_alive"
  | "inconclusive";

export type Confidence = "high" | "medium" | "low";

export type SignalKind = "observed" | "derived";

export interface Signal {
  id: string;
  label: string;
  /** Raw numeric value, when there is one. */
  value: number | null;
  display: string;
  kind: SignalKind;
  sources: SourceKey[];
  /** The rule this signal is tested against, in words, when it feeds the verdict. */
  rule?: string;
  /** Whether this signal supports the chosen verdict. */
  supportsVerdict?: boolean;
  /** How the value reads for the token's health, so the UI can colour it. */
  tone?: Tone;
}

export type Tone = "good" | "warn" | "bad" | "info" | "neutral";

export type EventKind = "launch" | "peak" | "death" | "ninety" | "removal" | "add" | "big_sell" | "last_trade";

export interface TimelineEvent {
  t: Unix;
  kind: EventKind;
  label: string;
  detail?: string;
  /** Short value shown beside the event: a price, a fall or a dollar amount. */
  amount?: string;
  wallet?: string;
  /** Pool address, for events about a pool rather than a wallet. */
  pool?: string;
  txHash?: string;
  usd?: number;
  source: SourceKey;
}

export type WalletRole =
  | "developer"
  | "liquidity_remover"
  | "collapse_seller"
  | "launch_buyer"
  | "top_seller_lifetime"
  | "top_holder";

export interface WalletFinding {
  address: string;
  roles: WalletRole[];
  /** Plain on-chain facts, never intent. */
  facts: string[];
  label?: string | null;
}

export interface StoryStep {
  stage: "launch" | "peak" | "collapse" | "decline" | "today";
  label: string;
  t: Unix | null;
  text: string;
}

export interface Gap {
  source: SourceKey;
  message: string;
}

/** One warning-sign check for a token that is still trading. */
export interface HealthCheck {
  id: "holders" | "developer" | "authority" | "depth" | "selling" | "liquidity" | "holder_trend";
  /** What is being checked, in plain words. */
  label: string;
  /** What was measured for this token. */
  finding: string;
  /** "watch": the condition was present in a documented collapse. "clear": it isn't present. "unknown": no data. */
  flag: "watch" | "clear" | "unknown";
  /** A documented collapse where this condition mattered, shown when the flag is "watch". */
  precedent?: { text: string; source: string; sourceLabel: string };
  sources: SourceKey[];
}

export interface Report {
  method: string;
  chain: ChainId;
  generatedAt: string;
  collectedAt: string;
  synthetic: boolean;
  token: Dossier["token"];
  primaryPool: PoolSummary | null;
  status: Status;
  verdict: {
    cls: VerdictClass;
    confidence: Confidence | null;
    headline: string;
    explanation: string;
    timeOfDeath: Unix | null;
    /** How precisely the time of death is known: the candle size it was measured on. */
    deathPrecision: "minute" | "hour" | "day" | null;
  };
  /** Plain-language account of the token's life, one step per stage, generated from the data. */
  story: StoryStep[];
  stats: {
    peakPrice: number | null;
    peakAt: Unix | null;
    currentPrice: number | null;
    drawdown: number | null;
    launchedAt: Unix | null;
    lifespanDays: number | null;
  };
  series: { resolution: "minute" | "hour" | "day"; candles: Candle[] };
  events: TimelineEvent[];
  signals: Signal[];
  /** Warning-sign checks, for tokens that are alive or dying. Null for dead tokens. */
  health: { checks: HealthCheck[]; watch: number; known: number } | null;
  wallets: WalletFinding[];
  gaps: Gap[];
  coverage: Partial<Record<SourceKey, Coverage>>;
}
