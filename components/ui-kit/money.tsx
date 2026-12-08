import * as React from "react";

import { formatPaiseToINR } from "@/lib/money/format";
import { paiseToSpokenWords } from "@/lib/money/words";
import { cn } from "@/lib/utils";

export { formatPaiseToINR };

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
