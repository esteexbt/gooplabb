import "server-only";
import { unstable_cache } from "next/cache";
import { getMegafilterPools } from "@/lib/coingecko/endpoints";
import type { PoolResource } from "@/lib/coingecko/types";
import { screenDeaths, type ObituaryEntry } from "@/lib/obituary";

export interface Obituary {
  entries: ObituaryEntry[];
  checkedAt: string;
  poolsScanned: number;
}

const VOLUME_PAGES = 6; // the day's busiest pools
const DROP_PAGES = 4; // the day's biggest drops

class ObituaryUnavailable extends Error {}

// Rebuilt at most once an hour and shared by every visitor. About 10 CoinGecko
// calls per rebuild. If every call fails, nothing is cached, so the next visit retries.
const cached = unstable_cache(
  async (network: string): Promise<Obituary> => {
    const requests = [
      ...Array.from({ length: VOLUME_PAGES }, (_, i) => getMegafilterPools(network, "h24_volume_usd_desc", i + 1)),
      ...Array.from({ length: DROP_PAGES }, (_, i) => getMegafilterPools(network, "h24_price_change_percentage_asc", i + 1)),
    ];
    const results = await Promise.all(requests);
    const pools: PoolResource[] = [];
    for (const r of results) if (r.ok) pools.push(...(r.data.data ?? []));
    if (!results.some((r) => r.ok)) throw new ObituaryUnavailable();
    return { entries: screenDeaths(pools), checkedAt: new Date().toISOString(), poolsScanned: pools.length };
  },
  ["gooplabb-obituary-v1"],
  { revalidate: 3600, tags: ["obituary"] },
);

/** Today's obituary, or null when CoinGecko can't be reached right now. */
export async function getObituary(network = "solana"): Promise<Obituary | null> {
  try {
    return await cached(network);
  } catch (e) {
    if (e instanceof ObituaryUnavailable) return null;
    throw e;
  }
}
