import { budgetUsage, currentPlan, isConfigured } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

/** Reports whether a key is configured (true/false only, never the value). */
export function GET() {
  return Response.json({ ok: true, keyConfigured: isConfigured(), plan: currentPlan(), budget: budgetUsage() });
}
