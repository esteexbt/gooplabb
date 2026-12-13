import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Footer, Header } from "@/components/Chrome";
import { ReportView } from "@/components/ReportView";
import { GoopMark } from "@/components/GoopMark";
import { ReportSkeleton, type QuickToken } from "@/components/ReportSkeleton";
import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { getReport } from "@/lib/reportCache";
import { getToken, getWalletBalances } from "@/lib/coingecko/endpoints";
import { cleanText } from "@/lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function generateMetadata(props: PageProps<"/token/[address]">): Promise<Metadata> {
  const { address } = await props.params;
  const short = `${address.slice(0, 4)}…${address.slice(-4)}`;
  const chain = getChain(DEFAULT_CHAIN)!;
  if (!chain.isAddress(address)) return { title: "Not a token address" };
  // One quick, cached request for the name; the preview image carries the verdict.
  const res = await getToken(chain.networkId, address);
  const a = res.ok ? res.data.data.attributes : null;
  const label = a?.name ? `${cleanText(a.name)} (${cleanText(a.symbol ?? "?")})` : short;
  return {
    title: `${label} report`,
    description: `How ${label} lived and died: price history, time of death, cause and the wallets involved. Data by Coingecko API.`,
  };
}

export default async function TokenPage(props: PageProps<"/token/[address]">) {
  const { address } = await props.params;
  const chain = getChain(DEFAULT_CHAIN)!;

  if (!chain.isAddress(address)) {
    return (
      <Frame>
        <State title="That isn't a Solana token address" body="Token addresses are 32 to 44 letters and numbers. Check the mint address and try again." />
      </Frame>
    );
  }

  // The page frame is sent at once. The token's name, logo and price arrive
  // first (one quick request), and the full report streams in when it's built.
  return (
    <Frame>
      <Suspense key={address} fallback={<QuickSkeleton address={address} />}>
        <Report address={address} />
      </Suspense>
    </Frame>
  );
}

function QuickSkeleton({ address }: { address: string }) {
  return (
    <Suspense fallback={<ReportSkeleton address={address} />}>
      <SkeletonWithToken address={address} />
    </Suspense>
  );
}

/** Uses the same request collect() makes first, so the API client shares it rather than calling twice. */
async function SkeletonWithToken({ address }: { address: string }) {
  const chain = getChain(DEFAULT_CHAIN)!;
  const res = await getToken(chain.networkId, address);
  let token: QuickToken | null = null;
  if (res.ok) {
    const a = res.data.data.attributes;
    token = {
      name: a.name ?? "Unknown token",
      symbol: a.symbol ?? "?",
      imageUrl: a.image_url && !a.image_url.includes("missing") ? a.image_url : null,
      priceUsd: a.price_usd != null && Number.isFinite(Number(a.price_usd)) ? Number(a.price_usd) : null,
      poolCount: (res.data.included ?? []).filter((p) => p.type === "pool").length,
    };
  }
  return <ReportSkeleton address={address} token={token} />;
}

/** True when the address is a wallet that holds tokens on Solana (so it isn't a token mint). */
async function holdsTokens(address: string): Promise<boolean> {
  const res = await getWalletBalances(getChain(DEFAULT_CHAIN)!.networkId, address);
  return res.ok && (res.data.data.attributes.total_holdings ?? res.data.data.attributes.balances.length) > 0;
}

async function Report({ address }: { address: string }) {
  const chain = getChain(DEFAULT_CHAIN)!;
  const result = await getReport(chain, address);
  // A wallet pasted into the search box goes to the wallet check instead.
  if ("error" in result && result.error === "not_found" && (await holdsTokens(address))) redirect(`/wallet/${address}`);
  if ("error" in result) {
    const copy: Record<typeof result.error, readonly [string, string]> = {
      no_key: ["The CoinGecko API key isn't set up", "Add COINGECKO_API_KEY to .env.local (see .env.example), restart the server and try again."],
      not_found: ["CoinGecko has no record of this token", "Check that this is the token's mint address, not a pool address. Very new tokens can take a few minutes to appear."],
      rate_limited: ["CoinGecko is rate limiting requests", "Wait a minute and try again."],
      budget: ["The hourly request limit is reached", "Gooplabb limits how many requests it makes each hour to protect the API key. Try again later in the hour."],
      upstream: ["CoinGecko didn't respond properly", "Wait a moment and try again."],
    };
    const [title, body] = copy[result.error];
    return <State title={title} body={body} />;
  }
  return <ReportView report={result} sharePath={`/token/${address}`} />;
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header search="always" />
      <main>{children}</main>
      <Footer />
    </>
  );
}

function State({ title, body }: { title: string; body: string }) {
  return (
    <section className="state">
      <GoopMark size={72} className="state-mark" />
      <h1>{title}</h1>
      <p>{body}</p>
      <Link className="button" href="/">Back to search</Link>
    </section>
  );
}
