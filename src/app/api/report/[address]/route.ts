import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { API_LIMIT, callerKey, rateLimit } from "@/lib/rateLimit";
import { getReport } from "@/lib/reportCache";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The full JSON report for one token. Used by the snapshot and accuracy scripts; never includes secrets. Agents should use /api/v1/token. */
export async function GET(req: Request, ctx: RouteContext<"/api/report/[address]">) {
  const limit = rateLimit(callerKey(req));
  if (!limit.ok)
    return Response.json(
      { error: "rate_limited", message: `Up to ${API_LIMIT.requests} requests every ${API_LIMIT.windowSec / 60} minutes. Try again in ${limit.retryAfterSec} seconds.` },
      { status: 429, headers: { "retry-after": String(limit.retryAfterSec) } },
    );
  const { address } = await ctx.params;
  const chain = getChain(DEFAULT_CHAIN)!;
  if (!chain.isAddress(address)) return Response.json({ error: "invalid_address" }, { status: 400 });

  const result = await getReport(chain, address);
  if ("error" in result) {
    const status = result.error === "not_found" ? 404 : result.error === "no_key" ? 503 : 502;
    return Response.json({ error: result.error, message: result.message }, { status });
  }
  return Response.json(result, { headers: { "cache-control": "no-store" } });
}
