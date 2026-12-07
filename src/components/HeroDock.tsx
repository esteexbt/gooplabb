"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { setDock, type DockPhase } from "@/lib/dock";

/** How far (in px of scrolling) the bar takes to travel from the hero into the header. */
const TRAVEL = 280;

/**
 * Wraps the hero search. While you scroll toward the header, the bar lifts out of the page
 * and glides, shrinking, into the header's search slot; there the header's own box takes
 * over. Scrolling back up plays it in reverse. Desktop only, and off with reduced motion.
 */
export function HeroDock({ children }: { children: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 761px) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    let phase: DockPhase = "idle";

    const target = () => document.querySelector<HTMLElement>('.site-head .head-search[data-mode="dock"] .search');
    const heroInput = () => bar.current?.querySelector("input") ?? null;
    const headInput = () => document.querySelector<HTMLInputElement>('.site-head .head-search[data-mode="dock"] input');

    const release = () => {
      const b = bar.current;
      const s = slot.current;
      if (b) b.removeAttribute("style");
      if (s) s.style.minHeight = "";
    };

    const update = () => {
      frame = 0;
      const s = slot.current;
      const b = bar.current;
      const t = target();
      if (!s || !b || !t || !mq.matches) {
        release();
        phase = "idle";
        setDock({ active: false, phase });
        return;
      }
      // Hold the bar's space in the page while it's lifted out.
      if (phase === "idle") s.style.minHeight = `${b.offsetHeight}px`;

      const from = s.getBoundingClientRect();
      const head = t.closest<HTMLElement>(".site-head");
      // Measure where the slot sits when the header is showing, even mid-slide.
      const slide = head ? new DOMMatrixReadOnly(getComputedStyle(head).transform).m42 : 0;
      const raw = t.getBoundingClientRect();
      const to = { top: raw.top - slide, left: raw.left, width: raw.width };

      const p = Math.min(1, Math.max(0, 1 - (from.top - to.top) / TRAVEL));
      const next: DockPhase = p <= 0 ? "idle" : p >= 1 ? "docked" : "morph";

      if (next === "morph") {
        const e = p * p * (3 - 2 * p);
        const lerp = (a: number, z: number) => a + (z - a) * e;
        b.style.position = "fixed";
        b.style.zIndex = "25";
        b.style.top = `${lerp(from.top, to.top)}px`;
        b.style.left = `${lerp(from.left, to.left)}px`;
        b.style.width = `${lerp(from.width, to.width)}px`;
        b.style.visibility = "";
        b.style.setProperty("--p", e.toFixed(3));
      } else if (next === "docked") {
        b.style.position = "fixed";
        b.style.top = `${to.top}px`;
        b.style.left = `${to.left}px`;
        b.style.width = `${to.width}px`;
        b.style.setProperty("--p", "1");
        b.style.visibility = "hidden";
      } else {
        b.removeAttribute("style");
        s.style.minHeight = `${b.offsetHeight}px`;
      }

      if (next !== phase) {
        // Keep typing where you were: hand the cursor to whichever box is now in view.
        const active = document.activeElement;
        if (next === "docked" && active && b.contains(active)) headInput()?.focus({ preventScroll: true });
        if (phase === "docked" && active && active === headInput()) heroInput()?.focus({ preventScroll: true });
        phase = next;
      }
      setDock({ active: true, phase });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    mq.addEventListener("change", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      mq.removeEventListener("change", schedule);
      if (frame) cancelAnimationFrame(frame);
      release();
      setDock({ active: false, phase: "idle" });
    };
  }, []);

  return (
    <div ref={slot} className="dock-slot">
      <div ref={bar} className="dock-bar">
        {children}
      </div>
    </div>
  );
}
