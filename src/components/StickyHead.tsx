"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { getDock, SERVER_DOCK, subscribeDock } from "@/lib/dock";

/**
 * The header stays at the top once you scroll, with a search box. On phones and on reports
 * it tucks away while you scroll down and comes back when you scroll up. It never hides while you're typing in it.
 * Its height is shared as --head-offset so the report's section bar can sit just below it.
 */
export function StickyHead({ children, dock = false }: { children: ReactNode; dock?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  // Off the homepage the header gets its backdrop as soon as the page moves, so content never shows through it.
  const [elevated, setElevated] = useState(false);
  // On the homepage the hero search travels into the header (see HeroDock).
  const dockState = useSyncExternalStore(subscribeDock, getDock, () => SERVER_DOCK);
  const docking = dock && dockState.active;

  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    // While a section link is scrolling the page, it decides; see onJump below.
    let jump: { hidden: boolean; until: number } | null = null;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const head = ref.current;
      const typing = !!head && head.contains(document.activeElement);
      const d = getDock();
      const docked = dock && d.active;
      const isScrolled = docked ? d.phase !== "idle" : y > 320;
      // It tucks away on phones, where screen height is scarce, and on reports, where the
      // section bar already sits at the top. Elsewhere on larger screens it stays, because it
      // carries the search box. While the hero bar is travelling up, it stays put to receive it.
      const phone = window.matchMedia("(max-width: 760px)").matches;
      const report = !!document.querySelector(".report-bar");
      // Elsewhere the header stays put: it is one short line, and people expect it there.
      const mayHide = (report || (phone && dock)) && (docked ? d.phase === "docked" : true);
      setScrolled(isScrolled);
      setElevated(!dock && y > 4);
      if (jump && performance.now() > jump.until) jump = null;
      if (jump) {
        setHidden(isScrolled && mayHide && jump.hidden);
        last = y;
      } else if (!isScrolled || typing || !mayHide) setHidden(false);
      else if (y > last + 6) setHidden(true);
      else if (y < last - 6) setHidden(false);
      if (Math.abs(y - last) > 6 || !isScrolled) last = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // A report's section links say up front whether a jump goes down (tuck away) or up (come back).
    const onJump = (e: Event) => {
      const want = (e as CustomEvent<{ hidden: boolean }>).detail.hidden;
      const head = ref.current;
      if (want && head?.contains(document.activeElement)) return;
      jump = { hidden: want, until: performance.now() + 1300 };
      onScroll();
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("gooplabb:head", onJump);
    const unsubscribe = subscribeDock(onScroll);
    return () => {
      unsubscribe();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("gooplabb:head", onJump);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [dock]);

  useEffect(() => {
    const root = document.documentElement;
    const head = ref.current;
    const set = () => root.style.setProperty("--head-offset", head && scrolled && !hidden ? `${head.offsetHeight}px` : "0px");
    set();
    if (!head || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(set);
    ro.observe(head, { box: "border-box" }); // padding changes too, as the header tightens
    return () => ro.disconnect();
  }, [scrolled, hidden]);

  return (
    <header
      ref={ref}
      className="site-head"
      data-scrolled={scrolled ? "true" : undefined}
      data-elevated={elevated ? "true" : undefined}
      data-hidden={hidden ? "true" : undefined}
      data-search={(docking ? dockState.phase === "docked" : scrolled) ? "show" : undefined}
      data-docking={docking ? "true" : undefined}
    >
      {children}
    </header>
  );
}
