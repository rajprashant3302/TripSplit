import type { Expense as EngineExpense, Member as EngineMember, Transfer } from "@/lib/engine";
import type { DbExpenseCategory, MemberRow } from "@/types";
import type { ExpenseWithShares } from "./selectors";

export interface CategorySlice {
  category: DbExpenseCategory;
  label: string;
  color: string;
  amountMinor: number;
  percentage: number;
}

export interface DailySpendPoint {
  day: string;
  label: string;
  amountMinor: number;
  topExpenseTitle: string | null;
  topExpenseMinor: number;
}

export interface PersonReportRow {
  member: MemberRow;
  paidMinor: number;
  consumedMinor: number;
  netMinor: number;
  dailySparkline: number[];
}

export interface PreCloseChecklist {
  membersWithoutUpi: MemberRow[];
  forcedExpenses: ExpenseWithShares[];
  plannedExpenses: ExpenseWithShares[];
  plannedTotalMinor: number;
  hasWarnings: boolean;
}

export interface TripInsights {
  biggestExpense: {
    title: string;
    amountMinor: number;
    payerName: string;
    day: string;
  } | null;
  topSpender: {
    memberName: string;
    consumedMinor: number;
  } | null;
  costliestDay: {
    day: string;
    label: string;
    amountMinor: number;
  } | null;
  topCategory: CategorySlice | null;
  mostGenerousPayer: {
    memberName: string;
    paidMinor: number;
    netMinor: number;
  } | null;
}

export interface TripReportData {
  kpis: {
    totalTripCostMinor: number;
    perPersonAverageMinor: number;
    expenseCount: number;
    daysCount: number;
    stopsCount: number;
  };
  people: PersonReportRow[];
  categories: CategorySlice[];
  dailyTrend: DailySpendPoint[];
  settlements: Transfer[];
  insights: TripInsights;
  checklist: PreCloseChecklist;
}

export function toEngineInputs(
  members: readonly MemberRow[],
  expenses: readonly ExpenseWithShares[]
): {
  engineMembers: EngineMember[];
  actualExpenses: ExpenseWithShares[];
  engineExpenses: EngineExpense[];
} {
  const engineMembers: EngineMember[] = members.map((m) => ({
    id: m.id,
    name: m.name,
    joinedAt: m.joined_at,
    leftAt: m.left_at,
    role: m.role,
  }));

  const actualExpenses = expenses.filter((e) => e.kind === "actual" && !e.deleted_at);
  const engineExpenses: EngineExpense[] = actualExpenses.map((exp) => {
    const shares = exp.expense_shares ?? [];
    return {
      id: exp.id,
      amountMinor: exp.amount_minor,
      spentAt: exp.spent_at,
      paidBy: exp.paid_by,
      splitType: exp.split_type,
      kind: exp.kind,
      participants: shares.map((s) => s.member_id),
      exact:
        exp.split_type === "exact"
          ? shares.reduce<Record<string, number>>((acc, s) => {
              acc[s.member_id] = s.share_minor;
              return acc;
            }, {})
          : undefined,
      forced: shares.filter((s) => s.forced).map((s) => s.member_id),
      category: exp.category,
    };
  });

  return { engineMembers, actualExpenses, engineExpenses };
}

/**
 * Computes the admin pre-close checklist flags using pure trip/member/expense state.
 */
export function buildPreCloseChecklist(
  members: readonly MemberRow[],
  expenses: readonly ExpenseWithShares[]
): PreCloseChecklist {
  const membersWithoutUpi = members.filter(
    (m) => !m.left_at && (!m.upi_id || m.upi_id.trim() === "")
  );
  const forcedExpenses = expenses.filter(
    (e) => !e.deleted_at && e.kind === "actual" && e.expense_shares.some((s) => s.forced)
  );
  const plannedExpenses = expenses.filter((e) => !e.deleted_at && e.kind === "planned");
  const plannedTotalMinor = plannedExpenses.reduce((s, e) => s + e.amount_minor, 0);

  return {
    membersWithoutUpi,
    forcedExpenses,
    plannedExpenses,
    plannedTotalMinor,
    hasWarnings:
      membersWithoutUpi.length > 0 || forcedExpenses.length > 0 || plannedExpenses.length > 0,
  };
}
