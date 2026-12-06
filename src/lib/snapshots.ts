import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Report } from "@/lib/analysis/types";

/**
 * Saved reports in data/snapshots/<address>.json, made with `npm run snapshot`.
 * They keep the gallery and the demo working if the API is slow or the key expires,
 * and are always shown with the date they were collected.
 */
const DIR = path.join(process.cwd(), "data", "snapshots");
const SAFE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function listSnapshots(): Promise<Report[]> {
  let files: string[] = [];
  try {
    files = (await fs.readdir(DIR)).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const reports = await Promise.all(files.map((f) => readFile(path.join(DIR, f))));
  return reports.filter((r): r is Report => r !== null).sort((a, b) => (b.verdict.timeOfDeath ?? 0) - (a.verdict.timeOfDeath ?? 0));
}

export async function getSnapshot(address: string): Promise<Report | null> {
  if (!SAFE.test(address)) return null;
  return readFile(path.join(DIR, `${address}.json`));
}

async function readFile(file: string): Promise<Report | null> {
  try {
    const r = JSON.parse(await fs.readFile(file, "utf8")) as Report;
    return r && r.verdict && r.token && r.synthetic !== true ? r : null;
  } catch {
    return null;
  }
}
