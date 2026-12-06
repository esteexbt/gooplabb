"use client";

import { useEffect, useState } from "react";

export interface NavSection {
  id: string;
  label: string;
}

export interface MiniSummary {
  name: string;
  symbol: string;
  headline: string;
  tone?: string;
  facts: { label: string; value: string; tone?: string }[];
}

/**
 * A bar under the report summary with links to each section. It sticks to the top while
 * you scroll; once the summary is out of view it also shows the token and its verdict.
 */
export function ReportNav({ sections, mini, watchId }: { sections: NavSection[]; mini: MiniSummary; watchId: string }) {
  const [showMini, setShowMini] = useState(false);
  const [active, setActive] = useState<string | null>(sections[0]?.id ?? null);

  useEffect(() => {
    const watched = document.getElementById(watchId);
    if (!watched || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setShowMini(!entry!.isIntersecting), { rootMargin: "-40px 0px 0px 0px" });
    io.observe(watched);
    return () => io.disconnect();
  }, [watchId]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -70% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  return (
    <div className="report-bar" data-stuck={showMini ? "true" : "false"}>
      <div className="bar-mini" aria-hidden={!showMini}>
        <span className="bar-name">
          {mini.name} <span>{mini.symbol}</span>
        </span>
        <span className="bar-headline" data-tone={mini.tone}>
          {mini.headline}
        </span>
        {mini.facts.map((f) => (
          <span key={f.label} className="bar-fact">
            {f.label} <b data-tone={f.tone}>{f.value}</b>
          </span>
        ))}
      </div>
      <nav className="bar-links" aria-label="On this page">
        {sections.map((s) => (
          <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "location" : undefined}>
            {s.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
