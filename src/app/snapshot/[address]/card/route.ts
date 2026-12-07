import { downloadRoute } from "@/lib/cards";

export const maxDuration = 60;

/** The square report card (brand kit data card, 1080 × 1080) as a download. */
export const GET = downloadRoute("snapshot", "address");
