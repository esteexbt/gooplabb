import Link from "next/link";
import type { ReactNode } from "react";
import { FootScene } from "./FootScene";
import { AddressForm } from "./AddressForm";
import { GoopMark } from "./GoopMark";
import { HeadSearchToggle } from "./HeadSearchToggle";
import { MobileMenu } from "./MobileMenu";
import { StickyHead } from "./StickyHead";
import { ThemeToggle } from "./ThemeToggle";

function Wordmark() {
  return (
    <Link href="/" className="wordmark" aria-label="Gooplabb home">
      <GoopMark size={26} />
      <span>Gooplabb</span>
    </Link>
  );
}

/**
 * Site header. `search="always"` (the default) shows the small address box all the time;
 * "scroll" shows it once you've scrolled down and brought the header back; "dock" (homepage)
 * lets the hero search travel up into it.
 */
export function Header({
  current,
  search = "always",
  form,
}: {
  current?: "method" | "obituary" | "wallet";
  search?: "always" | "scroll" | "dock";
  /** The header's search box; the token search when left out. */
  form?: ReactNode;
}) {
  return (
    <StickyHead dock={search === "dock"}>
      <Wordmark />
      <div className="head-search" data-mode={search}>
        {form ?? (search === "dock" ? <AddressForm compact shareKey="home" placeholder="Paste a Solana token address or link" submitLabel="Run report" /> : <AddressForm compact />)}
      </div>
      <nav className="site-nav" aria-label="Main">
        <Link href="/obituary" aria-current={current === "obituary" ? "page" : undefined}>Obituary</Link>
        <Link href="/wallet" aria-current={current === "wallet" ? "page" : undefined}>Wallet</Link>
        <Link href="/method" aria-current={current === "method" ? "page" : undefined}>Method</Link>
        <HeadSearchToggle dock={search === "dock"} />
        <ThemeToggle />
        <MobileMenu />
      </nav>
    </StickyHead>
  );
}

const CG_URL = "https://www.coingecko.com/en/api?utm_source=gooplabb&utm_medium=referral";

/** Credit required wherever CoinGecko data appears (hackathon rules and CoinGecko's attribution guide). */
export function Attribution({ className = "attribution" }: { className?: string }) {
  return (
    <p className={className}>
      Data by{" "}
      <a href={CG_URL} target="_blank" rel="noopener noreferrer">
        Coingecko API
      </a>
    </p>
  );
}

// Brand marks from Simple Icons (CC0).
const X_PATH = "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z";
const GITHUB_PATH =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

export function Footer() {
  return (
    <footer className="site-foot">
      <div className="foot-top">
        <div className="foot-about">
          <Link href="/" className="wordmark" aria-label="Gooplabb home">
            <GoopMark size={24} />
            <span>Gooplabb</span>
          </Link>
          <p>Evidence, not hype. How a Solana token died, or whether a live one shows the same signs, from on-chain data.</p>
          <div className="foot-social">
            <a href="https://x.com/gooplabb" target="_blank" rel="noopener noreferrer" aria-label="Gooplabb on X">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={X_PATH} /></svg>
            </a>
            <a href="https://github.com/esteexbt/gooplabb" target="_blank" rel="noopener noreferrer" aria-label="Gooplabb source code on GitHub">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={GITHUB_PATH} /></svg>
            </a>
          </div>
        </div>
        <nav className="foot-cols" aria-label="Footer">
          <div>
            <h3>Product</h3>
            <Link href="/obituary">Obituary</Link>
            <Link href="/wallet">Check your wallet</Link>
            <Link href="/method">Method</Link>
            <Link href="/agents">For agents</Link>
            <Link href="/snapshot/J149HSkELP6ZYQ3vX9JVWpnXms15htJViEeNBjuCpump">Example report</Link>
            <Link href="/brand">Brand kit</Link>
          </div>
          <div>
            <h3>Data</h3>
            <a href={CG_URL} target="_blank" rel="noopener noreferrer">Data by Coingecko API</a>
            <Link href="/method">How a report is decided</Link>
          </div>
        </nav>
      </div>
      <FootScene />
      <p className="foot-legal">
        <span>Reports describe on-chain activity, not intent.</span>
        <span>Not financial advice.</span>
        <span>© 2026 Gooplabb</span>
      </p>
    </footer>
  );
}
