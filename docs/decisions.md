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
