import "server-only";
import { analyse } from "@/lib/analysis/analyse";
import type { Report } from "@/lib/analysis/types";
import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { isDemoScenario, syntheticDossier } from "@/lib/demo/synthetic";
import { getReport } from "@/lib/reportCache";
import { cardFileName } from "@/lib/share";
import { type CardSize, fallbackCard, reportCard } from "@/lib/shareCard";
import { getSnapshot } from "@/lib/snapshots";

export type CardKind = "token" | "snapshot" | "demo";
const PASTE = "Paste a Solana token address on gooplabb.com to see how it died.";

async function reportFor(kind: CardKind, id: string): Promise<Report | null> {
  if (kind === "demo") return isDemoScenario(id) ? analyse(syntheticDossier(id)) : null;
  if (kind === "snapshot") return getSnapshot(id);
  const chain = getChain(DEFAULT_CHAIN)!;
  if (!chain.isAddress(id)) return null;
  const report = await getReport(chain, id);
  return "error" in report ? null : report;
}

/** The card image for a token report, a saved report or a sample, in either size. */
export async function cardFor(kind: CardKind, id: string, size: CardSize) {
  const report = await reportFor(kind, id);
  if (!report) return { image: await fallbackCard(PASTE, size), fileName: "gooplabb.png" };
  return { image: await reportCard(report, { size, sample: kind === "demo" }), fileName: cardFileName(report) };
}

/** A route handler that returns the square card as a download. */
export function downloadRoute(kind: CardKind, key: "address" | "scenario") {
  return async (_req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    const id = (await ctx.params)[key]!;
    const { image, fileName } = await cardFor(kind, id, "square");
    const headers = new Headers(image.headers);
    headers.set("content-disposition", `attachment; filename="${fileName}"`);
    headers.set("cache-control", "public, max-age=900");
    return new Response(image.body, { status: 200, headers });
  };
}
