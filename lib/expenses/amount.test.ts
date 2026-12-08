import { describe, expect, it } from "vitest";

import { paiseToInputString, parseRupeesToPaise } from "./amount";

describe("parseRupeesToPaise & paiseToInputString", () => {
  it("parses whole and decimal rupees without floating-point drift", () => {
    expect(parseRupeesToPaise("800")).toBe(80000);
    expect(parseRupeesToPaise("1,250.50")).toBe(125050);
    expect(parseRupeesToPaise("19.99")).toBe(1999);
    expect(parseRupeesToPaise("19.5")).toBe(1950);
    expect(parseRupeesToPaise("0.01")).toBe(1);
    expect(parseRupeesToPaise("0")).toBe(0);
  });

  it("rejects invalid or >2 decimal inputs", () => {
    expect(parseRupeesToPaise("")).toBeNull();
    expect(parseRupeesToPaise("-10")).toBeNull();
    expect(parseRupeesToPaise("10.123")).toBeNull();
    expect(parseRupeesToPaise("abc")).toBeNull();
  });

  it("formats paise back to plain input strings cleanly", () => {
    expect(paiseToInputString(80000)).toBe("800");
    expect(paiseToInputString(125050)).toBe("1250.50");
    expect(paiseToInputString(5)).toBe("0.05");
  });
});
