# Accuracy test

Gooplabb was run on 7 Solana tokens whose cause of death is documented in public reporting. When it named a cause, it matched the documented one 4 of 4 times (100%). It declined to name a cause ("inconclusive") for 3.

| Token | Documented cause | Gooplabb said | Confidence | Result | Source |
|---|---|---|---|---|---|
| LIBRA | Liquidity pull | Sharp collapse, no single culprit | – | no call | [link](https://www.benzinga.com/25/02/43839293/entitied-tied-to-libra-token-creator-reportedly-removed-99-million-in-liquiditytraders-lost-over-250-million-in-scam) |
| Hawk Tuah | Insider dump | Sharp collapse, no single culprit | – | no call | [link](https://cointelegraph.com/news/hawk-tuah-memecoin-dumps-90-percent-outrage-token-launch-insider) |
| Wolf of Wall Street | Insider dump | Sharp collapse, no single culprit | – | no call | [link](https://www.theblock.co/post/346504/libra-token-facilitator-hayden-davis-connected-to-40-million-crash-of-wolf-memecoin-bubblemaps) |
| Doraemon | Insider dump | Insider dump | medium | correct | [link](https://cryptopotato.com/was-doraemon-dorae-the-latest-solana-based-meme-coin-to-be-rug-pulled/) |
| Holly The Squirrel | Insider dump | Insider dump | medium | correct | [link](https://beincrypto.com/solana-hnut-meme-coin-collapse) |
| Official Trump | Slow bleed | Slow bleed | medium | correct | [link](https://stocktwits.com/news-articles/markets/cryptocurrency/trump-memecoin-hits-2026-low-as-price-slumps-ahead-of-president-s-vip-dinner/cNbm1CzR91N) |
| USDC (control) | Still alive | Still alive | – | correct | [link](https://www.coingecko.com/en/coins/usdc) |

Ran 2026-12-07 with method v0.6. Data by Coingecko API.
