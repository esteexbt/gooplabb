import { THRESHOLDS as T } from "@/lib/analysis/config";
import { pct } from "@/lib/format";

/*
 * The method at a glance: one illustrative token's price, with the four steps
 * of the method marked on it. Illustration only; no real token or numbers.
 */

const W = 1200;
const H = 420;
const L = 40; // plot left
const R = W - 40; // plot right
const TOP = 70;
const BASE = 330; // price baseline
const N = 60;

function wob(i: number, a: number) {
  return Math.sin(i * 1.9) * a * 0.6 + Math.sin(i * 0.47 + 2) * a * 0.4;
}

// Price as a share of the peak (0..1). Climbs, peaks, collapses, then sits near zero.
const PEAK = 30;
const DEATH = 33;
const SPIKE = 9;
const price: number[] = Array.from({ length: N }, (_, i) => {
  if (i <= PEAK) return 0.18 + 0.82 * Math.pow(i / PEAK, 1.4) + (i === PEAK ? 0 : wob(i, 0.03));
  if (i <= DEATH) return 1 - ((i - PEAK) / (DEATH - PEAK)) * 0.9 + wob(i, 0.02);
  return 0.06 + Math.abs(wob(i, 0.02));
});
const volume: number[] = Array.from({ length: N }, (_, i) =>
  i === SPIKE ? 0.05 : i >= DEATH - 2 && i <= DEATH + 1 ? 0.85 + wob(i, 0.1) : i < PEAK ? 0.25 + i / 120 + wob(i, 0.06) : 0.1 + Math.abs(wob(i, 0.04)),
);

const X = (i: number) => L + ((R - L) * i) / (N - 1);
const Y = (v: number) => BASE - v * (BASE - TOP);
const VOL_TOP = 352;
const VOL_BOTTOM = 400;

function Badge({ x, y, n, death }: { x: number; y: number; n: number; death?: boolean }) {
  return (
    <g className={death ? "md-badge death" : "md-badge"}>
      <circle cx={x} cy={y} r={13} />
      <text x={x} y={y + 4.5} textAnchor="middle">
        {n}
      </text>
    </g>
  );
}

export function MethodDiagram() {
  const line = price.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");
  const area = `${line}L${X(N - 1)},${BASE}L${X(0)},${BASE}Z`;
  const step = (R - L) / (N - 1);
  const windowL = X(DEATH - 4);
  const windowR = X(DEATH + 4);
  const spikeY = Y(0.97);
  const deadY = Y(0.1);

  return (
    <figure className="method-diagram">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Illustration of the method: the peak, the time of death, the dead threshold and the wallet-tracing window marked on one price chart">
        {/* 4. evidence window, behind everything */}
        <rect x={windowL} y={TOP - 30} width={windowR - windowL} height={VOL_BOTTOM - TOP + 30} rx={10} className="md-window" />

        {/* 3. dead threshold */}
        <line x1={L} x2={R} y1={deadY} y2={deadY} className="md-threshold" />

        <path d={area} className="md-area" />
        <path d={line} className="md-price" />

        {/* 1. a one-candle spike on no volume, ignored */}
        <line x1={X(SPIKE)} x2={X(SPIKE)} y1={Y(price[SPIKE]!)} y2={spikeY} className="md-spike" />
        <circle cx={X(SPIKE)} cy={spikeY} r={4} className="md-spike-dot" />
        <text x={X(SPIKE) + 12} y={spikeY + 4} className="md-note">
          spike on no volume, ignored
        </text>

        {/* volume */}
        {volume.map((v, i) => (
          <rect key={i} x={X(i) - step * 0.3} width={step * 0.6} y={VOL_BOTTOM - v * (VOL_BOTTOM - VOL_TOP)} height={v * (VOL_BOTTOM - VOL_TOP)} rx={1.5} className="md-vol" />
        ))}

        {/* 2. time of death */}
        <line x1={X(DEATH - 1)} x2={X(DEATH - 1)} y1={TOP - 30} y2={VOL_BOTTOM} className="md-death" />

        {/* peak */}
        <circle cx={X(PEAK)} cy={Y(1)} r={6} className="md-peak" />

        {/* labels */}
        <Badge x={X(PEAK) - 34} y={Y(1) - 4} n={1} />
        <Badge x={X(DEATH - 1) + 26} y={TOP - 14} n={2} death />
        <Badge x={R - 16} y={deadY - 22} n={3} />
        <Badge x={windowR + 24} y={VOL_TOP - 4} n={4} />
        <text x={X(PEAK) - 54} y={Y(1) + 1} textAnchor="end" className="md-label">
          Peak
        </text>
        <text x={X(DEATH - 1) + 46} y={TOP - 9} className="md-label death">
          Time of death
        </text>
        <text x={R - 38} y={deadY - 17} textAnchor="end" className="md-label">
          {pct(T.status.deadDrawdown)} below peak
        </text>
        <text x={windowR + 46} y={VOL_TOP + 1} className="md-label muted">
          Wallets traced, {T.evidenceWindowHours} hours either side
        </text>
      </svg>
      <figcaption>Illustration of how a report reads one token&apos;s chart. The numbers match the steps below.</figcaption>
    </figure>
  );
}
