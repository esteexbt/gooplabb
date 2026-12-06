#!/usr/bin/env node
// Checks which CoinGecko endpoints can find tokens that died recently, for the
// Daily Obituary. Makes at most 8 calls. Prints a short summary, never the key.
//
//   npm run probe:obituary
//
// Paste the printed summary back to the team. Raw responses are saved to
// data/fixtures/_obituary/ (git-ignored) so the shapes can be checked later.

import { mkdirSync, writeFileSync } from "node:fs";
import { loadEnv } from "./env.mjs";

loadEnv();
const KEY = process.env.COINGECKO_API_KEY?.trim();
const PLAN = process.env.COINGECKO_PLAN === "demo" ? "demo" : "pro";
const BASE = PLAN === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const HEADER = PLAN === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

if (!KEY) {
  console.log("No COINGECKO_API_KEY found in .env.local.");
  process.exit(0);
}

const OUT = "data/fixtures/_obituary";
mkdirSync(OUT, { recursive: true });

async function get(name, path, params = {}) {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const started = Date.now();
  let status = 0;
  let json = null;
  try {
    const res = await fetch(`${BASE}${path}?${qs}`, { headers: { [HEADER]: KEY, accept: "application/json" } });
    status = res.status;
    json = await res.json().catch(() => null);
  } catch (e) {
    status = `network error: ${e.message}`;
  }
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(json, null, 2));
  return { status, ms: Date.now() - started, json };
}

const pct = (v) => (v === undefined || v === null || v === "" ? "?" : `${Math.round(Number(v))}%`);
const usd = (v) => (v ? `$${Math.round(Number(v)).toLocaleString("en-US")}` : "?");

function summarise(label, r) {
  const rows = Array.isArray(r.json?.data) ? r.json.data : [];
  const note = r.json?.status?.error_message ?? r.json?.error ?? "";
  console.log(`\n${label}  [HTTP ${r.status}, ${r.ms} ms, ${rows.length} pools] ${note ? `note: ${String(note).slice(0, 140)}` : ""}`);
  if (!rows.length) return;
  const a = rows[0].attributes ?? {};
  console.log(`  fields on a pool: ${Object.keys(a).join(", ")}`);
  console.log(`  price_change_percentage keys: ${Object.keys(a.price_change_percentage ?? {}).join(", ") || "none"}`);
  const dying = rows.filter((p) => Number(p.attributes?.price_change_percentage?.h24) <= -80);
  console.log(`  down 80%+ in 24h: ${dying.length} of ${rows.length}`);
  for (const p of (dying.length ? dying : rows).slice(0, 5)) {
    const at = p.attributes ?? {};
    console.log(`   - ${String(at.name ?? "?").slice(0, 32).padEnd(32)} 24h ${pct(at.price_change_percentage?.h24).padStart(6)}  liq ${usd(at.reserve_in_usd).padStart(10)}  created ${String(at.pool_created_at ?? "?").slice(0, 16)}  dex ${p.relationships?.dex?.data?.id ?? "?"}`);
  }
}

console.log(`Plan: ${PLAN}`);
summarise("1. New Solana pools, page 1", await get("new_pools_p1", "/onchain/networks/solana/new_pools", { page: 1, include: "base_token,dex" }));
summarise("2. New Solana pools, page 5", await get("new_pools_p5", "/onchain/networks/solana/new_pools", { page: 5 }));
summarise("3. Trending Solana pools, 24h", await get("trending_24h", "/onchain/networks/solana/trending_pools", { duration: "24h" }));
summarise("4. Top Solana pools by 24h volume", await get("top_pools", "/onchain/networks/solana/pools", { sort: "h24_volume_usd_desc", page: 1 }));
summarise(
  "5. Megafilter: Solana, 24h change -90% or worse",
  await get("megafilter_a", "/onchain/pools/megafilter", { networks: "solana", price_change_percentage_h24_max: -90, sort: "h24_volume_usd_desc", page: 1 }),
);
summarise(
  "6. Megafilter: Solana, sorted by worst 24h change",
  await get("megafilter_b", "/onchain/pools/megafilter", { networks: "solana", sort: "h24_price_change_percentage_asc", page: 1 }),
);
console.log("\nDone. Paste everything above back to the team.");
