import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { Suspense } from "react";
import { Attribution, Footer, Header } from "@/components/Chrome";
import { VERDICT_TONE } from "@/components/ReportView";
import { WalletSwitch } from "@/components/WalletSwitch";
import { WalletPasteForm } from "@/components/WalletPasteForm";
import { toAgentView } from "@/lib/agentView";
import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { getWalletBalances } from "@/lib/coingecko/endpoints";
import { cleanText, shortAddress, usd } from "@/lib/format";
import { rateLimit } from "@/lib/rateLimit";
import { getReport } from "@/lib/reportCache";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Full reports are built for the largest holdings only; the rest link to a report on demand. */
const REPORTS_SHOWN = 10;

export async function generateMetadata(props: PageProps<"/wallet/[address]">): Promise<Metadata> {
  const { address } = await props.params;
  return { title: `Wallet ${shortAddress(address)}`, robots: { index: false } };
}

interface Row {
  mint: string;
  name: string;
  symbol: string;
  amount: number;
  valueUsd: number | null;
}

async function loadRows(owner: string): Promise<Row[] | { error: string }> {
  const chain = getChain(DEFAULT_CHAIN)!;
  const res = await getWalletBalances(chain.networkId, owner);
  if (!res.ok) return { error: "Couldn't read this wallet just now. Try again in a moment." };
  const num = (v: string | null | undefined) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
  return res.data.data.attributes.balances
    .filter((b) => b.address && !(b.decimals === 0 && b.balance_raw === "1"))
    .map((b) => {
      const raw = num(b.balance_raw);
      const amount = num(b.balance) ?? (raw != null && b.decimals != null ? raw / 10 ** b.decimals : 0);
      return {
        mint: b.address,
        name: cleanText(b.name ?? "Unknown token"),
        symbol: cleanText(b.symbol ?? "?"),
        amount,
        valueUsd: num(b.value_usd),
      };
    })
    .filter((r) => r.amount > 0);
}

/** One token's answer, streamed in when its report is built. */
async function Verdict({ mint }: { mint: string }) {
  const report = await getReport(getChain(DEFAULT_CHAIN)!, mint);
  if ("error" in report) return <span className="faint">Report unavailable</span>;
  const v = toAgentView(report);
  if (v.state === "alive" && v.health) {
    const watch = v.health.watch;
    return (
      <Link href={`/token/${mint}`} className="ob-cause" data-tone={watch ? "warn" : "good"}>
        {watch ? `${watch} of ${v.health.known} checks on Watch` : `All ${v.health.known} known checks clear`}
      </Link>
    );
  }
  const tone = VERDICT_TONE[report.verdict.cls];
  const label = v.state === "dead" ? "Dead" : v.state === "dying" ? "Dying" : v.state === "too_new" ? "Too new" : "";
  return (
    <Link href={`/token/${mint}`} className="ob-cause" data-tone={tone === "neutral" ? undefined : tone}>
      {label ? `${label}: ` : ""}
      {report.verdict.headline}
    </Link>
  );
}

async function Holdings({ owner }: { owner: string }) {
  const rows = await loadRows(owner);
  if ("error" in rows) return <p className="ob-empty">{rows.error}</p>;
  if (!rows.length) return <p className="ob-empty">This wallet holds no Solana tokens besides SOL right now.</p>;
  return (
    <>
      <div className="table-wrap">
        <table className="data obituary wallet-table">
          <thead>
            <tr>
              <th scope="col">Token</th>
              <th scope="col" className="num">You hold</th>
              <th scope="col" className="num">Worth now</th>
              <th scope="col">What Gooplabb found</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.mint}>
                <td className="ob-token">
                  <Link href={`/token/${r.mint}`}>
                    <span className="strong">{r.symbol}</span>
                    <span className="faint"> {r.name}</span>
                  </Link>
                  <span className="ob-sub faint mono">{shortAddress(r.mint)}</span>
                </td>
                <td className="num" data-label="You hold">{r.amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}</td>
                <td className="num" data-label="Worth now">{r.valueUsd == null ? "–" : r.valueUsd < 0.01 ? "under $0.01" : usd(r.valueUsd)}</td>
                <td className="ob-cause-cell">
                  {i < REPORTS_SHOWN ? (
                    <Suspense fallback={<span className="faint ob-reading">Reading the evidence…</span>}>
                      <Verdict mint={r.mint} />
                    </Suspense>
                  ) : (
                    <Link href={`/token/${r.mint}`} className="ob-run">Run the report</Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="ob-meta">
        {rows.length} token{rows.length === 1 ? "" : "s"} found. Full reports for the {Math.min(rows.length, REPORTS_SHOWN)} largest by value.
      </p>
    </>
  );
}

export default async function WalletPage(props: PageProps<"/wallet/[address]">) {
  const { address } = await props.params;
  const chain = getChain(DEFAULT_CHAIN)!;
  const h = await headers();
  const caller = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const limited = !rateLimit(`wallet:${caller}`).ok;

  return (
    <>
      <Header current="wallet" form={<WalletPasteForm compact />} />
      <main>
        <section className="method-hero">
          <span className="method-version mono">{shortAddress(address, 6)}</span>
          <h1>Your wallet, checked</h1>
          <p className="lede">Dead tokens show how they died. Live ones show how many of the seven conditions found in collapsed tokens they meet right now.</p>
          <WalletSwitch />
        </section>
        <section className="section">
          {!chain.isAddress(address) ? (
            <p className="ob-empty">That isn&apos;t a Solana wallet address.</p>
          ) : limited ? (
            <p className="ob-empty">Too many wallet checks from your connection. Try again in a few minutes.</p>
          ) : (
            <Suspense fallback={<p className="ob-empty ob-reading">Reading the wallet from Solana…</p>}>
              <Holdings owner={address} />
            </Suspense>
          )}
          <Attribution />
        </section>
      </main>
      <Footer />
    </>
  );
}
