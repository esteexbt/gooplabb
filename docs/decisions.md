# Decisions

One line each, newest last.

- 2026-12-04: Product is token death reports. Old Gooplabb trader-research code is not reused.
- 2026-12-04: Next.js 16.4.6 (App Router) on Windows natively; pinned versions; no database, no auth.
- 2026-12-04: All CoinGecko calls are server-side with caching, retries and a request budget. Keys are never shared between builders.
- 2026-12-04: Chain is a parameter everywhere; only Solana is enabled.
- 2026-12-04: Verdict engine is a pure function of a Dossier so it can be tested and snapshotted.
- 2026-12-04: Sample reports use generated data and are labelled on the page; they exist so design work doesn't wait for the API key.
- 2026-12-04: Timeline is hand-built SVG (no chart library) so the design can be fully restyled.
- 2026-12-04: Fonts are self-hosted from npm so builds don't depend on Google Fonts.
- 2026-12-04: New calm design (light and dark themes, one green accent). First violet design dropped.
- 2026-12-04: Typeface changed to Manrope (light geometric sans, like Gloam's Aeonik) at ST's request; serif dropped.
- 2026-12-04: Builder Kit confirms Pro base URL and x-cg-pro-api-key header; deadline 15 Dec 23:59 UTC; attribution links to coingecko.com/en/api.
- 2026-12-04: Product name is Gooplabb. A brief rename to Inquest was reverted.
- 2026-12-04: Method v0.2 after testing real tokens: estimated liquidity share, developer-removal and look-alike checks, total-loss status, thin-trading wording.
- 2026-12-04: Report left column gets a sticky compact summary and section links.
- 2026-12-04: Report rebuilt on one full-width structure: summary card, section bar, then full-width sections with tables. Method v0.3 ignores thin one-candle price spikes.
- 2026-12-05: Brand is black and white with the goop mark; red, amber and green appear only in data. Manrope plus Geist Mono for numbers.
- 2026-12-05: Reports are cached (15 minutes, 6 hours for Obituary entries) so repeat visits cost no API calls.
- 2026-12-06: The Obituary lists Solana tokens that fell 90%+ in 24 hours after $20K+ of trading, rebuilt hourly.
- 2026-12-06: Names are cleaned of hidden text-direction characters and flagged; duplicate tickers are flagged.
- 2026-12-06: Method v0.4: tokens only hours old are read from 5-minute candles; under 6 candles means "not enough history".
- 2026-12-06: Method version is kept in the data and METHODOLOGY.md, not shown in the interface.
- 2026-12-06: Every report has a generated share card, a Share on X button and a download; case files renamed "Saved reports".
- 2026-12-07: Footer uses ST's black-and-white hill photos with the logo standing behind the hills.
- 2026-12-07: Header stays on desktop with a search box; on phones it hides while scrolling down. On the homepage the hero search travels into it.
- 2026-12-07: Code cleanup: shared parsers and address check, one sample list, old handoff doc and exploration scripts removed.
- 2026-12-07: On reports the header also hides while scrolling down, since the section bar is already at the top. Section links land each heading just below the bar.
- 2026-12-07: The dagger mark next to the time-of-death line is gone; the red line alone marks it.
- 2026-12-07: Method v0.5: prices and trades are read for the token itself, not the pool's base token (USDC was being charted as SOL). The 90%-down point falls back to daily candles. Found by the accuracy test.
- 2026-12-07: The accuracy test keeps each full report in data/accuracy/reports and reruns cases when the method version changes.
- 2026-12-07: Method v0.6: daily history back to launch, launch-buyer share as a second insider-dump rule (capped at medium), 8 trade pages.
- 2026-12-07: Method v0.7: price from SOL/USDC/USDT pools first; busy crash windows refetched with trades over $1,000 only.
- 2026-12-07: Method v0.8: seller shares measured over the fall (±1 h), full pool list fetched.
- 2026-12-07: Method v0.9: developer address selling 10%+ of the fall is an insider dump; inconclusive reports say what was seen.
- 2026-12-07: Method v1.0: health check (7 checks with sourced precedents) for alive, dying and very young tokens. Gooplabb now covers dead, dying and live tokens.
- 2026-12-07: Agent API: GET /api/v1/token/{address} (schema gooplabb.token.v1), docs at /agents, 20 requests per 10 minutes per caller on both JSON endpoints; local calls exempt.
