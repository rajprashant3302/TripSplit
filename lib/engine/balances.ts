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
 * Aggregates member paid/owed/net integer balances while ignoring `planned` budget items by
 * default so unrealized future bookings never skew settlement debts.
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
 * Rolls up category spend in minor units so analytics charts compare apples-to-apples without floating-point drift.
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
 * Groups trip expenses by local calendar day so midnight IST vs UTC boundaries never misassign daily burn charts.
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
 * Tracks how much each traveler actually consumed (not merely paid) to power fairness metrics and per-person breakdowns.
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
