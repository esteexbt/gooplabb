#!/usr/bin/env node
// Day-1 data checks against the real CoinGecko API (handoff section 6.1).
//
//   npm run verify:api -- <token address> [<token address> ...]
//
// For each token it calls every endpoint Gooplabb depends on, saves the raw JSON to
// data/fixtures/<token>/<name>.json and prints a summary. It never prints the key.
// Paste the printed summary (not the fixtures, not the key) back to the team.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadEnv } from "./env.mjs";

loadEnv();
const KEY = process.env.COINGECKO_API_KEY?.trim();
const PLAN = process.env.COINGECKO_PLAN === "demo" ? "demo" : "pro";
const BASE = PLAN === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const HEADER = PLAN === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
const NET = "solana";
const MAX_CALLS = 60;
let calls = 0;

const tokens = process.argv.slice(2).filter((a) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a));
if (!KEY) {
  console.log("No COINGECKO_API_KEY found. Copy .env.example to .env.local, add your key, and run this again.");
  process.exit(0);
}
if (!tokens.length) {
  console.log("Pass one or more Solana token addresses:  npm run verify:api -- <address> <address>");
  process.exit(0);
}

const iso = (t) => (t ? new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ") : "");
const toUnix = (v) => (typeof v === "number" ? (v > 1e12 ? Math.floor(v / 1000) : v) : v ? Math.floor(Date.parse(v) / 1000) : null);

async function get(p, params = {}) {
  if (calls >= MAX_CALLS) return { status: "budget", ms: 0, json: null };
  calls++;
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
  const started = Date.now();
  try {
    const res = await fetch(`${BASE}${p}${qs.size ? `?${qs}` : ""}`, { headers: { accept: "application/json", [HEADER]: KEY }, signal: AbortSignal.timeout(20000) });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 500) }; }
    return { status: res.status, ms: Date.now() - started, json };
  } catch (e) {
    return { status: `error: ${e.name}`, ms: Date.now() - started, json: null };
  }
}

for (const token of tokens) {
  const dir = path.join("data", "fixtures", token);
  mkdirSync(dir, { recursive: true });
  const rows = [];
  const save = (name, r) => writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(r.json, null, 2));
  const row = (check, r, count, times = [], note = "") => {
    const ts = times.filter(Boolean).sort((a, b) => a - b);
    const apiError = r.json?.status?.error_message;
    if (apiError) note = apiError.slice(0, 60);
    rows.push({ check, status: r.status, count: count ?? "", earliest: iso(ts[0]), latest: iso(ts.at(-1)), ms: r.ms, note });
  };

  console.log(`\nToken ${token}`);
  const tok = await get(`/onchain/networks/${NET}/tokens/${token}`, { include: "top_pools", include_inactive_source: true });
  save("token", tok);
  const pools = (tok.json?.included ?? []).filter((p) => p.type === "pool");
  row("token + top_pools", tok, pools.length, [], tok.json?.data?.attributes?.name ?? "");
  const poolIds = pools.map((p) => ({ addr: p.attributes?.address ?? p.id.replace(/^[^_]+_/, ""), dex: p.relationships?.dex?.data?.id ?? "?" }));
  const migrated = tok.json?.data?.attributes?.launchpad_details?.migrated_destination_pool_address;
  if (migrated && !poolIds.some((p) => p.addr === migrated)) poolIds.push({ addr: migrated, dex: "migrated" });

  const info = await get(`/onchain/networks/${NET}/tokens/${token}/info`);
  save("info", info);
  row("token info", info, info.json?.data?.attributes?.holders?.count, [], `dev=${info.json?.data?.attributes?.developer_address ? "yes" : "no"}`);

  for (const [i, p] of poolIds.slice(0, 3).entries()) {
    const tag = `pool${i}`;
    const day = await get(`/onchain/networks/${NET}/pools/${p.addr}/ohlcv/day`, { limit: 1000 });
    save(`${tag}-ohlcv-day`, day);
    const dl = day.json?.data?.attributes?.ohlcv_list ?? [];
    row(`Q3 daily OHLCV (${p.dex})`, day, dl.length, dl.map((c) => c[0]));

    const hour = await get(`/onchain/networks/${NET}/pools/${p.addr}/ohlcv/hour`, { limit: 1000 });
    save(`${tag}-ohlcv-hour`, hour);
    const hl = hour.json?.data?.attributes?.ohlcv_list ?? [];
    row(`hourly OHLCV (${p.dex})`, hour, hl.length, hl.map((c) => c[0]));

    // Hourly candles around the peak (what the app uses for older tokens).
    if (dl.length) {
      const peak = dl.reduce((m, c) => (c[4] > m[4] ? c : m), dl[0]);
      const around = await get(`/onchain/networks/${NET}/pools/${p.addr}/ohlcv/hour`, { limit: 1000, before_timestamp: peak[0] + 3 * 86400 });
      save(`${tag}-ohlcv-hour-peak`, around);
      const al = around.json?.data?.attributes?.ohlcv_list ?? [];
      row(`hourly around peak (${p.dex})`, around, al.length, al.map((c) => c[0]), `peak day ${iso(peak[0]).slice(0, 10)}`);
    }

    const liq = await get(`/onchain/networks/${NET}/pools/${p.addr}/liquidity_events`, { per_page: 50 });
    save(`${tag}-liquidity`, liq);
    const le = liq.json?.data ?? [];
    row(`Q1 liquidity events (${p.dex})`, liq, Array.isArray(le) ? le.length : "", (Array.isArray(le) ? le : []).map((e) => toUnix(e.attributes?.block_timestamp)), liq.json?.meta?.next_cursor ? "more pages" : "");

    const latest = dl.length ? Math.max(...dl.map((c) => c[0])) : Math.floor(Date.now() / 1000);
    const trades = await get(`/onchain/networks/${NET}/pools/${p.addr}/trades/range`, { from: latest - 7 * 86400, to: Math.min(latest + 86400, Math.floor(Date.now() / 1000) - 300), per_page: 300 });
    save(`${tag}-trades-range`, trades);
    const tr = Array.isArray(trades.json?.data) ? trades.json.data : [];
    const withSender = tr.filter((t) => t.attributes?.tx_from_address).length;
    row(`Q2 trades/range last 7d (${p.dex})`, trades, tr.length, tr.map((t) => toUnix(t.attributes?.block_timestamp)), `${withSender}/${tr.length} have sender`);
  }

  const holders = await get(`/onchain/networks/${NET}/tokens/${token}/top_holders`, { holders: 40, include_pnl_details: true });
  save("top-holders", holders);
  row("top holders", holders, holders.json?.data?.attributes?.holders?.length);

  const traders = await get(`/onchain/networks/${NET}/tokens/${token}/top_traders`, { traders: 50, sort: "total_sell_usd_desc" });
  save("top-traders", traders);
  row("Q4 top traders", traders, traders.json?.data?.attributes?.traders?.length);

  const chart = await get(`/onchain/networks/${NET}/tokens/${token}/holders_chart`, { days: "max" });
  save("holders-chart", chart);
  const hc = chart.json?.data?.attributes?.token_holders_list ?? [];
  row("holders chart", chart, hc.length, hc.map((r) => toUnix(r[0])));

  const firstHolder = holders.json?.data?.attributes?.holders?.[0]?.address;
  if (firstHolder) {
    const pnl = await get(`/onchain/wallets/${firstHolder}/pnl`, { networks: NET });
    save("wallet-pnl", pnl);
    row("Q5 wallet PnL (Solana)", pnl, "", [], pnl.status === 200 ? "supported" : "not supported or different params");
  }

  console.table(rows);
}
console.log(`\nAPI calls used: ${calls}. Raw responses saved under data/fixtures/ (git-ignored).`);
