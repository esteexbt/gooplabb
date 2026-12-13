"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { isSolanaAddress } from "@/lib/chains";
import { getShared, setShared, subscribeShared } from "@/lib/dock";

/** Paste a wallet address. Same shape as the token search, so it can dock into the header the same way. */
export function WalletPasteForm({ compact = false, shareKey = "wallet" }: { compact?: boolean; shareKey?: string }) {
  const router = useRouter();
  const value = useSyncExternalStore(subscribeShared, () => getShared(shareKey), () => "");
  const [error, setError] = useState<string | null>(null);
  const id = compact ? "wallet-addr-compact" : "wallet-addr";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = value.trim();
    if (!isSolanaAddress(v)) {
      setError(v ? "That isn't a Solana wallet address." : "Paste a wallet address first.");
      return;
    }
    router.push(`/wallet/${v}`);
  }

  return (
    <form onSubmit={submit} noValidate className={compact ? "search-form compact" : "search-form wallet-paste"}>
      <div className={`search${compact ? " compact" : ""}`}>
        <span className="search-field">
          <label htmlFor={id} className="visually-hidden">Wallet address</label>
          <input
            id={id}
            value={value}
            onChange={(e) => {
              setShared(shareKey, e.target.value);
              if (error) setError(null);
            }}
            placeholder={compact ? "Wallet address" : "Or paste a wallet address"}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </span>
        <button type="submit">Check</button>
      </div>
      {error ? (
        <p id={`${id}-error`} className="search-error" role="alert">{error}</p>
      ) : null}
    </form>
  );
}
