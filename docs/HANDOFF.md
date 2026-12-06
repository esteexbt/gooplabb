# Gooplabb: developer handoff

*Written 2 December 2026. Hackathon: Long Tail (CoinGecko API x Superteam Earn). Build window 1–15 Dec 2026, results 22 Dec.*

You are taking over engineering for this project as co-builder. ST (@esteexbt) owns product direction, brand, UI/UX design, motion and the demo. You own the code, the data pipeline and the technical correctness. This document is everything you need to start building without a call. Where something is unverified it is marked **[VERIFY]**. Do not treat those as facts.

> **Status, 4 Dec 2026:** the codebase described here exists. Read `README.md` for how to run it and `docs/api-findings.md` for what the CoinGecko docs confirm. Updates since this doc was first written:
> - **API keys are personal.** The hackathon terms say a key is only for your own project and must not be shared. Each co-builder claims their own key with the access form (deadline 12 Dec). Never pass a key over chat.
> - **Chain is a parameter everywhere** (`src/lib/chains.ts`). Solana is the only enabled chain for the hackathon; more chains later is a config change.
> - **Liquidity events cover only PumpSwap and Meteora DAMM v2 pools on Solana.** Other pools return 400. The engine treats that as a visible gap, not an error.
> - **Historical trades exist** (`/pools/{pool}/trades/range`, 30-day window, with sender wallet). That is what makes the insider-dump verdict possible for long-dead tokens.

---

## 1. One-paragraph pitch

Almost every entry in this hackathon answers "should I buy this token?". **Gooplabb answers "how did this token die?"** The user pastes any Solana token address. Gooplabb replays the token's whole life as a visual timeline (birth, peak, death), identifies the moment liquidity or holder confidence collapsed, names the wallets involved where the data supports it, and writes an evidence-backed cause-of-death report. Every claim shows its evidence and its data source. When the data cannot support a verdict, the report says **Inconclusive** instead of guessing. Each report is shareable as a Solana Blink / share card on X.

**Name:** The product is branded **Gooplabb**. The token death report is its core feature, not a separate product name. The old Gooplabb concept (a trader-research / username-tracking platform) is **not** what we are building. Do not build trader discovery, username tracking, watchlists, copy trading or a leaderboard in this window.

---

## 2. Hackathon facts and hard rules

Facts below come from the official page and listings as of 2 Dec. Re-check the official Superteam Earn listing before submitting. **[VERIFY exact deadline time and judging criteria on the listing.]**

- Organisers: CoinGecko API and Superteam. Prize pool $100K+ ($25K USDC plus one-year CoinGecko API plans). Four tracks, five winners each: Analytics, Data & Media; AI Agents; Consumer Apps; Trading & Financial Markets.
- **Our track: Analytics, Data & Media.** Confirm on the listing whether one project can enter more than one track. Default is one.
- Build window 1–15 Dec. Results 22 Dec.
- **Only new work counts.** Work must start 1 Dec or later. If extending an existing project, the README must state exactly what is new. We avoid the issue by starting a **brand-new repo**. Do not copy code from the old `esteexbt/gooplabb` repository.
- A recipe or starter kit with a new skin is not eligible for prizes. We must show original design and thinking.
- Every screen that displays CoinGecko data must show the attribution **"Data by Coingecko API"**. **[VERIFY exact wording and placement requirements.]**
- **Leaking an API key disqualifies us.** The key lives only in server-side environment variables. Never in client code, never in git history, never in screenshots, never in the demo video.
- Free CoinGecko API key with Analyst plan access: free until 31 Dec. Access form deadline **12 Dec**; the key arrives by email. ST is submitting the form. Until the key arrives, develop against recorded sample responses (see section 7).
- Must be a working product that uses Solana. A static mockup is not enough.

---

## 3. Who does what

| Person | Owns |
|---|---|
| **ST** | Product decisions, brand and visual identity, UI/UX design (Figma), all copywriting, demo video and launch posts, X promotion, final submission form |
| **Developer (you)** | Repo, architecture, CoinGecko integration, scoring engine, API routes, front-end implementation, Blinks, deployment, tests, README |

Working agreements:
- ST is the only person who pushes to the main GitHub repo under `esteexbt`, unless ST adds you as a collaborator. Agree on branch flow on day one (suggested: you work on feature branches, open pull requests, ST merges).
- ST does not want AI tools listed as author or co-author on commits. Commits must carry human authors only.
- Decide on one daily sync (15 minutes). Post blockers early; this is a 14-day sprint with no slack.

---

## 4. Product scope

### 4.1 Must ship (MVP, in priority order)

1. **Search/paste a Solana token address** (also accept a token symbol search if CoinGecko search makes it cheap). Validate the address and fail gracefully.
2. **Token report page** for that token with:
   - **Header:** token name, symbol, address, status chip (Alive / Dying / Dead / Insufficient data), and the attribution line.
   - **Life timeline (hero visual):** price and volume over the token's lifespan, with annotated events: pool creation, liquidity added, peak, large sells, liquidity removals, the "moment of death".
   - **Cause-of-death verdict:** one of the classes in section 6, with a confidence level and a plain-language explanation.
   - **Evidence panel:** each signal that contributed, with value, threshold and source. Every number is traceable to an API response.
   - **Key wallets:** wallets tied to the biggest liquidity removals and sells, where the API returns sender or holder addresses. Link to a Solana explorer.
   - **Data provenance box:** endpoints used, fetched-at time, history coverage ("data available from X to Y"), and gaps.
3. **Honest failure states:** token too new, no liquidity events returned, history too short, API rate limited or down, unsupported token. Each has designed copy. Never fabricate or interpolate data silently.
4. **Share:** a shareable report URL plus an auto-generated share image (OG card) of the verdict and mini timeline.
5. **Gallery of curated reports:** 10–20 pre-analysed dead tokens as static snapshots (each labelled "snapshot taken <date>") so the demo and the landing page work even if the API is slow or rate-limited during judging.

### 4.2 Should ship (Solana-native, strong for judges)

6. **Solana Blink / Action:** pasting a report URL on X unfurls into an interactive card ("Cause of death: Rug pull. View full report"). Confirm the current Solana Actions spec and X rendering requirements. **[VERIFY]** At minimum: a valid `actions.json`, a GET action endpoint returning metadata with CORS headers, and a dynamic image.
7. **Live watch mode (pre-mortem):** analyse a *live* token and show which early-life patterns match tokens in the gallery. Label clearly as "pattern match, not a prediction".

### 4.3 Stretch (only if everything above is done and polished)

- Compare two tokens' death timelines side by side.
- Wallet repeat-offender view: wallets that show up in the liquidity removals of multiple dead tokens in the gallery. Only if the wallet/sender data genuinely supports it; apply the identity rules in section 9.
- Daily "Dead token of the day" generated from CoinGecko's newest dead pools.

### 4.4 Explicitly out of scope

Trader discovery or rankings, username tracking, watchlists and alerts, user accounts and authentication, copy trading, trade execution, any paid third-party data, buy/sell recommendations. No accounts means no database is strictly required; see section 5.

---

## 5. Suggested architecture

You may change this. Optimise for **reliable demo and small surface area**.

- **Framework:** Next.js (App Router) with TypeScript. Deploy on Vercel.
- **All CoinGecko calls go through server-side route handlers.** Browser never sees the key.
- **Caching:** cache every upstream response server-side (Vercel KV/Upstash, or an in-memory + file snapshot approach) keyed by endpoint+params with sensible TTLs (history responses can be cached for hours). Keep a **request budget** counter and fail gracefully before hitting rate limits. **[VERIFY the rate limit on the hackathon key.]**
- **Snapshots:** the curated gallery is stored as JSON files in the repo (`/data/snapshots/<token>.json`) containing the raw API responses used plus the computed report and a `fetchedAt` timestamp. The UI must label them as snapshots.
- **Scoring engine:** a pure, well-tested TypeScript module: `analyse(rawData) -> Report`. No network calls inside it. This is the heart of the project and must be unit-tested with fixtures from real tokens.
- **Charts:** a charting library suited to annotated time series (e.g. visx, D3 or lightweight-charts). The timeline is the hero visual, so ST will want fine control over styling; prefer a library that allows full custom rendering.
- **Share images:** `@vercel/og` (or equivalent) to render report cards.
- **Database:** none required for MVP. If you add one, keep it optional and never claim persistence when running on a fallback.
- **Secrets:** `.env.local` is git-ignored from the first commit. Provide `.env.example` with placeholder names only (for example `COINGECKO_API_KEY=`). Never print the key in logs.

---

## 6. Data sources and endpoint map

Primary source: **CoinGecko API, Onchain (DEX) endpoints** on Solana, Analyst plan access. Full docs: https://docs.coingecko.com/reference. Changelog (new endpoints and fields): https://docs.coingecko.com/changelog.

Pages known to exist (from the docs) and what we want from them:

| Need | Docs page to read first | What we hope to get |
|---|---|---|
| Top traders for a token | `reference/top-token-traders-token-address` (path pattern: `/api/v3/onchain/networks/{network}/tokens/{tokenAddress}/top_traders`) | Wallets ranked by realised/unrealised PnL, buy/sell volume (up to 50 per call). Solana is supported in the examples. |
| Top holders | `reference/top-token-holders-token-address` | Holder addresses, balances, concentration at the time of the call |
| Wallet PnL / trades | `reference/wallet-pnl`, `reference/wallet-trades` | Per-wallet realised and unrealised PnL and trades. **[VERIFY Solana support; launch coverage listed mainly EVM chains.]** |
| Pool trades | `reference/onchain-trades-overview` | Recent trades per pool, sender address and block number where available. **[VERIFY Solana includes sender.]** |
| Liquidity events | Changelog entry for liquidity events (adds and removes with USD values). **[VERIFY exact path and Solana coverage.]** | The key signal for rug detection |
| Pool/token OHLCV and metadata | Onchain pools and OHLCV endpoints | Price/volume history for the timeline, pool creation time |

Base URL and auth: Analyst-plan keys normally use the Pro base URL and a Pro key header. **[VERIFY from the key email and docs: base URL and header name.]** Keep them in config, not hard-coded across files.

Everything not on this list needs a justification before you add it. Do not add paid or un-approved third-party data providers. A public Solana RPC may be used for extra on-chain detail (for example a token's creation transaction) as a stretch, with a bounded request budget.

### 6.1 Day-1 verification checklist (blocks all design decisions)

When the key arrives (or sooner, with the free demo key if it works), run these against Solana and record the raw responses in `/docs/api-findings.md` plus fixtures in `/data/fixtures/`:

1. Does the liquidity-events endpoint return data for Solana pools? How many events per call, how far back?
2. Do pool trades on Solana include the sender wallet? Maximum history depth?
3. How far back does OHLCV go for a token that died weeks or months ago? Does CoinGecko still retain data for fully dead pools?
4. Does top_traders return useful data for a dead token, or only for active ones?
5. Does the wallet PnL/trades endpoint support Solana addresses?
6. Rate limits, response times, and any per-endpoint credit costs.

**Report the outcome to ST within the first day.** If liquidity events are not available on Solana, the verdict engine must lean on OHLCV drawdown, volume collapse, holder concentration and top-trader sell pressure instead, and we tell ST immediately because the pitch and some features change. Fallback ideas ST has in mind: memecoins paired against tokenised stocks (CoinGecko has a filter for pools quoted in tokenised stocks), or a narrow wallet research page, but only if wallet endpoints support Solana.

---

## 7. Verdict engine: methodology

Principle: **evidence over hype**. Every output is a deterministic function of fetched data, versioned, explainable, and withheld when insufficient.

Create `METHODOLOGY.md` in the repo describing the version of the rules used, and show the version string (`method v0.1`) on every report. All thresholds below are **starting guesses** to be tuned against real tokens in the gallery; keep them in a single config file.

### 7.1 Signals (each computed from data, each with a source and a coverage flag)

- **Peak and drawdown:** peak price/market cap, current vs peak, time from peak to -90%.
- **Liquidity trajectory:** peak liquidity (USD), liquidity now, largest single removal, share of peak liquidity removed in the top 1, 3 and 24 hours around the collapse.
- **Removal concentration:** how many distinct wallets removed liquidity; whether one wallet removed most of it.
- **Holder concentration:** share of supply held by top 1, 5, 10 holders (excluding known pool/program accounts if identifiable).
- **Sell pressure:** share of sell volume in the collapse window attributable to top holders or top traders; presence of very large single sells.
- **Volume collapse:** volume decline after peak, days with near-zero volume.
- **Age at death:** time between pool creation and collapse.

### 7.2 Verdict classes

| Class | Rough definition (tunable) |
|---|---|
| **Rug pull (liquidity pull)** | A large share of peak liquidity removed in a short window by few wallets, followed by price collapse |
| **Insider dump** | Liquidity mostly intact, but top holders/traders account for a dominant share of sell volume during the collapse |
| **Slow bleed** | Gradual drawdown over a long period, steady declining volume, no single dominant event |
| **Organic fade** | Interest and volume fade with no concentrated removal or dominant sellers |
| **Alive / Dying** | Not enough decline yet; label with the current drawdown |
| **Inconclusive** | Required signals missing, history too short, or signals conflict |

Each report shows: class, **confidence (High / Medium / Low)**, the top 3 contributing signals, and "what we could not see" (missing data). Confidence is derived from data coverage and signal strength, never from vibes. Never call a named wallet a "scammer"; say what the wallet did on-chain ("removed 71% of peak liquidity in 4 minutes") and let the reader draw conclusions.

### 7.3 Tests

- Unit tests for each signal against fixtures from at least 8 real tokens: 2 clear rugs, 2 insider dumps, 2 slow bleeds, 1 organic fade, 1 still-alive token.
- A test that the engine returns **Inconclusive** when liquidity events are missing and no fallback signals qualify.
- A test that no output value is produced without a source tag.

---

## 8. Design and brand

The product name is **Gooplabb**. On 4 Dec 2026 the first visual direction (dark violet, heavy expanded type, ghost mascot, "goop" loader) was dropped, and none of the UI ideas from the earlier Gooplabb trader-research summary apply.

Current direction, set by ST: calm, clean, simple and modern, so research feels comfortable.
- One light geometric sans for everything (Manrope, in the spirit of Gloam's Aeonik), Geist Mono only for addresses. Big headlines at weight 300 with tight letter-spacing.
- Generous space, soft rounded surfaces, hairline dividers, one calm accent (deep green in light mode, sage in dark).
- Follows the system theme, with a light/dark toggle in the header.
- Death is marked quietly: a muted red line and the genealogy dagger (†). "Born" and "Died" dates sit under the token name.
- All tokens live in `src/app/globals.css`. Change the look from there.
- Always show "Data by Coingecko API" where data appears, linked to https://www.coingecko.com/en/api (component `Attribution`), including share cards. See https://brand.coingecko.com/resources/attribution-guide.

## 9. Data integrity rules (non-negotiable)

These come from the original Gooplabb principles and are what make this product credible:

1. **Never invent** prices, balances, transactions, wallet roles or causes. If missing, label it missing.
2. **Provenance on everything:** every figure carries source endpoint and fetch time; the report shows data coverage and gaps.
3. **Facts vs estimates vs interpretation** are visually distinct in the UI (for example solid vs hatched, or labelled "Observed / Estimated / Interpretation").
4. **Honest uncertainty:** low confidence and Inconclusive are valid, even desirable, outcomes.
5. **Identity integrity:** a wallet address is just an address. Do not link wallets to people, usernames or other wallets unless the data directly shows it (for example, a funding transaction that you can cite).
6. **No stale data presented as live.** Snapshots are labelled with their date.
7. **No claims about intent or crime.** Describe on-chain behaviour only.
8. **Never claim a data feature exists when the endpoint returned nothing.**

---

## 10. Build plan (14 days, working backwards from 15 Dec)

Adjust as soon as the Day-1 verification results are in.

| Days | Goal | Output |
|---|---|---|
| **2–3 Dec** | Repo, tooling, API access, verification checklist | Fresh repo, `/docs/api-findings.md`, fixtures, decision on final verdict signals. Message to ST with results. |
| **4–6 Dec** | Data layer and scoring engine | Server routes, caching, `analyse()` with tests on 8+ fixtures, METHODOLOGY v0.1 |
| **7–9 Dec** | Report page and timeline | Functional report UI with real data, honest failure states, evidence panel. Design in Figma from ST in parallel. |
| **10–11 Dec** | Gallery, share, Blinks | 10–20 snapshots, OG share cards, Blink endpoints, landing page |
| **12 Dec** | CoinGecko access form deadline | Confirm ST submitted. Production deploy of a stable version. |
| **12–13 Dec** | Polish and QA | Mobile pass, a11y pass, loading/empty/error states, performance, tune thresholds on gallery |
| **14 Dec** | Docs and demo | README, METHODOLOGY, screenshots, demo video (ST leads), launch thread draft |
| **15 Dec** | Submission day | Feature freeze by midday. Final checks, key-leak scan, submit well before the cutoff |

Rule: **feature freeze is 24 hours before the deadline** except for bug fixes.

---

## 11. Repository and process rules

- Fresh repo (suggested name: `gooplabb`). First commit date must be on or after 1 Dec.
- Commit often with clear messages. This history is evidence that the work is new.
- Never commit secrets. Add a pre-commit or CI secret scan, and run a final scan of the full git history before submission.
- Keep dependencies minimal and pinned. No paid APIs, no unapproved third-party data.
- Do not apply anything to production databases or deploy paid infrastructure without ST's approval.
- Tests must pass before merging to main: unit tests, typecheck, lint, and a production build.
- Document decisions in `/docs/decisions.md` (one line each) so ST can follow without reading code.

---

## 12. README and submission checklist

The README must include:

- What Gooplabb is and the problem it solves
- **A clear "What is new" section:** all code is new and written from 1 Dec 2026; the Gooplabb name comes from ST's earlier design work, and nothing from the earlier Gooplabb codebase was reused
- Architecture overview and how CoinGecko endpoints are used (list them, and why)
- Methodology summary linking to `METHODOLOGY.md`
- Honest limitations: what the data cannot show, known unsupported cases
- How to run locally (env var names only, never values)
- Attribution line: Data by Coingecko API
- Screenshots and the live demo link

Before submitting:
- [ ] Live deployed URL works on desktop and mobile
- [ ] Attribution visible on every data screen, including share cards
- [ ] No API keys in client bundle, repo or git history
- [ ] Gallery loads even if CoinGecko is down (snapshots)
- [ ] README complete, with the "What is new" section
- [ ] Demo video recorded (ST) with no secrets visible
- [ ] Blink tested on X
- [ ] Submitted on Superteam Earn before the deadline with the correct track
- [ ] Confirm on the listing whether anything extra is required (repo link, video, social post)

---

## 13. Open questions to settle in the first two days

1. Do liquidity events, trade senders and long history work for Solana? (section 6.1)
2. Branch and merge flow, and whether you get collaborator access to the repo.
3. Final logo and brand assets from ST, and the Figma handoff method.
4. Which tokens go in the gallery (ST picks the story-worthy ones; you confirm data coverage for each).
5. Whether to enter one track or more, per the listing.
6. Exact rate limits and caching budget on the hackathon key.

---

## 14. Legacy context

An earlier, unrelated project called Gooplabb (trader research) stalled on API access. Only its data-integrity principles carry over (section 9). Nothing from its code or its interface applies here.
