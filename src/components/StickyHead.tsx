"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { getDock, SERVER_DOCK, subscribeDock } from "@/lib/dock";

/**
 * The header stays at the top once you scroll, with a search box. On phones it tucks away
 * while you scroll down and comes back when you scroll up. It never hides while you're typing in it.
 * Its height is shared as --head-offset so the report's section bar can sit just below it.
 */
export function StickyHead({ children, dock = false }: { children: ReactNode; dock?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  // On the homepage the hero search travels into the header (see HeroDock).
  const dockState = useSyncExternalStore(subscribeDock, getDock, () => SERVER_DOCK);
  const docking = dock && dockState.active;

  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const head = ref.current;
      const typing = !!head && head.contains(document.activeElement);
      const d = getDock();
      const docked = dock && d.active;
      const isScrolled = docked ? d.phase !== "idle" : y > 320;
      // It only tucks away on phones, where screen height is scarce. On larger screens it
      // stays, because it carries the search box. And while the hero bar is travelling up,
      // it has to stay put to receive it.
      const phone = window.matchMedia("(max-width: 760px)").matches;
      const mayHide = phone && (docked ? d.phase === "docked" : true);
      setScrolled(isScrolled);
      if (!isScrolled || typing || !mayHide) setHidden(false);
      else if (y > last + 6) setHidden(true);
      else if (y < last - 6) setHidden(false);
      if (Math.abs(y - last) > 6 || !isScrolled) last = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    const unsubscribe = subscribeDock(onScroll);
    return () => {
      unsubscribe();
      window.removeEventListener("scroll", onScroll);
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
      data-hidden={hidden ? "true" : undefined}
      data-search={(docking ? dockState.phase === "docked" : scrolled) ? "show" : undefined}
      data-docking={docking ? "true" : undefined}
    >
      {children}
    </header>
  );
}
