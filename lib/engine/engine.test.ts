import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  buildShares,
  categoryTotals,
  computeBalances,
  computeFairnessScore,
  countNaivePairwiseTransfers,
  dailyTotals,
  explainSimplifyDebts,
  hashSeed,
  isEligible,
  perPersonConsumption,
  simplifyDebts,
  simplifyDebtsOptimal,
  splitEqual,
  toCalendarDay,
  validateExact,
  type Expense,
  type Member,
  type Transfer,
} from "./index";

function makeMember(id: string, overrides: Partial<Member> = {}): Member {
  return {
    id,
    name: id.toUpperCase(),
    joinedAt: "2026-01-01T00:00:00Z",
    leftAt: null,
    role: "member",
    ...overrides,
  };
}

function applyTransfers(
  initialNet: Record<string, number>,
  transfers: readonly Transfer[]
): Record<string, number> {
  const net = { ...initialNet };
  for (const t of transfers) {
    net[t.from] = (net[t.from] ?? 0) + t.amountMinor;
    net[t.to] = (net[t.to] ?? 0) - t.amountMinor;
  }
  return net;
}

describe("toCalendarDay & isEligible", () => {
  it("converts ISO timestamps to calendar days in UTC and Asia/Kolkata", () => {
    expect(toCalendarDay("2026-01-04T20:00:00Z", "UTC")).toBe("2026-01-04");
    expect(toCalendarDay("2026-01-04T20:00:00Z", "Asia/Kolkata")).toBe("2026-01-05");
  });

  it("throws on invalid ISO date", () => {
    expect(() => toCalendarDay("not-a-date")).toThrow();
  });

  it("considers member eligible on the exact day they joined even if expense is earlier in the day", () => {
    const neha = makeMember("neha", { joinedAt: "2026-01-04T18:00:00Z" });
    expect(isEligible(neha, "2026-01-04T06:00:00Z")).toBe(true);
  });

  it("marks member ineligible before their join day", () => {
    const neha = makeMember("neha", { joinedAt: "2026-01-04T10:00:00Z" });
    expect(isEligible(neha, "2026-01-03T23:59:59Z")).toBe(false);
  });

  it("marks member eligible strictly before leftAt and ineligible at or after leftAt", () => {
    const karan = makeMember("karan", {
      joinedAt: "2026-01-01T00:00:00Z",
      leftAt: "2026-01-03T12:00:00Z",
    });
    expect(isEligible(karan, "2026-01-03T11:59:59Z")).toBe(true);
    expect(isEligible(karan, "2026-01-03T12:00:00Z")).toBe(false);
    expect(isEligible(karan, "2026-01-03T14:00:00Z")).toBe(false);
  });

  it("returns false for malformed timestamps", () => {
    const bad = makeMember("bad", { joinedAt: "invalid" });
    expect(isEligible(bad, "2026-01-01T00:00:00Z")).toBe(false);
    expect(isEligible(makeMember("ok"), "invalid")).toBe(false);
  });
});

describe("splitEqual & hashSeed", () => {
  it("produces consistent 32-bit unsigned hashes", () => {
    expect(hashSeed("exp-1")).toBe(hashSeed("exp-1"));
    expect(hashSeed("exp-1")).not.toBe(hashSeed("exp-2"));
  });

  it("splits exact multiples evenly", () => {
    expect(splitEqual(9000, ["a", "b", "c"], "exp-1")).toEqual({
      a: 3000,
      b: 3000,
      c: 3000,
    });
  });

  it("splits 0 paise evenly", () => {
    expect(splitEqual(0, ["a", "b", "c"], "exp-0")).toEqual({ a: 0, b: 0, c: 0 });
  });

  it("distributes remainder paise cleanly and sums to totalMinor", () => {
    const res = splitEqual(10000, ["a", "b", "c"], "seed-x");
    const values = Object.values(res);
    expect(values.reduce((s, v) => s + v, 0)).toBe(10000);
    expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
  });

  it("rotates remainder recipient across different seeds", () => {
    const extraReceiver = new Set<string>();
    for (let i = 0; i < 30; i += 1) {
      const shares = splitEqual(10, ["a", "b", "c"], `expense-${i}`);
      const maxMember = Object.entries(shares).find(([, v]) => v === 4)?.[0];
      if (maxMember) extraReceiver.add(maxMember);
    }
    expect(extraReceiver.size).toBe(3);
  });

  it("deduplicates duplicate memberIds", () => {
    expect(splitEqual(100, ["a", "a", "b"], "seed-dup")).toEqual({ a: 50, b: 50 });
  });

  it("is independent of input member array ordering", () => {
    const s1 = splitEqual(101, ["c", "a", "b"], "exp-order");
    const s2 = splitEqual(101, ["a", "b", "c"], "exp-order");
    expect(s1).toEqual(s2);
  });

  it("throws on empty members or invalid total", () => {
    expect(() => splitEqual(100, [], "seed")).toThrow();
    expect(() => splitEqual(-1, ["a"], "seed")).toThrow();
    expect(() => splitEqual(10.5, ["a"], "seed")).toThrow();
  });
});

describe("validateExact", () => {
  it("succeeds when integer shares sum to totalMinor", () => {
    const res = validateExact(1000, { a: 600, b: 400 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual({ a: 600, b: 400 });
    }
  });

  it("rejects mismatched sums", () => {
    const res = validateExact(1000, { a: 600, b: 399 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("SHARES_MISMATCH");
  });

  it("rejects negative shares", () => {
    const res = validateExact(1000, { a: 1200, b: -200 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NEGATIVE_SHARE");
  });

  it("rejects non-integer shares", () => {
    const res = validateExact(100, { a: 50.5, b: 49.5 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NON_INTEGER_AMOUNT");
  });

  it("rejects negative or non-integer totalMinor", () => {
    expect(validateExact(-10, { a: -10 }).ok).toBe(false);
    expect(validateExact(10.5, { a: 10.5 }).ok).toBe(false);
  });
});

describe("buildShares", () => {
  const aman = makeMember("aman", { role: "admin" });
  const riya = makeMember("riya");
  const nehaLate = makeMember("neha", { joinedAt: "2026-01-04T09:00:00Z" });
  const karanLeft = makeMember("karan", { leftAt: "2026-01-02T12:00:00Z" });
  const crew = [aman, riya, nehaLate, karanLeft];

  it("builds equal shares for eligible members with forced=false", () => {
    const expense: Expense = {
      id: "e1",
      amountMinor: 30000,
      spentAt: "2026-01-02T10:00:00Z",
      paidBy: "aman",
      splitType: "equal",
      kind: "actual",
      participants: ["aman", "riya", "karan"],
      category: "food",
    };
    const res = buildShares(expense, crew, false);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual([
        { memberId: "aman", amountMinor: 10000, forced: false },
        { memberId: "riya", amountMinor: 10000, forced: false },
        { memberId: "karan", amountMinor: 10000, forced: false },
      ]);
    }
  });

  it("rejects non-admin including an ineligible member", () => {
    const expense: Expense = {
      id: "e2",
      amountMinor: 30000,
      spentAt: "2026-01-02T10:00:00Z",
      paidBy: "aman",
      splitType: "equal",
      kind: "actual",
      participants: ["aman", "riya", "neha"],
      category: "stay",
    };
    const res = buildShares(expense, crew, false);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INELIGIBLE_MEMBER");
  });

  it("rejects non-admin even if forced array is passed", () => {
    const expense: Expense = {
      id: "e2b",
      amountMinor: 20000,
      spentAt: "2026-01-02T10:00:00Z",
      paidBy: "aman",
      splitType: "equal",
      kind: "actual",
      participants: ["aman", "neha"],
      forced: ["neha"],
      category: "stay",
    };
    const res = buildShares(expense, crew, false);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INELIGIBLE_MEMBER");
  });

  it("allows admin force-include and marks forced=true", () => {
    const expense: Expense = {
      id: "e3",
      amountMinor: 20000,
      spentAt: "2026-01-02T10:00:00Z",
      paidBy: "aman",
      splitType: "equal",
      kind: "actual",
      participants: ["aman", "neha"],
      forced: ["neha"],
      category: "stay",
    };
    const res = buildShares(expense, crew, true);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual([
        { memberId: "aman", amountMinor: 10000, forced: false },
        { memberId: "neha", amountMinor: 10000, forced: true },
      ]);
    }
  });

  it("uses explicit participant list for planned costs without rejecting future joiners", () => {
    const expense: Expense = {
      id: "e-plan",
      amountMinor: 40000,
      spentAt: "2026-01-01T10:00:00Z",
      paidBy: "aman",
      splitType: "equal",
      kind: "planned",
      participants: ["aman", "riya", "neha", "karan"],
      category: "activities",
    };
    const res = buildShares(expense, crew, false);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toHaveLength(4);
      expect(res.value.every((s) => s.amountMinor === 10000 && !s.forced)).toBe(true);
    }
  });

  it("handles exact splits and rejects missing or mismatched exact shares", () => {
    const good: Expense = {
      id: "e4",
      amountMinor: 5000,
      spentAt: "2026-01-02T10:00:00Z",
      paidBy: "aman",
      splitType: "exact",
      kind: "actual",
      participants: ["aman", "riya"],
      exact: { aman: 3500, riya: 1500 },
      category: "food",
    };
    const resGood = buildShares(good, crew, false);
    expect(resGood.ok).toBe(true);

    const badSum: Expense = { ...good, exact: { aman: 3500, riya: 1000 } };
    expect(buildShares(badSum, crew, false).ok).toBe(false);

    const extraMember: Expense = {
      ...good,
      exact: { aman: 3000, riya: 1000, karan: 1000 },
    };
    const resExtra = buildShares(extraMember, crew, false);
    expect(resExtra.ok).toBe(false);
    if (!resExtra.ok) expect(resExtra.error.code).toBe("UNEXPECTED_EXACT_MEMBER");
  });

  it("rejects unknown payer, unknown member, empty participants, and invalid amount", () => {
    const base: Expense = {
      id: "e5",
      amountMinor: 1000,
      spentAt: "2026-01-02T10:00:00Z",
      paidBy: "aman",
      splitType: "equal",
      kind: "actual",
      participants: ["aman"],
      category: "other",
    };
    expect(buildShares({ ...base, paidBy: "ghost" }, crew, false).ok).toBe(false);
    expect(buildShares({ ...base, participants: ["ghost"] }, crew, false).ok).toBe(false);
    expect(buildShares({ ...base, participants: [] }, crew, false).ok).toBe(false);
    expect(buildShares({ ...base, amountMinor: -5 }, crew, false).ok).toBe(false);
    expect(buildShares({ ...base, amountMinor: 12.3 }, crew, false).ok).toBe(false);
  });
});

describe("Named Scenarios", () => {
  it("Rajasthan scenario: Aman, Riya, Karan, Neha joins Day 4 -> nets +4900, -1700, -2900, -300 INR", () => {
    const members: Member[] = [
      makeMember("aman", { name: "Aman", joinedAt: "2026-02-01T08:00:00Z", role: "admin" }),
      makeMember("riya", { name: "Riya", joinedAt: "2026-02-01T08:00:00Z" }),
      makeMember("karan", { name: "Karan", joinedAt: "2026-02-01T08:00:00Z" }),
      makeMember("neha", { name: "Neha", joinedAt: "2026-02-04T11:00:00Z" }),
    ];

    const expenses: Expense[] = [
      {
        id: "hotel",
        amountMinor: 9000_00,
        spentAt: "2026-02-01T18:00:00Z",
        paidBy: "aman",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan"],
        category: "stay",
      },
      {
        id: "dinner",
        amountMinor: 2400_00,
        spentAt: "2026-02-02T20:00:00Z",
        paidBy: "riya",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan"],
        category: "food",
      },
      {
        id: "scooter",
        amountMinor: 1200_00,
        spentAt: "2026-02-04T09:00:00Z",
        paidBy: "karan",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan", "neha"],
        category: "transport",
      },
    ];

    const balances = computeBalances(expenses, members);

    expect(balances.aman?.net).toBe(4900_00);
    expect(balances.riya?.net).toBe(-1700_00);
    expect(balances.karan?.net).toBe(-2900_00);
    expect(balances.neha?.net).toBe(-300_00);

    const transfers = simplifyDebts(balances);
    expect(transfers).toHaveLength(3);
    const settled = applyTransfers(
      {
        aman: balances.aman!.net,
        riya: balances.riya!.net,
        karan: balances.karan!.net,
        neha: balances.neha!.net,
      },
      transfers
    );
    expect(Object.values(settled).every((v) => v === 0)).toBe(true);
  });

  it("Circular debt A->B->C->A simplifies to 0 transfers", () => {
    const members = [makeMember("a"), makeMember("b"), makeMember("c")];
    const expenses: Expense[] = [
      {
        id: "ab",
        amountMinor: 500_00,
        spentAt: "2026-03-01T10:00:00Z",
        paidBy: "a",
        splitType: "exact",
        kind: "actual",
        participants: ["b"],
        exact: { b: 500_00 },
        category: "other",
      },
      {
        id: "bc",
        amountMinor: 500_00,
        spentAt: "2026-03-01T11:00:00Z",
        paidBy: "b",
        splitType: "exact",
        kind: "actual",
        participants: ["c"],
        exact: { c: 500_00 },
        category: "other",
      },
      {
        id: "ca",
        amountMinor: 500_00,
        spentAt: "2026-03-01T12:00:00Z",
        paidBy: "c",
        splitType: "exact",
        kind: "actual",
        participants: ["a"],
        exact: { a: 500_00 },
        category: "other",
      },
    ];

    const balances = computeBalances(expenses, members);
    expect(balances.a?.net).toBe(0);
    expect(balances.b?.net).toBe(0);
    expect(balances.c?.net).toBe(0);
    expect(simplifyDebts(balances)).toEqual([]);
    expect(simplifyDebtsOptimal(balances)).toEqual([]);
  });

  it("Member leaves early: excluded from later expenses by non-admin, excluded in balances", () => {
    const members = [
      makeMember("a", { role: "admin" }),
      makeMember("b"),
      makeMember("c", { leftAt: "2026-03-02T10:00:00Z" }),
    ];

    const beforeLeave: Expense = {
      id: "day1",
      amountMinor: 300_00,
      spentAt: "2026-03-01T15:00:00Z",
      paidBy: "a",
      splitType: "equal",
      kind: "actual",
      participants: ["a", "b", "c"],
      category: "food",
    };

    const afterLeave: Expense = {
      id: "day2",
      amountMinor: 300_00,
      spentAt: "2026-03-02T10:00:00Z",
      paidBy: "a",
      splitType: "equal",
      kind: "actual",
      participants: ["a", "b", "c"],
      category: "food",
    };

    expect(buildShares(beforeLeave, members, false).ok).toBe(true);
    expect(buildShares(afterLeave, members, false).ok).toBe(false);

    const validAfterLeave: Expense = { ...afterLeave, participants: ["a", "b"] };
    const balances = computeBalances([beforeLeave, validAfterLeave], members);
    expect(balances.c?.owed).toBe(100_00);
    expect(balances.b?.owed).toBe(250_00);
    expect(balances.a?.net).toBe(350_00);
  });

  it("Payer outside the split: payer credits full amount with 0 consumption", () => {
    const members = [makeMember("payer"), makeMember("x"), makeMember("y")];
    const expense: Expense = {
      id: "gift",
      amountMinor: 1000_00,
      spentAt: "2026-04-01T12:00:00Z",
      paidBy: "payer",
      splitType: "equal",
      kind: "actual",
      participants: ["x", "y"],
      category: "shopping",
    };
    const balances = computeBalances([expense], members);
    expect(balances.payer).toEqual({
      memberId: "payer",
      paid: 1000_00,
      owed: 0,
      net: 1000_00,
    });
    expect(balances.x?.net).toBe(-500_00);
    expect(balances.y?.net).toBe(-500_00);
  });

  it("Admin force-include: charges ineligible member when actorIsAdmin=true and ignores planned in balances", () => {
    const members = [
      makeMember("admin", { role: "admin" }),
      makeMember("late", { joinedAt: "2026-05-05T00:00:00Z" }),
    ];
    const forcedActual: Expense = {
      id: "flight-advance",
      amountMinor: 10000_00,
      spentAt: "2026-05-01T10:00:00Z",
      paidBy: "admin",
      splitType: "equal",
      kind: "actual",
      participants: ["admin", "late"],
      forced: ["late"],
      category: "transport",
    };
    const plannedFuture: Expense = {
      id: "planned-safari",
      amountMinor: 6000_00,
      spentAt: "2026-05-02T10:00:00Z",
      paidBy: "admin",
      splitType: "equal",
      kind: "planned",
      participants: ["admin", "late"],
      category: "activities",
    };

    const sharesRes = buildShares(forcedActual, members, true);
    expect(sharesRes.ok).toBe(true);
    if (sharesRes.ok) {
      expect(sharesRes.value.find((s) => s.memberId === "late")?.forced).toBe(true);
    }

    const balances = computeBalances([forcedActual, plannedFuture], members);
    expect(balances.admin?.net).toBe(5000_00);
    expect(balances.late?.net).toBe(-5000_00);
  });
});

describe("Analytics: categoryTotals, dailyTotals, perPersonConsumption", () => {
  const members = [makeMember("a"), makeMember("b")];
  const expenses: Expense[] = [
    {
      id: "1",
      amountMinor: 1000,
      spentAt: "2026-06-01T19:00:00Z", // 2026-06-02 00:30 IST
      paidBy: "a",
      splitType: "equal",
      kind: "actual",
      participants: ["a", "b"],
      category: "food",
    },
    {
      id: "2",
      amountMinor: 2000,
      spentAt: "2026-06-01T10:00:00Z", // 2026-06-01 15:30 IST
      paidBy: "b",
      splitType: "exact",
      kind: "actual",
      participants: ["a", "b"],
      exact: { a: 1500, b: 500 },
      category: "stay",
    },
    {
      id: "3",
      amountMinor: 5000,
      spentAt: "2026-06-02T10:00:00Z",
      paidBy: "a",
      splitType: "equal",
      kind: "planned",
      participants: ["a", "b"],
      category: "activities",
    },
  ];

  it("aggregates category totals for actual expenses by default", () => {
    expect(categoryTotals(expenses)).toEqual({ food: 1000, stay: 2000 });
    expect(categoryTotals(expenses, { kind: "planned" })).toEqual({ activities: 5000 });
  });

  it("buckets dailyTotals by calendar day in the trip timezone and sorts chronologically", () => {
    expect(dailyTotals(expenses, "UTC")).toEqual({ "2026-06-01": 3000 });
    expect(dailyTotals(expenses, "Asia/Kolkata")).toEqual({
      "2026-06-01": 2000,
      "2026-06-02": 1000,
    });
  });

  it("computes perPersonConsumption accurately", () => {
    expect(perPersonConsumption(expenses, members)).toEqual({
      a: 2000,
      b: 1000,
    });
  });
});

describe("simplifyDebts & simplifyDebtsOptimal", () => {
  it("breaks ties deterministically by memberId", () => {
    const net = { b: 100, a: 100, d: -100, c: -100 };
    expect(simplifyDebts(net)).toEqual([
      { from: "c", to: "a", amountMinor: 100 },
      { from: "d", to: "b", amountMinor: 100 },
    ]);
  });

  it("throws when nets do not sum to zero", () => {
    expect(() => simplifyDebts({ a: 100, b: -99 })).toThrow();
    expect(() => simplifyDebtsOptimal({ a: 100, b: -99 })).toThrow();
  });

  it("optimal DP finds fewer transfers than greedy when disjoint zero-sum subgroups exist", () => {
    // Greedy pairs +10 with -7 first (leaving +3), creating 4 transfers;
    // optimal splits {a:+10, d:-4, e:-6} and {b:+5, c:+2, f:-7} -> 4? Wait:
    // Subgroup 1: {+10, -4, -6} (2 transfers), Subgroup 2: {+5, +2, -7} (2 transfers) -> 4 vs greedy 5!
    const net = {
      a: 10,
      b: 5,
      c: 2,
      d: -4,
      e: -6,
      f: -7,
    };
    const greedy = simplifyDebts(net);
    const optimal = simplifyDebtsOptimal(net);
    expect(greedy).toHaveLength(5);
    expect(optimal).toHaveLength(4);
    expect(Object.values(applyTransfers(net, optimal)).every((v) => v === 0)).toBe(true);
  });

  it("falls back cleanly to greedy when non-zero members > 12", () => {
    const net: Record<string, number> = {};
    for (let i = 0; i < 13; i += 1) {
      net[`u${i}`] = i === 0 ? 1200 : -100;
    }
    const greedy = simplifyDebts(net);
    const optimal = simplifyDebtsOptimal(net);
    expect(optimal).toEqual(greedy);
    expect(optimal).toHaveLength(12);
  });

  it("accepts MemberBalance[] array input directly", () => {
    const transfers = simplifyDebts([
      { memberId: "a", net: 500 },
      { memberId: "b", net: -500 },
    ]);
    expect(transfers).toEqual([{ from: "b", to: "a", amountMinor: 500 }]);
  });

  it("ignores zero-balance members in both greedy and optimal solvers", () => {
    const net = { a: 500, b: 0, c: -500, d: 0 };
    expect(simplifyDebts(net)).toEqual([{ from: "c", to: "a", amountMinor: 500 }]);
    expect(simplifyDebtsOptimal(net)).toEqual([{ from: "c", to: "a", amountMinor: 500 }]);
  });

  it("rejects non-integer net values", () => {
    expect(() => simplifyDebts({ a: 10.5, b: -10.5 })).toThrow();
    expect(() => simplifyDebtsOptimal({ a: 10.5, b: -10.5 })).toThrow();
  });

  it("splits 1 paisa deterministically without losing precision", () => {
    const res = splitEqual(1, ["a", "b", "c"], "one-paisa");
    expect(Object.values(res).reduce((a, b) => a + b, 0)).toBe(1);
    expect(Object.values(res).filter((v) => v === 1)).toHaveLength(1);
  });

  it("handles single-member split", () => {
    expect(splitEqual(12345, ["solo"], "solo-seed")).toEqual({ solo: 12345 });
  });

  it("handles empty expenses array in balances and analytics", () => {
    const members = [makeMember("a"), makeMember("b")];
    expect(computeBalances([], members)).toEqual({
      a: { memberId: "a", paid: 0, owed: 0, net: 0 },
      b: { memberId: "b", paid: 0, owed: 0, net: 0 },
    });
    expect(categoryTotals([])).toEqual({});
    expect(dailyTotals([])).toEqual({});
    expect(perPersonConsumption([], members)).toEqual({ a: 0, b: 0 });
  });

  it("rejects exact split when exact map is missing", () => {
    const members = [makeMember("a"), makeMember("b")];
    const exp: Expense = {
      id: "missing-exact",
      amountMinor: 1000,
      spentAt: "2026-01-01T10:00:00Z",
      paidBy: "a",
      splitType: "exact",
      kind: "actual",
      participants: ["a", "b"],
      category: "food",
    };
    const res = buildShares(exp, members, false);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("EXACT_SHARES_REQUIRED");
  });

  it("rejects invalid spentAt date in buildShares", () => {
    const members = [makeMember("a")];
    const exp: Expense = {
      id: "bad-date",
      amountMinor: 1000,
      spentAt: "not-iso",
      paidBy: "a",
      splitType: "equal",
      kind: "actual",
      participants: ["a"],
      category: "other",
    };
    const res = buildShares(exp, members, false);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INVALID_DATE");
  });

  it("includes planned expenses when includePlanned or kind='all' is passed", () => {
    const members = [makeMember("a"), makeMember("b")];
    const exp: Expense = {
      id: "planned-1",
      amountMinor: 1000,
      spentAt: "2026-01-01T10:00:00Z",
      paidBy: "a",
      splitType: "equal",
      kind: "planned",
      participants: ["a", "b"],
      category: "stay",
    };
    expect(computeBalances([exp], members).a?.net).toBe(0);
    expect(computeBalances([exp], members, { includePlanned: true }).a?.net).toBe(500);
    expect(dailyTotals([exp], "UTC", { kind: "all" })).toEqual({ "2026-01-01": 1000 });
    expect(perPersonConsumption([exp], members, { kind: "all" })).toEqual({ a: 500, b: 500 });
  });

  it("resolves two disjoint zero-sum pairs in 2 transfers via optimal DP", () => {
    const net = { a: 500, b: -500, c: 200, d: -200 };
    const transfers = simplifyDebtsOptimal(net);
    expect(transfers).toHaveLength(2);
    expect(Object.values(applyTransfers(net, transfers)).every((v) => v === 0)).toBe(true);
  });

  it("counts naive pairwise transfers and explains simplifyDebts step by step", () => {
    const members = [makeMember("aman"), makeMember("riya"), makeMember("karan")];
    const expenses: Expense[] = [
      {
        id: "e1",
        amountMinor: 9000_00,
        spentAt: "2026-01-01T10:00:00Z",
        paidBy: "aman",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan"],
        category: "stay",
      },
      {
        id: "e2",
        amountMinor: 2400_00,
        spentAt: "2026-01-02T10:00:00Z",
        paidBy: "riya",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan"],
        category: "food",
      },
    ];
    expect(countNaivePairwiseTransfers(expenses, members)).toBe(4);
    const balances = computeBalances(expenses, members);
    const explained = explainSimplifyDebts(balances);
    expect(explained.steps).toHaveLength(explained.transfers.length);
    expect(explained.steps[0]?.step).toBe(1);
  });

  it("computes fairness score 100 for equal consumption and lower for skewed consumption", () => {
    expect(computeFairnessScore({ a: 1000, b: 1000, c: 1000 }).score).toBe(100);
    const skewed = computeFairnessScore({ a: 9000, b: 500, c: 500 });
    expect(skewed.score).toBeLessThan(60);
    expect(skewed.score).toBeGreaterThanOrEqual(0);
  });
});

describe("fast-check Property Tests", () => {
  it("(1) for any total and n up to 50, sum of equal shares == total", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.integer({ min: 1, max: 50 }),
        fc.string(),
        (total, n, seed) => {
          const ids = Array.from({ length: n }, (_, i) => `m-${i}`);
          const shares = splitEqual(total, ids, seed);
          const vals = Object.values(shares);
          expect(vals).toHaveLength(n);
          expect(vals.reduce((a, b) => a + b, 0)).toBe(total);
          expect(Math.max(...vals) - Math.min(...vals)).toBeLessThanOrEqual(1);
        }
      ),
      { numRuns: 200 }
    );
  });

  const zeroSumNetsArb = fc
    .array(fc.integer({ min: -50_000, max: 50_000 }), { minLength: 2, maxLength: 10 })
    .map((arr) => {
      const sum = arr.reduce((a, b) => a + b, 0);
      const adjusted = [...arr.slice(0, -1), (arr[arr.length - 1] ?? 0) - sum];
      const net: Record<string, number> = {};
      adjusted.forEach((v, idx) => {
        net[`m${idx}`] = v;
      });
      return net;
    });

  it("(2) applying every transfer from simplifyDebts zeroes all nets", () => {
    fc.assert(
      fc.property(zeroSumNetsArb, (net) => {
        const transfers = simplifyDebts(net);
        const finalNet = applyTransfers(net, transfers);
        for (const val of Object.values(finalNet)) {
          expect(val).toBe(0);
        }

        const optTransfers = simplifyDebtsOptimal(net);
        const optFinalNet = applyTransfers(net, optTransfers);
        for (const val of Object.values(optFinalNet)) {
          expect(val).toBe(0);
        }
      }),
      { numRuns: 200 }
    );
  });

  it("(3) transfers <= n - 1", () => {
    fc.assert(
      fc.property(zeroSumNetsArb, (net) => {
        const n = Object.keys(net).length;
        expect(simplifyDebts(net).length).toBeLessThanOrEqual(n - 1);
        expect(simplifyDebtsOptimal(net).length).toBeLessThanOrEqual(n - 1);
      }),
      { numRuns: 200 }
    );
  });

  it("(4) optimal never produces more transfers than greedy", () => {
    fc.assert(
      fc.property(zeroSumNetsArb, (net) => {
        const greedy = simplifyDebts(net);
        const optimal = simplifyDebtsOptimal(net);
        expect(optimal.length).toBeLessThanOrEqual(greedy.length);
      }),
      { numRuns: 200 }
    );
  });

  it("(5) sum of nets == 0 across random valid expenses", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 8 }),
        fc.array(
          fc.record({
            amountMinor: fc.integer({ min: 1, max: 100_000 }),
            payerIdx: fc.integer({ min: 0, max: 7 }),
            mask: fc.integer({ min: 1, max: 255 }),
            isPlanned: fc.boolean(),
          }),
          { minLength: 0, maxLength: 15 }
        ),
        (n, rawExpenses) => {
          const members: Member[] = Array.from({ length: n }, (_, i) => makeMember(`m${i}`));
          const expenses: Expense[] = rawExpenses.map((raw, idx) => {
            const participants: string[] = [];
            for (let i = 0; i < n; i += 1) {
              if ((raw.mask & (1 << i)) !== 0) {
                participants.push(`m${i}`);
              }
            }
            if (participants.length === 0) {
              participants.push("m0");
            }
            return {
              id: `exp-${idx}`,
              amountMinor: raw.amountMinor,
              spentAt: "2026-07-01T12:00:00Z",
              paidBy: `m${raw.payerIdx % n}`,
              splitType: "equal",
              kind: raw.isPlanned ? "planned" : "actual",
              participants,
              category: "food",
            };
          });

          const balances = computeBalances(expenses, members);
          const netSum = Object.values(balances).reduce((acc, b) => acc + b.net, 0);
          expect(netSum).toBe(0);
        }
      ),
      { numRuns: 150 }
    );
  });
});
