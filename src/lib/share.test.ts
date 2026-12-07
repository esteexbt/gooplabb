import { describe, expect, it } from "vitest";
import { analyse } from "./analysis/analyse";
import { syntheticDossier } from "./demo/synthetic";
import { cardPct, cardPrice, shareOnXUrl, shareText } from "./share";

describe("share cards", () => {
  it("writes prices as plain decimals", () => {
    expect(cardPrice(0.002091)).toBe("$0.0021");
    expect(cardPrice(0.00006005)).toBe("$0.00006");
    expect(cardPrice(1.5)).toBe("$1.50");
    expect(cardPrice(null)).toBe("–");
  });

  it("never rounds a near-total loss up to 100%", () => {
    expect(cardPct(0.9995)).toBe("over 99.9%");
    expect(cardPct(0.971)).toBe("97%");
  });

  it("writes a plain post that credits the data", () => {
    const text = shareText(analyse(syntheticDossier("rug_pull")));
    expect(text).toMatch(/^\$MOONW died of a liquidity pull, 97% below its peak\./);
    expect(text).toContain("Data by Coingecko API");
  });

  it("links to the public domain", () => {
    const url = new URL(shareOnXUrl(analyse(syntheticDossier("still_alive")), "/demo/still_alive"));
    expect(url.hostname).toBe("x.com");
    expect(url.searchParams.get("url")).toBe("https://www.gooplabb.com/demo/still_alive");
  });
});
