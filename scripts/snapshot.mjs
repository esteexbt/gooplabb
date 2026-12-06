#!/usr/bin/env node
// Save live reports as case files for the gallery.
//   1. Start the app:   npm run dev
//   2. In another terminal:   npm run snapshot -- <token address> [<token address> ...]
// Writes data/snapshots/<address>.json. Commit the ones you want in the gallery.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const base = process.env.GOOPLABB_URL ?? "http://localhost:3000";
const tokens = process.argv.slice(2).filter((a) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a));
if (!tokens.length) {
  console.log("Pass one or more Solana token addresses:  npm run snapshot -- <address>");
  process.exit(0);
}
mkdirSync(path.join("data", "snapshots"), { recursive: true });
for (const t of tokens) {
  const res = await fetch(`${base}/api/report/${t}`).catch(() => null);
  if (!res) {
    console.log(`${t}: couldn't reach ${base}. Is npm run dev running?`);
    continue;
  }
  const body = await res.json();
  if (!res.ok) {
    console.log(`${t}: ${body.error} ${body.message ?? ""}`);
    continue;
  }
  writeFileSync(path.join("data", "snapshots", `${t}.json`), JSON.stringify(body, null, 2));
  console.log(`${t}: saved. ${body.token.name} (${body.token.symbol}): ${body.verdict.headline}, ${body.verdict.confidence ?? "no"} confidence.`);
}
