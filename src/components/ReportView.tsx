import Link from "next/link";
import { CHAINS } from "@/lib/chains";
import { date, dateTime, duration, pct, price, shortAddress } from "@/lib/format";
import { dexName, sourceName } from "@/lib/analysis/analyse";
import type { Report, SourceKey, Tone, VerdictClass, WalletRole } from "@/lib/analysis/types";
import { shareOnXUrl } from "@/lib/share";
import { CardDownload } from "./CardDownload";
import { Attribution } from "./Chrome";
import { ReportNav, type NavSection } from "./ReportNav";
import { Timeline } from "./Timeline";

const STATUS_TEXT: Record<Report["status"], string> = { dead: "Dead", dying: "Dying", alive: "Still trading", insufficient: "Too new to tell" };
const CONFIDENCE_TEXT = { high: "High confidence", medium: "Medium confidence", low: "Low confidence" } as const;
const ROLE_TEXT: Record<WalletRole, string> = {
  developer: "Developer address",
  liquidity_remover: "Removed liquidity",
  collapse_seller: "Sold into the collapse",
  launch_buyer: "Bought at launch",
  top_seller_lifetime: "Top lifetime seller",
  top_holder: "Top holder now",
};
export const VERDICT_TONE: Record<VerdictClass, Tone> = {
  rug_pull: "bad",
  insider_dump: "bad",
  slow_bleed: "warn",
  organic_fade: "warn",
  still_alive: "good",
  inconclusive: "neutral",
};
const STATUS_TONE: Record<Report["status"], Tone> = { dead: "bad", dying: "warn", alive: "good", insufficient: "neutral" };
const STAGE_TONE: Record<string, Tone> = { launch: "info", peak: "good", collapse: "bad", decline: "warn" };
/** Colour a measurement only when the verdict rests on it, or when it's a red flag on its own. */
const RED_FLAGS = new Set(["dev_removed", "lookalike", "hidden_chars", "dev_sold", "mint_authority", "freeze_authority"]);
const showTone = (s: Report["signals"][number]) => !!s.tone && s.tone !== "neutral" && (s.supportsVerdict === true || (s.tone === "bad" && RED_FLAGS.has(s.id)));

const dropTone = (d: number | null): Tone | undefined => (d === null ? undefined : d >= 0.9 ? "bad" : d >= 0.5 ? "warn" : "good");

const COVERAGE_TEXT = { ok: "Loaded", partial: "Partial", empty: "No records", unsupported: "Not available", plan: "Needs Analyst plan", missing: "Not fetched", error: "Failed" } as const;

export function ReportView({
  report,
  notice,
  noticeLink,
  sharePath,
}: {
  report: Report;
  notice?: string;
  /** An action shown at the right end of the notice. */
  noticeLink?: { href: string; label: string };
  sharePath?: string;
}) {
  const chain = CHAINS[report.chain];
  const { verdict, stats, token } = report;
  const ext = (href: string, label: React.ReactNode, className?: string) =>
    report.synthetic ? <span className={className}>{label}</span> : <a className={className} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;

  const deathLabel = (t: number) => (verdict.deathPrecision === "day" ? date(t) : dateTime(t));
  const venue = dexName(report.primaryPool?.dex ?? null);
  const health = report.health;
  const sections: NavSection[] = [
    ...(health ? [{ id: "health", label: "Health check" }] : []),
    ...(report.story.length ? [{ id: "story", label: "What happened" }] : []),
    ...(report.series.candles.length > 1 ? [{ id: "life", label: "Price" }] : []),
    ...(report.events.length ? [{ id: "moments", label: "Key moments" }] : []),
    ...(report.signals.length ? [{ id: "evidence", label: "Evidence" }] : []),
    ...(report.wallets.length ? [{ id: "wallets", label: "Wallets" }] : []),
    ...(report.gaps.length ? [{ id: "gaps", label: "Gaps" }] : []),
    { id: "sources", label: "Sources" },
  ];
  const vTone = VERDICT_TONE[verdict.cls] === "neutral" ? undefined : VERDICT_TONE[verdict.cls];
  const dying = report.status === "dead" || report.status === "dying";

  return (
    <article className="report">
      {notice ? (
        <p className="notice">
          <span>{notice}</span>
          {noticeLink ? <Link className="notice-link" href={noticeLink.href}>{noticeLink.label}</Link> : null}
        </p>
      ) : null}

      {/* 1. Summary: one card. Left, the verdict. Right, the numbers. */}
      <section className="summary card" id="verdict-card" data-tone={vTone} aria-label="Summary">
        <div className="summary-main">
          <header className="subject">
            {token.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- token logos come from many hosts
              <img src={token.imageUrl} alt="" width={40} height={40} />
            ) : null}
            <div>
              <h1>
                {token.name} <span className="sym">{token.symbol}</span>
              </h1>
              <div className="addr mono">{report.synthetic ? "Sample token, not on-chain" : ext(chain.explorer.token(token.address), shortAddress(token.address, 6))}</div>
            </div>
          </header>
          <div className="label">{dying ? "Cause of death" : "Status"}</div>
          <h2 className="headline" data-cls={verdict.cls} data-tone={vTone}>{verdict.headline}</h2>
          <p className="because">{verdict.explanation}</p>
          <div className="meta">
            <span className="pill" data-tone={STATUS_TONE[report.status]}>{STATUS_TEXT[report.status]}</span>
            {verdict.confidence ? <span className="pill" data-c={verdict.confidence}>{CONFIDENCE_TEXT[verdict.confidence]}</span> : null}
            {sharePath ? (
              <span className="share-actions">
                <CardDownload href={`${sharePath}/card`} />
                <a className="share-x" href={shareOnXUrl(report, sharePath)} target="_blank" rel="noopener noreferrer">
                  Share on X
                </a>
              </span>
            ) : null}
          </div>
        </div>

        <div className="summary-side">
          <dl className="stat-grid">
            <div><dt>Peak price</dt><dd>{price(stats.peakPrice)}</dd></div>
            <div><dt>Price now</dt><dd data-tone={dropTone(stats.drawdown)}>{price(stats.currentPrice)}</dd></div>
            <div><dt>Below peak</dt><dd data-tone={dropTone(stats.drawdown)}>{pct(stats.drawdown, 1)}</dd></div>
            <div><dt>Peaked on</dt><dd>{stats.peakAt ? date(stats.peakAt) : "unknown"}</dd></div>
          </dl>
          <dl className="stat-grid small">
            <div><dt>Born</dt><dd>{stats.launchedAt ? date(stats.launchedAt) : "unknown"}</dd></div>
            <div><dt>Died</dt><dd data-tone={verdict.timeOfDeath ? "bad" : undefined}>{verdict.timeOfDeath ? deathLabel(verdict.timeOfDeath) : report.status === "alive" ? "Still trading" : "No single moment"}</dd></div>
            <div><dt>Active for</dt><dd>{stats.lifespanDays !== null ? duration(stats.lifespanDays * 86_400) : "unknown"}</dd></div>
            <div><dt>Traded on</dt><dd>{venue ?? chain.name}</dd></div>
          </dl>
        </div>
      </section>

      <div className="report-layout">
      <ReportNav
        watchId="verdict-card"
        sections={sections}
        mini={{
          name: token.name,
          symbol: token.symbol,
          headline: verdict.headline,
          tone: vTone,
          facts: [
            { label: "Now", value: price(stats.currentPrice), tone: dropTone(stats.drawdown) },
            { label: "Below peak", value: pct(stats.drawdown, 1), tone: dropTone(stats.drawdown) },
          ],
        }}
      />
      <div className="report-main">

      {/* Health check, for tokens still trading: conditions seen in documented collapses, measured here. */}
      {health ? (
        <Section
          id="health"
          title="Health check"
          lede={
            health.watch
              ? `${health.watch} of ${health.known} checks found a condition that was present in a documented collapse. They describe this token as it is now; they don't predict what it will do.`
              : `None of the ${health.known} checks found a condition from the documented collapses. That describes this token as it is now; it doesn't predict what it will do.`
          }
        >
          <ul className="health">
            {health.checks.map((c) => (
              <li key={c.id} data-flag={c.flag}>
                <div className="hc-head">
                  <h3>{c.label}</h3>
                  <span className="pill" data-tone={c.flag === "watch" ? "warn" : c.flag === "clear" ? "good" : undefined}>
                    {c.flag === "watch" ? "Watch" : c.flag === "clear" ? "Clear" : "No data"}
                  </span>
                </div>
                <p>{c.finding}</p>
                {c.precedent ? (
                  <p className="hc-precedent">
                    {c.precedent.text}{" "}
                    <a href={c.precedent.source} target="_blank" rel="noopener noreferrer">
                      {c.precedent.sourceLabel}
                    </a>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          {report.synthetic ? null : <Attribution />}
        </Section>
      ) : null}

      {/* 2. What happened: four steps left to right, the same width as everything else. */}
      {report.story.length ? (
        <Section id="story" title="What happened" lede="The token's life in a few plain steps, built only from the data below.">
          <ol className="steps" style={{ ["--n" as string]: report.story.length }}>
            {report.story.map((step) => (
              <li key={step.stage} data-stage={step.stage} data-tone={step.stage === "today" ? STATUS_TONE[report.status] : STAGE_TONE[step.stage]}>
                <span className="dot" aria-hidden="true" />
                <div className="step-label">{step.label}</div>
                <div className={`step-when${step.t ? "" : " no-date"}`}>{step.t ? (step.stage === "collapse" ? deathLabel(step.t) : date(step.t)) : "\u00a0"}</div>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {/* 3. Price */}
      {report.series.candles.length > 1 ? (
        <Section
          id="life"
          title="Price over its life"
          lede={`${report.primaryPool ? `${report.primaryPool.name}${venue ? ` on ${venue}` : ""}. ` : ""}Log scale, so the early climb and the late collapse are both readable.`}
        >
          <Timeline candles={report.series.candles} events={report.events} resolution={report.series.resolution} deathT={verdict.timeOfDeath} />
          {report.synthetic ? null : <Attribution />}
        </Section>
      ) : null}

      {/* 4. Key moments */}
      {report.events.length ? (
        <Section id="moments" title="Key moments" lede="Every marked point on the chart, in order.">
          <div className="table-wrap">
            <table className="data moments">
              <thead>
                <tr><th scope="col">What happened</th><th scope="col">When (UTC)</th><th scope="col">Price or amount</th><th scope="col">Address</th></tr>
              </thead>
              <tbody>
                {report.events.map((e) => {
                  const amount = e.amount ?? (e.kind === "peak" && report.stats.peakPrice !== null ? price(report.stats.peakPrice) : e.kind === "removal" || e.kind === "big_sell" ? e.detail : undefined);
                  return (
                    <tr key={`${e.kind}-${e.t}-${e.txHash ?? ""}`} data-k={e.kind}>
                      <td className="what">{e.label}</td>
                      <td className="nowrap muted">{(e.kind === "death" ? deathLabel(e.t) : dateTime(e.t)).replace(" UTC", "")}</td>
                      <td className="nowrap">{amount ?? <span className="faint">–</span>}</td>
                      <td className="small nowrap">
                        {e.wallet ? (
                          <span className="mono">{ext(chain.explorer.address(e.wallet), shortAddress(e.wallet))}</span>
                        ) : e.pool && !report.synthetic ? (
                          <><span className="mono">{ext(chain.explorer.address(e.pool), shortAddress(e.pool))}</span> <span className="faint">pool</span></>
                        ) : (
                          <span className="faint" title="This moment comes from the price chart, not from one wallet">Price chart</span>
                        )}
                        {e.txHash && !report.synthetic ? <> {ext(chain.explorer.tx(e.txHash), "tx")}</> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}

      {/* 5. Evidence */}
      {report.signals.length ? (
        <Section id="evidence" title="Evidence" lede={
            <>
              What was measured, the rule each measurement is held to, and the result. Rows with a dot are the ones the verdict rests on.{" "}
              <Link href="/method">See how every verdict is decided</Link>.
            </>
          }>
          <div className="table-wrap">
            <table className="data evidence">
              <thead>
                <tr><th scope="col">Measurement</th><th scope="col">Rule</th><th scope="col" className="num">Result</th></tr>
              </thead>
              <tbody>
                {report.signals.map((s) => (
                  <tr key={s.id} data-used={s.supportsVerdict ? "true" : undefined}>
                    <td title={`${s.kind === "observed" ? "Observed" : "Calculated"} from ${s.sources.map((k) => sourceName(k)).join(", ")}`}>
                      {s.supportsVerdict ? <span className="used" aria-label="Used in the verdict" /> : null}
                      {s.label}
                    </td>
                    <td className="muted">{s.rule ?? ""}</td>
                    <td className="num strong" data-tone={showTone(s) ? s.tone : undefined}>{s.display}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}

      {/* 6. Wallets */}
      {report.wallets.length ? (
        <Section id="wallets" title="Wallets involved" lede="What these addresses did on-chain. An address isn't a person, and activity isn't proof of intent.">
          <div className="table-wrap">
            <table className="data wallets">
              <thead>
                <tr><th scope="col">Wallet</th><th scope="col">Role</th><th scope="col">What it did</th></tr>
              </thead>
              <tbody>
                {report.wallets.map((w) => (
                  <tr key={w.address}>
                    <td className="mono nowrap">
                      {ext(chain.explorer.address(w.address), shortAddress(w.address, 6))}
                      {w.label ? <div className="muted small">{w.label}</div> : null}
                    </td>
                    <td>
                      <div className="tags">
                        {w.roles.map((r) => (
                          <span key={r} className="tag" data-r={r}>{ROLE_TEXT[r]}</span>
                        ))}
                      </div>
                    </td>
                    <td className="muted">{w.facts.join(". ")}.</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}

      {/* 7. Gaps */}
      {report.gaps.length ? (
        <Section id="gaps" title="What we couldn't see" lede="Missing data limits what this report can claim, and lowers confidence where it matters.">
          <ul className="gaps">
            {report.gaps.map((g) => (
              <li key={`${g.source}-${g.message}`}>{g.message}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      {/* 8. Sources */}
      <Section id="sources" title="Sources" lede={`${report.synthetic ? "Generated sample data, not fetched from any API." : `Fetched from the CoinGecko API on ${dateTime(Math.floor(Date.parse(report.collectedAt) / 1000))}.`}`}>
        <details className="sources">
          <summary>Show every endpoint and what it returned</summary>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th scope="col">Data</th><th scope="col">Status</th><th scope="col" className="num">Records</th><th scope="col">Endpoint</th></tr>
              </thead>
              <tbody>
                {(Object.entries(report.coverage) as [SourceKey, NonNullable<Report["coverage"][SourceKey]>][]).map(([k, c]) => (
                  <tr key={k}>
                    <td>{sourceName(k)}</td>
                    <td className="status" data-s={c.status}>{COVERAGE_TEXT[c.status]}</td>
                    <td className="num">{c.count ?? ""}</td>
                    <td className="mono small muted">{c.endpoint}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        {report.synthetic ? null : <Attribution />}
      </Section>
      </div>
      </div>
    </article>
  );
}

/** Every section has the same shape: title and one line of context, then full-width content. */
function Section({ id, title, lede, children }: { id: string; title: string; lede?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="section-block" id={id} aria-labelledby={`${id}-h`}>
      <div className="section-head">
        <h2 id={`${id}-h`}>{title}</h2>
        {lede ? <p>{lede}</p> : null}
      </div>
      {children}
    </section>
  );
}
