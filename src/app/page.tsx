import Link from "next/link";
import { AddressForm } from "@/components/AddressForm";
import { CauseStack } from "@/components/CauseStack";
import { GoopMark } from "@/components/GoopMark";
import { HeroStage } from "@/components/HeroStage";
import { ObituaryList, ObituarySkeleton } from "@/components/ObituaryList";
import { getObituary } from "@/lib/obituaryData";
import { Suspense } from "react";
import { Footer, Header } from "@/components/Chrome";
import { MiniTimeline } from "@/components/Timeline";
import { analyse } from "@/lib/analysis/analyse";
import { METHOD_VERSION } from "@/lib/analysis/config";
import { syntheticDossier } from "@/lib/demo/synthetic";
import { date } from "@/lib/format";
import { listSnapshots } from "@/lib/snapshots";


export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function Home() {
  const snapshots = await listSnapshots();
  // Feature a real case file when one is saved; otherwise a clearly labelled example.
  const featured = snapshots[0] ?? analyse(syntheticDossier("rug_pull"));
  const featuredHref = featured.synthetic ? "/demo/rug_pull" : `/snapshot/${featured.token.address}`;

  return (
    <>
      <Header />
      <main>
        <div className="home-top">
        <HeroStage>
          <section className="hero">
            <GoopMark size={68} className="hero-mark" />
            <h1>How did this token die?</h1>
            <p className="lede">Paste a Solana token address. Gooplabb reconstructs its life from launch to collapse and lays out the evidence for what ended it.</p>
            <AddressForm />
          </section>
        </HeroStage>

        <Link href={featuredHref} className="preview" aria-label={featured.synthetic ? "Open the example report" : `Open the case file for ${featured.token.name}`}>
          <div>
            <span className="kicker">{featured.synthetic ? "Example report, built from generated data" : `Case file: ${featured.token.name} (${featured.token.symbol})`}</span>
            <h2>{featured.verdict.headline}</h2>
            <p>{featured.verdict.explanation}</p>
            <span className="open">Read the full report</span>
          </div>
          <MiniTimeline candles={featured.series.candles} deathT={featured.verdict.timeOfDeath} />
        </Link>
        </div>

        <section className="section home-section" aria-labelledby="died">
          <h2 id="died">Died in the last 24 hours</h2>
          <p className="section-lede">Solana tokens that lost 90% or more today after real trading. Updated every hour.</p>
          <Suspense fallback={<ObituarySkeleton rows={5} />}>
            <HomeObituary />
          </Suspense>
          <p className="ob-more">
            <Link href="/obituary">See the full obituary</Link>
          </p>
        </section>

        <section className="section home-section" aria-labelledby="causes">
          <h2 id="causes">What a report can tell you</h2>
          <p className="section-lede">Four ways tokens usually die. When the evidence doesn&apos;t clearly fit one, the report says so instead of guessing.</p>
          <CauseStack />
        </section>

        <section className="section home-section" id="case-files" aria-labelledby="cases">
          <h2 id="cases">Case files</h2>
          <p className="section-lede">Reports saved from real tokens. Each one shows the date its data was collected.</p>
          {snapshots.length ? (
            <ul className="casefiles">
              {snapshots.map((r) => (
                <li key={r.token.address}>
                  <Link href={`/snapshot/${r.token.address}`}>
                    <span className="name">{r.token.name} <span className="muted">{r.token.symbol}</span></span>
                    <span className="cause">{r.verdict.headline}</span>
                    <span className="when">Collected {date(Math.floor(Date.parse(r.collectedAt) / 1000))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">No case files yet. They&apos;ll appear here once reports on real tokens are saved.</p>
          )}
        </section>
      </main>
      <Footer method={METHOD_VERSION} />
    </>
  );
}

async function HomeObituary() {
  return <ObituaryList data={await getObituary()} limit={5} />;
}
