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
    body: "The highest closing price. A one-candle spike on almost no volume is ignored.",
  },
  {
    title: "Find the time of death",
    stage: "collapse",
    body: `The steepest fall after the peak, down to the five minutes where possible. It only counts if the price fell ${pct(T.sharpDrop)} or more.`,
  },
  {
    title: "Decide if it's dead",
    body: `Dead at ${pct(T.status.totalLossDrawdown)} below its peak, or ${pct(T.status.deadDrawdown)} below with trading almost stopped. Dying from ${pct(T.status.dyingDrawdown)} below.`,
  },
  {
    title: "Trace the wallets",
    body: "Every trade and liquidity change during the fall is traced to the wallet behind it.",
  },
];

const EXTRA: { icon: IconName; title: string; text: string }[] = [
  { icon: "liquidity", title: "Estimated liquidity", text: "If a pool's starting liquidity was never recorded, the share removed is estimated and labelled." },
  { icon: "wallet", title: "Developer wallet", text: "If the developer address pulled liquidity or sold during the fall, the report says so." },
  { icon: "warning", title: "Look-alike names", text: "Names using look-alike letters or hidden characters, a common copycat trick, are flagged." },
  { icon: "evidence", title: "Thin trading", text: "If little was sold around a crash, the report says so instead of blaming the few sellers it sees." },
];

const CONFIDENCE: { level: string; text: string }[] = [
  { level: "High", text: "Clear margin over the rule, complete data, hourly prices." },
  { level: "Medium", text: "The rule is met, but some data is missing or estimated." },
  { level: "Low", text: "Only the price and volume chart to go on." },
];

const H = T.health;
const HEALTH: [string, string][] = [
  ["Who holds it", `Top 10 wallets hold ${pct(H.top10)} or more`],
  ["The developer's share", `Developer address holds ${H.developerPct}% or more`],
  ["What the code allows", "Mint or freeze authority is active"],
  ["How deep the pools are", `Liquidity under ${pct(H.depthRatio)} of market cap`],
  ["Who is selling now", `Three wallets made ${pct(H.sellingTop3)}+ of the last day's selling`],
  ["Liquidity leaving", `${pct(H.liquidityOut)}+ of liquidity pulled in ${H.liquidityOutDays} days`],
  ["Holders coming or going", `Holders down ${pct(Math.abs(H.holderDrop))}+ in 30 days`],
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
            The same written rules for every token, using only CoinGecko data. When the evidence doesn&apos;t fit a rule, the answer is &ldquo;inconclusive&rdquo;.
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
          <p className="section-lede">Seven conditions found in tokens that collapsed, measured on this one.</p>
          <div className="table-wrap method-health">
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
          <p className="section-lede">Every verdict carries a confidence level.</p>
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
            Known limits: liquidity history only covers PumpSwap and Meteora DAMM v2 pools, and CoinGecko&apos;s holder data is in beta.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
