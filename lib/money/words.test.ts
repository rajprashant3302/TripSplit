import { describe, expect, it } from "vitest";
import { paiseToSpokenWords } from "./words";

describe("paiseToSpokenWords", () => {
  it("speaks whole rupees in Indian English grouping", () => {
    expect(paiseToSpokenWords(900000)).toBe("rupees nine thousand");
    expect(paiseToSpokenWords(240000)).toBe("rupees two thousand four hundred");
    expect(paiseToSpokenWords(15000000)).toBe("rupees one lakh fifty thousand");
    expect(paiseToSpokenWords(0)).toBe("zero rupees");
  });

  it("handles negative amounts and fractional paise", () => {
    expect(paiseToSpokenWords(-170000)).toBe("minus rupees one thousand seven hundred");
    expect(paiseToSpokenWords(33334)).toBe(
      "rupees three hundred thirty three and thirty four paise"
    );
    expect(paiseToSpokenWords(101)).toBe("rupee one and one paisa");
    expect(paiseToSpokenWords(50)).toBe("fifty paise");
  });
});
