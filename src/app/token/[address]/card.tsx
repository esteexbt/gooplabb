import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { getReport } from "@/lib/reportCache";
import { fallbackCard, reportCard } from "@/lib/shareCard";

/** Shared by the Open Graph and X images for a token report. */
export async function tokenCard(address: string) {
  const chain = getChain(DEFAULT_CHAIN)!;
  if (!chain.isAddress(address)) return fallbackCard("Paste a Solana token address on gooplabb.com to see how it died.");
  const report = await getReport(chain, address);
  if ("error" in report) return fallbackCard(`Report on ${address.slice(0, 4)}…${address.slice(-4)} at gooplabb.com`);
  return reportCard(report);
}
