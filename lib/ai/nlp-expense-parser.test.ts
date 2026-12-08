import { describe, expect, it } from "vitest";
import { matchMemberByName, parseNaturalExpense, type NlpMemberOption } from "./nlp-expense-parser";

const MEMBERS: NlpMemberOption[] = [
  { id: "m1", name: "Riya Sharma" },
  { id: "m2", name: "Aman Verma" },
  { id: "m3", name: "Neha Gupta" },
  { id: "m4", name: "Karan Mehta" },
];

describe("matchMemberByName", () => {
  it("matches exact first names and fuzzy typos", () => {
    expect(matchMemberByName("Riya", MEMBERS)?.id).toBe("m1");
    expect(matchMemberByName("riya sharma", MEMBERS)?.id).toBe("m1");
    expect(matchMemberByName("Rya", MEMBERS)?.id).toBe("m1");
    expect(matchMemberByName("Karna", MEMBERS)?.id).toBe("m4");
  });

  it("returns null for unrelated words", () => {
    expect(matchMemberByName("Dinner", MEMBERS)).toBeNull();
  });
});

describe("parseNaturalExpense", () => {
  it("parses title, amount, payer, category, and split among all", () => {
    const parsed = parseNaturalExpense("Dinner 2400 paid by Riya split among all", MEMBERS);

    expect(parsed.title).toBe("Dinner");
    expect(parsed.amountMinor).toBe(240000);
    expect(parsed.category).toBe("food");
    expect(parsed.paidByMemberId).toBe("m1");
    expect(parsed.splitAll).toBe(true);
    expect(parsed.participantIds).toEqual(["m1", "m2", "m3", "m4"]);
  });

  it("parses rupee symbols, decimals, and except member clause", () => {
    const parsed = parseNaturalExpense(
      "Uber to Amer Fort ₹450.50 paid by Aman except Neha",
      MEMBERS,
      ["m1", "m2", "m3"]
    );

    expect(parsed.title).toBe("Uber To Amer Fort");
    expect(parsed.amountMinor).toBe(45050);
    expect(parsed.category).toBe("transport");
    expect(parsed.paidByMemberId).toBe("m2");
    expect(parsed.participantIds).toEqual(["m1", "m2"]);
  });

  it("parses explicit member subsets with 'split with'", () => {
    const parsed = parseNaturalExpense(
      "Hotel advance Rs 8,000 paid by Karan split with Riya and Aman",
      MEMBERS
    );

    expect(parsed.title).toBe("Hotel Advance");
    expect(parsed.amountMinor).toBe(800000);
    expect(parsed.category).toBe("stay");
    expect(parsed.paidByMemberId).toBe("m4");
    expect(parsed.participantIds).toEqual(["m1", "m2"]);
  });

  it("handles fuzzy payer typo cleanly", () => {
    const parsed = parseNaturalExpense("Chai & snacks 180 paid by Amna split all", MEMBERS);

    expect(parsed.amountMinor).toBe(18000);
    expect(parsed.category).toBe("food");
    expect(parsed.paidByMemberId).toBe("m2");
    expect(parsed.participantIds).toEqual(["m1", "m2", "m3", "m4"]);
  });

  it("returns safe nulls on empty or invalid text", () => {
    const parsed = parseNaturalExpense("   ", MEMBERS);
    expect(parsed.title).toBeNull();
    expect(parsed.amountMinor).toBeNull();
    expect(parsed.paidByMemberId).toBeNull();
    expect(parsed.participantIds).toBeNull();
  });
});
