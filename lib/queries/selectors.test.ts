import { describe, expect, it } from "vitest";

import {
  createTripBalancesSelector,
  selectTripDerivedBalances,
  type ExpenseWithShares,
} from "./selectors";
import type { MemberRow, StopRow, TripDetailData, TripRow } from "./trips";

const baseTrip: TripRow = {
  id: "trip-1",
  name: "Rajasthan Loop",
  origin: "Jaipur",
  destination: "Udaipur",
  start_date: "2026-02-01",
  end_date: "2026-02-06",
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
    upi_id: null,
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
    upi_id: null,
  },
  {
    id: "m-neha",
    trip_id: "trip-1",
    user_id: "u-neha",
    name: "Neha",
    color: "#F59E0B",
    role: "member",
    joined_at: "2026-02-04T11:00:00Z",
    left_at: null,
    upi_id: null,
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

const rajasthanExpenses: ExpenseWithShares[] = [
  {
    id: "e-hotel",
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
      {
        id: "sh1",
        expense_id: "e-hotel",
        member_id: "m-aman",
        share_minor: 3000_00,
        forced: false,
      },
      {
        id: "sh2",
        expense_id: "e-hotel",
        member_id: "m-riya",
        share_minor: 3000_00,
        forced: false,
      },
      {
        id: "sh3",
        expense_id: "e-hotel",
        member_id: "m-karan",
        share_minor: 3000_00,
        forced: false,
      },
    ],
  },
  {
    id: "e-dinner",
    trip_id: "trip-1",
    title: "Dinner",
    amount_minor: 2400_00,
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
      {
        id: "sh4",
        expense_id: "e-dinner",
        member_id: "m-aman",
        share_minor: 800_00,
        forced: false,
      },
      {
        id: "sh5",
        expense_id: "e-dinner",
        member_id: "m-riya",
        share_minor: 800_00,
        forced: false,
      },
      {
        id: "sh6",
        expense_id: "e-dinner",
        member_id: "m-karan",
        share_minor: 800_00,
        forced: false,
      },
    ],
  },
  {
    id: "e-scooter",
    trip_id: "trip-1",
    title: "Scooter Rental",
    amount_minor: 1200_00,
    category: "transport",
    spent_at: "2026-02-04T09:00:00Z",
    paid_by: "m-karan",
    split_type: "equal",
    kind: "actual",
    created_by: "u-karan",
    version: 1,
    deleted_at: null,
    created_at: "2026-02-04T09:00:00Z",
    updated_at: "2026-02-04T09:00:00Z",
    expense_shares: [
      {
        id: "sh7",
        expense_id: "e-scooter",
        member_id: "m-aman",
        share_minor: 300_00,
        forced: false,
      },
      {
        id: "sh8",
        expense_id: "e-scooter",
        member_id: "m-riya",
        share_minor: 300_00,
        forced: false,
      },
      {
        id: "sh9",
        expense_id: "e-scooter",
        member_id: "m-karan",
        share_minor: 300_00,
        forced: false,
      },
      {
        id: "sh10",
        expense_id: "e-scooter",
        member_id: "m-neha",
        share_minor: 300_00,
        forced: true,
      },
    ],
  },
  {
    id: "e-planned-safari",
    trip_id: "trip-1",
    title: "Planned Desert Safari",
    amount_minor: 8000_00,
    category: "activities",
    spent_at: "2026-02-05T10:00:00Z",
    paid_by: "m-aman",
    split_type: "equal",
    kind: "planned",
    created_by: "u-aman",
    version: 1,
    deleted_at: null,
    created_at: "2026-02-05T10:00:00Z",
    updated_at: "2026-02-05T10:00:00Z",
    expense_shares: [
      {
        id: "sh11",
        expense_id: "e-planned-safari",
        member_id: "m-aman",
        share_minor: 4000_00,
        forced: false,
      },
      {
        id: "sh12",
        expense_id: "e-planned-safari",
        member_id: "m-riya",
        share_minor: 4000_00,
        forced: false,
      },
    ],
  },
];

describe("selectTripDerivedBalances & createTripBalancesSelector", () => {
  it("computes sorted balances, paid/consumed drilldowns, KPIs, and transfers via /lib/engine", () => {
    const derived = selectTripDerivedBalances(
      baseTrip,
      members,
      stops,
      rajasthanExpenses,
      "u-aman",
      new Date("2026-02-03T12:00:00")
    );

    expect(derived.hasActualExpenses).toBe(true);
    expect(derived.totalSpentMinor).toBe(12600_00);
    expect(derived.plannedTotalMinor).toBe(8000_00);
    expect(derived.perPersonAverageMinor).toBe(3150_00);
    expect(derived.daysLeft).toBe(3);
    expect(derived.stopsCount).toBe(2);

    // Sorted by net descending: Aman (+4900), Neha (-300), Riya (-1700), Karan (-2900)
    expect(derived.ledger.map((l) => l.member.name)).toEqual(["Aman", "Neha", "Riya", "Karan"]);
    expect(derived.ledger[0]?.balance.net).toBe(4900_00);
    expect(derived.ledger[0]?.isCurrentUser).toBe(true);
    expect(derived.ledger[1]?.balance.net).toBe(-300_00);
    expect(derived.ledger[2]?.balance.net).toBe(-1700_00);
    expect(derived.ledger[3]?.balance.net).toBe(-2900_00);

    // Drilldown paid/consumed consistency + Admin override flag on Neha
    const nehaEntry = derived.ledger.find((l) => l.member.id === "m-neha")!;
    expect(nehaEntry.paidItems).toHaveLength(0);
    expect(nehaEntry.consumedItems).toHaveLength(1);
    expect(nehaEntry.consumedItems[0]?.forced).toBe(true);

    const amanEntry = derived.currentUserEntry!;
    expect(amanEntry.paidItems).toHaveLength(1);
    expect(amanEntry.consumedItems).toHaveLength(3);

    // Transfers zero all nets
    expect(derived.suggestedTransfers.length).toBeLessThanOrEqual(3);
    const totalTransferredToAman = derived.suggestedTransfers
      .filter((t) => t.to === "m-aman")
      .reduce((s, t) => s + t.amountMinor, 0);
    expect(totalTransferredToAman).toBe(4900_00);
  });

  it("handles zero-expense empty state cleanly", () => {
    const derived = selectTripDerivedBalances(baseTrip, members, stops, [], "u-riya");
    expect(derived.hasActualExpenses).toBe(false);
    expect(derived.totalSpentMinor).toBe(0);
    expect(derived.suggestedTransfers).toEqual([]);
    expect(derived.currentUserEntry?.balance.net).toBe(0);
  });

  it("memoises output by TripDetailData reference", () => {
    const selector = createTripBalancesSelector();
    const detail: TripDetailData = {
      trip: baseTrip,
      members,
      stops,
      expenses: rajasthanExpenses,
      settlements: [],
      currentUserId: "u-aman",
      currentMember: members[0] ?? null,
      isAdmin: true,
    };

    const first = selector(detail);
    const second = selector(detail);
    expect(first).toBe(second);

    const updated = selector({ ...detail, expenses: [] });
    expect(updated).not.toBe(first);
    expect(updated?.hasActualExpenses).toBe(false);
  });
});
