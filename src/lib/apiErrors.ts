import type { CollectError } from "@/lib/collect";

/** One HTTP status per report error, shared by every route that returns a report. */
export function statusFor(error: CollectError["error"]): number {
  switch (error) {
    case "not_found":
      return 404;
    case "rate_limited":
    case "budget":
      return 429;
    case "no_key":
      return 503;
    default:
      return 502;
  }
}
