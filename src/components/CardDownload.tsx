"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

type Theme = "dark" | "light";
type Size = "square" | "wide";

const SIZES: { id: Size; label: string; hint: string }[] = [
  { id: "square", label: "Square", hint: "Instagram, feeds" },
  { id: "wide", label: "Wide", hint: "X, Telegram, Discord" },
];
const THEMES: Theme[] = ["dark", "light"];

/**
 * "Download card" opens a picker: dark or light, square or wide, previewed, then downloaded.
 * Switching fades the new card in over the old one while the frame eases to the new shape.
 */
export function CardDownload({ href }: { href: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState<Theme>("dark");
  const [size, setSize] = useState<Size>("square");
  const query = `size=${size}&theme=${theme}`;
  const preview = `${href}?${query}&view=1`;
  // Every card shown so far stays stacked until the newest one has loaded and faded in.
  const [layers, setLayers] = useState<string[]>([preview]);
  const [ready, setReady] = useState<Set<string>>(() => new Set());

  if (layers[layers.length - 1] !== preview) {
    // A card seen before starts hidden again, so it fades in rather than popping.
    setLayers([...layers.filter((l) => l !== preview), preview]);
    if (ready.has(preview)) setReady((r) => {
      const n = new Set(r);
      n.delete(preview);
      return n;
    });
  }

  const top = layers[layers.length - 1] ?? preview;
  useEffect(() => {
    if (!ready.has(top) || layers.length === 1) return;
    const t = setTimeout(() => setLayers([top]), 400);
    return () => clearTimeout(t);
  }, [ready, top, layers.length]);

  // Wait a frame so the image is painted hidden first, then fades in.
  const [saving, setSaving] = useState<"idle" | "working" | "done">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  // Fetch the card, save it, say so, then close: a plain link gives no sign anything happened.
  async function download() {
    setSaveError(null);
    setSaving("working");
    try {
      const res = await fetch(`${href}?${query}`);
      if (!res.ok) throw new Error(String(res.status));
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "gooplabb-card.png";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setSaving("done");
      setTimeout(() => {
        dialog.current?.close();
        setSaving("idle");
      }, 1400);
    } catch {
      setSaving("idle");
      setSaveError("The card didn't download. Try again in a moment.");
    }
  }

  const markReady = (src: string) => requestAnimationFrame(() => setReady((r) => (r.has(src) ? r : new Set(r).add(src))));

  useEffect(() => {
    const d = dialog.current;
    const close = (e: MouseEvent) => {
      if (e.target === d) d?.close();
    };
    d?.addEventListener("click", close);
    return () => d?.removeEventListener("click", close);
  }, []);

  return (
    <>
      <button type="button" className="share-x" onClick={() => dialog.current?.showModal()}>
        Download card
      </button>
      <dialog ref={dialog} className="wallet-dialog card-dialog" aria-labelledby="card-dialog-title">
        <div className="wd-head">
          <h2 id="card-dialog-title">Download card</h2>
          <button type="button" className="wd-close" aria-label="Close" onClick={() => dialog.current?.close()}>
            <Icon name="cross" size={18} />
          </button>
        </div>

        <div className="cd-frame">
          <div className="cd-preview" data-size={size} aria-busy={!ready.has(top)}>
            {layers.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element -- the card is drawn on demand by our own route
              <img
                key={src}
                src={src}
                alt={src === top ? "Preview of the card" : ""}
                data-ready={ready.has(src)}
                onLoad={() => markReady(src)}
                ref={(el) => {
                  // A cached image can finish before React attaches onLoad.
                  if (el?.complete && el.naturalWidth) markReady(src);
                }}
              />
            ))}
          </div>
        </div>

        <div className="cd-options">
          <div className="cd-group" role="radiogroup" aria-label="Colour" style={{ "--i": THEMES.indexOf(theme) } as React.CSSProperties}>
            {THEMES.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={theme === t} onClick={() => setTheme(t)}>
                <span className="cd-swatch" data-theme={t} />
                {t === "dark" ? "Dark" : "Light"}
              </button>
            ))}
          </div>
          <div className="cd-group" role="radiogroup" aria-label="Shape" style={{ "--i": SIZES.findIndex((s) => s.id === size) } as React.CSSProperties}>
            {SIZES.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={size === s.id} onClick={() => setSize(s.id)} title={s.hint}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="button cd-download" onClick={download} disabled={saving !== "idle"} data-state={saving}>
          {saving === "working" ? (
            <>
              <span className="cd-spinner" aria-hidden="true" />
              Preparing card…
            </>
          ) : saving === "done" ? (
            <>
              <svg className="cd-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Saved to your downloads
            </>
          ) : (
            `Download ${size === "wide" ? "wide" : "square"} card`
          )}
        </button>
        {saveError ? <p className="wallet-error cd-error" role="alert">{saveError}</p> : null}
      </dialog>
    </>
  );
}
