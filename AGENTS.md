# Instructions for coding agents

Read `docs/HANDOFF.md` and `METHODOLOGY.md` before changing anything.

- Product name is **Gooplabb**. It explains how Solana tokens died. Don't add trader rankings, watchlists, auth or a database.
- Never read, print or commit `.env.local` or any key. CoinGecko calls stay server-side (`src/lib/coingecko`).
- Never invent data. Missing data becomes a `Gap`; unclear evidence gives an `inconclusive` verdict.
- Keep `analyse()` pure. Every threshold goes in `src/lib/analysis/config.ts`; bump `METHOD_VERSION` when a rule changes and update METHODOLOGY.md.
- Describe wallet behaviour, never intent. No words like scam, fraud or thief in generated text.
- Every screen with CoinGecko data shows "Data by Coingecko API".
- Run `npm run check` and `npm run build` before saying work is done.
- Do not commit, push or run destructive git commands. Suggest the commands; the owner runs them. No AI author or co-author trailers.
- This is Next.js 16: `params` is a Promise, use the global `PageProps` and `RouteContext` types, lint with `eslint .`.
