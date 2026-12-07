import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer, Header } from "@/components/Chrome";
import { ReportView } from "@/components/ReportView";
import { analyse } from "@/lib/analysis/analyse";
import { syntheticDossier, type Scenario } from "@/lib/demo/synthetic";

const SCENARIOS: { id: Scenario; name: string }[] = [
  { id: "rug_pull", name: "Liquidity pull" },
  { id: "insider_dump", name: "Insider dump" },
  { id: "slow_bleed", name: "Slow bleed" },
  { id: "organic_fade", name: "Faded out" },
  { id: "still_alive", name: "Still alive" },
];

export function generateStaticParams() {
  return SCENARIOS.map((s) => ({ scenario: s.id }));
}

export const metadata: Metadata = { title: "Example report", description: "A sample Gooplabb report built from generated data, showing how a report reads." };

export default async function DemoPage(props: PageProps<"/demo/[scenario]">) {
  const { scenario } = await props.params;
  if (!SCENARIOS.some((s) => s.id === scenario)) notFound();
  const report = analyse(syntheticDossier(scenario as Scenario));

  return (
    <>
      <Header />
      <main>
        <ReportView report={report} sharePath={`/demo/${scenario}`} notice="Example report built from generated data, not a real token. It shows how a report reads." />
      </main>
      <Footer />
    </>
  );
}
