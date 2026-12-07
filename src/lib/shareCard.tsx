import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { GOOP_PATH } from "@/components/GoopMark";
import type { Candle, Report, VerdictClass } from "@/lib/analysis/types";
import { cardPct, cardPrice } from "@/lib/share";

/*
 * The image shown when a report link is posted on X, Telegram, Discord and the like.
 * Same layout as the brand pack's data card: who, how it died, the chart, four numbers.
 */

export const CARD_SIZE = { width: 1200, height: 630 };

const C = {
  bg: "#000000",
  surface: "#161616",
  line: "rgba(255,255,255,0.12)",
  text: "#ededed",
  muted: "#a1a1a1",
  faint: "#6b6b6b",
  death: "#f0806f",
  caution: "#e8b860",
  alive: "#6fd39a",
};

const TONE: Record<VerdictClass, string> = {
  rug_pull: C.death,
  insider_dump: C.death,
  slow_bleed: C.caution,
  organic_fade: C.caution,
  still_alive: C.alive,
  inconclusive: C.text,
};

let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500; style: "normal" }[]> | null = null;
function loadFonts() {
  fonts ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Manrope-Regular.ttf")).then((data) => ({ name: "Manrope", data, weight: 400 as const, style: "normal" as const })),
    readFile(join(process.cwd(), "assets/fonts/Manrope-Medium.ttf")).then((data) => ({ name: "Manrope", data, weight: 500 as const, style: "normal" as const })),
    readFile(join(process.cwd(), "assets/fonts/GeistMono-Regular.ttf")).then((data) => ({ name: "Geist Mono", data, weight: 400 as const, style: "normal" as const })),
    // Fallbacks so look-alike letters (Cyrillic, Greek, accented Latin) show as themselves, not as empty boxes.
    ...["Cyrillic", "Greek", "LatinExt"].map((sub) =>
      readFile(join(process.cwd(), `assets/fonts/Manrope-${sub}.ttf`)).then((data) => ({ name: `Manrope ${sub}`, data, weight: 400 as const, style: "normal" as const })),
    ),
  ]);
  return fonts;
}

function cardDate(t: number | null): string {
  if (!t) return "–";
  return new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** First sentence of the explanation, short enough for two lines: cut at a clause, not mid-thought. */
function shortLine(text: string): string {
  const first = text.match(/^.*?[.!?](\s|$)/)?.[0]?.trim() ?? text;
  if (first.length <= 104) return first;
  const comma = first.lastIndexOf(", ", 104);
  if (comma > 50) return `${first.slice(0, comma)}.`;
  return `${first.slice(0, 101).replace(/\s+\S*$/, "")}…`;
}

/** Price line for the card: launch to a little after death, same zoom as the homepage preview. */
function spark(all: Candle[], deathT: number | null, w: number, h: number) {
  let candles = all.filter((c) => c.c > 0);
  if (candles.length < 2) return null;
  if (deathT) {
    const life = Math.max(deathT - candles[0]!.t, 6 * 3600);
    const zoomed = candles.filter((c) => c.t <= deathT + life * 1.4);
    if (zoomed.length >= 4) candles = zoomed;
  }
  const t0 = candles[0]!.t;
  const span = Math.max(1, candles.at(-1)!.t - t0);
  const logs = candles.map((c) => Math.log10(c.c));
  const lo = Math.min(...logs);
  const range = Math.max(Math.max(...logs) - lo, 0.3);
  const x = (t: number) => ((t - t0) / span) * w;
  const y = (p: number) => h - 4 - ((Math.log10(p) - lo) / range) * (h - 14);
  const line = (list: Candle[]) => list.map((c, i) => `${i ? "L" : "M"}${x(c.t).toFixed(1)},${y(c.c).toFixed(1)}`).join("");
  const before = deathT ? candles.filter((c) => c.t <= deathT) : candles;
  const after = deathT ? [...before.slice(-1), ...candles.filter((c) => c.t > deathT)] : [];
  const area = before.length > 1 ? `${line(before)}L${x(before.at(-1)!.t).toFixed(1)},${h}L${x(before[0]!.t).toFixed(1)},${h}Z` : "";
  return { before: line(before), after: after.length > 1 ? line(after) : "", area, deathX: deathT ? x(deathT) : null };
}

function Mark({ size }: { size: number }) {
  return (
    <svg width={Math.round(size * 1.0592)} height={size} viewBox="0 0 1059.2 1000.0">
      <path fill={C.text} fillRule="evenodd" d={GOOP_PATH} />
    </svg>
  );
}

function Frame({ children, pill }: { children: React.ReactNode; pill?: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.bg, color: C.text, fontFamily: "Manrope", padding: "56px 72px 48px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Mark size={38} />
          <span style={{ fontSize: 34, fontWeight: 500, letterSpacing: -1.2 }}>Gooplabb</span>
        </div>
        {pill ? <span style={{ fontSize: 20, color: C.muted, background: C.surface, borderRadius: 999, padding: "8px 20px" }}>{pill}</span> : null}
      </div>
      {children}
    </div>
  );
}

function Footer() {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 17, color: C.faint, marginTop: 30 }}>
      <span>Data by Coingecko API</span>
      <span>Describes on-chain activity, not intent. Not financial advice.</span>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 264 }}>
      <span style={{ fontSize: 18, color: C.faint }}>{label}</span>
      <span style={{ fontFamily: "Geist Mono", fontSize: 27, color: tone ?? C.text, marginTop: 6 }}>{value}</span>
    </div>
  );
}

/** The card for one report. */
export async function reportCard(report: Report, opts: { sample?: boolean } = {}): Promise<ImageResponse> {
  const { verdict, stats, token } = report;
  const tone = TONE[verdict.cls];
  const dying = report.status === "dead" || report.status === "dying";
  const chartW = 440;
  const chartH = 220;
  const s = spark(report.series.candles, verdict.timeOfDeath, chartW, chartH);
  const headSize = verdict.headline.length > 22 ? 58 : verdict.headline.length > 15 ? 72 : 84;
  const name = token.name.length > 28 ? `${token.name.slice(0, 27)}…` : token.name;
  const rawSymbol = token.symbol.toLowerCase() === token.name.toLowerCase() ? "" : token.symbol;
  const symbol = rawSymbol.length > 12 ? `${rawSymbol.slice(0, 11)}…` : rawSymbol;

  return new ImageResponse(
    (
      <Frame pill={opts.sample ? "Sample" : "Solana token report"}>
        <div style={{ display: "flex", marginTop: 40, gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", fontSize: 30, gap: 12 }}>
              <span>{name}</span>
              {symbol ? <span style={{ color: C.muted }}>{symbol}</span> : null}
            </div>
            <span style={{ fontSize: 20, color: C.faint, marginTop: 22 }}>{dying ? "Cause of death" : "Status"}</span>
            <span style={{ fontSize: headSize, color: tone, letterSpacing: -2.5, lineHeight: 1.05, marginTop: 4 }}>{verdict.headline}</span>
            <span style={{ fontSize: 22, color: C.muted, lineHeight: 1.45, marginTop: 16, maxWidth: 580 }}>{shortLine(verdict.explanation)}</span>
          </div>
          {s ? (
            <svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`} style={{ marginTop: 18 }}>
              {s.area ? <path d={s.area} fill="#141414" /> : null}
              {s.deathX !== null ? <line x1={s.deathX} x2={s.deathX} y1={0} y2={chartH} stroke={C.death} strokeWidth={2} strokeDasharray="5 6" /> : null}
              {s.after ? <path d={s.after} fill="none" stroke={C.text} strokeWidth={3} strokeLinejoin="round" /> : null}
              <path d={s.before} fill="none" stroke={C.text} strokeWidth={3} strokeLinejoin="round" />
            </svg>
          ) : null}
        </div>
        <div style={{ display: "flex", borderTop: `1px solid ${C.line}`, marginTop: "auto", paddingTop: 22 }}>
          <Stat label="Peak" value={cardPrice(stats.peakPrice)} />
          <Stat label="Now" value={cardPrice(stats.currentPrice)} tone={dying ? C.death : undefined} />
          <Stat label="Below peak" value={cardPct(stats.drawdown)} tone={dying ? C.death : undefined} />
          {verdict.timeOfDeath ? <Stat label="Died" value={cardDate(verdict.timeOfDeath)} tone={C.death} /> : <Stat label="Peaked on" value={cardDate(stats.peakAt)} />}
        </div>
        <Footer />
      </Frame>
    ),
    { ...CARD_SIZE, fonts: await loadFonts() },
  );
}

/** When there's no report to show (bad address, API down): a plain branded card. */
export async function fallbackCard(line: string): Promise<ImageResponse> {
  return new ImageResponse(
    (
      <Frame>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 90 }}>
          <span style={{ fontSize: 84, letterSpacing: -3, lineHeight: 1.05 }}>How did this token die?</span>
          <span style={{ fontSize: 28, color: C.muted, marginTop: 24 }}>{line}</span>
        </div>
        <div style={{ display: "flex", marginTop: "auto" }} />
        <Footer />
      </Frame>
    ),
    { ...CARD_SIZE, fonts: await loadFonts() },
  );
}
