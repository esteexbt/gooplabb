<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/banner-dark.png">
  <img alt="Gooplabb. Every token leaves a trail. Follow it. Below, the real price history of Holly The Squirrel (HNUT), marked where it died on 30 Dec 2025 in an insider dump." src="assets/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://www.gooplabb.com"><b>Open Gooplabb</b></a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://www.gooplabb.com/agents">API for agents</a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://www.gooplabb.com/method">How it decides</a>
</p>

<p align="center">
  Built for <b>Long Tail</b>, the Solana hackathon by CoinGecko API and Superteam (1 to 15 Dec 2026).<br>
  Track: Analytics, Data & Media. Data by Coingecko API.
</p>

<br>

Paste a Solana token address. If the token is dead, Gooplabb finds when it died and names the cause, with the on-chain evidence behind every claim. If it is still trading, Gooplabb checks it for the conditions found in tokens that collapsed. Trading agents get the same answer as JSON from one API call.

When the evidence doesn't fit a rule, Gooplabb says "inconclusive" instead of guessing. It describes what addresses did on-chain, never intent. Not financial advice.

**[Watch the demo (1 min 51 s)](https://youtu.be/_j8pH9f525Y)** · **[Open Gooplabb](https://www.gooplabb.com)**

<br>

## If it's dead: how it died

<img alt="Gooplabb report for Holly The Squirrel: insider dump, medium confidence. Three wallets sold 86% of everything sold in the 8 hours of the fall, and price fell over 99%." src="assets/readme/report.png">

The cause is one of four: **liquidity pull**, **insider dump**, **slow bleed** or **fade**. Each report shows the time of death, a confidence level, the price over the token's whole life, the wallets that sold, and what the data couldn't show.

<br>

## If it's still trading: a health check

<img alt="Example health check: seven conditions, each marked Watch, Clear or No data, with the documented collapse where each Watch condition appeared." src="assets/readme/health.png">

<details>
<summary><b>The seven rules, and where each was seen before</b></summary>
<br>

| Check | Marked Watch when | Seen before in |
|---|---|---|
| Who holds it | Top 10 wallets hold 50% or more | Hawk Tuah |
| The developer's share | Developer address holds 5% or more | DJT |
| What the code allows | Mint or freeze authority is active | |
| How deep the pools are | Liquidity under 2% of market cap | Doraemon |
| Who is selling now | Three wallets made 50%+ of the last day's selling | Ralph Wiggum |
| Liquidity leaving | 25%+ of liquidity pulled in 7 days | LIBRA |
| Holders coming or going | Holders down 10%+ in 30 days | |

</details>

<br>

## For trading agents

<img alt="The agent API: GET /api/v1/token/{address} returns state, health checks and the data source as JSON." src="assets/readme/api.png">

```bash
curl https://www.gooplabb.com/api/v1/token/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
```

Returns schema `gooplabb.token.v1`: `state` (dead, dying, alive or too_new), `verdict`, `health`, `evidence`, `gaps`, `method` and `report_url`. Public, no key, CORS open, 20 requests per 10 minutes per IP. Field guide at [gooplabb.com/agents](https://www.gooplabb.com/agents).

<br>

## How accurate is it

<img alt="Accuracy test: 4 correct, 0 wrong, 6 inconclusive, on 10 Solana tokens with a documented fate." src="assets/readme/accuracy.png">

The test set: LIBRA, Hawk Tuah, Wolf of Wall Street, Doraemon, Holly The Squirrel, Official Trump, DJT and Ralph Wiggum, plus USDC and cbBTC as live controls. Every time Gooplabb named a cause, it matched the public reporting. The six it declined are cases the data can't prove: insiders selling from fresh wallets, liquidity pulled from pools without liquidity events, or collapses too busy to page through.

The rules are the same for every token. The test tokens are an answer key, not something the rules were tuned to. Full table with sources in [data/accuracy/RESULTS.md](data/accuracy/RESULTS.md). Run it yourself with `npm run accuracy`.

<br>

## How it works

1. **Collect** (`src/lib/collect.ts`): bounded calls to CoinGecko's onchain API. Prices come from pools paired with SOL, USDC or USDT, measured in the token's own terms.
2. **Analyse** (`src/lib/analysis/analyse.ts`, `health.ts`): pure, tested functions. They find the peak and the sharpest fall, measure who sold and who pulled liquidity around it, and apply the written rules in [METHODOLOGY.md](METHODOLOGY.md). Live tokens go through the seven health checks.
3. **Report** (`src/components/ReportView.tsx`, `src/lib/agentView.ts`): the page for people and the JSON for agents. Both show the source of every number.

## How Coingecko API is used

Every number in a report comes from the Coingecko API's onchain endpoints, with the Solana network ID `solana`. Gooplabb uses them to build each token's full price life from launch, find the time of death, see which wallets sold and who pulled liquidity, and run the health check on live tokens. The key is read on the server only and never reaches the browser. Every page that shows this data credits it with a link to Coingecko.

<details>
<summary><b>The ten endpoints, and what each is used for</b></summary>
<br>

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
| `/onchain/wallets/{address}/balances?networks=solana` | The wallet check: every token a wallet holds, largest value first |

</details>

<br>

## How Solana is used

Gooplabb is built for Solana tokens. You paste a Solana token (SPL mint) address, and everything after that is read from Solana onchain data:

- **Pools:** the token's pools on Solana DEXes, so price is measured against a real SOL, USDC or USDT pair.
- **Trades:** swaps signed by Solana wallet addresses, used to show who sold in the fall, who bought at launch and who is selling now.
- **Liquidity:** liquidity added and pulled in PumpSwap and Meteora DAMM v2 pools.
- **Holders:** who holds supply now, and holders arriving or leaving over time.
- **The token's own settings:** whether its mint or freeze authority is still active, and how much the developer address holds.

- **Your wallet:** connect a Solana wallet (Phantom, Solflare, Backpack) or paste any wallet address, and Gooplabb reads the wallet's Solana token balances, then checks every token in it: which already died and how, and which live ones show Watch flags. Read-only: the wallet is never asked to sign anything.

The agent API gives Solana trading agents the same answer as JSON, so a bot can check a token before it trades it.

<details>
<summary><b>Run it locally</b></summary>
<br>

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
| `npm run snapshot -- <token> ...` | Save live reports to `data/snapshots/` for example reports (needs `npm run dev`) |
| `npm run scan:secrets` | Fail if anything that looks like a key would be committed |

</details>

<br>

## Honest limits

- Liquidity events exist only for PumpSwap and Meteora DAMM v2 pools. Elsewhere Gooplabb can't see liquidity pulls and says so.
- Trades are fetched for the hours around the collapse, up to 2,400 per report. Very busy collapses may be partly covered; the report marks this.
- Insiders who sell from fresh wallets look like ordinary sellers. Gooplabb then answers "inconclusive".
- Holder and trader data from CoinGecko is in beta.
- A wallet is an address, not a person.

## What is new

All code and design in this repository were made from 1 December 2026 for this hackathon. The Gooplabb name comes from the owner's earlier design work; no code from any earlier Gooplabb project was reused.

## Roadmap

An MCP server so agents can call Gooplabb as a tool, more chains (the chain is already a parameter), wallet histories across many dead tokens, and alerts when a token you hold starts showing Watch flags.

<br>

<p align="center">
  <sub>Design by Estee. Data by Coingecko API.</sub>
</p>
