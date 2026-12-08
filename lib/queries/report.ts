import { differenceInCalendarDays, format } from "date-fns";

import { DEFAULT_TIMEZONE } from "@/lib/constants";
import {
  categoryTotals,
  computeBalances,
  dailyTotals,
  perPersonConsumption,
  simplifyDebtsOptimal,
  toCalendarDay,
} from "@/lib/engine";
import { getCategoryMeta } from "@/lib/expenses/amount";
import type { DbExpenseCategory, MemberRow, StopRow, TripRow } from "@/types";
import { buildTripReportCsv } from "./report-csv";
import {
  buildPreCloseChecklist,
  toEngineInputs,
  type CategorySlice,
  type DailySpendPoint,
  type PersonReportRow,
  type PreCloseChecklist,
  type TripInsights,
  type TripReportData,
} from "./report-helpers";
import type { ExpenseWithShares } from "./selectors";

export { buildPreCloseChecklist, buildTripReportCsv };
export type {
  CategorySlice,
  DailySpendPoint,
  PersonReportRow,
  PreCloseChecklist,
  TripInsights,
  TripReportData,
};

/**
 * Derives the complete deterministic analysis report exclusively from `/lib/engine`.
 */
export function buildTripReport(
  trip: TripRow,
  members: readonly MemberRow[],
  stops: readonly StopRow[],
  expenses: readonly ExpenseWithShares[]
): TripReportData {
  const timeZone = trip.timezone || DEFAULT_TIMEZONE;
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
