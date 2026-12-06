import { analyse } from "@/lib/analysis/analyse";
import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { collect } from "@/lib/collect";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON report for one token. Used by the snapshot script; never includes secrets. */
export async function GET(_req: Request, ctx: RouteContext<"/api/report/[address]">) {
  const { address } = await ctx.params;
  const chain = getChain(DEFAULT_CHAIN)!;
  if (!chain.isAddress(address)) return Response.json({ error: "invalid_address" }, { status: 400 });

  const result = await collect(chain, address);
  if ("error" in result) {
    const status = result.error === "not_found" ? 404 : result.error === "no_key" ? 503 : 502;
    return Response.json({ error: result.error, message: result.message }, { status });
  }
  return Response.json(analyse(result, new Date()), { headers: { "cache-control": "no-store" } });
}
