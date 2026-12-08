import * as React from "react";

import { paiseToSpokenWords } from "@/lib/money/words";
import { cn } from "@/lib/utils";

const inrIntegerFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

export type MoneyTone = "auto" | "neutral" | "positive" | "negative";

export interface MoneyProps {
  /** Amount in integer minor units (paise). */
  paise: number;
  /** Color tone: 'auto' uses green for >0, red for <0, muted for 0. */
  tone?: MoneyTone;
  /** Prefix '+' for positive amounts when true. */
  showSign?: boolean;
  /** Show '.00' decimals always, never, or only when paise % 100 !== 0. */
  decimals?: "auto" | "always" | "never";
  className?: string;
}

/**
 * Formats an integer minor-unit (paise) value into INR using en-IN grouping,
 * JetBrains Mono tabular numerals, and semantic positive/negative coloring.
 */
export function formatPaiseToINR(
  paise: number,
  options: { showSign?: boolean; decimals?: "auto" | "always" | "never" } = {}
): string {
  const { showSign = false, decimals = "auto" } = options;
  const safePaise = Number.isInteger(paise) ? paise : Math.trunc(paise);
  const isNegative = safePaise < 0;
  const isPositive = safePaise > 0;
  const absPaise = Math.abs(safePaise);

  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const formattedRupees = inrIntegerFormatter.format(rupees);
  const shouldShowDecimals = decimals === "always" || (decimals === "auto" && remPaise !== 0);

  const decimalPart = shouldShowDecimals ? `.${String(remPaise).padStart(2, "0")}` : "";
  const sign = isNegative ? "-" : showSign && isPositive ? "+" : "";

  return `${sign}₹${formattedRupees}${decimalPart}`;
}

export function Money({
  paise,
  tone = "auto",
  showSign = false,
  decimals = "auto",
  className,
}: MoneyProps) {
  const safePaise = Number.isInteger(paise) ? paise : Math.trunc(paise);

  const toneClass =
    tone === "neutral"
      ? "text-ink"
      : tone === "positive"
        ? "text-positive"
        : tone === "negative"
          ? "text-negative"
          : safePaise > 0
            ? "text-positive"
            : safePaise < 0
              ? "text-negative"
              : "text-muted-foreground";

  return (
    <span
      aria-label={paiseToSpokenWords(safePaise)}
      className={cn("font-mono font-semibold tabular-nums tracking-tight", toneClass, className)}
    >
      {formatPaiseToINR(safePaise, { showSign, decimals })}
    </span>
  );
}
