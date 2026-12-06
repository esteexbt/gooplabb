"use client";

import { useEffect, useRef, type ReactNode } from "react";

/*
 * The homepage hero background: a field of faint price lines, each the shape
 * of a token dying (a cliff, a sell-off, a slow bleed, a fade). They are
 * illustrations, not real tokens, and carry no names or numbers.
 *
 * The cursor works like a lab light. Wherever it goes, the lines light up and
 * show a red marker where each one died. With no pointer (phones), the light
 * drifts on its own. With reduced motion, it stays put until the pointer moves.
 */

const W = 1600;
const H = 760;
const N = 30; // points per line

type Shape = "cliff" | "dump" | "bleed" | "fade";

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function series(shape: Shape, r: () => number): number[] {
  const peakAt = 6 + Math.floor(r() * 10);
  const out: number[] = [];
  let v = 0.15 + r() * 0.2;
  for (let i = 0; i < N; i++) {
    const noise = (r() - 0.5) * 0.06;
    if (i <= peakAt) {
      v = 0.15 + (0.85 * i) / peakAt + noise;
    } else if (shape === "cliff") {
      v = i === peakAt + 1 ? 0.06 : 0.04 + r() * 0.02;
    } else if (shape === "dump") {
      const k = i - peakAt;
      v = k < 5 ? 1 - k * 0.19 + noise * 2 : 0.06 + r() * 0.03;
    } else if (shape === "bleed") {
      v = Math.max(0.04, 1 - ((i - peakAt) / (N - peakAt)) * 1.05) + noise;
    } else {
      v = Math.max(0.12, 1 - ((i - peakAt) / (N - peakAt)) * 0.8) + noise * 0.5;
    }
    out.push(Math.min(1.05, Math.max(0.02, v)));
  }
  return out;
}

interface Trace {
  d: string;
  death: { x: number; y: number; top: number; bottom: number } | null;
}

function buildField(): Trace[] {
  const r = rng(7);
  const shapes: Shape[] = ["cliff", "dump", "bleed", "fade"];
  const cols = 6;
  const rows = 5;
  const cw = W / cols;
  const ch = H / rows;
  const traces: Trace[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Leave some gaps and vary size and position, so it reads as a field, not wallpaper.
      if (r() < 0.22) continue;
      const shape = shapes[Math.floor(r() * shapes.length)]!;
      const vals = series(shape, r);
      const scale = 0.55 + r() * 0.45;
      const w = (cw - 40) * scale;
      const h = (ch - 40) * (0.6 + r() * 0.4);
      const x0 = col * cw + 10 + r() * (cw - 20 - w);
      const top = row * ch + 10 + r() * (ch - 20 - h);
      const X = (i: number) => x0 + (w * i) / (N - 1);
      const Y = (v: number) => top + h - v * h;
      const d = vals.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");
      const peak = Math.max(...vals);
      const peakIdx = vals.indexOf(peak);
      const di = vals.findIndex((v, i) => i > peakIdx && v <= peak * 0.1);
      traces.push({ d, death: di > 0 ? { x: X(di), y: Y(vals[di]!), top, bottom: top + h } : null });
    }
  }
  return traces;
}

const FIELD = buildField();

function Lines({ reveal }: { reveal?: boolean }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {FIELD.map((t, i) => (
        <g key={i}>
          <path d={t.d} className="hf-line" />
          {reveal && t.death ? (
            <>
              <line x1={t.death.x} x2={t.death.x} y1={t.death.top} y2={t.death.bottom} className="hf-death-line" />
              <circle cx={t.death.x} cy={t.death.y} r={4} className="hf-death-dot" />
            </>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

export function HeroStage({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stage.current;
    const fieldEl = field.current;
    if (!el || !fieldEl) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let tx = 0.68, ty = 0.42; // target, as a fraction of the stage
    let x = tx, y = ty;
    let pointerAt = 0;
    let frame = 0;
    const start = performance.now();

    // Positions are fractions of the full-width field, so the light sits under the cursor.
    const set = () => {
      const r = fieldEl.getBoundingClientRect();
      fieldEl.style.setProperty("--lx", `${(x * r.width).toFixed(1)}px`);
      fieldEl.style.setProperty("--ly", `${(y * r.height).toFixed(1)}px`);
    };

    const tick = (now: number) => {
      const idle = now - pointerAt > 2500;
      if (idle && !reduce) {
        // A slow figure-of-eight drift across the field.
        const s = (now - start) / 1000;
        tx = 0.5 + 0.36 * Math.sin(s * 0.23);
        ty = 0.45 + 0.28 * Math.sin(s * 0.41 + 1);
      }
      const ease = reduce ? 1 : idle ? 0.04 : 0.18;
      x += (tx - x) * ease;
      y += (ty - y) * ease;
      set();
      frame = requestAnimationFrame(tick);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = fieldEl.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width;
      ty = (e.clientY - r.top) / r.height;
      pointerAt = performance.now();
    };

    set();
    el.addEventListener("pointermove", move);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <div ref={stage} className="hero-stage">
      <div ref={field} className="hero-field" aria-hidden="true">
        <div className="hf-base">
          <Lines />
        </div>
        <div className="hf-reveal">
          <Lines reveal />
        </div>
      </div>
      <div className="hero-content">{children}</div>
    </div>
  );
}
