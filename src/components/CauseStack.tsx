import { THRESHOLDS as T } from "@/lib/analysis/config";
import { pct } from "@/lib/format";

type Shape = "pull" | "dump" | "bleed" | "fade" | "unclear";

interface Cause {
  shape: Shape;
  name: string;
  tagline: string;
  body: string;
  checks: string[];
}

const CAUSES: Cause[] = [
  {
    shape: "pull",
    name: "Liquidity pull",
    tagline: "The pool is emptied",
    body: "Most of the pool's liquidity leaves at once, usually from one or two wallets, and the price has nothing left to stand on.",
    checks: [
      `${pct(T.rug.removalShare)} or more of the liquidity removed around the collapse`,
      `Removed by ${T.rug.maxRemovers} wallets or fewer`,
      `Price falls at least ${pct(T.rug.minDrop)} in the same window`,
    ],
  },
  {
    shape: "dump",
    name: "Insider dump",
    tagline: "Sold into the break",
    body: "The people closest to the token sell while the price breaks: the developer address, a few big sellers, or the wallets that bought in the first minutes. The report names them and shows how much each one sold.",
    checks: [
      `Top 3 sellers, or wallets that bought in the first ${T.launchWindowMinutes} minutes, make ${pct(T.insider.top3Share)} or more of the selling, or the developer address makes ${pct(T.insider.devShare)} or more`,
      `Price falls at least ${pct(T.insider.minDrop)} around the collapse`,
      "Each wallet linked to its trades on Solscan",
    ],
  },
  {
    shape: "bleed",
    name: "Slow bleed",
    tagline: "No crash, just down",
    body: "No single moment kills it. The price slides for weeks until the chart goes flat.",
    checks: [
      `${pct(T.bleed.drawdown)} or more below its peak`,
      `${T.bleed.minDaysToNinety} days or longer to get there`,
      `No single ${T.collapseWindowHours}-hour fall of ${pct(T.bleed.maxSharpDrop)} or more`,
    ],
  },
  {
    shape: "fade",
    name: "Faded out",
    tagline: "People just left",
    body: "Nobody pulled anything. Interest dries up, volume goes with it, and the price drifts down with no one on the other side.",
    checks: [
      `${pct(T.fade.drawdown)} or more below its peak`,
      `Volume down to ${pct(T.fade.volumeRatio)} or less of its busiest day`,
      "No sharp fall, concentrated selling or liquidity pull",
    ],
  },
];

const INCONCLUSIVE: Cause = {
  shape: "unclear",
  name: "Inconclusive",
  tagline: "Not enough to say",
  body: "Sometimes the data can't decide. When no rule clearly fits, or the evidence needed to explain a crash is missing, the report says so instead of guessing.",
  checks: [
    "None of the four rules is clearly met",
    "Or the fall was sharp but the trade and liquidity data to explain it is missing",
    "Everything missing is listed under \u201cWhat we couldn\u2019t see\u201d",
  ],
};

const ORDINAL = ["Checked 1st", "Checked 2nd", "Checked 3rd", "Checked 4th", "If nothing fits"];
export function CauseStack({ ordered = false }: { ordered?: boolean }) {
  return (
    <ol className="cause-stack">
      {[...CAUSES, INCONCLUSIVE].map((c, i) => (
        <li key={c.shape} className="cause-card" data-shape={c.shape}>
          <div className="cause-text">
            {ordered ? <span className="cause-order">{ORDINAL[i]}</span> : null}
            <h3>
              {c.name}
              <span>{c.tagline}</span>
            </h3>
            <p>{c.body}</p>
            <h4>What the report checks</h4>
            <ul>
              {c.checks.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
          <figure className="cause-figure">
            <ShapeChart shape={c.shape} />
            <figcaption>Typical shape on the chart</figcaption>
          </figure>
        </li>
      ))}
    </ol>
  );
}

const W = 560;
const H = 300;
const PRICE_TOP = 24;
const PRICE_BOTTOM = 200;
const VOL_TOP = 220;
const VOL_BOTTOM = 290;
const N = 48;

/** Deterministic wobble so the shapes look like data without being random per render. */
function wobble(i: number, amp: number) {
  return Math.sin(i * 1.7) * amp * 0.6 + Math.sin(i * 0.53 + 1) * amp * 0.4;
}

const GAP: [number, number] = [25, 39]; // where the "unclear" chart has no trade data

function series(shape: Shape): { price: number[]; vol: number[]; deathAt: number | null; hot: number[] } {
  const price: number[] = [];
  const vol: number[] = [];
  let deathAt: number | null = null;
  const hot: number[] = [];
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1);
    let p = 0;
    let v = 0;
    if (shape === "pull") {
      deathAt = 30;
      p = i < 30 ? 0.25 + 0.65 * Math.sqrt(i / 29) + wobble(i, 0.03) : 0.03 + wobble(i, 0.005);
      v = i < 30 ? 0.35 + 0.4 * (i / 29) + wobble(i, 0.1) : i === 30 ? 1 : 0.04;
    } else if (shape === "dump") {
      deathAt = 26;
      p = i < 24 ? 0.3 + 0.6 * (i / 23) + wobble(i, 0.04) : i < 32 ? 0.9 - (i - 23) * 0.1 + wobble(i, 0.05) : 0.1 + wobble(i, 0.02);
      v = i >= 24 && i < 32 ? 0.55 + wobble(i, 0.3) + (i % 3 === 0 ? 0.35 : 0) : 0.25 + wobble(i, 0.08);
      if (i >= 24 && i < 32 && i % 3 === 0) hot.push(i);
    } else if (shape === "bleed") {
      p = i < 6 ? 0.6 + 0.3 * (i / 5) : 0.9 * Math.pow(1 - (i - 5) / (N - 5), 1.4) + 0.04 + wobble(i, 0.025);
      v = 0.55 - 0.4 * x + wobble(i, 0.1);
    } else if (shape === "unclear") {
      p = i < 20 ? 0.3 + 0.6 * (i / 19) + wobble(i, 0.04) : i < 24 ? 0.9 - (i - 19) * 0.17 + wobble(i, 0.03) : 0.2 + wobble(i, 0.03);
      v = i >= GAP[0] && i <= GAP[1] ? 0 : i < 24 ? 0.3 + wobble(i, 0.1) : 0.12 + Math.abs(wobble(i, 0.05));
    } else {
      p = i < 10 ? 0.55 + 0.35 * (i / 9) + wobble(i, 0.03) : 0.9 - 0.62 * ((i - 9) / (N - 10)) + wobble(i, 0.02);
      v = i < 10 ? 0.7 + wobble(i, 0.15) : Math.max(0.02, 0.8 * Math.pow(1 - (i - 9) / (N - 10), 2.4)) + Math.abs(wobble(i, 0.03));
    }
    price.push(Math.min(1, Math.max(0, p)));
    vol.push(shape === "unclear" && v === 0 ? 0 : Math.min(1, Math.max(0.02, v)));
  }
  return { price, vol, deathAt, hot };
}

function ShapeChart({ shape }: { shape: Shape }) {
  const { price, vol, deathAt, hot } = series(shape);
  const step = W / N;
  const x = (i: number) => i * step + step / 2;
  const y = (p: number) => PRICE_BOTTOM - p * (PRICE_BOTTOM - PRICE_TOP);
  const path = (from: number, to: number) =>
    price.slice(from, to + 1).map((p, k) => `${k ? "L" : "M"}${x(from + k).toFixed(1)},${y(p).toFixed(1)}`).join(" ");
  const line = path(0, N - 1);
  const area = `${line} L${x(N - 1).toFixed(1)},${PRICE_BOTTOM} L${x(0).toFixed(1)},${PRICE_BOTTOM} Z`;
  const unclear = shape === "unclear";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Illustration of a typical ${shape} price chart`}>
      <line x1={0} x2={W} y1={PRICE_BOTTOM} y2={PRICE_BOTTOM} className="base" />
      <path d={area} className="area" />
      {unclear ? (
        <>
          <path d={path(0, GAP[0])} className="price" />
          <path d={path(GAP[0], GAP[1])} className="price missing" />
          <path d={path(GAP[1], N - 1)} className="price" />
          <text x={(x(GAP[0]) + x(GAP[1])) / 2} y={VOL_BOTTOM - 12} textAnchor="middle" className="gap-label">
            no trade data
          </text>
        </>
      ) : (
        <path d={line} className="price" />
      )}
      {vol.map((v, i) => {
        if (v === 0) return null;
        const h = v * (VOL_BOTTOM - VOL_TOP);
        const isHot = hot.includes(i) || (shape === "pull" && i === deathAt);
        return <rect key={i} x={x(i) - step * 0.32} width={step * 0.64} y={VOL_BOTTOM - h} height={h} rx={1.5} className={isHot ? "vol hot" : "vol"} />;
      })}
      {deathAt !== null ? <line x1={x(deathAt)} x2={x(deathAt)} y1={PRICE_TOP - 8} y2={VOL_BOTTOM} className="death" /> : null}
    </svg>
  );
}
