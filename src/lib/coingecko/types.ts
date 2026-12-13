/**
 * Response shapes for the CoinGecko onchain endpoints Gooplabb uses.
 * Field names come from docs.coingecko.com (checked 4 Dec 2026).
 * Everything is optional because dead tokens often return partial data.
 */

export type Timeframe = "day" | "hour" | "minute";

/** [timestamp (unix s), open, high, low, close, volume] */
export type OhlcvRow = [number, number, number, number, number, number];

export interface TokenAttributes {
  address?: string;
  name?: string;
  symbol?: string;
  decimals?: number;
  image_url?: string | null;
  coingecko_coin_id?: string | null;
  total_supply?: string | null;
  price_usd?: string | null;
  fdv_usd?: string | null;
  total_reserve_in_usd?: string | null;
  volume_usd?: { h24?: string | null };
  market_cap_usd?: string | null;
  last_trade_timestamp?: number | string | null;
  launchpad_details?: LaunchpadDetails | null;
}

export interface LaunchpadDetails {
  graduation_percentage?: number | null;
  completed?: boolean | null;
  completed_at?: string | null;
  migrated_destination_pool_address?: string | null;
}

export interface Rel {
  data?: { id: string; type: string } | null;
}

export interface PoolAttributes {
  address?: string;
  name?: string;
  pool_created_at?: string | null;
  base_token_price_usd?: string | null;
  fdv_usd?: string | null;
  market_cap_usd?: string | null;
  reserve_in_usd?: string | null;
  volume_usd?: Record<string, string | null>;
  price_change_percentage?: Record<string, string | null>;
  transactions?: Record<string, { buys?: number; sells?: number; buyers?: number; sellers?: number } | null>;
  last_trade_timestamp?: number | string | null;
  launchpad_details?: LaunchpadDetails | null;
}

export interface PoolResource {
  id: string;
  type: string;
  attributes: PoolAttributes;
  relationships?: { base_token?: Rel; quote_token?: Rel; dex?: Rel };
}

export interface TokenDataResponse {
  data: {
    id: string;
    type: string;
    attributes: TokenAttributes;
    relationships?: { top_pools?: { data?: { id: string; type: string }[] } };
  };
  included?: PoolResource[];
}

/** /onchain/wallets/{address}/balances (Analyst plan and up). */
export interface WalletBalance {
  network: string;
  address: string;
  token_type: string;
  name?: string | null;
  symbol?: string | null;
  decimals?: number | null;
  balance?: string | null;
  balance_raw?: string | null;
  price_usd?: string | null;
  value_usd?: string | null;
}
export interface WalletBalancesResponse {
  data: { id: string; type: string; attributes: { total_value_usd?: string | null; total_holdings?: number; balances: WalletBalance[] } };
}

export interface PoolsResponse {
  data: PoolResource[];
}

export interface TokenInfoResponse {
  data: {
    id: string;
    attributes: {
      address?: string;
      name?: string;
      symbol?: string;
      image_url?: string | null;
      gt_score?: number | null;
      holders?: {
        count?: number | null;
        distribution_percentage?: Record<string, string | number | null> | null;
        last_updated?: string | null;
      } | null;
      mint_authority?: string | null;
      freeze_authority?: string | null;
      is_honeypot?: boolean | string | null;
      developer_address?: string | null;
      developer_holding_percentage?: number | string | null;
      launchpad_details?: LaunchpadDetails | null;
    };
  };
}

export interface OhlcvResponse {
  data: { attributes: { ohlcv_list: OhlcvRow[] } };
  meta?: { base?: { name?: string; symbol?: string; address?: string }; quote?: { symbol?: string } };
}

export interface TradeAttributes {
  block_number?: number;
  tx_hash?: string;
  tx_from_address?: string;
  from_token_amount?: string;
  to_token_amount?: string;
  price_from_in_usd?: string;
  price_to_in_usd?: string;
  block_timestamp?: string;
  kind?: "buy" | "sell" | string;
  volume_in_usd?: string;
  from_token_address?: string;
  to_token_address?: string;
  is_anomalous?: boolean;
}

export interface TradesResponse {
  data: { id: string; type: string; attributes: TradeAttributes }[];
  meta?: { next_cursor?: string | null };
}

export interface LiquidityEventAttributes {
  block_number?: number;
  tx_hash?: string;
  tx_from_address?: string;
  block_timestamp?: string;
  kind?: "add" | "remove" | string;
  base_token_amount?: string;
  quote_token_amount?: string;
  volume_in_usd?: string;
}

export interface LiquidityEventsResponse {
  data: { id: string; type: string; attributes: LiquidityEventAttributes }[];
  meta?: { next_cursor?: string | null };
}

export interface TopHolder {
  rank?: number;
  address: string;
  label?: string | null;
  amount?: string | null;
  percentage?: string | number | null;
  value?: string | null;
  realized_pnl_usd?: string | null;
  unrealized_pnl_usd?: string | null;
  explorer_url?: string | null;
}

export interface TopHoldersResponse {
  data: { attributes: { last_updated_at?: string | null; holders: TopHolder[] } };
}

export interface TopTrader {
  address: string;
  name?: string | null;
  label?: string | null;
  type?: string | null;
  realized_pnl_usd?: string | null;
  unrealized_pnl_usd?: string | null;
  token_balance?: string | null;
  total_buy_usd?: string | null;
  total_sell_usd?: string | null;
  total_buy_count?: number | null;
  total_sell_count?: number | null;
  explorer_url?: string | null;
}

export interface TopTradersResponse {
  data: { attributes: { traders: TopTrader[] } };
}

export interface HoldersChartResponse {
  data: { attributes: { token_holders_list: [string | number, number | string][] } };
}
