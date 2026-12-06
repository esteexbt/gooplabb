import Link from "next/link";
import type { ReactNode } from "react";
import { GoopMark } from "./GoopMark";
import { ThemeToggle } from "./ThemeToggle";

export function Wordmark() {
  return (
    <Link href="/" className="wordmark" aria-label="Gooplabb home">
      <GoopMark size={26} />
      <span>Gooplabb</span>
    </Link>
  );
}

export function Header({ children, current }: { children?: ReactNode; current?: "cases" | "method" | "obituary" }) {
  return (
    <header className="site-head">
      <Wordmark />
      {children}
      <nav className="site-nav" aria-label="Main">
        <Link href="/obituary" aria-current={current === "obituary" ? "page" : undefined}>Obituary</Link>
        <Link href="/#case-files" aria-current={current === "cases" ? "page" : undefined}>Case files</Link>
        <Link href="/method" aria-current={current === "method" ? "page" : undefined}>Method</Link>
        <ThemeToggle />
      </nav>
    </header>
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

export function Footer({ method }: { method?: string }) {
  return (
    <footer className="site-foot">
      <span className="foot-brand">
        <GoopMark size={18} />
        Evidence, not hype.
      </span>
      <span>
        Data by{" "}
        <a href={CG_URL} target="_blank" rel="noopener noreferrer">
          Coingecko API
        </a>
      </span>
      <span>{method ? `${method[0]!.toUpperCase()}${method.slice(1)}. ` : ""}Reports describe on-chain activity, not intent. Not financial advice.</span>
    </footer>
  );
}
