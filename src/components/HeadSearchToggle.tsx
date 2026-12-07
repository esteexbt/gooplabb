"use client";

import { useEffect, useState } from "react";

/**
 * Phones only (CSS shows it under 760px). The header's address box folds into this icon;
 * tapping it opens the box in a row under the header and focuses it. On the homepage it only
 * appears once you have scrolled past the hero search.
 */
export function HeadSearchToggle({ dock = false }: { dock?: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const head = document.querySelector<HTMLElement>(".site-head");
    if (!head) return;
    if (open) {
      head.dataset.searchOpen = "true";
      head.querySelector<HTMLInputElement>(".head-search input")?.focus();
    } else delete head.dataset.searchOpen;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <button type="button" className="theme-toggle head-search-toggle" data-dock={dock ? "true" : undefined} aria-label={open ? "Close search" : "Search a token"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
      {open ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
      )}
    </button>
  );
}
