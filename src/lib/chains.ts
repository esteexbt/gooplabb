/**
 * Chains Gooplabb can analyse. The chain is a parameter everywhere so that
 * adding one later is a config change. Only Solana is enabled for the
 * Long Tail hackathon build.
 */
export type ChainId = "solana";

export interface ChainConfig {
  id: ChainId;
  name: string;
  /** CoinGecko onchain network id */
  networkId: string;
  enabled: boolean;
  /** Returns true when the string looks like a valid token address on this chain. */
  isAddress: (value: string) => boolean;
  /** Tokens whose USD price is reliable (the native coin and dollar stablecoins). Prices are read from pools paired with these first. */
  priceAnchors: string[];
  explorer: {
    address: (address: string) => string;
    tx: (hash: string) => string;
    token: (address: string) => string;
  };
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** True when the text looks like a Solana address (base58, 32–44 characters). */
export function isSolanaAddress(value: string): boolean {
  return BASE58.test(value);
}

export const CHAINS: Record<ChainId, ChainConfig> = {
  solana: {
    id: "solana",
    name: "Solana",
    networkId: "solana",
    enabled: true,
    isAddress: isSolanaAddress,
    priceAnchors: [
      "So11111111111111111111111111111111111111112", // wrapped SOL
      "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
      "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
    ],
    explorer: {
      address: (a) => `https://solscan.io/account/${a}`,
      tx: (h) => `https://solscan.io/tx/${h}`,
      token: (a) => `https://solscan.io/token/${a}`,
    },
  },
};

export const DEFAULT_CHAIN: ChainId = "solana";

export function getChain(id: string): ChainConfig | null {
  const chain = (CHAINS as Record<string, ChainConfig | undefined>)[id];
  return chain && chain.enabled ? chain : null;
}
