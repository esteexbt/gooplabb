import "server-only";
import { analyse } from "@/lib/analysis/analyse";
import type { Report } from "@/lib/analysis/types";
import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { isDemoScenario, syntheticDossier } from "@/lib/demo/synthetic";
import { getReport } from "@/lib/reportCache";
import { cardFileName } from "@/lib/share";
import { type CardSize, type CardTheme, fallbackCard, reportCard } from "@/lib/shareCard";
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
export async function cardFor(kind: CardKind, id: string, size: CardSize, theme: CardTheme = "dark") {
  const report = await reportFor(kind, id);
  if (!report) return { image: await fallbackCard(PASTE, size, theme), fileName: "gooplabb.png" };
  return { image: await reportCard(report, { size, theme, sample: kind === "demo" }), fileName: cardFileName(report) };
}

/**
 * A route handler for the card image. ?size=square|wide and ?theme=dark|light pick the design
 * (square and dark when left out); ?view=1 shows it in the page instead of downloading it.
 */
export function downloadRoute(kind: CardKind, key: "address" | "scenario") {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    const id = (await ctx.params)[key]!;
    const q = new URL(req.url).searchParams;
    const size: CardSize = q.get("size") === "wide" ? "wide" : "square";
    const theme: CardTheme = q.get("theme") === "light" ? "light" : "dark";
    const { image, fileName } = await cardFor(kind, id, size, theme);
    const headers = new Headers(image.headers);
    const name = fileName.replace(/\.png$/, `${size === "wide" ? "-wide" : ""}${theme === "light" ? "-light" : ""}.png`);
    if (!q.get("view")) headers.set("content-disposition", `attachment; filename="${name}"`);
    headers.set("cache-control", "public, max-age=900");
    return new Response(image.body, { status: 200, headers });
  };
}
