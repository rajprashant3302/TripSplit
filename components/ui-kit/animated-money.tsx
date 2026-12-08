"use client";

import * as React from "react";

import { formatPaiseToINR, type MoneyTone } from "@/components/ui-kit/money";
import { paiseToSpokenWords } from "@/lib/money/words";
import { cn } from "@/lib/utils";

export interface AnimatedMoneyProps {
  paise: number;
  tone?: MoneyTone;
  showSign?: boolean;
  decimals?: "auto" | "always" | "never";
  durationMs?: number;
  className?: string;
}

/**
 * Animates an integer minor-unit amount smoothly toward its target value
 * while displaying exact en-IN currency formatting in JetBrains Mono.
 */
export function AnimatedMoney({
  paise,
  tone = "auto",
  showSign = false,
  decimals = "auto",
  durationMs = 520,
  className,
}: AnimatedMoneyProps) {
  const target = Number.isInteger(paise) ? paise : Math.trunc(paise);
  const [displayPaise, setDisplayPaise] = React.useState(target);
  const prevTargetRef = React.useRef(target);

  React.useEffect(() => {
    const startVal = prevTargetRef.current;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (startVal === target || prefersReduced) {
      setDisplayPaise(target);
      prevTargetRef.current = target;
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const nextVal = Math.round(startVal + (target - startVal) * eased);
      setDisplayPaise(nextVal);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevTargetRef.current = target;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      prevTargetRef.current = target;
    };
  }, [target, durationMs]);

  const toneClass =
    tone === "neutral"
      ? "text-ink"
      : tone === "positive"
        ? "text-positive"
        : tone === "negative"
          ? "text-negative"
          : target > 0
            ? "text-positive"
            : target < 0
              ? "text-negative"
              : "text-muted-foreground";

  return (
    <span
      aria-label={paiseToSpokenWords(target)}
      className={cn("font-mono font-semibold tabular-nums tracking-tight", toneClass, className)}
    >
      {formatPaiseToINR(displayPaise, { showSign, decimals })}
    </span>
  );
}
