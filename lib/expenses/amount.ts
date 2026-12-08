import type { DbExpenseCategory } from "@/lib/supabase/database.types";

/**
 * Pure string-based parser converting a rupees decimal string (e.g. "1250.50", "800")
 * into integer minor units (paise) without using floating-point arithmetic.
 * Returns null if the input is empty, negative, or has > 2 decimal places.
 */
export function parseRupeesToPaise(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim();
  if (!cleaned) return null;

  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;

  const wholePart = match[1] ?? "0";
  const fracPart = (match[2] ?? "").padEnd(2, "0");

  const rupees = Number.parseInt(wholePart, 10);
  const paise = Number.parseInt(fracPart, 10);
  if (!Number.isSafeInteger(rupees) || !Number.isSafeInteger(paise)) {
    return null;
  }

  const total = rupees * 100 + paise;
  return Number.isSafeInteger(total) ? total : null;
}

/**
 * Converts integer minor units (paise) into a plain decimal string for form inputs
 * without floating-point arithmetic.
 */
export function paiseToInputString(paise: number): string {
  const safe = Number.isInteger(paise) ? Math.abs(paise) : Math.abs(Math.trunc(paise));
  const rupees = Math.floor(safe / 100);
  const rem = safe % 100;
  if (rem === 0) return String(rupees);
  return `${rupees}.${String(rem).padStart(2, "0")}`;
}

export const EXPENSE_CATEGORIES: Array<{
  value: DbExpenseCategory;
  label: string;
  defaultTitle: string;
  dotColor: string;
}> = [
  {
    value: "food",
    label: "Food",
    defaultTitle: "Meals & Drinks",
    dotColor: "#FF6B4A",
  },
  {
    value: "stay",
    label: "Stay",
    defaultTitle: "Hotel / Stay",
    dotColor: "#4F46E5",
  },
  {
    value: "transport",
    label: "Transport",
    defaultTitle: "Cab / Transit",
    dotColor: "#F59E0B",
  },
  {
    value: "activities",
    label: "Activities",
    defaultTitle: "Tickets & Activities",
    dotColor: "#10B981",
  },
  {
    value: "shopping",
    label: "Shopping",
    defaultTitle: "Group Shopping",
    dotColor: "#EC4899",
  },
  {
    value: "other",
    label: "Other",
    defaultTitle: "Shared Expense",
    dotColor: "#64748B",
  },
];

export function getCategoryMeta(category: DbExpenseCategory) {
  return (
    EXPENSE_CATEGORIES.find((c) => c.value === category) ??
    EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]!
  );
}
