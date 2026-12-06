/** Display formatting shared by the engine (for explanation text) and the UI. */

export function usd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "unknown";
  const abs = Math.abs(value);
  if (abs >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (abs >= 1e4) return `$${(value / 1e3).toFixed(1)}K`;
  if (abs >= 1) return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  return `$${value.toFixed(2)}`;
}

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const subscript = (n: number) => String(n).split("").map((d) => SUB[Number(d)]).join("");

/**
 * Token prices can be tiny. Below $0.001 the zeros after the decimal point are
 * counted and shown as a subscript, the way DEX screeners do it:
 * 0.0000004027 becomes $0.0₆4027.
 */
export function price(value: number | null | undefined, significant = 4): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "unknown";
  if (value === 0) return "$0";
  if (value >= 1) return `$${value.toLocaleString("en-US", { maximumFractionDigits: value >= 1000 ? 0 : 4 })}`;
  if (value >= 0.001) return `$${Number(value.toPrecision(significant))}`;
  let exp = Math.floor(Math.log10(value));
  let mantissa = (value / 10 ** exp).toPrecision(significant);
  if (Number(mantissa) >= 10) {
    exp += 1;
    mantissa = (value / 10 ** exp).toPrecision(significant);
  }
  const digits = mantissa.replace(".", "").replace(/0+$/, "") || "0";
  return `$0.0${subscript(-exp - 1)}${digits}`;
}

export function pct(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "unknown";
  const floor = 10 ** -digits;
  if (value > 0 && value * 100 < floor) return `under ${floor.toFixed(digits)}%`;
  // Don't round a near-total loss up to a flat 100%.
  const ceiling = 100 - floor;
  if (value < 1 && value * 100 >= ceiling + floor / 2) return `over ${ceiling.toFixed(digits)}%`;
  return `${(value * 100).toFixed(digits)}%`;
}

export function shortAddress(address: string, size = 4): string {
  if (address.length <= size * 2 + 1) return address;
  return `${address.slice(0, size)}…${address.slice(-size)}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "14 Mar 2026, 03:12 UTC". Always UTC so reports read the same everywhere. */
export function dateTime(unix: number | null | undefined): string {
  if (!unix) return "unknown";
  const d = new Date(unix * 1000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm} UTC`;
}

export function date(unix: number | null | undefined): string {
  if (!unix) return "unknown";
  const d = new Date(unix * 1000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function duration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "unknown";
  const s = Math.abs(seconds);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86_400 * 2) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86_400)} days`;
}

// Invisible characters that change text direction or hide text. Token names
// sometimes use them to disguise what they are, for example "\u202enerraW",
// which displays as "Warren".
const HIDDEN = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/** True when the text contains hidden direction or zero-width characters. */
export function hasHiddenChars(text: string | null | undefined): boolean {
  return !!text && new RegExp(HIDDEN.source).test(text);
}

/** Removes hidden direction and zero-width characters so text shows as it really is. */
export function cleanText(text: string): string {
  return text.replace(HIDDEN, "");
}
