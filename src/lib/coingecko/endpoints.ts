import "server-only";
import { cgGet, type CgResult } from "./client";
import type {
  HoldersChartResponse,
  LiquidityEventsResponse,
  OhlcvResponse,
  PoolsResponse,
  Timeframe,
  TokenDataResponse,
  TokenInfoResponse,
  WalletBalancesResponse,
  TopHoldersResponse,
  TopTradersResponse,
  TradesResponse,
} from "./types";

/**
 * Every CoinGecko endpoint Gooplabb calls, in one place.
 * Paths checked against docs.coingecko.com on 4 Dec 2026.
 * "analystOnly" endpoints need the Analyst plan (the hackathon key).
 */

const n = (network: string) => `/onchain/networks/${encodeURIComponent(network)}`;
const e = encodeURIComponent;

export function getToken(network: string, token: string): Promise<CgResult<TokenDataResponse>> {
  return cgGet(`${n(network)}/tokens/${e(token)}`, { include: "top_pools", include_inactive_source: true }, {
    endpoint: `/onchain/networks/${network}/tokens/{token}?include=top_pools`,
    ttl: 300,
  });
}

/** Every pool the token trades in (first page, up to 20), including old ones the token lookup leaves out. */
/** Tokens a wallet holds on one network, largest value first (used by the wallet check). */
export function getWalletBalances(network: string, wallet: string): Promise<CgResult<WalletBalancesResponse>> {
  return cgGet(`/onchain/wallets/${e(wallet)}/balances`, { networks: network, token_type: "non_native", sort: "value_usd_desc", per_page: 100 }, {
    endpoint: "/onchain/wallets/{address}/balances",
    ttl: 120,
  });
}

export function getTokenPools(network: string, token: string): Promise<CgResult<PoolsResponse>> {
  return cgGet(`${n(network)}/tokens/${e(token)}/pools`, { page: 1 }, {
    endpoint: `/onchain/networks/${network}/tokens/{token}/pools`,
    ttl: 300,
  });
}

export function getTokenInfo(network: string, token: string): Promise<CgResult<TokenInfoResponse>> {
  return cgGet(`${n(network)}/tokens/${e(token)}/info`, {}, {
    endpoint: `/onchain/networks/${network}/tokens/{token}/info`,
    ttl: 3600,
  });
}

export function getPoolOhlcv(
  network: string,
  pool: string,
  timeframe: Timeframe,
  opts: { aggregate?: number; limit?: number; beforeTimestamp?: number; token?: string } = {},
): Promise<CgResult<OhlcvResponse>> {
  return cgGet(
    `${n(network)}/pools/${e(pool)}/ohlcv/${timeframe}`,
    {
      aggregate: opts.aggregate ?? 1,
      limit: opts.limit ?? 1000,
      before_timestamp: opts.beforeTimestamp,
      currency: "usd",
      // Pass the token's address to get its price whichever side of the pool it's on.
      // With "base", a pool listed as SOL / TOKEN would return SOL's price instead.
      token: opts.token ?? "base",
    },
    { endpoint: `/onchain/networks/${network}/pools/{pool}/ohlcv/${timeframe}`, ttl: 900 },
  );
}

/** Historical trades for a pool. Window between from and to cannot exceed 30 days. */
export function getPoolTradesRange(
  network: string,
  pool: string,
  fromUnix: number,
  toUnix: number,
  opts: { minUsd?: number; cursor?: string; perPage?: number; token?: string } = {},
): Promise<CgResult<TradesResponse>> {
  return cgGet(
    `${n(network)}/pools/${e(pool)}/trades/range`,
    {
      from: fromUnix,
      to: toUnix,
      trade_volume_in_usd_greater_than: opts.minUsd ?? 0,
      per_page: opts.perPage ?? 300,
      cursor: opts.cursor,
      // Buy and sell are relative to this token, so a "sell" means someone sold it.
      token: opts.token ?? "base",
    },
    { endpoint: `/onchain/networks/${network}/pools/{pool}/trades/range`, ttl: 86_400, analystOnly: true },
  );
}

/** Liquidity adds/removes. On Solana only PumpSwap and Meteora DAMM v2 pools are supported; others return 400. */
export function getLiquidityEvents(
  network: string,
  pool: string,
  opts: { cursor?: string; kind?: "add" | "remove" } = {},
): Promise<CgResult<LiquidityEventsResponse>> {
  return cgGet(
    `${n(network)}/pools/${e(pool)}/liquidity_events`,
    { per_page: 50, cursor: opts.cursor, kind: opts.kind },
    { endpoint: `/onchain/networks/${network}/pools/{pool}/liquidity_events`, ttl: 3600, analystOnly: true },
  );
}

export function getTopHolders(network: string, token: string): Promise<CgResult<TopHoldersResponse>> {
  return cgGet(`${n(network)}/tokens/${e(token)}/top_holders`, { holders: network === "solana" ? 40 : 50, include_pnl_details: true }, {
    endpoint: `/onchain/networks/${network}/tokens/{token}/top_holders`,
    ttl: 3600,
    analystOnly: true,
  });
}

export function getTopTraders(network: string, token: string): Promise<CgResult<TopTradersResponse>> {
  return cgGet(`${n(network)}/tokens/${e(token)}/top_traders`, { traders: 50, sort: "total_sell_usd_desc", include_address_label: true }, {
    endpoint: `/onchain/networks/${network}/tokens/{token}/top_traders`,
    ttl: 3600,
    analystOnly: true,
  });
}

export function getHoldersChart(network: string, token: string): Promise<CgResult<HoldersChartResponse>> {
  return cgGet(`${n(network)}/tokens/${e(token)}/holders_chart`, { days: "max" }, {
    endpoint: `/onchain/networks/${network}/tokens/{token}/holders_chart`,
    ttl: 3600,
    analystOnly: true,
  });
}

/**
 * Pools across a network, sorted server-side. Used by the Obituary to find
 * tokens that collapsed in the last 24 hours. Checked against the live API on
 * 6 Dec 2026: sort works; price-change filter parameters are ignored.
 */
export function getMegafilterPools(
  network: string,
  sort: "h24_volume_usd_desc" | "h24_price_change_percentage_asc",
  page: number,
): Promise<CgResult<PoolsResponse>> {
  return cgGet("/onchain/pools/megafilter", { networks: network, sort, page }, {
    endpoint: `/onchain/pools/megafilter?networks=${network}&sort=${sort}`,
    ttl: 900,
  });
}
