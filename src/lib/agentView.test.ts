import { describe, expect, it } from "vitest";
import { analyse } from "@/lib/analysis/analyse";
import { syntheticDossier } from "@/lib/demo/synthetic";
import { toAgentView } from "./agentView";
import { API_LIMIT, rateLimit } from "./rateLimit";

describe("agent view", () => {
  it("keeps the schema, attribution and verdict", () => {
    const v = toAgentView(analyse(syntheticDossier("rug_pull")));
    expect(v.schema).toBe("gooplabb.token.v1");
    expect(v.data_source).toBe("Data by Coingecko API");
    expect(v.state).toBe("dead");
    expect(v.verdict.cause).toBe("rug_pull");
    expect(v.health).toBeNull();
    expect(v.verdict.time_of_death).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(v.report_url).toMatch(/\/token\//);
  });
});

describe("rate limit", () => {
  it("allows the limit, then refuses with a wait time", () => {
    const t = 1_000_000;
    for (let i = 0; i < API_LIMIT.requests; i++) expect(rateLimit("1.2.3.4", t + i).ok).toBe(true);
    const refused = rateLimit("1.2.3.4", t + 100);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.retryAfterSec).toBeGreaterThan(0);
    expect(rateLimit("1.2.3.4", t + API_LIMIT.windowSec * 1000 + 1).ok).toBe(true);
    expect(rateLimit("5.6.7.8", t).ok).toBe(true);
  });
});
