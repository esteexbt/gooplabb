"use client";

import { useState } from "react";

/** A value (like a hex colour) that copies itself when clicked. */
export function CopyValue({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="copy-value"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        } catch {
          // Clipboard blocked: the value is still on screen to select by hand.
        }
      }}
      aria-label={`Copy ${value}`}
    >
      {copied ? "Copied" : value}
    </button>
  );
}
