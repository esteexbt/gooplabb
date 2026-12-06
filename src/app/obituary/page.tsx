import type { Metadata } from "next";
import { Suspense } from "react";
import { Attribution, Footer, Header } from "@/components/Chrome";
import { ObituaryList, ObituarySkeleton } from "@/components/ObituaryList";
import { METHOD_VERSION, THRESHOLDS as T } from "@/lib/analysis/config";
import { pct, usd } from "@/lib/format";
import { getObituary } from "@/lib/obituaryData";

export const metadata: Metadata = {
  title: "Obituary",
  description: "Solana tokens that collapsed in the last 24 hours after real trading, each with a full report on how it died.",
};
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function List() {
  const data = await getObituary();
  return (
    <>
      <ObituaryList data={data} />
      {data ? (
        <p className="ob-meta">
          Checked {data.poolsScanned} Solana pools at {new Date(data.checkedAt).toISOString().slice(11, 16)} UTC. Updated every hour.
        </p>
      ) : null}
    </>
  );
}

export default function ObituaryPage() {
  return (
    <>
      <Header current="obituary" />
      <main>
        <section className="method-hero">
          <span className="method-version">Updated every hour</span>
          <h1>The Obituary</h1>
          <p className="lede">
            Solana tokens that lost {pct(T.obituary.minDrop24h)} or more in the last 24 hours after at least {usd(T.obituary.minVolume24hUsd)} of trading. The biggest
            ones come first, and each links to a full report on how it died.
          </p>
        </section>
        <section className="section-block ob-section">
          <Suspense fallback={<ObituarySkeleton rows={8} />}>
            <List />
          </Suspense>
          <Attribution />
        </section>
      </main>
      <Footer method={METHOD_VERSION} />
    </>
  );
}
