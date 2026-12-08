import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { formatPaiseToINR, Money } from "@/components/ui-kit/money";

describe("formatPaiseToINR", () => {
  it("formats integer paise using en-IN grouping without floats", () => {
    expect(formatPaiseToINR(125000)).toBe("₹1,250");
    expect(formatPaiseToINR(12500050)).toBe("₹1,25,000.50");
    expect(formatPaiseToINR(-45075)).toBe("-₹450.75");
    expect(formatPaiseToINR(0)).toBe("₹0");
  });

  it("supports showSign and decimals options", () => {
    expect(formatPaiseToINR(50000, { showSign: true, decimals: "always" })).toBe("+₹500.00");
    expect(formatPaiseToINR(-50000, { showSign: true, decimals: "never" })).toBe("-₹500");
  });
});

describe("Money component", () => {
  it("applies positive and negative color classes", () => {
    const { rerender } = render(<Money paise={15000} showSign />);
    const positiveEl = screen.getByText("+₹150");
    expect(positiveEl).toHaveClass("text-positive", "font-mono", "tabular-nums");

    rerender(<Money paise={-15000} />);
    const negativeEl = screen.getByText("-₹150");
    expect(negativeEl).toHaveClass("text-negative", "font-mono", "tabular-nums");
    expect(negativeEl).toHaveAttribute("aria-label", "minus rupees one hundred fifty");

    rerender(<Money paise={900000} />);
    expect(screen.getByText("₹9,000")).toHaveAttribute("aria-label", "rupees nine thousand");
  });
});
