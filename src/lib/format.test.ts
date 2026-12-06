import { describe, expect, it } from "vitest";
import { pct, price } from "./format";

describe("pct", () => {
  it("never rounds a near-total loss up to 100%", () => {
    expect(pct(0.9997)).toBe("over 99%");
    expect(pct(1)).toBe("100%");
    expect(pct(0.973)).toBe("97%");
    expect(pct(0.99971, 1)).toBe("over 99.9%");
  });
});

describe("price", () => {
  it("uses subscript zeros for tiny prices", () => {
    expect(price(0.0000004027)).toBe("$0.0₆4027");
    expect(price(0.00006005)).toBe("$0.0₄6005");
    expect(price(0.0000000007913)).toBe("$0.0₉7913");
  });
  it("keeps normal prices readable", () => {
    expect(price(0.002091)).toBe("$0.002091");
    expect(price(1.234)).toBe("$1.234");
    expect(price(4500)).toBe("$4,500");
  });
});
