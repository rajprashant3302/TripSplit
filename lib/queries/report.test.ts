import { describe, expect, it } from "vitest";

import { buildTripReport, buildTripReportCsv } from "./report";
import type { ExpenseWithShares } from "./selectors";
import type { MemberRow, StopRow, TripRow } from "./trips";

const trip: TripRow = {
  id: "trip-1",
  name: "Rajasthan Loop",
  origin: "Jaipur",
  destination: "Udaipur",
  start_date: "2026-02-01",
  end_date: "2026-02-05",
  currency: "INR",
  timezone: "UTC",
  join_code: "RAJ428",
  status: "open",
  closed_at: null,
  demo_key: null,
  created_by: "u-aman",
  created_at: "2026-02-01T00:00:00Z",
};

const members: MemberRow[] = [
  {
    id: "m-aman",
    trip_id: "trip-1",
    user_id: "u-aman",
    name: "Aman",
    color: "#4F46E5",
    role: "admin",
    joined_at: "2026-02-01T08:00:00Z",
    left_at: null,
    upi_id: "aman@okicici",
  },
  {
    id: "m-riya",
    trip_id: "trip-1",
    user_id: "u-riya",
    name: "Riya",
    color: "#FF6B4A",
    role: "member",
    joined_at: "2026-02-01T08:00:00Z",
    left_at: null,
    upi_id: null,
  },
  {
    id: "m-karan",
    trip_id: "trip-1",
    user_id: "u-karan",
    name: "Karan",
    color: "#10B981",
    role: "member",
    joined_at: "2026-02-01T08:00:00Z",
    left_at: null,
    upi_id: "karan@okaxis",
  },
];

const stops: StopRow[] = [
  {
    id: "s-1",
    trip_id: "trip-1",
    position: 1,
    name: "Jaipur",
    lat: 26.9124,
    lng: 75.7873,
    arrive_at: null,
    depart_at: null,
    stay_minutes: null,
    notes: "",
    mode_to_next: "car",
    version: 1,
    created_at: "2026-02-01T00:00:00Z",
    updated_at: "2026-02-01T00:00:00Z",
  },
  {
    id: "s-2",
    trip_id: "trip-1",
    position: 2,
    name: "Udaipur",
    lat: 24.5854,
    lng: 73.7125,
    arrive_at: null,
    depart_at: null,
    stay_minutes: null,
    notes: "",
    mode_to_next: "car",
    version: 1,
    created_at: "2026-02-01T00:00:00Z",
    updated_at: "2026-02-01T00:00:00Z",
  },
];

const expenses: ExpenseWithShares[] = [
  {
    id: "e1",
    trip_id: "trip-1",
    title: "Hotel Stay",
    amount_minor: 9000_00,
    category: "stay",
    spent_at: "2026-02-01T18:00:00Z",
    paid_by: "m-aman",
    split_type: "equal",
    kind: "actual",
    created_by: "u-aman",
    version: 1,
    deleted_at: null,
    created_at: "2026-02-01T18:00:00Z",
    updated_at: "2026-02-01T18:00:00Z",
    expense_shares: [
      { id: "1", expense_id: "e1", member_id: "m-aman", share_minor: 3000_00, forced: false },
      { id: "2", expense_id: "e1", member_id: "m-riya", share_minor: 3000_00, forced: false },
      { id: "3", expense_id: "e1", member_id: "m-karan", share_minor: 3000_00, forced: true },
    ],
  },
  {
    id: "e2",
    trip_id: "trip-1",
    title: "Dinner",
    amount_minor: 3000_00,
    category: "food",
    spent_at: "2026-02-02T20:00:00Z",
    paid_by: "m-riya",
    split_type: "equal",
    kind: "actual",
    created_by: "u-riya",
    version: 1,
    deleted_at: null,
    created_at: "2026-02-02T20:00:00Z",
    updated_at: "2026-02-02T20:00:00Z",
    expense_shares: [
      { id: "4", expense_id: "e2", member_id: "m-aman", share_minor: 1000_00, forced: false },
      { id: "5", expense_id: "e2", member_id: "m-riya", share_minor: 1000_00, forced: false },
      { id: "6", expense_id: "e2", member_id: "m-karan", share_minor: 1000_00, forced: false },
    ],
  },
  {
    id: "e3",
    trip_id: "trip-1",
    title: "Planned Safari",
    amount_minor: 6000_00,
    category: "activities",
    spent_at: "2026-02-03T10:00:00Z",
    paid_by: "m-aman",
    split_type: "equal",
    kind: "planned",
    created_by: "u-aman",
    version: 1,
    deleted_at: null,
    created_at: "2026-02-03T10:00:00Z",
    updated_at: "2026-02-03T10:00:00Z",
    expense_shares: [
      { id: "7", expense_id: "e3", member_id: "m-aman", share_minor: 3000_00, forced: false },
      { id: "8", expense_id: "e3", member_id: "m-riya", share_minor: 3000_00, forced: false },
    ],
  },
];

describe("buildTripReport & buildTripReportCsv", () => {
  it("computes KPIs, categories, daily trend, insights, and pre-close checklist from /lib/engine", () => {
    const report = buildTripReport(trip, members, stops, expenses);

    expect(report.kpis).toEqual({
      totalTripCostMinor: 12000_00,
      perPersonAverageMinor: 4000_00,
      expenseCount: 2,
      daysCount: 5,
      stopsCount: 2,
    });

    expect(report.categories[0]?.category).toBe("stay");
    expect(report.categories[0]?.percentage).toBe(75);
    expect(report.categories[1]?.category).toBe("food");
    expect(report.categories[1]?.percentage).toBe(25);

    expect(report.dailyTrend).toHaveLength(2);
    expect(report.dailyTrend[0]?.topExpenseTitle).toBe("Hotel Stay");
    expect(report.dailyTrend[1]?.topExpenseTitle).toBe("Dinner");

    expect(report.insights.biggestExpense?.title).toBe("Hotel Stay");
    expect(report.insights.costliestDay?.day).toBe("2026-02-01");
    expect(report.insights.topCategory?.category).toBe("stay");
    expect(report.insights.mostGenerousPayer?.memberName).toBe("Aman");

    // Pre-close checklist flags
    expect(report.checklist.membersWithoutUpi.map((m) => m.name)).toEqual(["Riya"]);
    expect(report.checklist.forcedExpenses).toHaveLength(1);
    expect(report.checklist.plannedExpenses).toHaveLength(1);
    expect(report.checklist.hasWarnings).toBe(true);
  });

  it("exports multi-section CSV with INR formatting", () => {
    const report = buildTripReport(trip, members, stops, expenses);
    const csv = buildTripReportCsv(trip, members, expenses, report);
    expect(csv).toContain("Rajasthan Loop");
    expect(csv).toContain("12000.00");
    expect(csv).toContain("Aman,9000.00,4000.00,5000.00");
    expect(csv).toContain("Hotel Stay");
  });
});
