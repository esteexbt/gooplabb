import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Footer, Header } from "@/components/Chrome";
import { API_LIMIT } from "@/lib/rateLimit";
import { SITE_URL } from "@/lib/share";

export const metadata: Metadata = {
  title: "For agents",
  description: "One request returns what happened to a Solana token, or whether it shows the conditions seen in tokens that collapsed. JSON, with sources.",
};

const LIBRA = "Bo9jh3wsmcC2AjakLWzNmKJ3SgtZmXEcSaW7L2FAvUsU";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

// A tiny JSON painter for the examples: keys faint, values plain, flags in their data colour.
const K = ({ children }: { children: ReactNode }) => <span className="j-k">&quot;{children}&quot;</span>;
const S = ({ children, flag }: { children: ReactNode; flag?: "watch" | "clear" | "unknown" }) => (
  <span className="j-s" data-flag={flag}>
    &quot;{children}&quot;
  </span>
);
const N = ({ children }: { children: ReactNode }) => <span className="j-n">{children}</span>;

const STATES = [
  {
    state: "dead",
    tone: "bad",
    title: "Dead",
    text: "How it died: the cause, how sure, when, and the wallets and numbers behind it.",
    fields: ["verdict.cause", "verdict.confidence", "verdict.time_of_death", "evidence"],
  },
  {
    state: "dying",
    tone: "warn",
    title: "Dying",
    text: "Down 70% or more and still trading: what broke it, and the health check on what's happening now.",
    fields: ["verdict", "health", "evidence"],
  },
  {
    state: "alive",
    tone: "good",
    title: "Alive",
    text: "Seven checks, each a condition found in a documented collapse, with the collapse it came from.",
    fields: ["health.checks", "health.watch", "price"],
  },
] as const;

const FLAGS = [
  { flag: "watch", tone: "warn", label: "Watch", text: "The condition is present. The check carries the documented collapse where it mattered, with its source." },
  { flag: "clear", tone: "good", label: "Clear", text: "That one condition wasn't found. It isn't a promise of anything else." },
  { flag: "unknown", tone: undefined, label: "No data", text: "There was nothing to measure, so it says nothing either way. Never read it as clear." },
] as const;

const GROUPS: { title: string; fields: [string, string][] }[] = [
  {
    title: "The token",
    fields: [
      ["schema", "Always gooplabb.token.v1 for this format."],
      ["token", "Chain, address, name and symbol."],
      ["state", "dead, dying, alive, or too_new when there isn't enough price history to judge a life."],
      ["price", "Price now, the peak and when it was, and how far below the peak (0 to 1)."],
    ],
  },
  {
    title: "The verdict",
    fields: [
      ["verdict.cause", "rug_pull, insider_dump, slow_bleed, organic_fade, still_alive or inconclusive."],
      ["verdict.confidence", "high, medium or low. Null when no cause is named."],
      ["verdict.explanation", "The finding in plain words, with the numbers it rests on."],
      ["verdict.time_of_death", "When it collapsed, as ISO 8601 in UTC, or null."],
    ],
  },
  {
    title: "The health check",
    fields: [
      ["health.watch", "How many checks found a condition from a documented collapse."],
      ["health.known", "How many checks had data to measure."],
      ["health.checks[]", "id, label, flag, finding, and a precedent with its source when flagged."],
      ["health", "Null for dead tokens."],
    ],
  },
  {
    title: "The evidence",
    fields: [
      ["evidence[]", "Every measurement, with used_in_verdict on the ones the verdict rests on."],
      ["gaps[]", "What the report couldn't see. Read these before trusting a clear."],
      ["report_url", "The same report on the website, to show a person."],
      ["data_source", "Data by Coingecko API. Show it wherever you show this data."],
    ],
  },
];

const RULES = [
  { big: `${API_LIMIT.requests}`, unit: `requests per ${API_LIMIT.windowSec / 60} min`, text: "From one address. Past that, a 429 with a retry-after header." },
  { big: "5", unit: "minutes cached", text: "Repeat requests for the same token come back instantly." },
  { big: "60", unit: "seconds, at most", text: "A token's first report fetches its whole history. Wait for it." },
];

const FULL = `{
  "schema": "gooplabb.token.v1",
  "token": { "chain": "solana", "address": "…", "name": "…", "symbol": "…" },
  "state": "alive",
  "verdict": {
    "cause": "still_alive",
    "headline": "Still alive",
    "confidence": null,
    "explanation": "Trading at 78% of its peak price, …",
    "time_of_death": null
  },
  "price": { "now_usd": 0.0039, "peak_usd": 0.005, "peak_at": "2026-11-28T14:00:00.000Z", "below_peak": 0.22 },
  "health": {
    "watch": 3,
    "known": 7,
    "checks": [
      {
        "id": "holders",
        "label": "Who holds it",
        "flag": "watch",
        "finding": "The top 10 wallets hold 82.0% of supply. …",
        "precedent": {
          "text": "Insiders and snipers held 80–90% of Hawk Tuah's supply at launch. It fell 91% in under three hours.",
          "source": "https://cointelegraph.com/…"
        }
      },
      { "id": "authority", "label": "What the code allows", "flag": "clear", "finding": "Mint and freeze authority are both revoked: …", "precedent": null }
    ]
  },
  "evidence": [{ "id": "drawdown", "label": "Below peak", "value": 0.22, "display": "21.7%", "used_in_verdict": true }],
  "gaps": ["Liquidity events: not available for this token or pool. …"],
  "method": "method v1.0",
  "generated_at": "2026-12-07T09:12:44.000Z",
  "report_url": "${SITE_URL}/token/…",
  "data_source": "Data by Coingecko API",
  "disclaimer": "Describes on-chain activity, not intent. Not financial advice."
}`;

export default function AgentsPage() {
  return (
    <>
      <Header />
      <main>
        <section className="ag-hero">
          <h1>Gooplabb for agents</h1>
          <p className="lede">
            One request tells an agent what happened to a Solana token, or whether a live one shows the conditions found in tokens that collapsed. The same rules as the
            website, as JSON, with every number traceable to CoinGecko data.
          </p>
          <div className="ag-actions">
            <a className="bk-btn primary" href={`/api/v1/token/${BONK}`} target="_blank" rel="noopener noreferrer">
              Try it on BONK <span>live token</span>
            </a>
            <a className="bk-btn" href={`/api/v1/token/${LIBRA}`} target="_blank" rel="noopener noreferrer">
              Try it on LIBRA <span>dead token</span>
            </a>
          </div>

          {/* The one memorable thing on the page: a request and the answer it gets. */}
          <div className="ag-console" aria-label="Example request and response">
            <div className="ag-req">
              <span className="ag-label">Request</span>
              <code>
                <b>GET</b> /api/v1/token/<i>{"{address}"}</i>
              </code>
              <p>No key. One Solana token address. Nothing else.</p>
            </div>
            <pre className="ag-res">
              <span className="ag-label">Response</span>
              <code>
                {"{\n  "}
                <K>state</K>: <S>alive</S>
                {",\n  "}
                <K>health</K>
                {": {\n    "}
                <K>watch</K>: <N>3</N>, <K>known</K>: <N>7</N>
                {",\n    "}
                <K>checks</K>
                {": [\n      { "}
                <K>label</K>: <S>Who holds it</S>, <K>flag</K>: <S flag="watch">watch</S>
                {" },\n      { "}
                <K>label</K>: <S>What the code allows</S>, <K>flag</K>: <S flag="clear">clear</S>
                {" },\n      { "}
                <K>label</K>: <S>Liquidity leaving</S>, <K>flag</K>: <S flag="unknown">unknown</S>
                {" },\n      …\n    ]\n  },\n  "}
                <K>data_source</K>: <S>Data by Coingecko API</S>
                {"\n}"}
              </code>
            </pre>
          </div>
        </section>

        <section className="section home-section" aria-labelledby="states">
          <h2 id="states">One call, whatever state the token is in</h2>
          <p className="section-lede">The answer fills in what fits the token: a cause of death, a health check, or both.</p>
          <ul className="ag-states">
            {STATES.map((s) => (
              <li key={s.state} data-tone={s.tone}>
                <span className="ag-state">
                  <span className="ag-dot" aria-hidden="true" />
                  {s.title}
                </span>
                <p>{s.text}</p>
                <div className="ag-fields">
                  {s.fields.map((f) => (
                    <code key={f}>{f}</code>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="section home-section" aria-labelledby="flags">
          <h2 id="flags">Three flags, read literally</h2>
          <p className="section-lede">Every health check ends in one of these. An agent should treat them exactly as written.</p>
          <ul className="ag-flags">
            {FLAGS.map((f) => (
              <li key={f.flag}>
                <span className="pill" data-tone={f.tone}>
                  {f.label}
                </span>
                <code>&quot;flag&quot;: &quot;{f.flag}&quot;</code>
                <p>{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="section home-section" aria-labelledby="fields">
          <h2 id="fields">Every field</h2>
          <p className="section-lede">Names only change with a new schema version, so an agent built on this keeps working.</p>
          <div className="ag-groups">
            {GROUPS.map((g) => (
              <section key={g.title} aria-label={g.title}>
                <h3>{g.title}</h3>
                <dl>
                  {g.fields.map(([f, m]) => (
                    <div key={f}>
                      <dt>{f}</dt>
                      <dd>{m}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          <details className="ag-full">
            <summary>See a full response</summary>
            <pre>
              <code>{FULL}</code>
            </pre>
          </details>
        </section>

        <section className="section home-section" aria-labelledby="rules">
          <h2 id="rules">Ground rules</h2>
          <p className="section-lede">Kept small so the data stays available for everyone. None of this is financial advice; it describes on-chain activity, not intent.</p>
          <ul className="ag-rules">
            {RULES.map((r) => (
              <li key={r.unit}>
                <span className="ag-big">{r.big}</span>
                <span className="ag-unit">{r.unit}</span>
                <p>{r.text}</p>
              </li>
            ))}
          </ul>
          <p className="ag-attrib">Wherever you show this data, show &ldquo;Data by Coingecko API&rdquo; with it.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
