import type { ReactElement } from "react";

/** Gooplabb line icons: 24px grid, 1.75 stroke, round ends. They take the text colour. */
const ICONS: Record<string, ReactElement> = {
  "search": <><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></>,
  "theme": <><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/></>,
  "external": <><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/></>,
  "liquidity-removed": <><path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z"/><path d="M9 14h6"/></>,
  "trades": <><path d="M4 8h14l-3.5-3.5"/><path d="M20 16H6l3.5 3.5"/></>,
  "collapse": <><path d="M3.5 20h17"/><path d="M4 15l4-4 3 2 4-7v12h5"/></>,
  "dead": <><path d="M3 12h4l2-5 3 7 1.5-2H21"/><circle cx="21" cy="12" r=".6" fill="currentColor"/></>,
  "inconclusive": <><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/></>,
  "case-file": <><path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z"/></>,
  "method": <><path d="M9.5 3.5h5"/><path d="M10.5 3.5v5L5 18a1.6 1.6 0 0 0 1.4 2.5h11.2A1.6 1.6 0 0 0 19 18l-5.5-9.5v-5"/><path d="M7.5 14h9"/></>,
  "wallet": <><rect x="3.5" y="6" width="17" height="13" rx="2.5"/><path d="M3.5 9.5h17"/><path d="M15.5 14h2"/></>,
  "warning": <><path d="M12 4l8.5 15h-17z"/><path d="M12 10v4"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/></>,
  "time-of-death": <><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/><path d="M12 2v1.5"/></>,
  "price-chart": <><path d="M3.5 20h17"/><path d="M4 16l4.5-5 3.5 3 4-6 4 3"/></>,
  "evidence": <><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/><path d="M8 10.5l1.8 1.8L13 9"/></>,
  "data-source": <><ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/></>,
  "liquidity": <><path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/></>,
  "holders": <><circle cx="9" cy="9" r="3"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><circle cx="16.5" cy="8" r="2.4"/><path d="M15.5 13.6c2.4-.3 4.3 1 5 3.9"/></>,
  "cross": <><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></>,
  "paste": <><rect x="5.5" y="4.5" width="13" height="16" rx="2"/><path d="M9 4.5V4a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 4v.5"/><path d="M9 11h6M9 14.5h4"/></>,
};

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}
