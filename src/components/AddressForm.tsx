"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "./Icon";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function AddressForm({ compact = false, autoFocus = false }: { compact?: boolean; autoFocus?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<{ text: string; empty?: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const id = compact ? "addr-compact" : "addr";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // Nothing typed yet: point at the box instead of calling it a bad address.
    if (!value.trim()) {
      setError({ text: "Paste a token address first.", empty: true });
      input.current?.focus();
      return;
    }
    // Accept a bare address or a pasted link that ends in one (DexScreener, Solscan, etc.).
    const address = value.trim().split(/[/?#]/).filter(Boolean).find((part) => BASE58.test(part)) ?? value.trim();
    if (!BASE58.test(address)) {
      setError({ text: "That doesn't look like a Solana token address. Paste the token's mint address or a link to it." });
      return;
    }
    setError(null);
    start(() => router.push(`/token/${address}`));
  }

  return (
    <form onSubmit={submit} noValidate role="search">
      <div className={`search${compact ? " compact" : ""}`}>
        <span className="search-field">
        {compact ? null : (
          <Icon name="search" size={19} />
        )}
        <label htmlFor={id} className="visually-hidden">Solana token address</label>
        <input
          id={id}
          value={value}
          ref={input}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          placeholder={compact ? "Another token address" : "Paste a Solana token address or link"}
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          aria-invalid={error && !error.empty ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        </span>
        <button type="submit" disabled={pending}>{pending ? "Opening…" : compact ? "Look up" : "Run report"}</button>
      </div>
      {error ? (
        <p id={`${id}-error`} className={error.empty ? "search-error hint" : "search-error"} role={error.empty ? "status" : "alert"}>
          {error.text}
        </p>
      ) : null}
    </form>
  );
}
