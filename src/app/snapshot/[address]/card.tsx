import { getSnapshot } from "@/lib/snapshots";
import { fallbackCard, reportCard } from "@/lib/shareCard";

export async function snapshotCard(address: string) {
  const report = await getSnapshot(address);
  return report ? reportCard(report) : fallbackCard("Paste a Solana token address on gooplabb.com to see how it died.");
}
