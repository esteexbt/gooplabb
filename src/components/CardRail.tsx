"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A sideways row of cards with its own controls: a thin track that shows where you are
 * (click or drag it) and two arrows that move one card at a time. The browser's own
 * scrollbar is hidden; touch and trackpad scrolling still work as normal.
 */
export function CardRail({ children, label }: { children: ReactNode; label: string }) {
  const rail = useRef<HTMLUListElement>(null);
  const [view, setView] = useState({ start: 0, size: 1, atStart: true, atEnd: false });

  const measure = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setView({
      start: el.scrollWidth ? el.scrollLeft / el.scrollWidth : 0,
      size: el.scrollWidth ? el.clientWidth / el.scrollWidth : 1,
      atStart: el.scrollLeft <= 2,
      atEnd: el.scrollLeft >= max - 2,
    });
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro?.disconnect();
    };
  }, [measure]);

  const step = (dir: 1 | -1) => {
    const el = rail.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    el.scrollBy({ left: dir * (card.offsetWidth + gap), behavior: "smooth" });
  };

  // Clicking or dragging on the track moves the row to that spot.
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = rail.current;
    if (!el) return;
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width - view.size / 2));
    el.scrollTo({ left: ratio * el.scrollWidth, behavior: e.type === "pointerdown" ? "smooth" : "auto" });
  };

  const fits = view.size >= 0.999;

  return (
    <div className="rail" data-fits={fits ? "true" : undefined}>
      <ul ref={rail} className="rail-row" aria-label={label}>
        {children}
      </ul>
      {fits ? null : (
        <div className="rail-controls">
          <div
            className="rail-track"
            aria-hidden="true"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              seek(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
            }}
          >
            <span className="rail-thumb" style={{ left: `${view.start * 100}%`, width: `${view.size * 100}%` }} />
          </div>
          <button type="button" className="rail-btn" onClick={() => step(-1)} disabled={view.atStart} aria-label="Previous card">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg>
          </button>
          <button type="button" className="rail-btn" onClick={() => step(1)} disabled={view.atEnd} aria-label="Next card">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" /></svg>
          </button>
        </div>
      )}
    </div>
  );
}
