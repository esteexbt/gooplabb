#!/usr/bin/env node
// Fails if anything that looks like a secret is in files git would commit.
// Run before every push:  npm run scan:secrets
import { execSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

const PATTERNS = [
  [/CG-[A-Za-z0-9]{20,}/, "CoinGecko API key"],
  [/x-cg-(pro|demo)-api-key["']?\s*[:=]\s*["'](?!x-cg-)[A-Za-z0-9-]{12,}/i, "hard-coded CoinGecko header value"],
  [/(api[_-]?key|secret|private[_-]?key)\s*[:=]\s*["'][A-Za-z0-9_\-]{24,}["']/i, "hard-coded key or secret"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
  [/\[(\s*\d{1,3}\s*,){63}\s*\d{1,3}\s*\]/, "Solana keypair array"],
];

let files = [];
try {
  files = execSync("git ls-files --cached --others --exclude-standard", { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
} catch {
  console.error("scan:secrets needs git. Run it inside the repository.");
  process.exit(1);
}

const hits = [];
for (const f of files) {
  if (/(^|\/)\.env(\.|$)/.test(f) && !f.endsWith(".env.example")) hits.push(`${f}: env file would be committed`);
  if (/\.(png|jpe?g|gif|webp|ico|woff2?|ttf|lock)$/i.test(f) || f.endsWith("package-lock.json")) continue;
  try {
    if (statSync(f).size > 2_000_000) continue;
    const text = readFileSync(f, "utf8");
    for (const [re, what] of PATTERNS) if (re.test(text)) hits.push(`${f}: looks like a ${what}`);
  } catch {
    /* deleted or unreadable */
  }
}

if (hits.length) {
  console.error("Possible secrets found. Remove them before committing:\n" + hits.map((h) => `  - ${h}`).join("\n"));
  process.exit(1);
}
console.log(`No secrets found in ${files.length} files.`);
