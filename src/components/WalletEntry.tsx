"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { connectWallet, onWalletsChange, solanaWallets, type StandardWallet } from "@/lib/walletStandard";
import { HeroDock } from "./HeroDock";
import { Icon } from "./Icon";
import { WalletPasteForm } from "./WalletPasteForm";

const none: StandardWallet[] = [];
let cache: StandardWallet[] = none;
const snapshot = () => {
  const next = solanaWallets();
  if (next.length !== cache.length || next.some((w, i) => w !== cache[i])) cache = next;
  return cache;
};

/** One "Connect wallet" button that opens a picker of every Solana wallet in this browser, or paste any address. */
export function WalletEntry() {
  const router = useRouter();
  const wallets = useSyncExternalStore(onWalletsChange, snapshot, () => none);
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const d = dialog.current;
    const close = (e: MouseEvent) => {
      if (e.target === d) d?.close(); // a click on the backdrop
    };
    d?.addEventListener("click", close);
    return () => d?.removeEventListener("click", close);
  }, []);

  async function pick(w: StandardWallet) {
    setError(null);
    setBusy(w.name);
    try {
      const address = await connectWallet(w);
      dialog.current?.close();
      router.push(`/wallet/${address}`);
    } catch {
      setError(`${w.name} didn't connect. Try again or pick another wallet.`);
      setBusy(null);
    }
  }

  return (
    <div className="wallet-entry">
      <button type="button" className="button wallet-connect" onClick={() => dialog.current?.showModal()}>
        Connect wallet
      </button>

      <HeroDock>
        <WalletPasteForm />
      </HeroDock>
      {error ? <p className="wallet-error" role="alert">{error}</p> : null}
      <p className="wallet-note faint">Read-only. Gooplabb only reads the wallet&apos;s public address and never asks you to sign anything.</p>

      <dialog ref={dialog} className="wallet-dialog" aria-labelledby="wallet-dialog-title">
        <div className="wd-head">
          <h2 id="wallet-dialog-title">Connect a wallet</h2>
          <button type="button" className="wd-close" aria-label="Close" onClick={() => dialog.current?.close()}>
            <Icon name="cross" size={18} />
          </button>
        </div>
        {wallets.length ? (
          <ul className="wd-list">
            {wallets.map((w) => (
              <li key={w.name}>
                <button type="button" onClick={() => pick(w)} disabled={busy !== null}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- wallet icons are data URIs supplied by the wallet */}
                  <img src={w.icon} alt="" width={32} height={32} />
                  <span>{w.name}</span>
                  <span className="wd-state faint">{busy === w.name ? "Connecting…" : "Detected"}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="wd-empty">
            No Solana wallet found in this browser. Install one such as{" "}
            <a href="https://phantom.com" target="_blank" rel="noopener noreferrer">Phantom</a> or{" "}
            <a href="https://solflare.com" target="_blank" rel="noopener noreferrer">Solflare</a>, or close this and paste an address.
          </p>
        )}
        <p className="wd-note faint">Gooplabb only reads your public address. Nothing to sign, no fee.</p>
      </dialog>
    </div>
  );
}
