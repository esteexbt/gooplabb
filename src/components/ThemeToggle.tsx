"use client";

import { Icon } from "./Icon";

/** Switches between light and dark. Remembers the choice in this browser only. */
export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const current = root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("gooplabb-theme", next);
    } catch {
      /* storage unavailable; the choice lasts for this page only */
    }
  }

  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label="Switch light or dark theme">
      <Icon name="theme" size={18} />
    </button>
  );
}
