import { CHAINS, DEFAULT_CHAIN } from "@/lib/chains";
import { price, shortAddress } from "@/lib/format";

export interface QuickToken {
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number | null;
  poolCount: number;
}

const READING = [
  { what: "Price history", how: "daily and hourly candles across its pools" },
  { what: "Trades around the collapse", how: "who sold, and how much" },
  { what: "Liquidity moves", how: "what was added and removed, and by whom" },
  { what: "Holders", how: "the biggest wallets and how the count changed" },
];

/**
 * Shown while a report is being built. It has the same shape as the finished
 * report, so the page doesn't jump when the real one arrives. Anything already
 * known (the token's name, logo and current price) is shown for real.
 */
export function ReportSkeleton({ address, token }: { address?: string; token?: QuickToken | null }) {
  const chain = CHAINS[DEFAULT_CHAIN];
  return (
    <article className="report skeleton" aria-busy="true">
      <section className="summary card" aria-label="Building the report">
        <div className="summary-main">
          <header className="subject">
            {token?.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- token logos come from many hosts
              <img src={token.imageUrl} alt="" width={40} height={40} />
            ) : (
              <span className="ph ph-logo" />
            )}
            <div>
              {token ? (
                <h1>
                  {token.name} <span className="sym">{token.symbol}</span>
                </h1>
              ) : (
                <span className="ph ph-name" />
              )}
              <div className="addr mono">{address ? shortAddress(address, 6) : <span className="ph ph-addr" />}</div>
            </div>
          </header>

          <div className="label">Building the report</div>
          <h2 className="headline working" role="status">
            Reading the evidence
          </h2>
          <ul className="reading">
            {READING.map((r) => (
              <li key={r.what}>
                <span className="pulse" aria-hidden="true" />
                <span>
                  {r.what} <span className="faint">{r.how}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="reading-note faint">
            {token?.poolCount ? `${token.poolCount} pool${token.poolCount === 1 ? "" : "s"} found. ` : ""}
            Data by CoinGecko. Busy tokens take longer because there are more trades to read.
          </p>
        </div>

        <div className="summary-side">
          <dl className="stat-grid">
            <div><dt>Peak price</dt><dd><span className="ph" /></dd></div>
            <div><dt>Price now</dt><dd>{token?.priceUsd != null ? price(token.priceUsd) : <span className="ph" />}</dd></div>
            <div><dt>Below peak</dt><dd><span className="ph" /></dd></div>
            <div><dt>Peaked on</dt><dd><span className="ph" /></dd></div>
          </dl>
          <dl className="stat-grid small">
            <div><dt>Born</dt><dd><span className="ph short" /></dd></div>
            <div><dt>Died</dt><dd><span className="ph short" /></dd></div>
            <div><dt>Active for</dt><dd><span className="ph short" /></dd></div>
            <div><dt>Traded on</dt><dd>{chain.name}</dd></div>
          </dl>
        </div>
      </section>

      <section className="section-block">
        <div className="section-head">
          <h2>What happened</h2>
        </div>
        <ol className="steps ph-steps" style={{ ["--n" as string]: 4 }}>
          {[0, 1, 2, 3].map((i) => (
            <li key={i}>
              <span className="dot" />
              <span className="ph ph-line" />
              <span className="ph ph-line wide" />
              <span className="ph ph-line" />
            </li>
          ))}
        </ol>
      </section>

      <section className="section-block">
        <div className="section-head">
          <h2>Price and volume</h2>
        </div>
        <div className="ph-chart" />
      </section>
    </article>
  );
}
