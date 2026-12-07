import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer, Header } from "@/components/Chrome";
import { ReportView } from "@/components/ReportView";
import { dateTime } from "@/lib/format";
import { getSnapshot } from "@/lib/snapshots";

export async function generateMetadata(props: PageProps<"/snapshot/[address]">): Promise<Metadata> {
  const { address } = await props.params;
  const report = await getSnapshot(address);
  if (!report) return { title: "Saved report" };
  const { name, symbol } = report.token;
  const label = symbol.toLowerCase() === name.toLowerCase() ? name : `${name} (${symbol})`;
  return { title: `${label}: ${report.verdict.headline}`, description: `${report.verdict.explanation} Data by Coingecko API.` };
}

export default async function SnapshotPage(props: PageProps<"/snapshot/[address]">) {
  const { address } = await props.params;
  const report = await getSnapshot(address);
  if (!report) notFound();
  return (
    <>
      <Header />
      <main>
        <ReportView
          report={report}
          sharePath={`/snapshot/${address}`}
          notice={`Saved report. Data collected ${dateTime(Math.floor(Date.parse(report.collectedAt) / 1000))} and not updated since.`}
        />
        <p style={{ marginTop: 32 }}>
          <Link href={`/token/${address}`}>Run a fresh report with live data</Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
