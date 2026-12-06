# Gooplabb methodology, v0.4

Every report shows the method version it was made with. When a rule or threshold changes, the version changes. All thresholds live in `src/lib/analysis/config.ts`.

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
| Insider dump | Top 3 sellers made 50%+ of sell volume in the evidence window (at least $1,000 sold), and price fell 50%+ | 70%+ share, trades complete, hourly data; capped at medium without liquidity data |
| Slow bleed | 90%+ below peak, no collapse window fell 40% or more, and it took 7+ days to reach -90% | 97%+ below peak and 14+ days to -90% |
| Faded out | 70%+ below peak, recent volume 10% or less of the busiest day, no sharp fall, no concentrated selling or liquidity pull | Never high in v0.1 |
| Inconclusive | Nothing above fits, or a sharp collapse happened but trades and liquidity data were unavailable | n/a |

## Supporting checks (v0.2)

- **Liquidity share when adds weren't recorded.** Launchpad migrations often seed a pool without an "add" event. Then the share removed is estimated against what was in the pool: the removal, what is left now, and any later removals. The report says "estimated", and confidence is capped at medium unless the remover is the developer address listed by CoinGecko.
- **Developer removed liquidity.** Shown as its own evidence line.
- **Look-alike letters.** A ticker or name using Cyrillic or Greek letters that look Latin (for example USDT with a Cyrillic S) is flagged.
- **Thin trading.** If less than $1,000 was sold around a sharp collapse, the report says the move happened on thin trading instead of naming sellers.

## Changes

- v0.4 (6 Dec 2026): tokens only a few hours old are read from 5-minute candles, and a token with fewer than 6 candles at any resolution is reported as "not enough history". Found on the Obituary: a 4-hour-old token down 99.9% was reported "Still alive" because its single daily candle was both its peak and its current price.
- v0.3 (4 Dec 2026): ignore one-candle, low-volume price spikes. Found on a bridged DAI pool that showed a fake $4.81 peak.

- v0.2 (4 Dec 2026): total-loss rule for "dead", estimated liquidity share, developer-removal and look-alike checks, thin-trading wording. Found by testing real tokens (MoonBoy, a fake USDT).
- v0.1 (4 Dec 2026): first rules.

## Known limits

- "All liquidity ever added" comes from the liquidity events fetched. If older events weren't fetched, the share can be overstated, so confidence is capped at medium.
- Only the main pool (highest lifetime volume) is used for trades. Selling on other pools isn't counted.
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
