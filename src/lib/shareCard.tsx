import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { GOOP_PATH } from "@/components/GoopMark";
import { LOCKUP_H, LOCKUP_W, WORDMARK_PATH } from "@/components/Lockup";
import { zoomToDeath } from "@/lib/analysis/series";
import type { Candle, Report, VerdictClass } from "@/lib/analysis/types";
import { cardPct, cardPrice } from "@/lib/share";

/*
 * Report cards, drawn to the brand kit's data-card design (08 Data cards):
 *   wide   1200 × 630   link previews on X, Telegram, Discord
 *   square 1080 × 1080  the "Download card" image, for posting
 * Positions below are the brand kit's, so the live cards match the designed ones.
 */

export type CardSize = "wide" | "square";
export const CARD_SIZES: Record<CardSize, { width: number; height: number }> = {
  wide: { width: 1200, height: 630 },
  square: { width: 1080, height: 1080 },
};

const DARK = {
  bg: "#000000",
  pill: "#161616",
  rule: "#1F1F1F",
  text: "#EDEDED",
  muted: "#A1A1A1",
  faint: "#6B6B6B",
  death: "#F0806F",
  caution: "#E8B860",
  alive: "#6FD39A",
};

/** The same card on a light ground, in the site's light-theme colours. */
const LIGHT: typeof DARK = {
  bg: "#F6F6F3",
  pill: "#E9E9E4",
  rule: "#E2E2DD",
  text: "#1A1D1C",
  muted: "#5D6560",
  faint: "#8B928D",
  death: "#C2402F",
  caution: "#A8690C",
  alive: "#1F8A4C",
};

export type CardTheme = "dark" | "light";
type Palette = typeof DARK;
const PALETTES: Record<CardTheme, Palette> = { dark: DARK, light: LIGHT };

/** Colour of the headline and the death line, by verdict. */
function toneOf(cls: VerdictClass, C: Palette): string {
  if (cls === "rug_pull" || cls === "insider_dump") return C.death;
  if (cls === "slow_bleed" || cls === "organic_fade") return C.caution;
  if (cls === "still_alive") return C.alive;
  return C.text;
}

type Font = { name: string; data: Buffer; weight: 400 | 500 | 600; style: "normal" };
let fonts: Promise<Font[]> | null = null;
function loadFonts() {
  const font = (file: string, name: string, weight: Font["weight"]) =>
    readFile(join(process.cwd(), "assets/fonts", file)).then((data): Font => ({ name, data, weight, style: "normal" }));
  fonts ??= Promise.all([
    font("Manrope-Regular.ttf", "Manrope", 400),
    font("Manrope-SemiBold.ttf", "Manrope", 600),
    font("GeistMono-Medium.ttf", "Geist Mono", 500),
    // Fallbacks so look-alike letters (Cyrillic, Greek, accented Latin) show as themselves, not as empty boxes.
    font("Manrope-Cyrillic.ttf", "Manrope Cyrillic", 400),
    font("Manrope-Greek.ttf", "Manrope Greek", 400),
    font("Manrope-LatinExt.ttf", "Manrope LatinExt", 400),
  ]);
  return fonts;
}

function cardDate(t: number | null): string {
  if (!t) return "–";
  return new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** First sentence of the explanation, short enough for two lines: cut at a clause, not mid-thought. */
function shortLine(text: string, max: number): string {
  const first = text.match(/^.*?[.!?](\s|$)/)?.[0]?.trim() ?? text;
  if (first.length <= max) return first;
  const comma = first.lastIndexOf(", ", max);
  if (comma > max / 2) return `${first.slice(0, comma)}.`;
  return `${first.slice(0, max - 3).replace(/\s+\S*$/, "")}…`;
}

/** The candle closest in time to t. */
const nearest = (list: Candle[], t: number) => list.reduce((best, c) => (Math.abs(c.t - t) < Math.abs(best.t - t) ? c : best), list[0]!);

/** About `n` evenly spaced points from a candle list, always keeping its highest close. */
function resample(list: Candle[], from: number, to: number, n: number): Candle[] {
  if (list.length <= n) return list;
  const out = Array.from({ length: n }, (_, i) => nearest(list, from + ((to - from) * i) / (n - 1)));
  const top = list.reduce((m, c) => (c.c > m.c ? c : m), list[0]!);
  if (!out.includes(top)) out[out.reduce((bi, c, i) => (Math.abs(c.t - top.t) < Math.abs(out[bi]!.t - top.t) ? i : bi), 0)] = top;
  return [...new Set(out)].sort((a, b) => a.t - b.t);
}

/**
 * The card's price line, drawn the way the brand kit's data cards draw it: a simple line on
 * a linear scale from zero to the peak, so the rise and the cliff read at a glance. Like the
 * brand cards it is a picture of the story, not a measured chart: the life before death takes
 * the left 62% of the width and the time after it the rest, and the line ends at today's price.
 */
function cardSeries(report: Report, w: number, h: number) {
  const deathT = report.verdict.timeOfDeath;
  const nowT = Math.floor(Date.parse(report.collectedAt) / 1000);
  let all: Candle[] = zoomToDeath(report.series.candles.filter((c) => c.c > 0), deathT);
  if (all.length < 2) return null;
  const now = report.stats.currentPrice;
  if (now && nowT > all.at(-1)!.t) all = [...all, { ...all.at(-1)!, t: nowT, c: now }];

  const t0 = all[0]!.t;
  const tEnd = all.at(-1)!.t;
  const hasDeath = !!deathT && deathT > t0 && deathT < tEnd;
  const pts = hasDeath
    ? [...resample(all.filter((c) => c.t <= deathT), t0, deathT, 14), ...resample(all.filter((c) => c.t > deathT), deathT, tEnd, 7)]
    : resample(all, t0, tEnd, 20);

  const peak = Math.max(...pts.map((c) => c.c));
  const y = (p: number) => h - (p / peak) * (h - 6);
  const split = 0.62 * w;
  const x = (t: number) => {
    if (!hasDeath) return ((t - t0) / Math.max(1, tEnd - t0)) * w;
    return t <= deathT ? ((t - t0) / Math.max(1, deathT - t0)) * split : split + ((t - deathT) / Math.max(1, tEnd - deathT)) * (w - split);
  };
  const line = pts.map((c, i) => `${i ? "L" : "M"}${x(c.t).toFixed(1)},${y(c.c).toFixed(1)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  return { line, area, deathX: hasDeath ? split : null };
}

/** Value colours, as in the brand kit: red for deaths, amber for slow ones, green for alive. */
function valueTone(cls: VerdictClass, C: Palette): string | undefined {
  if (cls === "rug_pull" || cls === "insider_dump") return C.death;
  if (cls === "slow_bleed" || cls === "organic_fade") return C.caution;
  return undefined;
}

/** A line of text placed by its baseline, like the brand kit's SVG. */
function T({ x, base, size, children, color, weight = 400, mono = false, track = 0, anchor = "start", width }: {
  x: number;
  base: number;
  size: number;
  children: React.ReactNode;
  color: string;
  weight?: 400 | 500 | 600;
  mono?: boolean;
  track?: number;
  anchor?: "start" | "end";
  width?: number;
}) {
  const top = base - size * 0.94;
  const style: React.CSSProperties = {
    position: "absolute",
    top,
    display: "flex",
    fontSize: size,
    lineHeight: `${size * 1.25}px`,
    fontFamily: mono ? "Geist Mono" : "Manrope",
    fontWeight: weight,
    letterSpacing: track,
    color,
    whiteSpace: width ? "normal" : "nowrap",
    ...(anchor === "end" ? { right: x } : { left: x }),
    ...(width ? { width } : {}),
  };
  return <div style={style}>{children}</div>;
}

function Pill({ right, top, label, C }: { right: number; top: number; label: string; C: Palette }) {
  return (
    <div style={{ position: "absolute", right, top, height: 43, borderRadius: 22, background: C.pill, color: C.muted, fontFamily: "Manrope", fontWeight: 600, fontSize: 18, display: "flex", alignItems: "center", padding: "0 22px" }}>
      {label}
    </div>
  );
}

function Logo({ x, y, color }: { x: number; y: number; color: string }) {
  // The brand kit's lockup at 24px cap height: the mark is 37.2px tall.
  const scale = 0.12;
  return (
    <svg style={{ position: "absolute", left: x, top: y }} width={LOCKUP_W * scale} height={LOCKUP_H * scale} viewBox={`0 0 ${LOCKUP_W} ${LOCKUP_H}`}>
      {/* Paths written out here: the image renderer only accepts plain SVG elements. */}
      <path transform="scale(0.31)" fill={color} fillRule="evenodd" d={GOOP_PATH} />
      <path transform="translate(404.02 255) scale(0.13889)" fill={color} d={WORDMARK_PATH} />
    </svg>
  );
}

/** The card for one report, in either size. */
export async function reportCard(report: Report, opts: { sample?: boolean; size?: CardSize; theme?: CardTheme } = {}): Promise<ImageResponse> {
  const size = opts.size ?? "wide";
  const C = PALETTES[opts.theme ?? "dark"];
  const { width: W, height: H } = CARD_SIZES[size];
  const sq = size === "square";
  const pad = sq ? 56 : 52;
  const { verdict, stats, token } = report;
  const tone = toneOf(verdict.cls, C);
  const vt = valueTone(verdict.cls, C);
  const dying = report.status === "dead" || report.status === "dying";

  // Layout from the brand kit's card(): everything hangs off the logo row.
  const y0 = pad + 120;
  const statsBase = H - pad - 96;
  // On the square card the chart fills the space down to the stats row.
  const chart = sq ? { x: pad, y: y0 + 290, w: W - 2 * pad, h: statsBase - 90 - (y0 + 290) } : { x: W - pad - 440, y: y0 - 40, w: 440, h: 230 };
  const textW = sq ? W - 2 * pad : chart.x - pad - 40;
  const series = cardSeries(report, chart.w, chart.h);

  const name = token.name.length > 26 ? `${token.name.slice(0, 25)}…` : token.name;
  const sameName = token.symbol.toLowerCase() === token.name.toLowerCase();
  const symbol = sameName ? "" : token.symbol.length > 12 ? `${token.symbol.slice(0, 11)}…` : token.symbol;
  const headSize = (sq ? 84 : 76) * (verdict.headline.length > 24 ? 0.68 : verdict.headline.length > 16 ? 0.84 : 1);

  const died = verdict.timeOfDeath
    ? { v: cardDate(verdict.timeOfDeath), c: vt ?? C.text }
    : verdict.cls === "still_alive"
      ? { v: "Still trading", c: C.alive }
      : verdict.cls === "slow_bleed" || verdict.cls === "organic_fade"
        ? { v: "No single moment", c: undefined }
        : { v: "Unclear", c: undefined };
  const cells = [
    { k: "Peak", v: cardPrice(stats.peakPrice), c: undefined },
    { k: "Now", v: cardPrice(stats.currentPrice), c: verdict.cls === "still_alive" ? C.alive : vt },
    { k: "Below peak", v: cardPct(stats.drawdown), c: dying ? vt : undefined },
    { k: "Died", v: died.v, c: died.c },
  ];

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", background: C.bg }}>
        <Logo x={pad} y={pad - 6} color={C.text} />
        <Pill right={pad} top={pad - 10} label={opts.sample ? "Sample" : "Solana token report"} C={C} />

        <T x={pad} base={y0} size={30} weight={600} color={C.text} track={-0.3}>
          {symbol ? `${name}  ${symbol}` : name}
        </T>
        <T x={pad} base={y0 + 56} size={20} color={C.faint}>
          {dying ? "Cause of death" : "Status"}
        </T>
        <T x={pad} base={y0 + 136} size={headSize} color={tone} track={-headSize * 0.02}>
          {verdict.headline}
        </T>
        <T x={pad} base={y0 + 190} size={23} color={C.muted} width={textW}>
          {shortLine(verdict.explanation, sq ? 110 : 96)}
        </T>

        {series ? (
          <svg style={{ position: "absolute", left: chart.x, top: chart.y - 6 }} width={chart.w} height={chart.h + 6} viewBox={`0 -6 ${chart.w} ${chart.h + 6}`}>
            <path d={series.area} fill={C.text} fillOpacity={0.08} />
            <path d={series.line} fill="none" stroke={C.text} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
            {series.deathX !== null ? <line x1={series.deathX} x2={series.deathX} y1={-6} y2={chart.h} stroke={verdict.cls === "inconclusive" ? C.muted : tone} strokeWidth={2} strokeDasharray="6 6" /> : null}
          </svg>
        ) : null}

        <div style={{ position: "absolute", left: pad, top: statsBase - 31, width: W - 2 * pad, height: 2, background: C.rule }} />
        {cells.map((cell, i) => {
          const x = pad + (i * (W - 2 * pad)) / 4;
          const mono = /^[$0-9]/.test(cell.v) || cell.v.startsWith("over");
          return (
            <div key={cell.k} style={{ display: "flex" }}>
              <T x={x} base={statsBase + 4} size={17} color={C.faint}>
                {cell.k}
              </T>
              <T x={x} base={statsBase + 42} size={cell.v.length < 12 ? 26 : 21} weight={mono ? 500 : 600} mono={mono} color={cell.c ?? C.text}>
                {cell.v}
              </T>
            </div>
          );
        })}

        <T x={pad} base={H - pad + 20} size={17} color={C.faint}>
          Data by Coingecko API
        </T>
        <T x={pad} base={H - pad + 20} size={17} color={C.faint} anchor="end">
          Describes on-chain activity, not intent. Not financial advice.
        </T>
      </div>
    ),
    { width: W, height: H, fonts: await loadFonts() },
  );
}

/** When there's no report to show (bad address, API down): a plain branded card. */
export async function fallbackCard(line: string, size: CardSize = "wide", theme: CardTheme = "dark"): Promise<ImageResponse> {
  const { width: W, height: H } = CARD_SIZES[size];
  const C = PALETTES[theme];
  const pad = size === "square" ? 56 : 52;
  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", background: C.bg }}>
        <Logo x={pad} y={pad - 6} color={C.text} />
        <T x={pad} base={H / 2} size={size === "square" ? 76 : 84} color={C.text} track={-2} width={W - 2 * pad}>
          How did this token die?
        </T>
        <T x={pad} base={H / 2 + 70} size={26} color={C.muted} width={W - 2 * pad}>
          {line}
        </T>
        <T x={pad} base={H - pad + 20} size={17} color={C.faint}>
          Data by Coingecko API
        </T>
      </div>
    ),
    { width: W, height: H, fonts: await loadFonts() },
  );
}
