# Gooplabb methodology, v1.0

Every report records the method version it was made with. When a rule or threshold changes, the version changes. All thresholds live in `src/lib/analysis/config.ts`.

## Principles

- Every number comes from a fetched response and is shown with its source.
- Observed values (what the API returned) are labelled separately from calculated ones.
- Missing data is listed under "What we couldn't see" and lowers confidence.
- When the evidence doesn't fit a rule, the verdict is **Inconclusive**.
- Wallets are described by what they did on-chain. Gooplabb never claims intent or names people.

## Steps

1. **Peak.** The highest *closing* price, so a single-trade wick doesn't count. One-candle spikes more than 3x the closes on both sides, on no more volume than the candles around them, are ignored and listed under "What we couldn't see" (a stablecoin printing $4.80 for one day in a thin pool is not a peak).
2. **Collapse.** After the peak, the window (6 hours on hourly or 5-minute data, one day on daily data) with the largest fall. The **time of death** is the candle with the largest single fall inside that window, refined to 5-minute candles when available. It is only reported when the fall is 50% or more.
3. **Status.**
   - *Dead*: 99% or more below peak; or 90% or more below peak with recent daily volume at 2% or less of the busiest day, or nothing traded for 7 days.
   - *Dying*: 70% or more below peak.
   - *Alive*: otherwise. No cause of death is named.
   - *Not enough data*: fewer than 6 price candles.
4. **Evidence window.** 6 hours either side of the time of death. Trades over $50 and liquidity events in this window are attributed to wallets.

## Verdicts (checked in this order)

| Verdict | Rule | High confidence when |
|---|---|---|
| Liquidity pull | 50%+ of all liquidity ever added removed in the evidence window, by 1 or 2 wallets, and price fell 60%+ | 80%+ removed, liquidity history complete, hourly data |
| Insider dump | Price fell 50%+ with at least $1,000 sold during the fall (from an hour before the sharpest drop began to an hour after the time of death), and one of these: the top 3 sellers made 50%+ of sell volume; wallets that bought in the first 15 minutes after launch made 50%+ of it; or the developer address (as CoinGecko lists it) sold 10%+ of it and at least $5,000 | Top 3 share 70%+, trades complete, hourly data. Capped at medium without liquidity data. When only the launch-buyer rule matches, never above medium: those wallets are linked by timing alone |
| Slow bleed | 90%+ below peak, no collapse window fell 40% or more, and it took 7+ days to reach -90% | 97%+ below peak and 14+ days to -90% |
| Faded out | 70%+ below peak, recent volume 10% or less of the busiest day, no sharp fall, no concentrated selling or liquidity pull | Never high in v0.1 |
| Inconclusive | Nothing above fits, or a sharp collapse happened but trades and liquidity data were unavailable | n/a |

## Supporting checks (v0.2)

- **Liquidity share when adds weren't recorded.** Launchpad migrations often seed a pool without an "add" event. Then the share removed is estimated against what was in the pool: the removal, what is left now, and any later removals. The report says "estimated", and confidence is capped at medium unless the remover is the developer address listed by CoinGecko.
- **Developer removed liquidity.** Shown as its own evidence line.
- **Look-alike letters.** A ticker or name using Cyrillic or Greek letters that look Latin (for example USDT with a Cyrillic S) is flagged.
- **Thin trading.** If less than $1,000 was sold around a sharp collapse, the report says the move happened on thin trading instead of naming sellers.

## Health check (tokens still trading)

A token that is alive or dying, or too young to judge, gets seven checks. Each is a condition that was present in a documented collapse, measured on this token. A check is marked "Watch" when the condition is present, "Clear" when it isn't, and "No data" when CoinGecko has nothing to measure. Where a documented collapse shows why the condition matters, it's cited with its source. The checks describe the token as it is now. They don't predict what it will do, and they aren't advice.

| Check | Watch when |
|---|---|
| Who holds it | Top 10 wallets hold 50%+ of supply (these can include pools and exchanges) |
| The developer's share | The developer address, as CoinGecko lists it, holds 5%+ |
| What the code allows | Mint or freeze authority is still active |
| How deep the pools are | Liquidity is under 2% of market cap |
| Who is selling now | Three wallets made 50%+ of the last 24 hours' selling, with at least $1,000 sold |
| Liquidity leaving | 25%+ of liquidity removed in the last 7 days (PumpSwap and Meteora DAMM v2 only) |
| Holders coming or going | Holders down 10%+ over 30 days |

## Changes

- v1.0 (7 Dec 2026): health check for tokens that are still trading. Adds one call for the last 24 hours of trades.
- v0.9 (7 Dec 2026): the developer address selling 10% or more of everything sold during the fall (and at least $5,000) is enough for an insider dump on its own. It's direct evidence, and in a crash the developer's sale is often outnumbered by panic selling from hundreds of wallets. When no cause is named, the report now says what it did see: how much was sold, by how many wallets, whether the developer sold, and whether some trades couldn't be fetched.
- v0.8 (7 Dec 2026): who sold is measured over the fall itself, from an hour before the sharpest drop began to an hour after the time of death, instead of 6 hours either side. After a crash, hours of panic selling and bots buried the wallet that caused it. Pools now come from the token's full pool list, not just its top three, so an old pool where a token died is found. Found by the accuracy test: Doraemon's single big seller was lost in a 12-hour window, and DJT's crash pool wasn't in the top three.
- v0.7 (7 Dec 2026): prices come from pools paired with SOL, USDC or USDT when the token has any; a pool paired with another small token can show a fake peak. When a crash window has more trades than the page limit, trades are fetched again counting only those over $1,000, so the list covers the whole window instead of one stretch of it. Found by the accuracy test: DJT's peak was read from a DJT / TrumpBucks pool five months after its real crash, and Ralph's crash window was cut off.
- v0.6 (7 Dec 2026): daily prices are fetched back to the pool's launch (six months per call, up to 2.5 years) instead of one year, so a token that died long ago is judged on its death. Trades in the first 15 minutes after launch are fetched, and a dump counts as an insider dump when those early buyers did most of the collapse selling. Up to 8 pages of collapse trades instead of 4. Found by the accuracy test: LIBRA and Doraemon were read from their afterlife, and Hawk Tuah and WOLF were dumped through hundreds of wallets, which the top-3 rule can't see.
- v0.5 (7 Dec 2026): prices and trades are read for the token itself, whichever side of a pool it's on. Before, Gooplabb always read the pool's first ("base") token, so in a pool listed as SOL / TOKEN it charted SOL's price and counted SOL trades. The 90%-down point is also looked for in daily candles when hourly ones end first, and an insider-dump verdict says so when CoinGecko has no liquidity records for that exchange. Found by the accuracy test: USDC was called an insider dump, and TRUMP's two-year decline was read as a fade.
- v0.4 (6 Dec 2026): tokens only a few hours old are read from 5-minute candles, and a token with fewer than 6 candles at any resolution is reported as "not enough history". Found on the Obituary: a 4-hour-old token down 99.9% was reported "Still alive" because its single daily candle was both its peak and its current price.
- v0.3 (4 Dec 2026): ignore one-candle, low-volume price spikes. Found on a bridged DAI pool that showed a fake $4.81 peak.

- v0.2 (4 Dec 2026): total-loss rule for "dead", estimated liquidity share, developer-removal and look-alike checks, thin-trading wording. Found by testing real tokens (MoonBoy, a fake USDT).
- v0.1 (4 Dec 2026): first rules.

## Known limits

- "All liquidity ever added" comes from the liquidity events fetched. If older events weren't fetched, the share can be overstated, so confidence is capped at medium.
- Trades come from the pools that traded during the evidence window, up to 8 pages of 300 trades over $50. A very busy collapse can have more than that; the report says when trades were cut off.
- Wallets that bought at launch are linked only by timing. Wallets funded from the same source, or tokens handed out without a purchase, aren't visible in CoinGecko's data.
- Price and volume across pools are merged for the daily timeline; hourly detail comes from the main pool.

## The Obituary

Every hour Gooplabb scans the day's busiest Solana pools and the day's biggest
drops (CoinGecko `pools/megafilter`, sorted by 24-hour volume and by 24-hour
price change). A token is listed when it lost 90% or more in 24 hours while
trading at least $20,000 in that time. One entry per token, using its busiest
pool, biggest first, up to 15.

This is a screen, not a verdict. The cause of death comes only from the full
report, which the five biggest entries run automatically. Every row shows the
token's address, and a ticker that appears twice is labelled, because copycats
reuse famous tickers.

Names with hidden direction or zero-width characters (for example a name that
displays as "Warren" but is stored reversed) are cleaned for display and
flagged, in the Obituary and in reports.
