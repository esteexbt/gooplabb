import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer, Header } from "@/components/Chrome";
import { ReportView } from "@/components/ReportView";
import { analyse } from "@/lib/analysis/analyse";
import { DEMO_SCENARIOS, isDemoScenario, syntheticDossier } from "@/lib/demo/synthetic";

export function generateStaticParams() {
  return DEMO_SCENARIOS.map((s) => ({ scenario: s.id }));
}

export const metadata: Metadata = { title: "Example report", description: "A sample Gooplabb report built from generated data, showing how a report reads." };

export default async function DemoPage(props: PageProps<"/demo/[scenario]">) {
  const { scenario } = await props.params;
  if (!isDemoScenario(scenario)) notFound();
  const report = analyse(syntheticDossier(scenario));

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
