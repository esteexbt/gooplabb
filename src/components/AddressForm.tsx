"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Icon } from "./Icon";
import { getShared, setShared, subscribeShared } from "@/lib/dock";

const noop = () => () => {};
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function AddressForm({
  compact = false,
  autoFocus = false,
  shareKey,
  placeholder,
  submitLabel,
}: {
  compact?: boolean;
  autoFocus?: boolean;
  /** Boxes with the same key show the same text (the homepage hero and header boxes). */
  shareKey?: string;
  placeholder?: string;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [ownValue, setOwnValue] = useState("");
  const sharedValue = useSyncExternalStore(subscribeShared, () => (shareKey ? getShared(shareKey) : ""), () => "");
  const value = shareKey ? sharedValue : ownValue;
  const setValue = (v: string) => (shareKey ? setShared(shareKey, v) : setOwnValue(v));
  const [error, setError] = useState<{ text: string; empty?: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const id = compact ? "addr-compact" : "addr";
  // Only offer the paste button where the browser lets a page read the clipboard.
  const canPaste = useSyncExternalStore(
    noop,
    () => !!navigator.clipboard?.readText,
    () => false,
  );

  // A tip in the header box (empty field, clipboard blocked) fades away on its own.
  useEffect(() => {
    if (!compact || !error?.empty) return;
    const t = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(t);
  }, [compact, error]);

  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setError({ text: "Your clipboard is empty.", empty: true });
        return;
      }
      setValue(text);
      setError(null);
      input.current?.focus();
    } catch {
      // The browser said no (or asked and the person declined). Point at the keyboard instead.
      const mac = /Mac|iPhone|iPad/.test(navigator.userAgent);
      const touch = window.matchMedia?.("(pointer: coarse)").matches;
      setError({ text: touch ? "Couldn't read your clipboard. Long-press the box and tap Paste." : `Couldn't read your clipboard. Press ${mac ? "⌘V" : "Ctrl+V"} instead.`, empty: true });
      input.current?.focus();
    }
  }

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
    <form onSubmit={submit} noValidate role="search" className={compact ? "search-form compact" : "search-form"}>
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
          placeholder={placeholder ?? (compact ? "Token address or link" : "Paste a Solana token address or link")}
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          aria-invalid={error && !error.empty ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {value ? (
          <button
            type="button"
            className="field-btn"
            aria-label="Clear"
            onClick={() => {
              setValue("");
              setError(null);
              input.current?.focus();
            }}
          >
            <Icon name="cross" size={16} />
          </button>
        ) : canPaste ? (
          <button type="button" className="field-btn" aria-label="Paste from clipboard" title="Paste from clipboard" onClick={paste}>
            <Icon name="paste" size={compact ? 16 : 18} />
          </button>
        ) : null}
        </span>
        <button type="submit" disabled={pending}>{pending ? "Opening…" : (submitLabel ?? (compact ? "Look up" : "Run report"))}</button>
      </div>
      {error ? (
        <p id={`${id}-error`} className={error.empty ? "search-error hint" : "search-error"} role={error.empty ? "status" : "alert"}>
          {error.text}
        </p>
      ) : null}
    </form>
  );
}
