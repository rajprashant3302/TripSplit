import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  buildShares,
  categoryTotals,
  computeBalances,
  computeFairnessScore,
  dailyTotals,
  explainSimplifyDebts,
  isEligible,
  perPersonConsumption,
  simplifyDebts,
  simplifyDebtsOptimal,
  toCalendarDay,
  validateExact,
  type Expense,
  type Member,
} from "./index";

const makeMember = (
  id: string,
  joinedAt = "2026-01-01T00:00:00Z",
  leftAt?: string | null
): Member => ({
  id,
  name: id.toUpperCase(),
  joinedAt,
  leftAt: leftAt ?? null,
  role: "member",
});

describe("/lib/engine uncovered branch & defensive guard tests", () => {
  it("throws on malformed ISO dates in toCalendarDay and handles NaN leftAt in isEligible", () => {
    expect(() => toCalendarDay("not-a-date", "UTC")).toThrow(/Invalid ISO timestamp/);
    expect(isEligible({ joinedAt: "invalid", leftAt: null }, "2026-01-05T10:00:00Z")).toBe(false);
    expect(
      isEligible({ joinedAt: "2026-01-01T00:00:00Z", leftAt: "not-a-date" }, "2026-01-05T10:00:00Z")
    ).toBe(false);
  });

  it("covers all buildShares error & deduplication branches", () => {
    const members = [makeMember("a"), makeMember("b")];
    const base: Expense = {
      id: "e1",
      amountMinor: 1000,
      spentAt: "2026-01-02T10:00:00Z",
      paidBy: "a",
      splitType: "equal",
      kind: "actual",
      participants: ["a", "a", "b"],
      category: "food",
    };

    // Duplicate participant IDs are deduplicated cleanly
    const dedupRes = buildShares(base, members, false, "Asia/Kolkata");
    expect(dedupRes.ok).toBe(true);
    if (dedupRes.ok) {
      expect(dedupRes.value).toHaveLength(2);
    }

    // Invalid amount / date / unknown payer / no participants / unknown member
    expect(buildShares({ ...base, amountMinor: -1 }, members, false).ok).toBe(false);
    expect(buildShares({ ...base, spentAt: "bad" }, members, false).ok).toBe(false);
    expect(buildShares({ ...base, paidBy: "ghost" }, members, false).ok).toBe(false);
    expect(buildShares({ ...base, participants: [] }, members, false).ok).toBe(false);
    expect(buildShares({ ...base, participants: ["ghost"] }, members, false).ok).toBe(false);

    // Exact split error paths: missing exact map, unexpected non-zero extra member
    expect(buildShares({ ...base, splitType: "exact" }, members, false).ok).toBe(false);
    expect(
      buildShares(
        {
          ...base,
          splitType: "exact",
          participants: ["a"],
          exact: { a: 500, b: 500 },
        },
        members,
        false
      ).ok
    ).toBe(false);

    // validateExact defensive error paths
    expect(validateExact(-10, { a: 0 }).ok).toBe(false);
    expect(validateExact(100, { a: 50.5, b: 49.5 }).ok).toBe(false);
    expect(validateExact(100, { a: -10, b: 110 }).ok).toBe(false);
  });

  it("handles balances, analytics error guards, settle array inputs, and fairness edge cases", () => {
    const m = [makeMember("a"), makeMember("b")];
    const invalidExp: Expense = {
      id: "bad",
      amountMinor: -50,
      spentAt: "2026-01-01T10:00:00Z",
      paidBy: "a",
      splitType: "equal",
      kind: "actual",
      participants: ["a", "b"],
      category: "food",
    };

    expect(() => computeBalances([invalidExp], m)).toThrow();
    expect(() => categoryTotals([invalidExp])).toThrow();
    expect(() => dailyTotals([invalidExp])).toThrow();
    expect(() => perPersonConsumption([invalidExp], m)).toThrow();

    // Array NetBalanceInput + integer/sum validation in settle.ts
    expect(
      simplifyDebts([
        { memberId: "a", net: 0 },
        { memberId: "b", net: 0 },
      ])
    ).toEqual([]);
    expect(() => simplifyDebts([{ memberId: "a", net: 10.5 }])).toThrow(/integer/);
    expect(() => simplifyDebts([{ memberId: "a", net: 100 }])).toThrow(/sum to 0/);
    expect(simplifyDebtsOptimal([{ memberId: "a", net: 0 }])).toEqual([]);

    // explainSimplifyDebts with array NetBalanceInput
    const explained = explainSimplifyDebts([
      { memberId: "a", net: 500 },
      { memberId: "b", net: -500 },
    ]);
    expect(explained.transfers).toEqual([{ from: "b", to: "a", amountMinor: 500 }]);
    expect(explained.steps[0]?.creditorAfter).toBe(0);

    // computeFairnessScore edge cases (single member, empty, all-zero)
    expect(computeFairnessScore({}).score).toBe(100);
    expect(computeFairnessScore({ a: 500 }).score).toBe(100);
    expect(computeFairnessScore({ a: 0, b: 0 }).score).toBe(100);
    expect(computeFairnessScore({ a: 1050, b: 950 }).score).toBeGreaterThanOrEqual(90);
    expect(computeFairnessScore({ a: 1400, b: 600 }).score).toBeGreaterThanOrEqual(50);
  });

  it("property (6): eligibility monotonicity — joining later never grants access to earlier expenses", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1_700_000_000_000, max: 1_800_000_000_000 }),
        fc.integer({ min: 1, max: 30 * 24 }),
        fc.integer({ min: -10 * 24, max: 40 * 24 }),
        fc.constantFrom("UTC", "Asia/Kolkata", "America/New_York"),
        (baseJoinedMs, delayHours, spentOffsetHours, timeZone) => {
          const earlierJoinIso = new Date(baseJoinedMs).toISOString();
          const laterJoinIso = new Date(baseJoinedMs + delayHours * 3_600_000).toISOString();
          const spentIso = new Date(baseJoinedMs + spentOffsetHours * 3_600_000).toISOString();

          const eligibleEarlier = isEligible({ joinedAt: earlierJoinIso }, spentIso, timeZone);
          const eligibleLater = isEligible({ joinedAt: laterJoinIso }, spentIso, timeZone);

          if (eligibleLater) {
            expect(eligibleEarlier).toBe(true);
          }
        }
      ),
      { numRuns: 300 }
    );
  });
});
