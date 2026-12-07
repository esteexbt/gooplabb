import { analyse } from "@/lib/analysis/analyse";
import { syntheticDossier, type Scenario } from "@/lib/demo/synthetic";
import { fallbackCard, reportCard } from "@/lib/shareCard";

const SCENARIOS: Scenario[] = ["rug_pull", "insider_dump", "slow_bleed", "organic_fade", "still_alive"];

export async function demoCard(scenario: string) {
  if (!SCENARIOS.includes(scenario as Scenario)) return fallbackCard("Paste a Solana token address on gooplabb.com to see how it died.");
  return reportCard(analyse(syntheticDossier(scenario as Scenario)), { sample: true });
}
