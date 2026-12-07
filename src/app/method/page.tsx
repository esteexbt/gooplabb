import type { Metadata } from "next";
import { CauseStack } from "@/components/CauseStack";
import { Footer, Header } from "@/components/Chrome";
import { Icon, type IconName } from "@/components/Icon";
import { MethodDiagram } from "@/components/MethodDiagram";
import { THRESHOLDS as T } from "@/lib/analysis/config";
import { pct } from "@/lib/format";

export const metadata: Metadata = { title: "Method" };

const STEPS: { title: string; body: string; stage?: string }[] = [
  {
    title: "Find the real peak",
    body: "The highest closing price, so one odd trade can't fake a top. A one-candle spike on almost no volume is ignored, and the report says so.",
  },
  {
    title: "Find the time of death",
    stage: "collapse",
    body: `The ${T.collapseWindowHours}-hour window with the biggest fall after the peak. Its steepest drop is the time of death, refined to five-minute candles where possible. Only given when the fall is ${pct(T.sharpDrop)} or more.`,
  },
  {
    title: "Decide if it's dead",
    body: `Dead at ${pct(T.status.totalLossDrawdown)} below peak, or ${pct(T.status.deadDrawdown)} below with trading nearly stopped: volume at ${pct(T.status.deadVolumeRatio)} of its busiest day or less, or no trades for ${T.status.deadQuietDays} days. Dying from ${pct(T.status.dyingDrawdown)} below.`,
  },
  {
    title: "Trace the wallets",
    body: `Every trade and liquidity change in the ${T.evidenceWindowHours} hours either side of the time of death is traced to the wallet behind it.`,
  },
];

const EXTRA: { icon: IconName; title: string; text: string }[] = [
  { icon: "liquidity", title: "Estimated liquidity", text: "When a pool's starting liquidity was never recorded, often after a launchpad migration, the share removed is estimated, and the report says so." },
  { icon: "wallet", title: "Developer wallet", text: "If the wallet that pulled liquidity is the developer address CoinGecko lists, the report says that too." },
  { icon: "warning", title: "Look-alike names", text: "Tickers or names that use look-alike letters from other alphabets, or hidden characters that flip how text displays, are flagged. Both are common ways to imitate real tokens." },
  { icon: "evidence", title: "Thin trading", text: "If very little was sold around a crash, the report says the price fell on thin trading instead of blaming the few sellers it can see." },
];

const CONFIDENCE: { level: string; text: string }[] = [
  { level: "High", text: "A clear margin over the rule, complete data for the evidence it rests on, and hourly prices." },
  { level: "Medium", text: "The rule is met, but liquidity or trade data is missing, or part of it had to be estimated." },
  { level: "Low", text: "A faded-out verdict with only the price and volume chart behind it, and no trade or liquidity data." },
];

const H = T.health;
const HEALTH: [string, string][] = [
  ["Who holds it", `The top 10 wallets hold ${pct(H.top10)} or more of supply. These can include pools and exchange wallets.`],
  ["The developer's share", `The developer address, as CoinGecko lists it, holds ${H.developerPct}% or more.`],
  ["What the code allows", "Mint or freeze authority is still active."],
  ["How deep the pools are", `Liquidity is under ${pct(H.depthRatio)} of market cap.`],
  ["Who is selling now", `Three wallets made ${pct(H.sellingTop3)} or more of the last 24 hours' selling, with at least $${H.sellingMinUsd.toLocaleString("en-US")} sold.`],
  ["Liquidity leaving", `${pct(H.liquidityOut)} or more of liquidity removed in the last ${H.liquidityOutDays} days. Only PumpSwap and Meteora DAMM v2 pools have this data.`],
  ["Holders coming or going", `Holders fell ${pct(Math.abs(H.holderDrop))} or more over 30 days.`],
];

const WONT: { title: string; text: string }[] = [
  { title: "Guess at intent", text: "A report says what an address did, never why it did it." },
  { title: "Name a person", text: "Wallets are addresses. Gooplabb never says who is behind one." },
  { title: "Pass off estimates as facts", text: "Anything estimated is labelled as an estimate, in the report itself." },
  { title: "Tell you what to buy or sell", text: "It shows what the data says about a token. What you do with that is up to you." },
];

export default function MethodPage() {
  return (
    <>
      <Header current="method" />
      <main>
        <section className="method-hero">
          <h1>How Gooplabb decides</h1>
          <p className="lede">
            Every report follows the same written rules, using only data from the CoinGecko API. A dead token gets a cause of death; a live one gets a health check.
            Every number links back to where it came from, and when the evidence doesn&apos;t fit a rule, the answer is &ldquo;inconclusive&rdquo;.
          </p>
          <MethodDiagram />
        </section>

        <section className="section home-section" aria-labelledby="steps">
          <h2 id="steps">Reading the price history</h2>
          <p className="section-lede">Four steps, the same for every token.</p>
          <ol className="steps method-steps" style={{ ["--n" as string]: STEPS.length }}>
            {STEPS.map((s, i) => (
              <li key={s.title} data-stage={s.stage}>
                <span className="dot" aria-hidden="true" />
                <div className="step-label">
                  <span className="step-num">{i + 1}</span>
                  {s.title}
                </div>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section home-section" aria-labelledby="causes">
          <h2 id="causes">Causes, checked in this order</h2>
          <p className="section-lede">The first rule a token meets becomes its verdict. If none fits, the answer is inconclusive.</p>
          <CauseStack ordered />
        </section>

        <section className="section home-section" aria-labelledby="health">
          <h2 id="health">Checking a token that&apos;s still trading</h2>
          <p className="section-lede">Seven checks, each a condition that was present in a documented collapse. A check is marked Watch when the condition is there, Clear when it isn&apos;t, and No data when there&apos;s nothing to measure.</p>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th scope="col">Check</th><th scope="col">Marked Watch when</th></tr>
              </thead>
              <tbody>
                {HEALTH.map(([check, rule]) => (
                  <tr key={check}><td className="strong">{check}</td><td className="muted">{rule}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="section home-section" aria-labelledby="extra">
          <h2 id="extra">Extra checks</h2>
          <p className="section-lede">Run on every report, whatever the verdict.</p>
          <ul className="method-columns">
            {EXTRA.map((e) => (
              <li key={e.title}>
                <Icon name={e.icon} size={26} />
                <h3>{e.title}</h3>
                <p>{e.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="section home-section" aria-labelledby="confidence">
          <h2 id="confidence">How sure a report is</h2>
          <p className="section-lede">Every verdict carries a confidence level. Anything missing is listed under &ldquo;What we couldn&apos;t see&rdquo;.</p>
          <dl className="method-confidence">
            {CONFIDENCE.map((c) => (
              <div key={c.level}>
                <dt>{c.level}</dt>
                <dd>{c.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="section home-section" aria-labelledby="wont">
          <h2 id="wont">What Gooplabb won&apos;t do</h2>
          <p className="section-lede">Some lines a report never crosses.</p>
          <ul className="method-columns method-wont">
            {WONT.map((w) => (
              <li key={w.title}>
                <Icon name="cross" size={26} />
                <h3>{w.title}</h3>
                <p>{w.text}</p>
              </li>
            ))}
          </ul>
          <p className="method-limits">
            Known limits: liquidity history is only available for PumpSwap and Meteora DAMM v2 pools on Solana, and holder and trader data from CoinGecko is in beta.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
