/* eslint-disable @next/next/no-img-element -- brand files are shown as the exact files people download */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Footer, Header } from "@/components/Chrome";
import { GOOP_PATH } from "@/components/GoopMark";
import { Lockup } from "@/components/Lockup";
import { CopyValue } from "@/components/CopyValue";
import { CardRail } from "@/components/CardRail";

export const metadata: Metadata = {
  title: "Brand kit",
  description: "The Gooplabb logo, colours, type, icons and share cards, with the rules for using them. Free to download.",
};

const KIT = "/brand/gooplabb-brand-kit.zip";
const GUIDE = "/brand/gooplabb-brand-guidelines.pdf";

// The 24 brand icons, read once at build time and drawn inline so they take the text colour.
const ICON_DIR = path.join(process.cwd(), "public", "brand", "icons");
const ICONS = readdirSync(ICON_DIR)
  .filter((f) => f.endsWith(".svg"))
  .sort()
  .map((f) => ({
    name: f.replace(/\.svg$/, "").replace(/-/g, " "),
    file: `/brand/icons/${f}`,
    // Drop any embedded metadata (some tools add provenance data to SVGs); only the drawing is needed here.
    svg: readFileSync(path.join(ICON_DIR, f), "utf8").replace(/<metadata>[\s\S]*?<\/metadata>/g, ""),
  }));

const LOGOS = [
  { id: "horizontal", name: "Horizontal", use: "The main logo. Use it first, almost everywhere.", png: "1600px", wide: true },
  { id: "stacked", name: "Stacked", use: "For square spaces: avatars, stickers, merch.", png: "1600px" },
  { id: "mark", name: "Mark", use: "On its own, once people know the name.", png: "1024px" },
  { id: "wordmark", name: "Wordmark", use: "Rare. Only where the mark already appears nearby.", png: "1600px" },
] as const;

const CORE = [
  { name: "Black", hex: "#000000", note: "The page. Most of what you see." },
  { name: "Ink", hex: "#EDEDED", note: "Text and the logo on black." },
  { name: "Fog", hex: "#A1A1A1", note: "Secondary text." },
  { name: "Ash", hex: "#6B6B6B", note: "Labels and quiet details." },
  { name: "Graphite", hex: "#161616", note: "Cards and raised surfaces." },
  { name: "Paper", hex: "#F6F6F3", note: "The page in light mode." },
];

const SIGNALS = [
  { name: "Death", dark: "#F0806F", light: "#C2402F", means: "A token died: liquidity pulled or sold into the ground." },
  { name: "Caution", dark: "#E8B860", light: "#A8690C", means: "A slow death, or something worth a second look." },
  { name: "Alive", dark: "#6FD39A", light: "#1F8A4C", means: "Still trading. Good news only, never decoration." },
  { name: "Info", dark: "#86AEF7", light: "#2F62C2", means: "Context and launch events on a timeline." },
];

const CARDS = [
  { file: "liquidity-pull", name: "Liquidity pull" },
  { file: "insider-dump", name: "Insider dump" },
  { file: "slow-bleed", name: "Slow bleed" },
  { file: "still-trading", name: "Still trading" },
  { file: "inconclusive", name: "Inconclusive" },
];

const VOICE = [
  ["Liquidity was removed by one wallet.", "The dev rugged everyone."],
  ["Price fell 97% in 6 hours.", "Absolutely nuked to zero lol"],
  ["Not enough data to name a cause.", "Probably a scam."],
  ["That wallet is the developer address listed by CoinGecko.", "The scammer's wallet."],
  ["Run a report", "Investigate now!!"],
];

const TRAITS = [
  ["Evidence over hype", "Every claim traces back to data. When the data can't decide, Gooplabb says inconclusive."],
  ["Calm", "Black, white and lots of room. The data is the loud part, never the design."],
  ["Precise", "Exact numbers, exact times, plain words. Nothing rounded up for drama."],
  ["A little dark", "The goop gives a serious tool a face. It's the only joke the brand tells, so let it be enough."],
];

const MISUSE = ["Don't stretch it", "Don't rotate it", "Don't recolour it", "Don't add effects", "Don't outline it", "Don't add features"];

function MarkSvg({ className, stroke }: { className?: string; stroke?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 1059.2 1000" aria-hidden="true">
      {stroke ? <path className="bk-trace" d={GOOP_PATH} pathLength={1} /> : null}
      <path className="bk-fill" fillRule="evenodd" d={GOOP_PATH} />
    </svg>
  );
}

function Download({ href, children, primary = false }: { href: string; children: React.ReactNode; primary?: boolean }) {
  return (
    <a className={primary ? "bk-btn primary" : "bk-btn"} href={href} download>
      {children}
    </a>
  );
}

export default function BrandPage() {
  return (
    <>
      <Header />
      <main className="bk">
        {/* The mark draws itself once, inside its own construction lines. */}
        <section className="bk-hero" aria-labelledby="bk-title">
          <div className="bk-stage" aria-hidden="true">
            <div className="bk-guides">
              <span className="g-h" />
              <span className="g-v" />
              <span className="g-box" />
              <span className="g-x">x</span>
            </div>
            <MarkSvg className="bk-hero-mark" stroke />
          </div>
          <h1 id="bk-title">The Gooplabb brand</h1>
          <p className="bk-lede">A blob of goop, two holes for eyes, and a lot of black. Everything you need to show Gooplabb properly, free to download.</p>
          <div className="bk-actions">
            <Download href={KIT} primary>
              Download the brand kit
            </Download>
            <a className="bk-btn" href={GUIDE} target="_blank" rel="noopener noreferrer">
              Read the guidelines
            </a>
          </div>
        </section>

        <section className="home-section bk-goop" aria-labelledby="goop">
          <figure className="bk-goop-art">
            <svg viewBox="-460 -60 1980 1120" role="img" aria-label="The Gooplabb mark with its three parts labelled: the drip, the eyes and the body">
              <path className="bk-fill" fillRule="evenodd" d={GOOP_PATH} />
              <g className="bk-callouts">
                <path d="M -300 860 H -120 L 70 680" />
                <circle cx="70" cy="680" r="9" />
                <text x="-440" y="850">The drip</text>
                <text x="-440" y="900" className="sub">liquidity leaving a pool</text>
                <path d="M 1500 150 H 1230 L 905 255" />
                <circle cx="905" cy="255" r="9" />
                <text x="1500" y="140" textAnchor="end">Two holes</text>
                <text x="1500" y="190" textAnchor="end" className="sub">eyes, never pupils</text>
                <path d="M 1500 860 H 1260 L 1010 720" />
                <circle cx="1010" cy="720" r="9" />
                <text x="1500" y="850" textAnchor="end">One solid colour</text>
                <text x="1500" y="900" textAnchor="end" className="sub">always, on anything</text>
              </g>
            </svg>
          </figure>
          <div className="bk-goop-copy">
            <h2 id="goop">Meet the goop</h2>
            <p className="bk-big">
              The mark is a blob of goop with two cut-out eyes. Its drip reaches out and curls back into the body, like liquidity leaving a pool, or a token melting down to nothing.
            </p>
            <p className="muted">
              It is always one solid colour. The eyes are holes, so whatever is behind the mark shows through them. It never gets pupils, a mouth, limbs or a colour of its own.
            </p>
          </div>
        </section>

        <section className="home-section" aria-labelledby="traits">
          <h2 id="traits">What it feels like</h2>
          <ul className="bk-traits">
            {TRAITS.map(([t, d]) => (
              <li key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-section" id="logo" aria-labelledby="logo-h">
          <h2 id="logo-h">Logo</h2>
          <p className="section-lede">Four versions, each in black and white. The files are outlined shapes, so they never depend on a font. Drop the SVGs straight into Figma.</p>
          <div className="bk-logos">
            {LOGOS.map((l) => (
              <figure key={l.id} className={"wide" in l && l.wide ? "bk-logo wide" : "bk-logo"}>
                <div className="bk-logo-art">
                  <img className="on-dark" src={`/brand/logos/gooplabb-${l.id}-white.svg`} alt={`Gooplabb ${l.name.toLowerCase()} logo, white`} />
                  <img className="on-light" src={`/brand/logos/gooplabb-${l.id}-black.svg`} alt={`Gooplabb ${l.name.toLowerCase()} logo, black`} />
                </div>
                <figcaption>
                  <div>
                    <strong>{l.name}</strong>
                    <span>{l.use}</span>
                  </div>
                  <div className="bk-files">
                    <Download href={`/brand/logos/gooplabb-${l.id}-white.svg`}>White SVG</Download>
                    <Download href={`/brand/logos/gooplabb-${l.id}-black.svg`}>Black SVG</Download>
                    <Download href={`/brand/logos/gooplabb-${l.id}-white-${l.png}.png`}>White PNG</Download>
                    <Download href={`/brand/logos/gooplabb-${l.id}-black-${l.png}.png`}>Black PNG</Download>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>

          <div className="bk-rules">
            <div className="bk-space">
              <div className="bk-space-box">
                <Lockup height={72} />
                <i className="x-tl">x</i>
              </div>
              <p>
                <strong>Clear space.</strong> Keep a gap of x on every side, where x is half the height of the mark. Nothing else goes inside it: no text, no edges, no other logos.
              </p>
            </div>
            <dl className="bk-sizes">
              <div>
                <dt>Mark</dt>
                <dd>16 px on screen, 6 mm in print</dd>
              </div>
              <div>
                <dt>Horizontal</dt>
                <dd>96 px wide, 25 mm in print</dd>
              </div>
              <div>
                <dt>Stacked</dt>
                <dd>64 px wide, 18 mm in print</dd>
              </div>
            </dl>
          </div>

          <ul className="bk-misuse" aria-label="Ways not to use the mark">
            {MISUSE.map((m, i) => (
              <li key={m}>
                <div className={`bk-bad b${i}`}>
                  <MarkSvg />
                  {i === 5 ? <span className="smile" /> : null}
                </div>
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-section" id="colour" aria-labelledby="colour-h">
          <h2 id="colour-h">Colour</h2>
          <p className="section-lede">Black and white is the brand. Red, amber, green and blue only ever describe data, so when something is red, it&apos;s because the data says so.</p>
          <div className="bk-core">
            {CORE.map((c, i) => (
              <div key={c.hex} className={i < 2 ? "bk-swatch big" : "bk-swatch"} style={{ background: c.hex, color: ["#000000", "#161616", "#6B6B6B"].includes(c.hex) ? "#EDEDED" : "#000000" }}>
                <strong>{c.name}</strong>
                <CopyValue value={c.hex} />
                <span>{c.note}</span>
              </div>
            ))}
          </div>
          <ul className="bk-signals">
            {SIGNALS.map((s) => (
              <li key={s.name}>
                <span className="dot" style={{ background: s.dark }} />
                <strong>{s.name}</strong>
                <p>{s.means}</p>
                <div className="pair">
                  <span>On dark</span> <CopyValue value={s.dark} />
                  <span>On light</span> <CopyValue value={s.light} />
                </div>
              </li>
            ))}
          </ul>
          <p className="bk-note">
            Tokens for code: <a href="/brand/gooplabb-tokens.css" download>CSS</a> and <a href="/brand/gooplabb-tokens.json" download>JSON</a>.
          </p>
        </section>

        <section className="home-section" id="type" aria-labelledby="type-h">
          <h2 id="type-h">Type</h2>
          <p className="section-lede">Two free typefaces. Sentence case everywhere, no all-caps labels. Big type gets lighter; small type never goes below Regular.</p>
          <div className="bk-type">
            <div className="bk-face">
              <span className="aa">Aa</span>
              <div>
                <strong>Manrope</strong>
                <span>Everything you read. Light 300 for big headlines, Regular 400 for text, SemiBold 600 for names.</span>
              </div>
            </div>
            <div className="bk-face is-mono">
              <span className="aa">$0.</span>
              <div>
                <strong>Geist Mono</strong>
                <span>Numbers, prices, dates and addresses. Regular 400 and Medium 500.</span>
              </div>
            </div>
          </div>
          <ol className="bk-scale">
            <li style={{ fontSize: 64, fontWeight: 300 }}>How did this token die?<span>64</span></li>
            <li style={{ fontSize: 48, fontWeight: 300 }}>Died in the last 24 hours<span>48</span></li>
            <li style={{ fontSize: 34 }}>Price over its life<span>34</span></li>
            <li style={{ fontSize: 20 }}>Nearly all of the pool&apos;s liquidity was removed within 6 hours.<span>20</span></li>
            <li className="num" style={{ fontSize: 26 }}>$0.0021 to $0.00006, 97% below peak<span>26</span></li>
          </ol>
        </section>

        <section className="home-section" id="icons" aria-labelledby="icons-h">
          <h2 id="icons-h">Icons</h2>
          <p className="section-lede">24 line icons on a 24 px grid, 1.75 stroke, round ends. They take the colour of the text around them. Click one to download it.</p>
          <ul className="bk-icons">
            {ICONS.map((ic) => (
              <li key={ic.file}>
                <a href={ic.file} download title={`Download ${ic.name}`}>
                  <span dangerouslySetInnerHTML={{ __html: ic.svg }} />
                  <small>{ic.name}</small>
                </a>
              </li>
            ))}
          </ul>
          <p className="bk-note">
            All of them in one file: <a href="/brand/gooplabb-icons-sprite.svg" download>SVG sprite</a>.
          </p>
        </section>

        <section className="home-section" id="cards" aria-labelledby="cards-h">
          <h2 id="cards-h">Share cards</h2>
          <p className="section-lede">Every report makes one of these on its own, wide for link previews and square for posting. These are samples; real ones carry real numbers and &quot;Data by Coingecko API&quot;.</p>
          <CardRail label="Sample share cards">
            {CARDS.map((c) => (
              <li key={c.file}>
                <img src={`/brand/cards/share-card-${c.file}-1080.png`} alt={`Sample share card: ${c.name}`} loading="lazy" />
              </li>
            ))}
          </CardRail>
        </section>

        <section className="home-section" id="voice" aria-labelledby="voice-h">
          <h2 id="voice-h">How we write</h2>
          <p className="section-lede">Say what the data shows, in plain words. Describe what wallets did, never why. No hype, no slang in the product, no exclamation marks.</p>
          <div className="bk-voice">
            <section className="bk-voice-card" data-kind="do" aria-label="Write this">
              <h3>Write this</h3>
              <ul>
                {VOICE.map(([good]) => (
                  <li key={good}>{good}</li>
                ))}
              </ul>
            </section>
            <section className="bk-voice-card" data-kind="dont" aria-label="Not this">
              <h3>Not this</h3>
              <ul>
                {VOICE.map(([good, bad]) => (
                  <li key={good}>{bad}</li>
                ))}
              </ul>
            </section>
          </div>
          <ul className="bk-musts">
            <li>
              <strong>Credit the data.</strong> Anything that shows CoinGecko data carries &quot;Data by Coingecko API&quot;.
            </li>
            <li>
              <strong>Label samples.</strong> Anything with made-up numbers says Sample or Example.
            </li>
            <li>
              <strong>Never show an API key.</strong> Not in screenshots, videos, posts or code.
            </li>
          </ul>
        </section>

        <section className="bk-end" aria-labelledby="end">
          <MarkSvg className="bk-end-mark" />
          <h2 id="end">Take the goop with you</h2>
          <p>Logos, colours, fonts, icons, social images, share cards, flyers and the full guidelines, in one file.</p>
          <div className="bk-actions">
            <Download href={KIT} primary>
              Download the brand kit
            </Download>
            <a className="bk-btn" href={GUIDE} target="_blank" rel="noopener noreferrer">
              Read the guidelines
            </a>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
