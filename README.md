# Gooplabb

**How did this token die?** Paste a Solana token address. Gooplabb replays the token's life from launch to collapse, finds the moment it died, and names the cause (liquidity pull, insider dump, slow bleed or fade) with the evidence for every claim. When the data can't support a verdict, it says so.

Built for **Long Tail**, the Solana hackathon by CoinGecko API and Superteam (1 to 15 Dec 2026). Track: Analytics, Data & Media.

Data by Coingecko API.

## What is new

All code and design in this repository were made from 1 December 2026 for this hackathon. The Gooplabb name comes from the owner's earlier design work; no code from any earlier Gooplabb project was reused.

## How it works

1. **Collect** (`src/lib/collect.ts`): about 20 bounded calls to CoinGecko's onchain API: token and pools, daily, hourly and 5-minute prices, trades around the collapse with the wallet behind each, liquidity adds and removals, top holders, top traders and holder-count history.
2. **Analyse** (`src/lib/analysis/analyse.ts`): a pure, tested function. It finds the peak and the sharpest fall after it, measures who sold and who pulled liquidity in the hours around it, and applies the rules in [METHODOLOGY.md](METHODOLOGY.md).
3. **Report** (`src/components/ReportView.tsx`): verdict with confidence, an annotated timeline, the evidence table, the wallets involved, what couldn't be seen, and the source of every number.

### CoinGecko endpoints used

| Endpoint | Used for |
|---|---|
| `/onchain/networks/solana/tokens/{token}?include=top_pools` | Token, price, pools |
| `/onchain/networks/solana/tokens/{token}/info` | Holders, mint and freeze authority, developer address |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{day,hour,minute}` | The life timeline and the time of death |
| `/onchain/networks/solana/pools/{pool}/trades/range` | Who sold around the collapse |
| `/onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity pulls (PumpSwap and Meteora DAMM v2) |
| `/onchain/networks/solana/tokens/{token}/top_holders` | Who holds supply now |
| `/onchain/networks/solana/tokens/{token}/top_traders` | Who sold the most over the token's life |
| `/onchain/networks/solana/tokens/{token}/holders_chart` | Holders leaving after the collapse |

The API key is read on the server only. It never reaches the browser.

## Run it locally

Requires Node 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # Windows PowerShell: Copy-Item .env.example .env.local
# put your CoinGecko key in .env.local
npm run dev
```

Open http://localhost:3000. Without a key, the sample reports at `/demo/rug_pull` still work; they use generated data and say so on the page.

| Command | What it does |
|---|---|
| `npm run dev` | Start the app |
| `npm run check` | Lint, typecheck, tests and the secret scan |
| `npm run build` | Production build |
| `npm run verify:api -- <token> ...` | Check what the API returns for real tokens; saves raw responses to `data/fixtures/` |
| `npm run snapshot -- <token> ...` | Save live reports to `data/snapshots/` for the case-file gallery (needs `npm run dev` running) |
| `npm run scan:secrets` | Fail if anything that looks like a key would be committed |

## Honest limits

- Liquidity data covers only PumpSwap and Meteora DAMM v2 pools on Solana. For other pools Gooplabb can't see liquidity pulls and says so.
- Trades are fetched for the hours around the collapse, above $50 each, up to 1,200 trades. Very busy collapses may be partly covered; the report marks this.
- Holder and trader data from CoinGecko is in beta.
- A wallet is an address, not a person. Reports describe what addresses did on-chain, never intent.
- Thresholds in method v0.1 are starting values and will be tuned against real tokens.

## Roadmap

More chains (the chain is already a parameter), a live early-warning mode that compares new tokens with past collapses, shareable Solana Blinks for each report, and wallet histories across many dead tokens.
