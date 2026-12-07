import Link from "next/link";
import { AddressForm } from "@/components/AddressForm";
import { HeroDock } from "@/components/HeroDock";
import { CauseStack } from "@/components/CauseStack";
import { GoopMark } from "@/components/GoopMark";
import { HeroStage } from "@/components/HeroStage";
import { ObituaryList, ObituarySkeleton } from "@/components/ObituaryList";
import { getObituary } from "@/lib/obituaryData";
import { Suspense } from "react";
import { Footer, Header } from "@/components/Chrome";
import { MiniTimeline } from "@/components/Timeline";
import { analyse } from "@/lib/analysis/analyse";
import { syntheticDossier } from "@/lib/demo/synthetic";
import { date } from "@/lib/format";
import { listSnapshots } from "@/lib/snapshots";


export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function Home() {
  const snapshots = await listSnapshots();
  // Feature a real saved report when there is one; otherwise a clearly labelled example.
  const featured = snapshots[0] ?? analyse(syntheticDossier("rug_pull"));
  const featuredHref = featured.synthetic ? "/demo/rug_pull" : `/snapshot/${featured.token.address}`;

  return (
    <>
      <Header search="dock" />
      <main>
        <div className="home-top">
        <HeroStage>
          <section className="hero">
            <GoopMark size={68} className="hero-mark" />
            <h1>How did this token die?</h1>
            <p className="lede">Paste a Solana token address. Gooplabb reconstructs its life from launch to collapse and lays out the evidence for what ended it.</p>
            <HeroDock>
              <AddressForm shareKey="home" />
            </HeroDock>
          </section>
        </HeroStage>

        <Link href={featuredHref} className="preview" aria-label={featured.synthetic ? "Open the example report" : `Open the saved report for ${featured.token.name}`}>
          <div>
            <span className="kicker">{featured.synthetic ? "Example report, built from generated data" : `Saved report: ${featured.token.name} (${featured.token.symbol})`}</span>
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

        <section className="section home-section" id="saved" aria-labelledby="saved-h">
          <h2 id="saved-h">Saved reports</h2>
          <p className="section-lede">Reports on real tokens, kept as they were on the day we ran them. They open instantly and never change.</p>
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
            <p className="empty">No saved reports yet.</p>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}

async function HomeObituary() {
  return <ObituaryList data={await getObituary()} limit={5} />;
}
