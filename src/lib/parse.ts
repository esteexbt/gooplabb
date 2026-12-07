/** Small parsers for CoinGecko's loosely typed JSON: numbers arrive as numbers or strings. */

export function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** CoinGecko ids are "<network>_<address>"; returns the address part. */
export function idAddress(id: string): string {
  const i = id.indexOf("_");
  return i >= 0 ? id.slice(i + 1) : id;
}
