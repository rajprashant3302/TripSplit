"use client";

import * as React from "react";
import { Delete } from "lucide-react";

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "BACK"] as const;

export interface AmountNumpadSectionProps {
  currency: string;
  amountStr: string;
  onChangeAmountStr: React.Dispatch<React.SetStateAction<string>>;
}

function applyKeypadKey(prev: string, key: (typeof KEYPAD_KEYS)[number]): string {
  if (key === "BACK") return prev.slice(0, -1);
  if (key === ".") {
    if (prev.includes(".")) return prev;
    return prev === "" ? "0." : `${prev}.`;
  }
  const dotIdx = prev.indexOf(".");
  if (dotIdx !== -1 && prev.length - dotIdx > 2) return prev;
  if (prev === "0") return key;
  if (prev.length >= 9) return prev;
  return `${prev}${key}`;
}

/**
 * Renders desktop typed rupee input alongside the mobile-first 3x4 thumb keypad,
 * constraining decimal entry strictly to 2 fractional digits (paise).
 */
export function AmountNumpadSection({
  currency,
  amountStr,
  onChangeAmountStr,
}: AmountNumpadSectionProps) {
  return (
    <div className="rounded-card border border-border bg-surface p-3.5 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Amount ({currency})
      </p>

      <div className="mt-1 hidden items-center justify-center gap-1 md:flex">
        <span className="font-mono text-3xl font-extrabold text-muted-foreground">₹</span>
        <input
          type="text"
          inputMode="decimal"
          aria-label="Expense amount in rupees"
          placeholder="0"
          value={amountStr}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) {
              onChangeAmountStr(v);
            }
          }}
          className="w-44 bg-transparent text-center font-mono text-4xl font-extrabold tabular-nums text-ink outline-none placeholder:text-muted-foreground/40"
        />
      </div>

      <div className="md:hidden">
        <div className="mt-1 flex items-center justify-center gap-1">
          <span className="font-mono text-3xl font-extrabold text-muted-foreground">₹</span>
          <span className="font-mono text-4xl font-extrabold tabular-nums text-ink">
            {amountStr || "0"}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {KEYPAD_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeAmountStr((prev) => applyKeypadKey(prev, key))}
              className="flex min-h-[44px] items-center justify-center rounded-md border border-border bg-surface-elevated font-mono text-lg font-bold text-ink active:scale-95 active:bg-secondary"
              aria-label={key === "BACK" ? "Backspace" : `Digit ${key}`}
            >
              {key === "BACK" ? <Delete className="h-5 w-5" /> : key}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
