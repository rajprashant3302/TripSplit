import { differenceInCalendarDays, format } from "date-fns";

import {
  categoryTotals,
  computeBalances,
  dailyTotals,
  perPersonConsumption,
  simplifyDebtsOptimal,
  toCalendarDay,
  type Expense as EngineExpense,
  type Member as EngineMember,
  type Transfer,
} from "@/lib/engine";
import { getCategoryMeta } from "@/lib/expenses/amount";
import type { DbExpenseCategory } from "@/lib/supabase/database.types";
import type { ExpenseWithShares } from "./selectors";
import type { MemberRow, StopRow, TripRow } from "./trips";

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

function toEngineInputs(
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

/**
 * Derives the complete deterministic analysis report exclusively from `/lib/engine`.
 */
export function buildTripReport(
  trip: TripRow,
  members: readonly MemberRow[],
  stops: readonly StopRow[],
  expenses: readonly ExpenseWithShares[]
): TripReportData {
  const timeZone = trip.timezone || "Asia/Kolkata";
  const { engineMembers, actualExpenses, engineExpenses } = toEngineInputs(members, expenses);

  const balancesById = computeBalances(engineExpenses, engineMembers, { timeZone });
  const catTotalsMap = categoryTotals(engineExpenses);
  const dayTotalsMap = dailyTotals(engineExpenses, timeZone);
  const consumptionMap = perPersonConsumption(engineExpenses, engineMembers, { timeZone });
  const settlements = simplifyDebtsOptimal(balancesById);
  const checklist = buildPreCloseChecklist(members, expenses);

  const totalTripCostMinor = actualExpenses.reduce((sum, e) => sum + e.amount_minor, 0);
  const activeCount = members.filter((m) => !m.left_at).length;
  const divisor = activeCount > 0 ? activeCount : Math.max(1, members.length);
  const perPersonAverageMinor = Math.round(totalTripCostMinor / divisor);

  const dayKeys = Object.keys(dayTotalsMap);
  let daysCount = dayKeys.length;
  if (trip.start_date && trip.end_date) {
    const start = new Date(`${trip.start_date}T00:00:00`);
    const end = new Date(`${trip.end_date}T00:00:00`);
    daysCount = Math.max(1, differenceInCalendarDays(end, start) + 1);
  }

  // Category slices
  const categories: CategorySlice[] = Object.entries(catTotalsMap)
    .map(([catKey, amountMinor]) => {
      const cat = catKey as DbExpenseCategory;
      const meta = getCategoryMeta(cat);
      const percentage =
        totalTripCostMinor > 0 ? Math.round((amountMinor * 1000) / totalTripCostMinor) / 10 : 0;
      return {
        category: cat,
        label: meta.label,
        color: meta.dotColor,
        amountMinor,
        percentage,
      };
    })
    .sort((a, b) => b.amountMinor - a.amountMinor);

  // Top expense per calendar day
  const topExpenseByDay = new Map<string, { title: string; amountMinor: number }>();
  for (const exp of actualExpenses) {
    const day = toCalendarDay(exp.spent_at, timeZone);
    const prev = topExpenseByDay.get(day);
    if (!prev || exp.amount_minor > prev.amountMinor) {
      topExpenseByDay.set(day, { title: exp.title, amountMinor: exp.amount_minor });
    }
  }

  const dailyTrend: DailySpendPoint[] = Object.entries(dayTotalsMap).map(([day, amountMinor]) => {
    const top = topExpenseByDay.get(day);
    return {
      day,
      label: format(new Date(`${day}T00:00:00`), "dd MMM"),
      amountMinor,
      topExpenseTitle: top?.title ?? null,
      topExpenseMinor: top?.amountMinor ?? 0,
    };
  });

  // Daily personal consumption sparkline per member aligned to `dayKeys`
  const memberDaySpend = new Map<string, Map<string, number>>();
  for (const m of members) memberDaySpend.set(m.id, new Map());
  for (const exp of actualExpenses) {
    const day = toCalendarDay(exp.spent_at, timeZone);
    for (const share of exp.expense_shares ?? []) {
      const map = memberDaySpend.get(share.member_id);
      if (map) {
        map.set(day, (map.get(day) ?? 0) + share.share_minor);
      }
    }
  }

  const people: PersonReportRow[] = members
    .map((member) => {
      const bal = balancesById[member.id] ?? { memberId: member.id, paid: 0, owed: 0, net: 0 };
      const consumedMinor = consumptionMap[member.id] ?? bal.owed;
      const dayMap = memberDaySpend.get(member.id) ?? new Map<string, number>();
      const dailySparkline = dayKeys.map((d) => dayMap.get(d) ?? 0);
      return {
        member,
        paidMinor: bal.paid,
        consumedMinor,
        netMinor: bal.net,
        dailySparkline,
      };
    })
    .sort((a, b) => b.paidMinor - a.paidMinor || b.consumedMinor - a.consumedMinor);

  // Deterministic insights
  const memberById = new Map(members.map((m) => [m.id, m]));
  const biggestExpRow = actualExpenses.reduce<ExpenseWithShares | null>(
    (best, cur) => (!best || cur.amount_minor > best.amount_minor ? cur : best),
    null
  );

  const topSpenderEntry = people.reduce<PersonReportRow | null>(
    (best, cur) => (!best || cur.consumedMinor > best.consumedMinor ? cur : best),
    null
  );

  const costliestDayPoint = dailyTrend.reduce<DailySpendPoint | null>(
    (best, cur) => (!best || cur.amountMinor > best.amountMinor ? cur : best),
    null
  );

  const mostGenerousRow = people.reduce<PersonReportRow | null>((best, cur) => {
    if (!best) return cur;
    if (cur.netMinor !== best.netMinor) return cur.netMinor > best.netMinor ? cur : best;
    return cur.paidMinor > best.paidMinor ? cur : best;
  }, null);

  const insights: TripInsights = {
    biggestExpense: biggestExpRow
      ? {
          title: biggestExpRow.title,
          amountMinor: biggestExpRow.amount_minor,
          payerName: memberById.get(biggestExpRow.paid_by)?.name ?? "Member",
          day: toCalendarDay(biggestExpRow.spent_at, timeZone),
        }
      : null,
    topSpender:
      topSpenderEntry && topSpenderEntry.consumedMinor > 0
        ? {
            memberName: topSpenderEntry.member.name,
            consumedMinor: topSpenderEntry.consumedMinor,
          }
        : null,
    costliestDay: costliestDayPoint
      ? {
          day: costliestDayPoint.day,
          label: costliestDayPoint.label,
          amountMinor: costliestDayPoint.amountMinor,
        }
      : null,
    topCategory: categories[0] ?? null,
    mostGenerousPayer:
      mostGenerousRow && mostGenerousRow.paidMinor > 0
        ? {
            memberName: mostGenerousRow.member.name,
            paidMinor: mostGenerousRow.paidMinor,
            netMinor: mostGenerousRow.netMinor,
          }
        : null,
  };

  return {
    kpis: {
      totalTripCostMinor,
      perPersonAverageMinor,
      expenseCount: actualExpenses.length,
      daysCount,
      stopsCount: stops.length,
    },
    people,
    categories,
    dailyTrend,
    settlements,
    insights,
    checklist,
  };
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function minorToDecimalRupees(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(minor));
  const r = Math.floor(abs / 100);
  const p = abs % 100;
  return `${sign}${r}.${String(p).padStart(2, "0")}`;
}

/**
 * Generates a clean multi-section CSV export (Summary, Balances, Settlements, Expenses)
 * formatted from integer minor units without floating-point arithmetic.
 */
export function buildTripReportCsv(
  trip: TripRow,
  members: readonly MemberRow[],
  expenses: readonly ExpenseWithShares[],
  report: TripReportData
): string {
  const memberById = new Map(members.map((m) => [m.id, m.name]));
  const lines: string[] = [];

  lines.push(
    ["Trip", trip.name, "Code", trip.join_code, "Status", trip.status].map(escapeCsvCell).join(",")
  );
  lines.push(
    [
      "Total Spent (INR)",
      minorToDecimalRupees(report.kpis.totalTripCostMinor),
      "Per-Person Avg (INR)",
      minorToDecimalRupees(report.kpis.perPersonAverageMinor),
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push("");

  lines.push("Per-Person Summary");
  lines.push("Member,Paid (INR),Consumed (INR),Net (INR)");
  for (const row of report.people) {
    lines.push(
      [
        row.member.name,
        minorToDecimalRupees(row.paidMinor),
        minorToDecimalRupees(row.consumedMinor),
        minorToDecimalRupees(row.netMinor),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  lines.push("");

  lines.push("Recommended Settlements");
  lines.push("From,To,Amount (INR)");
  for (const t of report.settlements) {
    lines.push(
      [
        memberById.get(t.from) ?? t.from,
        memberById.get(t.to) ?? t.to,
        minorToDecimalRupees(t.amountMinor),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  lines.push("");

  lines.push("Expenses");
  lines.push("Date,Title,Category,Kind,Paid By,Amount (INR),Split Type");
  for (const exp of expenses.filter((e) => !e.deleted_at)) {
    lines.push(
      [
        exp.spent_at,
        exp.title,
        exp.category,
        exp.kind,
        memberById.get(exp.paid_by) ?? exp.paid_by,
        minorToDecimalRupees(exp.amount_minor),
        exp.split_type,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return lines.join("\n");
}
