import { date, price, usd } from "@/lib/format";
import type { Candle, TimelineEvent } from "@/lib/analysis/types";

type Dims = { W: number; H: number; PAD: { l: number; r: number; t: number; priceBottom: number; volTop: number; volBottom: number }; xTickCount: number; charW: number };
/** Wide chart for desktop, and a narrower one drawn for phones so its text stays readable. */
const WIDE: Dims = { W: 1000, H: 340, PAD: { l: 78, r: 12, t: 40, priceBottom: 240, volTop: 256, volBottom: 300 }, xTickCount: 4, charW: 6 };
const NARROW: Dims = { W: 380, H: 300, PAD: { l: 58, r: 6, t: 40, priceBottom: 206, volTop: 220, volBottom: 260 }, xTickCount: 3, charW: 7 };
const axisPrice = (p: number) => price(p, 2);

type Props = { candles: Candle[]; events: TimelineEvent[]; resolution: "minute" | "hour" | "day"; deathT: number | null };

function ChartSvg({ candles, events, resolution, deathT, dims, className }: Props & { dims: Dims; className: string }) {
  const { W, H, PAD, xTickCount, charW } = dims;
  const t0 = candles[0]!.t;
  const t1 = candles.at(-1)!.t;
  const span = Math.max(1, t1 - t0);
  const x = (t: number) => PAD.l + ((Math.min(Math.max(t, t0), t1) - t0) / span) * (W - PAD.l - PAD.r);

  const closes = candles.map((c) => c.c).filter((v) => v > 0);
  const lo = Math.log10(Math.min(...closes));
  const hi = Math.log10(Math.max(...closes));
  const range = Math.max(hi - lo, 0.3);
  const y = (p: number) => PAD.priceBottom - ((Math.log10(Math.max(p, 1e-18)) - lo) / range) * (PAD.priceBottom - PAD.t);

  const maxV = Math.max(...candles.map((c) => c.v), 1);
  const barW = Math.max(0.6, (W - PAD.l - PAD.r) / candles.length - 0.8);

  const line = (list: Candle[]) => list.map((c, i) => `${i ? "L" : "M"}${x(c.t).toFixed(1)},${y(c.c).toFixed(1)}`).join("");
  const before = deathT ? candles.filter((c) => c.t <= deathT) : candles;
  // Start the after-death line where the before line ends, so the two join.
  const after = deathT ? [...before.slice(-1), ...candles.filter((c) => c.t > deathT)] : [];
  const area = before.length > 1 ? `${line(before)}L${x(before.at(-1)!.t).toFixed(1)},${PAD.priceBottom}L${x(before[0]!.t).toFixed(1)},${PAD.priceBottom}Z` : "";

  const yTicks = Array.from({ length: 3 }, (_, i) => 10 ** (lo + (range * i) / 2));
  const xTicks = Array.from({ length: xTickCount }, (_, i) => t0 + (span * i) / (xTickCount - 1));

  const PRIORITY = ["death", "peak", "launch", "ninety"];
  const lines = events.filter((e) => PRIORITY.includes(e.kind)).sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind));
  const marks = events.filter((e) => e.kind === "removal" || e.kind === "big_sell");
  const priceAt = (t: number) => candles.reduce((best, c) => (Math.abs(c.t - t) < Math.abs(best.t - t) ? c : best), candles[0]!).c;

  // Labels go in up to two rows above the chart; a label with no room is dropped, its line stays.
  const rowEnds = [-Infinity, -Infinity];
  const placed = lines.map((e) => {
    const ex = x(e.t);
    const half = (e.label.length * charW + 10) / 2;
    const row = rowEnds.findIndex((end) => ex - half > end);
    if (row >= 0) rowEnds[row] = ex + half;
    return { e, ex, ly: row >= 0 ? 14 + row * 15 : null };
  });
  const edge = W * 0.11;

  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Price and volume over the token's life, ${resolution === "minute" ? "5-minute" : resolution === "hour" ? "hourly" : "daily"}, log price scale. Events are listed below the chart.`}>
      <g className="grid">
        {yTicks.map((p) => (
          <line key={p} x1={PAD.l} x2={W - PAD.r} y1={y(p)} y2={y(p)} />
        ))}
      </g>
      <g className="axis">
        {yTicks.map((p) => (
          <text key={p} x={PAD.l - 8} y={y(p) + 4} textAnchor="end">{axisPrice(p)}</text>
        ))}
        {xTicks.map((t, i) => (
          <text key={t} x={x(t)} y={PAD.volBottom + 22} textAnchor={i === 0 ? "start" : i === xTickCount - 1 ? "end" : "middle"}>{date(t)}</text>
        ))}
        <text x={PAD.l - 8} y={PAD.volBottom - 4} textAnchor="end">Volume</text>
      </g>
      <g className="vol">
        {candles.map((c) => {
          const h = (c.v / maxV) * (PAD.volBottom - PAD.volTop);
          return <rect key={c.t} className={c.c >= c.o ? "up" : "down"} x={x(c.t) - barW / 2} y={PAD.volBottom - h} width={barW} height={h} rx={0.5} />;
        })}
      </g>
      {placed.map(({ e, ex, ly }) => (
        <g key={`${e.kind}-${e.t}`} className="evt" data-k={e.kind}>
          <line x1={ex} x2={ex} y1={PAD.t - 6} y2={PAD.volBottom} />
          {ly !== null ? (
            <text x={ex} y={ly} textAnchor={ex > W - edge ? "end" : ex < PAD.l + edge / 2 ? "start" : "middle"}>{e.label}</text>
          ) : null}
        </g>
      ))}
      {area ? <path className="area" d={area} /> : null}
      <path className="price" d={line(before)} />
      {after.length > 1 ? <path className="price after" d={line(after)} /> : null}
      {marks.map((e) => (
        <g key={`${e.kind}-${e.t}-${e.txHash}`} className="mark" data-k={e.kind}>
          <circle cx={x(e.t)} cy={y(priceAt(e.t))} r={e.kind === "removal" ? 5.5 : 4}>
            <title>{`${e.label}: ${usd(e.usd)}`}</title>
          </circle>
        </g>
      ))}
    </svg>
  );
}

/**
 * The token's life: price on a log scale with volume underneath, the time of
 * death marked, and liquidity removals and large sells as dots on the line.
 * Server-rendered SVG, readable without hover.
 */
export function Timeline(props: Props) {
  const { candles, events, resolution, deathT } = props;
  if (candles.length < 2) return null;
  const marks = events.filter((e) => e.kind === "removal" || e.kind === "big_sell");
  return (
    <figure className="chart" style={{ margin: 0 }}>
      <ChartSvg {...props} dims={WIDE} className="chart-wide" />
      <ChartSvg {...props} dims={NARROW} className="chart-narrow" />
      <ul className="legend" aria-hidden="true">
        <li><i style={{ background: "var(--text)" }} />Price, {resolution === "minute" ? "5-minute" : resolution === "hour" ? "hourly" : "daily"} close</li>
        {deathT ? <li><i style={{ background: "var(--death)" }} />After death</li> : null}
        <li><i style={{ background: "linear-gradient(90deg, var(--alive) 50%, var(--death) 50%)" }} />Volume, up or down</li>
        {marks.some((m) => m.kind === "removal") ? <li><i style={{ background: "var(--death)" }} />Liquidity removed</li> : null}
        {marks.some((m) => m.kind === "big_sell") ? <li><i style={{ background: "var(--caution)" }} />Large sell</li> : null}
      </ul>
    </figure>
  );
}

/** A small, label-free version for previews. */
export function MiniTimeline({ candles: all, deathT }: { candles: Candle[]; deathT: number | null }) {
  let candles = all;
  if (candles.length < 2) return null;
  // Zoom to the part of the life that matters: launch to a little after death.
  // Without this, a token that died within hours and then sat flat for days
  // becomes a thin spike against the left edge.
  if (deathT) {
    const start = candles[0]!.t;
    const life = Math.max(deathT - start, 6 * 3600);
    const end = deathT + life * 1.4;
    const zoomed = candles.filter((c) => c.t <= end);
    if (zoomed.length >= 4) candles = zoomed;
  }
  const w = 520;
  const h = 180;
  const t0 = candles[0]!.t;
  const span = Math.max(1, candles.at(-1)!.t - t0);
  const closes = candles.map((c) => c.c).filter((v) => v > 0);
  const lo = Math.log10(Math.min(...closes));
  const range = Math.max(Math.log10(Math.max(...closes)) - lo, 0.3);
  const x = (t: number) => 4 + ((t - t0) / span) * (w - 8);
  const y = (p: number) => h - 12 - ((Math.log10(p) - lo) / range) * (h - 36);
  const before = deathT ? candles.filter((c) => c.t <= deathT) : candles;
  // Start the after-death line where the before line ends, so the two join.
  const after = deathT ? [...before.slice(-1), ...candles.filter((c) => c.t > deathT)] : [];
  const line = (list: Candle[]) => list.map((c, i) => `${i ? "L" : "M"}${x(c.t).toFixed(1)},${y(c.c).toFixed(1)}`).join("");
  const area = `${line(before)}L${x(before.at(-1)!.t)},${h - 12}L${x(before[0]!.t)},${h - 12}Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={area} style={{ fill: "var(--chart-fill)" }} />
      <path d={line(before)} style={{ fill: "none", stroke: "var(--accent)", strokeWidth: 1.8 }} />
      {after.length > 1 ? <path d={line(after)} style={{ fill: "none", stroke: "var(--faint)", strokeWidth: 1.5, strokeLinejoin: "round" }} /> : null}
      {deathT ? (
        <>
          <line x1={x(deathT)} x2={x(deathT)} y1={14} y2={h - 12} style={{ stroke: "var(--death)", strokeWidth: 1.2 }} />
          <text x={x(deathT) + 8} y={22} style={{ fill: "var(--death)", fontFamily: "var(--display)", fontSize: 14 }}>†</text>
        </>
      ) : null}
    </svg>
  );
}
