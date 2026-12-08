import { toCalendarDay } from "./eligibility";
import { buildShares } from "./split";
import type { Expense, ExpenseKind, Member, MemberBalance } from "./types";

export interface BalanceOptions {
  /** IANA timezone used for eligibility calendar day comparisons (default "UTC"). */
  timeZone?: string;
  /** Include planned expenses in balance calculation (default false). */
  includePlanned?: boolean;
}

export interface AnalyticsOptions {
  /** Which expense kind to include: "actual" (default), "planned", or "all". */
  kind?: ExpenseKind | "all";
  /** IANA timezone used when evaluating shares for perPersonConsumption (default "UTC"). */
  timeZone?: string;
}

function shouldIncludeExpense(expense: Expense, kindFilter: ExpenseKind | "all"): boolean {
  return kindFilter === "all" || expense.kind === kindFilter;
}

/**
 * Derives per-member `{ paid, owed, net }` totals in integer minor units from expenses and members.
 * By default, only `actual` expenses affect balances (`planned` estimates do not create debts).
 * A payer's own share is counted as consumption (`owed`), never as a debt to themselves.
 */
export function computeBalances(
  expenses: readonly Expense[],
  members: readonly Member[],
  options: BalanceOptions = {}
): Record<string, MemberBalance> {
  const { timeZone = "UTC", includePlanned = false } = options;

  const balances: Record<string, MemberBalance> = {};
  for (const member of members) {
    balances[member.id] = {
      memberId: member.id,
      paid: 0,
      owed: 0,
      net: 0,
    };
  }

  for (const expense of expenses) {
    if (!includePlanned && expense.kind === "planned") {
      continue;
    }

    // Stored/committed trip expenses may include admin-forced members.
    const sharesResult = buildShares(expense, members, true, timeZone);
    if (!sharesResult.ok) {
      throw new Error(
        `Cannot compute balances for expense "${expense.id}": ${sharesResult.error.message}`
      );
    }

    const payer = balances[expense.paidBy];
    if (payer) {
      payer.paid += expense.amountMinor;
    }

    for (const share of sharesResult.value) {
      const target = balances[share.memberId];
      if (target) {
        target.owed += share.amountMinor;
      }
    }
  }

  for (const balance of Object.values(balances)) {
    balance.net = balance.paid - balance.owed;
  }

  return balances;
}

/**
 * Aggregates total minor units spent per category across expenses (defaults to `actual` only).
 */
export function categoryTotals(
  expenses: readonly Expense[],
  options: AnalyticsOptions = {}
): Record<string, number> {
  const kindFilter = options.kind ?? "actual";
  const totals: Record<string, number> = {};

  for (const expense of expenses) {
    if (!shouldIncludeExpense(expense, kindFilter)) {
      continue;
    }
    if (!Number.isInteger(expense.amountMinor) || expense.amountMinor < 0) {
      throw new Error(`Invalid amountMinor on expense "${expense.id}": ${expense.amountMinor}`);
    }
    totals[expense.category] = (totals[expense.category] ?? 0) + expense.amountMinor;
  }

  return totals;
}

/**
 * Aggregates total minor units spent per calendar day (`YYYY-MM-DD`) in `timeZone`.
 * Returned object keys are sorted chronologically.
 */
export function dailyTotals(
  expenses: readonly Expense[],
  timeZone = "UTC",
  options: AnalyticsOptions = {}
): Record<string, number> {
  const kindFilter = options.kind ?? "actual";
  const totals = new Map<string, number>();

  for (const expense of expenses) {
    if (!shouldIncludeExpense(expense, kindFilter)) {
      continue;
    }
    if (!Number.isInteger(expense.amountMinor) || expense.amountMinor < 0) {
      throw new Error(`Invalid amountMinor on expense "${expense.id}": ${expense.amountMinor}`);
    }
    const day = toCalendarDay(expense.spentAt, timeZone);
    totals.set(day, (totals.get(day) ?? 0) + expense.amountMinor);
  }

  const sortedDays = Array.from(totals.keys()).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const result: Record<string, number> = {};
  for (const day of sortedDays) {
    result[day] = totals.get(day) ?? 0;
  }
  return result;
}

/**
 * Computes total consumption (sum of shares owed) per member in integer minor units.
 * Defaults to `actual` expenses only.
 */
export function perPersonConsumption(
  expenses: readonly Expense[],
  members: readonly Member[],
  options: AnalyticsOptions = {}
): Record<string, number> {
  const kindFilter = options.kind ?? "actual";
  const timeZone = options.timeZone ?? "UTC";

  const consumption: Record<string, number> = {};
  for (const member of members) {
    consumption[member.id] = 0;
  }

  for (const expense of expenses) {
    if (!shouldIncludeExpense(expense, kindFilter)) {
      continue;
    }
    const sharesResult = buildShares(expense, members, true, timeZone);
    if (!sharesResult.ok) {
      throw new Error(
        `Cannot compute consumption for expense "${expense.id}": ${sharesResult.error.message}`
      );
    }
    for (const share of sharesResult.value) {
      consumption[share.memberId] = (consumption[share.memberId] ?? 0) + share.amountMinor;
    }
  }

  return consumption;
}
