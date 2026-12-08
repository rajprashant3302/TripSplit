import { differenceInCalendarDays } from "date-fns";

import {
  computeBalances,
  simplifyDebts,
  type Expense as EngineExpense,
  type Member as EngineMember,
  type MemberBalance,
  type Transfer,
} from "@/lib/engine";
import type {
  ExpenseRow,
  ExpenseShareRow,
  MemberRow,
  StopRow,
  TripDetailData,
  TripRow,
} from "./trips";

export type ExpenseWithShares = ExpenseRow & { expense_shares: ExpenseShareRow[] };

export interface MemberPaidItem {
  expenseId: string;
  title: string;
  spentAt: string;
  category: ExpenseRow["category"];
  amountMinor: number;
}

export interface MemberConsumedItem {
  expenseId: string;
  title: string;
  spentAt: string;
  category: ExpenseRow["category"];
  shareMinor: number;
  forced: boolean;
}

export interface MemberLedgerEntry {
  member: MemberRow;
  balance: MemberBalance;
  isCurrentUser: boolean;
  paidItems: MemberPaidItem[];
  consumedItems: MemberConsumedItem[];
}

export interface TripDerivedBalances {
  hasActualExpenses: boolean;
  totalSpentMinor: number;
  plannedTotalMinor: number;
  perPersonAverageMinor: number;
  daysLeft: number | null;
  stopsCount: number;
  activeMemberCount: number;
  ledger: MemberLedgerEntry[];
  maxAbsNetMinor: number;
  currentUserEntry: MemberLedgerEntry | null;
  suggestedTransfers: Transfer[];
}

/**
 * Maps Supabase trip/member/expense rows into pure `/lib/engine` inputs and derives
 * sorted per-member balances, drilldown ledgers ("Why this balance?"), KPIs, and
 * "If everyone settled now" preview transfers via `computeBalances` & `simplifyDebts`.
 */
export function selectTripDerivedBalances(
  trip: TripRow,
  members: readonly MemberRow[],
  stops: readonly StopRow[],
  expenses: readonly ExpenseWithShares[],
  currentUserId: string | null,
  now: Date = new Date()
): TripDerivedBalances {
  const timeZone = trip.timezone || "Asia/Kolkata";

  const engineMembers: EngineMember[] = members.map((m) => ({
    id: m.id,
    name: m.name,
    joinedAt: m.joined_at,
    leftAt: m.left_at,
    role: m.role,
  }));

  const actualDbExpenses = expenses.filter((e) => e.kind === "actual" && !e.deleted_at);
  const plannedDbExpenses = expenses.filter((e) => e.kind === "planned" && !e.deleted_at);

  const engineExpenses: EngineExpense[] = actualDbExpenses.map((exp) => {
    const shares = exp.expense_shares ?? [];
    const participants = shares.map((s) => s.member_id);
    const forced = shares.filter((s) => s.forced).map((s) => s.member_id);
    const exact: Record<string, number> | undefined =
      exp.split_type === "exact"
        ? shares.reduce<Record<string, number>>((acc, s) => {
            acc[s.member_id] = s.share_minor;
            return acc;
          }, {})
        : undefined;

    return {
      id: exp.id,
      amountMinor: exp.amount_minor,
      spentAt: exp.spent_at,
      paidBy: exp.paid_by,
      splitType: exp.split_type,
      kind: exp.kind,
      participants,
      exact,
      forced,
      category: exp.category,
    };
  });

  const balancesById = computeBalances(engineExpenses, engineMembers, { timeZone });
  const suggestedTransfers = simplifyDebts(balancesById);

  const paidByMember = new Map<string, MemberPaidItem[]>();
  const consumedByMember = new Map<string, MemberConsumedItem[]>();
  for (const m of members) {
    paidByMember.set(m.id, []);
    consumedByMember.set(m.id, []);
  }

  for (const exp of actualDbExpenses) {
    const paidList = paidByMember.get(exp.paid_by);
    if (paidList) {
      paidList.push({
        expenseId: exp.id,
        title: exp.title,
        spentAt: exp.spent_at,
        category: exp.category,
        amountMinor: exp.amount_minor,
      });
    }

    for (const share of exp.expense_shares ?? []) {
      const consList = consumedByMember.get(share.member_id);
      if (consList) {
        consList.push({
          expenseId: exp.id,
          title: exp.title,
          spentAt: exp.spent_at,
          category: exp.category,
          shareMinor: share.share_minor,
          forced: share.forced,
        });
      }
    }
  }

  const ledger: MemberLedgerEntry[] = members.map((member) => {
    const balance = balancesById[member.id] ?? {
      memberId: member.id,
      paid: 0,
      owed: 0,
      net: 0,
    };
    return {
      member,
      balance,
      isCurrentUser: Boolean(currentUserId && member.user_id === currentUserId),
      paidItems: paidByMember.get(member.id) ?? [],
      consumedItems: consumedByMember.get(member.id) ?? [],
    };
  });

  // Sort by net descending (creditors at top, debtors at bottom); deterministic tie-break by name
  ledger.sort((a, b) => {
    if (b.balance.net !== a.balance.net) {
      return b.balance.net - a.balance.net;
    }
    return a.member.name.localeCompare(b.member.name);
  });

  const totalSpentMinor = actualDbExpenses.reduce((sum, e) => sum + e.amount_minor, 0);
  const plannedTotalMinor = plannedDbExpenses.reduce((sum, e) => sum + e.amount_minor, 0);
  const activeMemberCount = members.filter((m) => !m.left_at).length;
  const divisor = activeMemberCount > 0 ? activeMemberCount : Math.max(1, members.length);
  const perPersonAverageMinor = Math.round(totalSpentMinor / divisor);

  let daysLeft: number | null = null;
  if (trip.status === "closed") {
    daysLeft = 0;
  } else if (trip.end_date) {
    const endDate = new Date(`${trip.end_date}T00:00:00`);
    daysLeft = Math.max(0, differenceInCalendarDays(endDate, now));
  }

  const maxAbsNetMinor = Math.max(1, ...ledger.map((entry) => Math.abs(entry.balance.net)));

  const currentUserEntry = ledger.find((entry) => entry.isCurrentUser) ?? null;

  return {
    hasActualExpenses: actualDbExpenses.length > 0,
    totalSpentMinor,
    plannedTotalMinor,
    perPersonAverageMinor,
    daysLeft,
    stopsCount: stops.length,
    activeMemberCount,
    ledger,
    maxAbsNetMinor,
    currentUserEntry,
    suggestedTransfers,
  };
}

/**
 * Creates a reference-memoised selector over `TripDetailData` so components
 * recompute derived balances only when trip, members, stops, or expenses change.
 */
export function createTripBalancesSelector() {
  let lastData: TripDetailData | undefined;
  let lastResult: TripDerivedBalances | undefined;

  return (data: TripDetailData | undefined, now?: Date): TripDerivedBalances | null => {
    if (!data) return null;
    if (lastData === data && lastResult !== undefined) {
      return lastResult;
    }
    lastData = data;
    lastResult = selectTripDerivedBalances(
      data.trip,
      data.members,
      data.stops,
      data.expenses,
      data.currentUserId,
      now
    );
    return lastResult;
  };
}
