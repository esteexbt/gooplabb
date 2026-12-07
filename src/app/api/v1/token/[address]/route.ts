import { toAgentView } from "@/lib/agentView";
import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { API_LIMIT, callerKey, rateLimit } from "@/lib/rateLimit";
import { getReport } from "@/lib/reportCache";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CORS = { "access-control-allow-origin": "*" };

/** Compact JSON for agents and programs. Documented at /agents. */
export async function GET(req: Request, ctx: RouteContext<"/api/v1/token/[address]">) {
  const limit = rateLimit(callerKey(req));
  if (!limit.ok)
    return Response.json(
      { error: "rate_limited", message: `Up to ${API_LIMIT.requests} requests every ${API_LIMIT.windowSec / 60} minutes. Try again in ${limit.retryAfterSec} seconds.` },
      { status: 429, headers: { ...CORS, "retry-after": String(limit.retryAfterSec) } },
    );

  const { address } = await ctx.params;
  const chain = getChain(DEFAULT_CHAIN)!;
  if (!chain.isAddress(address)) return Response.json({ error: "invalid_address", message: "That isn't a Solana token address." }, { status: 400, headers: CORS });

  const result = await getReport(chain, address);
  if ("error" in result) {
    const status = result.error === "not_found" ? 404 : result.error === "rate_limited" || result.error === "budget" ? 429 : result.error === "no_key" ? 503 : 502;
    return Response.json({ error: result.error, message: result.message }, { status, headers: CORS });
  }
  return Response.json(toAgentView(result), {
    headers: { ...CORS, "cache-control": "public, max-age=300", "x-ratelimit-remaining": String(limit.remaining) },
  });
}
