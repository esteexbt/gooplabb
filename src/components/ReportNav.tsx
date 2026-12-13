"use client";

import { useEffect, useRef, useState } from "react";

export interface NavSection {
  id: string;
  label: string;
}

interface MiniSummary {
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
/** On wide screens the bar is a rail beside the report, so it takes no height above the sections. */
const isRail = (el: HTMLElement | null) => !!el && getComputedStyle(el).flexDirection === "column";
const heightOf = (el: HTMLElement | null) => (isRail(el) ? 0 : el?.offsetHeight ?? 0);

export function ReportNav({ sections, mini, watchId }: { sections: NavSection[]; mini: MiniSummary; watchId: string }) {
  const [showMini, setShowMini] = useState(false);
  const [active, setActive] = useState<string | null>(sections[0]?.id ?? null);
  const bar = useRef<HTMLDivElement>(null);
  const jumping = useRef(false);

  useEffect(() => {
    const watched = document.getElementById(watchId);
    if (!watched || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setShowMini(!entry!.isIntersecting), { rootMargin: "-40px 0px 0px 0px" });
    io.observe(watched);
    return () => io.disconnect();
  }, [watchId]);

  // Which section you're reading: the last one whose heading has passed under the bar.
  // After a click, the clicked section stays lit until the scroll it started is over.
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    let frame = 0;
    const update = () => {
      frame = 0;
      if (jumping.current) return;
      const line = isRail(bar.current) ? 160 : (bar.current?.getBoundingClientRect().bottom ?? 0) + 40;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = els[0]?.id ?? null;
      for (const el of els) {
        const top = el.getBoundingClientRect().top;
        if (top <= line || (atBottom && top < window.innerHeight * 0.6)) current = el.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sections]);

  // Keep the lit tab in view when the tab row is wider than the screen.
  useEffect(() => {
    const row = bar.current?.querySelector<HTMLElement>(".bar-links");
    const tab = row?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!row || !tab || row.scrollWidth <= row.clientWidth) return;
    const left = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
    row.scrollTo({ left, behavior: "smooth" });
  }, [active]);

  // The bar's height, so jumps to a section (and the browser's own #links) land below it.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--bar-h", `${heightOf(el)}px`);
    set();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(set);
    ro.observe(el, { box: "border-box" });
    return () => {
      ro.disconnect();
      root.style.removeProperty("--bar-h");
    };
  }, []);

  // Jump so the section's heading sits just under the bar. Going down, the site header
  // tucks away; going up, it comes back, so leave room for it.
  const jump = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id);
    if (!el || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const up = el.getBoundingClientRect().top < 0;
    // Tell the header which way it's going, so the room we leave for it is right.
    window.dispatchEvent(new CustomEvent("gooplabb:head", { detail: { hidden: !up } }));
    const target = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const head = up ? (document.querySelector(".site-head") as HTMLElement | null)?.offsetHeight ?? 0 : 0;
      return Math.max(0, top - head - heightOf(bar.current) - 20);
    };
    jumping.current = true;
    setActive(id);
    history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: target(), behavior: smooth ? "smooth" : "auto" });
    // Once it settles, nudge if the bar changed height on the way, then hand back to the scroll tracking.
    let done = false;
    const settle = () => {
      if (done) return;
      done = true;
      window.removeEventListener("scrollend", settle);
      const fix = target();
      if (Math.abs(fix - window.scrollY) > 4) window.scrollTo({ top: fix });
      requestAnimationFrame(() => {
        jumping.current = false;
      });
    };
    window.addEventListener("scrollend", settle);
    window.setTimeout(settle, 1200);
  };

  return (
    <div ref={bar} className="report-bar" data-stuck={showMini ? "true" : "false"}>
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
          <a key={s.id} href={`#${s.id}`} onClick={(e) => jump(e, s.id)} aria-current={active === s.id ? "location" : undefined}>
            {s.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
