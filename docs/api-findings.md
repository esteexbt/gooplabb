# CoinGecko API findings

## From the docs (checked 4 Dec 2026)

| Question | Answer from docs.coingecko.com | Code impact |
|---|---|---|
| Q1. Liquidity events on Solana? | Yes, for **PumpSwap** and **Meteora DAMM v2** pools only. Other DEXes return 400. Empty pools return 200 with `data: []`. 50 per page, cursor pagination. Analyst plan. | Unsupported pools show as a gap; rug verdict needs this data. |
| Q2. Trades with sender wallet? | Yes. `trades/range` returns `tx_from_address`, up to 300 per page, any 30-day window, cursor pagination. Analyst plan. | Collapse-window sellers come from here. |
| Q3. How far back does OHLCV go? | Analyst plan: from Sept 2021 depending on tracking. Max 6 months per call; page with `before_timestamp`. Empty intervals skipped unless `include_empty_intervals=true`. | Daily history fetched in up to two 6-month pages. |
| Q4. Top traders on dead tokens? | Supported for tokens created after 1 Sept 2023. Up to 50, sortable by total sell USD. Beta. Not for wSOL or stablecoins. | Used for lifetime sellers. |
| Q5. Wallet PnL on Solana? | Not confirmed. Launch list was EVM chains. | Not used in v0.1; `verify:api` tests it. |
| Q6. Rate limits | Not stated on the endpoint pages. | Request budget defaults to 600 calls per hour per server instance. |

Also confirmed: top holders max 40 on Solana; holders chart supports `days=max` (weekly points); token data accepts `include_inactive_source=true`, which matters for dead tokens.

## From the Long Tail Builder Kit (4 Dec 2026)

- Hackathon key = Analyst plan. Base URL `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`. Matches `COINGECKO_PLAN=pro`.
- Submit on Superteam Earn before **15 Dec, 23:59 UTC**.
- Recipes are for learning only; a recipe with a new skin is not eligible. None of the four recipes overlaps with Gooplabb.
- Leaked keys disqualify an entry. Keep the key in `.env.local`; share `.env.example`.
- Credit "Data by Coingecko API" wherever the data appears.

## From real calls

Not run yet. When the key arrives:

```bash
npm run verify:api -- <dead PumpSwap token> <dead Raydium token> <live token>
```

Paste the printed table below with the date. Never paste the key.

| Date | Token | Finding |
|---|---|---|
| | | |
