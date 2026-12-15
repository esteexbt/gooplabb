import Link from "next/link";
import { AddressForm } from "@/components/AddressForm";
import { HeroDock } from "@/components/HeroDock";
import { CauseStack } from "@/components/CauseStack";
import { GoopMark } from "@/components/GoopMark";
import { HeroStage } from "@/components/HeroStage";
import { ObituaryList, ObituarySkeleton } from "@/components/ObituaryList";
import { getObituary } from "@/lib/obituaryData";
import { Suspense } from "react";
import { Attribution, Footer, Header } from "@/components/Chrome";
import { MiniTimeline } from "@/components/Timeline";
import { analyse } from "@/lib/analysis/analyse";
import { syntheticDossier } from "@/lib/demo/synthetic";
import { listSnapshots } from "@/lib/snapshots";


export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Made-up values to show how a health check reads; a real report measures them from CoinGecko data.
const HEALTH_CHECKS: { label: string; example: string; flag: "watch" | "clear" | "unknown"; precedent?: string }[] = [
  { label: "Who holds it", example: "Top 10 wallets hold 82% of supply", flag: "watch", precedent: "Insiders held 80–90% of Hawk Tuah at launch. It fell 91% in three hours." },
  { label: "The developer's share", example: "Developer address holds 0.6%", flag: "clear" },
  { label: "What the code allows", example: "Mint and freeze authority revoked", flag: "clear" },
  { label: "How deep the pools are", example: "$8K of liquidity on a $1.2M market cap", flag: "watch", precedent: "One wallet's sale took Doraemon's thin pool down 99% in minutes." },
  { label: "Who is selling now", example: "Three wallets made 82% of today's selling", flag: "watch", precedent: "One wallet sold 7.68M Ralph tokens in an hour. The price fell 80%." },
  { label: "Liquidity leaving", example: "No records for this exchange", flag: "unknown" },
  { label: "Holders coming or going", example: "1,180 holders, up 18% in 30 days", flag: "clear" },
];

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
            <h1>Every token leaves a trail. Follow it.</h1>
            <p className="lede">Paste a Solana token. See how a dead one died, or whether a live one shows the same signs.</p>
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
          <Attribution />
        </section>

        <section className="section home-section" aria-labelledby="causes">
          <h2 id="causes">If it&apos;s dead: how it died</h2>
          <p className="section-lede">Four ways tokens usually die. When the evidence doesn&apos;t clearly fit one, the report says so instead of guessing.</p>
          <CauseStack />
        </section>

        <section className="section home-section" aria-labelledby="alive">
          <h2 id="alive">If it&apos;s still trading: a health check</h2>
          <p className="section-lede">Seven checks, each a condition found in a token that collapsed. They describe the token as it is now, not what it will do.</p>
          <div className="hc-demo">
            <ul className="hc-demo-key">
              <li><span className="pill" data-tone="warn">Watch</span> The condition is there, next to a collapse where it mattered.</li>
              <li><span className="pill" data-tone="good">Clear</span> The condition isn&apos;t there.</li>
              <li><span className="pill">No data</span> Nothing to measure, so no answer either way.</li>
            </ul>
            <div className="hc-demo-panel" aria-label="Example health check">
              <span className="hc-demo-tag">Example</span>
              <ol>
                {HEALTH_CHECKS.map((c) => (
                  <li key={c.label} data-flag={c.flag}>
                    <div>
                      <span className="hc-demo-label">{c.label}</span>
                      <span className="hc-demo-find">{c.example}</span>
                      {c.precedent ? <span className="hc-demo-prec">{c.precedent}</span> : null}
                    </div>
                    <span className="pill" data-tone={c.flag === "watch" ? "warn" : c.flag === "clear" ? "good" : undefined}>
                      {c.flag === "watch" ? "Watch" : c.flag === "clear" ? "Clear" : "No data"}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="section home-section" aria-labelledby="wallet-h">
          <h2 id="wallet-h">Check everything you hold</h2>
          <p className="section-lede">Connect or paste a Solana wallet. Every token in it gets checked at once: which already died and how, and which live ones show warning signs. Read-only, nothing to sign.</p>
          <Link href="/wallet" className="home-agent home-wallet" aria-label="Check your wallet">
            <div className="ha-req">
              <span className="hw-connect">Connect any Solana wallet</span>
              <p>Phantom, Solflare, Backpack and the rest, or paste an address. Only the public address is read.</p>
              <span className="ha-cta">Check your wallet</span>
            </div>
            <div className="hw-list" aria-hidden="true">
              <span className="hw-cap">Example wallet</span>
              <ul>
                <li>
                  <b>HNUT</b>
                  <span data-tone="bad">Dead: Insider dump</span>
                </li>
                <li>
                  <b>TRUMP</b>
                  <span data-tone="warn">Slow bleed</span>
                </li>
                <li>
                  <b>LIBRA</b>
                  <span>Inconclusive</span>
                </li>
                <li>
                  <b>USDC</b>
                  <span data-tone="good">All checks clear</span>
                </li>
              </ul>
            </div>
          </Link>
        </section>

        <section className="section home-section" aria-labelledby="agents-h">
          <h2 id="agents-h">For trading agents too</h2>
          <p className="section-lede">The same answer as JSON, one request per token, so an agent can check a token before it trades.</p>
          <Link href="/agents" className="home-agent" aria-label="Read the agent API docs">
            <div className="ha-req">
              <code>
                <b>GET</b> /api/v1/token/<i>{"{address}"}</i>
              </code>
              <p>No key. One address in, one answer out.</p>
              <span className="ha-cta">Read the docs</span>
            </div>
            <pre className="ha-res" aria-hidden="true">
              <code>
                {"{\n  "}
                <span className="j-k">&quot;state&quot;</span>: <span className="j-s">&quot;dying&quot;</span>
                {",\n  "}
                <span className="j-k">&quot;health&quot;</span>
                {": {\n    "}
                <span className="j-k">&quot;watch&quot;</span>: <span className="j-n">2</span>
                {",\n    "}
                <span className="j-k">&quot;checks&quot;</span>
                {": [\n      { "}
                <span className="j-k">&quot;id&quot;</span>: <span className="j-s">&quot;holders&quot;</span>, <span className="j-k">&quot;flag&quot;</span>: <span className="j-s" data-flag="watch">&quot;watch&quot;</span>
                {" },\n      { "}
                <span className="j-k">&quot;id&quot;</span>: <span className="j-s">&quot;authority&quot;</span>, <span className="j-k">&quot;flag&quot;</span>: <span className="j-s" data-flag="clear">&quot;clear&quot;</span>
                {" },\n      …\n    ]\n  }\n}"}
              </code>
            </pre>
          </Link>
        </section>
      </main>
      <Footer />
    </>
  );
}

async function HomeObituary() {
  return <ObituaryList data={await getObituary()} limit={5} />;
}
