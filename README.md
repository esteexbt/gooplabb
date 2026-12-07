# Gooplabb

**Every token leaves a trail. Follow it.**

Paste a Solana token address. If the token is dead, Gooplabb finds when it died and names the cause, with the on-chain evidence behind every claim. If it is still trading, Gooplabb runs a health check against the conditions found in tokens that collapsed. Trading agents get the same answer as JSON from one API call.

**Live:** [gooplabb.com](https://www.gooplabb.com) · **For agents:** [gooplabb.com/agents](https://www.gooplabb.com/agents) · **Method:** [gooplabb.com/method](https://www.gooplabb.com/method)

Built for **Long Tail**, the Solana hackathon by CoinGecko API and Superteam (1 to 15 Dec 2026). Track: Analytics, Data & Media.

Data by Coingecko API.

## What it does

| You paste | You get |
|---|---|
| A dead token | When it died, the cause (liquidity pull, insider dump, slow bleed or fade), a confidence level, an annotated timeline, the wallets involved and what the data couldn't show |
| A live or dying token | Seven checks, each marked Watch, Clear or No data. Each Watch is paired with a documented collapse where the same condition appeared |
| Either, from a bot | `GET /api/v1/token/{address}` returns state, verdict, health checks, evidence and gaps as JSON |

When the evidence doesn't fit a rule, Gooplabb says "inconclusive" instead of guessing. It describes what addresses did on-chain, never intent. Not financial advice.

## How accurate is it

We ran Gooplabb on 10 Solana tokens whose fate is documented in public reporting (LIBRA, Hawk Tuah, Wolf of Wall Street, Doraemon, Holly The Squirrel, Official Trump, DJT, Ralph Wiggum, plus USDC and cbBTC as live controls).

**4 correct, 0 wrong, 6 inconclusive.** Every time it named a cause, the cause matched the reporting. The six it declined are cases where the CoinGecko data can't prove the cause: insiders selling from fresh wallets, liquidity pulled from pool types without liquidity events, or collapses too busy to page through.

The rules are the same for every token. The test tokens are an answer key, not something the rules were tuned to. Full table with sources: [data/accuracy/RESULTS.md](data/accuracy/RESULTS.md). Run it yourself with `npm run accuracy`.

## The health check

| Check | Marked Watch when | Seen before in |
|---|---|---|
| Who holds it | Top 10 wallets hold 50% or more | Hawk Tuah |
| The developer's share | Developer address holds 5% or more | DJT |
| What the code allows | Mint or freeze authority is active | |
| How deep the pools are | Liquidity under 2% of market cap | Doraemon |
| Who is selling now | Three wallets made 50%+ of the last day's selling | Ralph Wiggum |
| Liquidity leaving | 25%+ of liquidity pulled in 7 days | LIBRA |
| Holders coming or going | Holders down 10%+ in 30 days | |

## For trading agents

```bash
curl https://www.gooplabb.com/api/v1/token/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
```

Returns schema `gooplabb.token.v1`: `state` (dead, dying, alive or too_new), `verdict`, `health`, `evidence`, `gaps`, `method` and `report_url`. Public, no key needed, CORS open, 20 requests per 10 minutes per IP. Field guide at [gooplabb.com/agents](https://www.gooplabb.com/agents).

## How it works

1. **Collect** (`src/lib/collect.ts`): bounded calls to CoinGecko's onchain API. Prices are read from pools paired with SOL, USDC or USDT, measured in the token's own terms.
2. **Analyse** (`src/lib/analysis/analyse.ts`, `health.ts`): pure, tested functions. They find the peak and the sharpest fall, measure who sold and who pulled liquidity in the hours around it, and apply the written rules in [METHODOLOGY.md](METHODOLOGY.md). Live tokens go through the seven health checks.
3. **Report** (`src/components/ReportView.tsx`, `src/lib/agentView.ts`): the page for people, the JSON for agents. Both show the source of every number.

### CoinGecko endpoints used

| Endpoint | Used for |
|---|---|
| `/onchain/networks/solana/tokens/{token}?include=top_pools` | Token, price, market cap |
| `/onchain/networks/solana/tokens/{token}/pools` | Every pool, so price comes from a real SOL, USDC or USDT pair |
| `/onchain/networks/solana/tokens/{token}/info` | Holders, mint and freeze authority, developer address |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{day,hour,minute}` | The life timeline back to launch, and the time of death |
| `/onchain/networks/solana/pools/{pool}/trades/range` | Who sold in the fall, who bought at launch, who is selling now |
| `/onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity added and pulled (PumpSwap and Meteora DAMM v2) |
| `/onchain/networks/solana/tokens/{token}/top_holders` | Who holds supply now |
| `/onchain/networks/solana/tokens/{token}/top_traders` | Who sold the most over the token's life |
| `/onchain/networks/solana/tokens/{token}/holders_chart` | Holders arriving or leaving |

The API key is read on the server only and never reaches the browser.

## What is new

All code and design in this repository were made from 1 December 2026 for this hackathon. The Gooplabb name comes from the owner's earlier design work; no code from any earlier Gooplabb project was reused.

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
| `npm run accuracy` | Run Gooplabb on tokens with a documented fate and score it (needs `npm run dev`) |
| `npm run snapshot -- <token> ...` | Save live reports to `data/snapshots/` for the Saved reports section (needs `npm run dev`) |
| `npm run scan:secrets` | Fail if anything that looks like a key would be committed |

## Honest limits

- Liquidity events exist only for PumpSwap and Meteora DAMM v2 pools. Elsewhere Gooplabb can't see liquidity pulls and says so.
- Trades are fetched for the hours around the collapse, up to 2,400 per report. Very busy collapses may be partly covered; the report marks this.
- Insiders who sell from fresh wallets look like ordinary sellers. Gooplabb then answers "inconclusive".
- Holder and trader data from CoinGecko is in beta.
- A wallet is an address, not a person.

## Roadmap

An MCP server so agents can call Gooplabb as a tool, more chains (the chain is already a parameter), wallet histories across many dead tokens, and alerts when a token you hold starts showing Watch flags.
