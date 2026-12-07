#!/usr/bin/env node
// Accuracy test: run Gooplabb on tokens whose cause of death is already known from public
// reporting, and count how often it agrees.
//
//   1. Start the app:   npm run dev
//   2. In another terminal:   npm run accuracy
//
// Reads data/accuracy/cases.json. Writes data/accuracy/results.json and data/accuracy/RESULTS.md.
// Each case runs a full report (about 20–40 CoinGecko calls), so a long list can hit the
// hourly request budget. If it does, raise COINGECKO_REQUEST_BUDGET in .env.local for the run,
// restart npm run dev, and run this again: finished cases are reused, not fetched twice.
// Each case names its ticker; if the address turns out to be a different token, it's skipped.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const base = process.env.GOOPLABB_URL ?? "http://localhost:3000";
const dir = path.join("data", "accuracy");
const casesFile = path.join(dir, "cases.json");
const resultsFile = path.join(dir, "results.json");

const CAUSES = ["rug_pull", "insider_dump", "slow_bleed", "organic_fade", "still_alive"];
const NAMES = { rug_pull: "Liquidity pull", insider_dump: "Insider dump", slow_bleed: "Slow bleed", organic_fade: "Faded out", still_alive: "Still alive", inconclusive: "Inconclusive" };

const cases = JSON.parse(readFileSync(casesFile, "utf8")).filter((c) => !c.skip);
const bad = cases.filter((c) => !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(c.address) || !CAUSES.includes(c.expected));
if (bad.length) {
  console.log(`Fix these cases first (address or expected cause is invalid): ${bad.map((c) => c.name).join(", ")}`);
  process.exit(1);
}

// Finished cases are reused only if they were run with the current method; a method change reruns everything.
const method = readFileSync(path.join("src", "lib", "analysis", "config.ts"), "utf8").match(/METHOD_VERSION = "([^"]+)"/)?.[1] ?? null;
const previous = existsSync(resultsFile) ? JSON.parse(readFileSync(resultsFile, "utf8")) : { rows: [] };
const done = new Map(previous.rows.filter((r) => r.got && r.method === method).map((r) => [r.address, r]));
// Each full report is kept too, so a wrong or missed call can be looked into.
const reportsDir = path.join(dir, "reports");
mkdirSync(reportsDir, { recursive: true });
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const rows = [];
for (const c of cases) {
  const reuse = done.get(c.address);
  if (reuse && reuse.expected === c.expected) {
    rows.push({ ...reuse, name: c.name });
    console.log(`${c.name}: already done (${NAMES[reuse.got]})`);
    continue;
  }
  let body = null;
  let status = 0;
  for (let attempt = 0; attempt < 2 && !body; attempt++) {
    const res = await fetch(`${base}/api/report/${c.address}`).catch(() => null);
    if (!res) {
      console.log(`Couldn't reach ${base}. Is npm run dev running?`);
      process.exit(1);
    }
    status = res.status;
    const json = await res.json();
    if (res.ok) body = json;
    else if (json.error === "no_key") {
      console.log("The API key isn't set up. Add it to .env.local and restart npm run dev.");
      process.exit(1);
    } else if (json.error === "budget") {
      console.log("Hit the hourly request budget. Saving what's done; raise COINGECKO_REQUEST_BUDGET or run again later.");
      break;
    } else {
      console.log(`${c.name}: ${json.error}${attempt === 0 ? ", retrying in 20 s" : ""}`);
      if (attempt === 0) await sleep(20_000);
    }
  }
  if (!body) {
    rows.push({ name: c.name, address: c.address, expected: c.expected, got: null, error: status });
    if (status === 502 || status === 503) break;
    continue;
  }
  // Guard against a wrong address: the token found must carry the ticker the case expects.
  const found = body.token?.symbol ?? "";
  const ticker = (v) => v.replace(/[^a-z0-9]/gi, "").toLowerCase(); // "$WOLF" and "wolf" match
  if (c.symbol && ticker(found) !== ticker(c.symbol)) {
    rows.push({ name: c.name, address: c.address, expected: c.expected, got: null, error: `found ${found || "no token"}, expected ${c.symbol}` });
    console.log(`${c.name}: this address is ${found || "no token"}, not ${c.symbol}. Check the address; not scored.`);
    continue;
  }
  writeFileSync(path.join(reportsDir, `${slug(c.name)}.json`), JSON.stringify(body, null, 2));
  const got = body.verdict.cls;
  const result = got === c.expected ? "correct" : got === "inconclusive" ? "no call" : "wrong";
  rows.push({
    name: c.name,
    address: c.address,
    expected: c.expected,
    got,
    headline: body.verdict.headline,
    confidence: body.verdict.confidence,
    result,
    why: c.why,
    source: c.source,
    method: body.method,
    collectedAt: body.collectedAt,
  });
  console.log(`${c.name}: expected ${NAMES[c.expected]}, got ${body.verdict.headline} (${body.verdict.confidence ?? "no"} confidence): ${result}`);
  await sleep(1500);
}

const finished = rows.filter((r) => r.got);
const correct = finished.filter((r) => r.result === "correct").length;
const wrong = finished.filter((r) => r.result === "wrong").length;
const noCall = finished.filter((r) => r.result === "no call").length;
const called = correct + wrong;
const summary = { cases: cases.length, finished: finished.length, correct, wrong, noCall, accuracyWhenCalled: called ? correct / called : null };
writeFileSync(resultsFile, JSON.stringify({ ranAt: new Date().toISOString(), summary, rows }, null, 2));

const pct = (v) => (v === null ? "–" : `${Math.round(v * 100)}%`);
const md = [
  "# Accuracy test",
  "",
  `Gooplabb was run on ${finished.length} Solana tokens whose cause of death is documented in public reporting. When it named a cause, it matched the documented one ${correct} of ${called} times (${pct(summary.accuracyWhenCalled)}). It declined to name a cause ("inconclusive") for ${noCall}.`,
  "",
  "| Token | Documented cause | Gooplabb said | Confidence | Result | Source |",
  "|---|---|---|---|---|---|",
  ...finished.map((r) => `| ${r.name} | ${NAMES[r.expected]} | ${r.headline} | ${r.confidence ?? "–"} | ${r.result} | ${r.source ? `[link](${r.source})` : "–"} |`),
  "",
  `Ran ${new Date().toISOString().slice(0, 10)} with ${finished[0]?.method ?? "the current method"}. Data by Coingecko API.`,
  "",
];
writeFileSync(path.join(dir, "RESULTS.md"), md.join("\n"));
console.log(`\n${correct} correct, ${wrong} wrong, ${noCall} no call, out of ${finished.length}. Written to ${path.join(dir, "RESULTS.md")}.`);
