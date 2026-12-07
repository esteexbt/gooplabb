import "server-only";
import { unstable_cache } from "next/cache";
import { analyse } from "@/lib/analysis/analyse";
import type { Report } from "@/lib/analysis/types";
import { getChain, type ChainConfig, type ChainId } from "@/lib/chains";
import { collect, type CollectError } from "@/lib/collect";

/** How long a finished report is reused before it is rebuilt from fresh data. */
const REPORT_TTL_SECONDS = 15 * 60;

class CollectFailure extends Error {
  constructor(readonly result: CollectError) {
    super(result.message);
  }
}

// Finished reports are cached by address. On Vercel this cache is shared by
// every server instance, so a report someone already ran opens instantly and
// costs no CoinGecko calls. Failures (rate limits, missing data) are never
// cached: they throw out of the cached function and the next visit retries.
async function build(chainId: ChainId, address: string): Promise<Report> {
  const chain = getChain(chainId)!;
  const result = await collect(chain, address);
  if ("error" in result) throw new CollectFailure(result);
  return analyse(result, new Date());
}

const cachedFor = (key: string, seconds: number) =>
  unstable_cache(async (chainId: ChainId, address: string): Promise<Report> => build(chainId, address), [key], { revalidate: seconds, tags: ["reports"] });

const cachedReport = cachedFor("gooplabb-report-v4", REPORT_TTL_SECONDS);
// Reports shown in the Obituary are about tokens that already died; their story
// doesn't change by the minute, so they are kept longer to save CoinGecko calls.
const cachedLongReport = cachedFor("gooplabb-report-long-v4", 6 * 3600);

export async function getReport(chain: ChainConfig, address: string, opts: { long?: boolean } = {}): Promise<Report | CollectError> {
  try {
    return await (opts.long ? cachedLongReport : cachedReport)(chain.id, address);
  } catch (e) {
    if (e instanceof CollectFailure) return e.result;
    throw e;
  }
}
