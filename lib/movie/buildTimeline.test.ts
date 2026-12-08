import { describe, expect, it } from "vitest";
import {
  computeBalances,
  simplifyDebts,
  type Expense as EngineExpense,
  type Member as EngineMember,
} from "@/lib/engine";
import {
  buildTimeline,
  mapExpenseCategoryToSceneKind,
  type ExpenseScenePayload,
  type MovieExpenseInput,
  type MovieMemberInput,
  type MovieStopInput,
  type OutroScenePayload,
  type TravelScenePayload,
} from "./buildTimeline";

const RAJASTHAN_MEMBERS: MovieMemberInput[] = [
  { id: "aman", name: "Aman", role: "admin", joinedAt: "2026-12-01T09:00:00+05:30" },
  { id: "riya", name: "Riya", role: "member", joinedAt: "2026-12-01T09:00:00+05:30" },
  { id: "karan", name: "Karan", role: "member", joinedAt: "2026-12-01T09:00:00+05:30" },
  { id: "neha", name: "Neha", role: "member", joinedAt: "2026-12-04T10:00:00+05:30" },
];

const RAJASTHAN_STOPS: MovieStopInput[] = [
  {
    id: "stop-delhi",
    name: "Delhi",
    position: 1000,
    lat: 28.6139,
    lng: 77.209,
    arriveAt: "2026-12-01T05:30:00+05:30",
    departAt: "2026-12-01T06:00:00+05:30",
    mode_to_next: "train",
  },
  {
    id: "stop-jaipur",
    name: "Jaipur",
    position: 2000,
    lat: 26.9124,
    lng: 75.7873,
    arriveAt: "2026-12-01T10:30:00+05:30",
    departAt: "2026-12-03T09:30:00+05:30",
    mode_to_next: "car",
  },
  {
    id: "stop-ajmer",
    name: "Ajmer",
    position: 2500,
    lat: 26.4499,
    lng: 74.6399,
    arriveAt: "2026-12-03T12:00:00+05:30",
    departAt: "2026-12-03T15:00:00+05:30",
    mode_to_next: "car",
  },
  {
    id: "stop-pushkar",
    name: "Pushkar",
    position: 3000,
    lat: 26.4897,
    lng: 74.5511,
    arriveAt: "2026-12-03T15:45:00+05:30",
    departAt: "2026-12-04T08:30:00+05:30",
    mode_to_next: "bus",
  },
  {
    id: "stop-udaipur",
    name: "Udaipur",
    position: 4000,
    lat: 24.5854,
    lng: 73.7125,
    arriveAt: "2026-12-04T14:30:00+05:30",
    departAt: "2026-12-06T17:00:00+05:30",
    mode_to_next: "flight",
  },
  {
    id: "stop-delhi-return",
    name: "Delhi (Return)",
    position: 5000,
    lat: 28.5562,
    lng: 77.1,
    arriveAt: "2026-12-06T18:30:00+05:30",
    mode_to_next: "car",
  },
];

const RAJASTHAN_EXPENSES: MovieExpenseInput[] = [
  {
    id: "exp-hotel",
    title: "Jaipur hotel",
    category: "stay",
    amountMinor: 900000,
    paidBy: "aman",
    spentAt: "2026-12-01T14:00:00+05:30",
    participants: ["aman", "riya", "karan"],
    kind: "planned",
  },
  {
    id: "exp-dinner",
    title: "Dinner",
    category: "food",
    amountMinor: 240000,
    paidBy: "riya",
    spentAt: "2026-12-02T20:30:00+05:30",
    participants: ["aman", "riya", "karan"],
    kind: "actual",
  },
  {
    id: "exp-ajmer-lunch",
    title: "Ajmer lunch",
    category: "food",
    amountMinor: 100000,
    paidBy: "aman",
    spentAt: "2026-12-03T13:15:00+05:30",
    participants: ["aman", "riya", "karan"],
    kind: "actual",
  },
  {
    id: "exp-cab",
    title: "Jaipur–Pushkar cab",
    category: "transport",
    amountMinor: 350000,
    paidBy: "aman",
    spentAt: "2026-12-03T18:00:00+05:30",
    participants: ["aman", "riya", "karan"],
    kind: "actual",
  },
  {
    id: "exp-scooter",
    title: "Scooter",
    category: "transport",
    amountMinor: 120000,
    paidBy: "karan",
    spentAt: "2026-12-04T11:30:00+05:30",
    participants: ["aman", "riya", "karan", "neha"],
    kind: "actual",
  },
];

function buildRajasthanSettlements() {
  const engineMembers: EngineMember[] = RAJASTHAN_MEMBERS.map((m) => ({
    id: m.id,
    name: m.name,
    joinedAt: m.joinedAt,
    leftAt: m.leftAt,
    role: m.role ?? "member",
  }));
  const engineExpenses: EngineExpense[] = RAJASTHAN_EXPENSES.map((e) => ({
    id: e.id,
    amountMinor: e.amountMinor,
    spentAt: e.spentAt,
    paidBy: e.paidBy,
    splitType: "equal",
    kind: e.kind ?? "actual",
    participants: e.participants,
    category: e.category,
  }));
  return simplifyDebts(computeBalances(engineExpenses, engineMembers));
}

describe("mapExpenseCategoryToSceneKind", () => {
  it("maps every expense category to the expected visual scene kind", () => {
    expect(mapExpenseCategoryToSceneKind("food")).toBe("restaurant");
    expect(mapExpenseCategoryToSceneKind("stay")).toBe("hotel");
    expect(mapExpenseCategoryToSceneKind("transport")).toBe("ride");
    expect(mapExpenseCategoryToSceneKind("activities")).toBe("fun");
    expect(mapExpenseCategoryToSceneKind("shopping")).toBe("shop");
    expect(mapExpenseCategoryToSceneKind("other")).toBe("generic");
  });
});

describe("buildTimeline", () => {
  it("produces expected Rajasthan chronological order, leg modes, Neha Day 4 join, and engine outro", () => {
    const settlements = buildRajasthanSettlements();
    const scenes = buildTimeline({
      trip: {
        id: "trip-raj",
        name: "Rajasthan Trip",
        origin: "Delhi",
        destination: "Udaipur",
        startDate: "2026-12-01",
        endDate: "2026-12-06",
        timezone: "Asia/Kolkata",
      },
      members: RAJASTHAN_MEMBERS,
      stops: RAJASTHAN_STOPS,
      expenses: RAJASTHAN_EXPENSES,
      settlements,
    });

    expect(scenes[0]?.type).toBe("intro");
    expect(scenes[scenes.length - 1]?.type).toBe("outro");
    expect(scenes[scenes.length - 2]?.type).toBe("settle");

    // Verify leg travel modes in exact route sequence
    const travelModes = scenes
      .filter((s) => s.type === "travel")
      .map((s) => (s.payload as TravelScenePayload).mode);
    expect(travelModes).toEqual(["train", "car", "car", "bus", "flight"]);

    // Verify Neha join appears on Day 4 and before Scooter expense on Day 4
    const nehaJoinIdx = scenes.findIndex((s) => s.type === "join");
    expect(nehaJoinIdx).toBeGreaterThan(-1);
    expect(scenes[nehaJoinIdx]?.actors).toEqual(["neha"]);
    expect(scenes[nehaJoinIdx]?.dayNumber).toBe(4);

    const scooterIdx = scenes.findIndex(
      (s) =>
        s.type === "expense" &&
        (s.payload as ExpenseScenePayload).expenses.some((e) => e.id === "exp-scooter")
    );
    expect(scooterIdx).toBeGreaterThan(nehaJoinIdx);

    // Outro carries engine settlements verbatim without recomputing amounts
    const outroPayload = scenes[scenes.length - 1]?.payload as OutroScenePayload;
    expect(outroPayload.settlements).toEqual(settlements);

    // Total length stays safely capped <= 75 seconds
    const totalMs = scenes.reduce((sum, s) => sum + s.durationMs, 0);
    expect(totalMs).toBeLessThanOrEqual(75_000);
  });

  it("merges multiple expenses on the same stop and day into one scene with max 3 captions", () => {
    const sameDayExpenses: MovieExpenseInput[] = [
      {
        id: "e1",
        title: "Breakfast",
        category: "food",
        amountMinor: 50000,
        paidBy: "aman",
        spentAt: "2026-12-02T09:00:00+05:30",
        participants: ["aman", "riya"],
      },
      {
        id: "e2",
        title: "Amber Fort Tickets",
        category: "activities",
        amountMinor: 180000,
        paidBy: "riya",
        spentAt: "2026-12-02T11:00:00+05:30",
        participants: ["aman", "riya", "karan"],
      },
      {
        id: "e3",
        title: "Bapu Bazaar Shopping",
        category: "shopping",
        amountMinor: 90000,
        paidBy: "karan",
        spentAt: "2026-12-02T16:00:00+05:30",
        participants: ["aman", "karan"],
      },
      {
        id: "e4",
        title: "Chai & Lassi",
        category: "food",
        amountMinor: 25000,
        paidBy: "aman",
        spentAt: "2026-12-02T18:30:00+05:30",
        participants: ["aman", "riya", "karan"],
      },
    ];

    const scenes = buildTimeline({
      trip: {
        id: "t-merge",
        name: "Jaipur Day",
        startDate: "2026-12-01",
        endDate: "2026-12-03",
        timezone: "Asia/Kolkata",
      },
      members: RAJASTHAN_MEMBERS.slice(0, 3),
      stops: RAJASTHAN_STOPS.slice(0, 2),
      expenses: sameDayExpenses,
      settlements: [],
    });

    const expenseScenes = scenes.filter((s) => s.type === "expense");
    expect(expenseScenes).toHaveLength(1);

    const payload = expenseScenes[0]?.payload as ExpenseScenePayload;
    expect(payload.captions.length).toBe(3);
    expect(payload.captions[2]).toContain("+2 more");
    expect(payload.sceneKind).toBe("fun"); // Amber Fort ₹1,800 is largest -> activities=fun
    expect(expenseScenes[0]?.actors).toEqual(expect.arrayContaining(["aman", "riya", "karan"]));
  });

  it("caps long trips at 60-75 seconds by scaling scene durations", () => {
    const manyExpenses: MovieExpenseInput[] = Array.from({ length: 24 }, (_, idx) => {
      const day = String(idx + 1).padStart(2, "0");
      return {
        id: `exp-${idx}`,
        title: `Stop expense ${idx + 1}`,
        category: idx % 2 === 0 ? "food" : "other",
        amountMinor: 50000,
        paidBy: "aman",
        spentAt: `2026-12-${day}T12:00:00+05:30`,
        participants: ["aman", "riya"],
      };
    });

    const scenes = buildTimeline({
      trip: {
        id: "t-long",
        name: "Grand Tour",
        startDate: "2026-12-01",
        endDate: "2026-12-25",
        timezone: "Asia/Kolkata",
      },
      members: RAJASTHAN_MEMBERS,
      stops: RAJASTHAN_STOPS,
      expenses: manyExpenses,
      settlements: [{ from: "riya", to: "aman", amountMinor: 25000 }],
    });

    const totalMs = scenes.reduce((sum, s) => sum + s.durationMs, 0);
    expect(totalMs).toBeGreaterThanOrEqual(60_000);
    expect(totalMs).toBeLessThanOrEqual(75_000);
  });

  it("handles a trip with no expenses cleanly and produces a valid short movie", () => {
    const scenes = buildTimeline({
      trip: {
        id: "t-empty",
        name: "Weekend Drive",
        origin: "Pune",
        destination: "Lonavala",
        startDate: "2026-12-05",
        endDate: "2026-12-06",
        timezone: "Asia/Kolkata",
      },
      members: [
        { id: "m1", name: "Aman", joinedAt: "2026-12-05T08:00:00+05:30" },
        {
          id: "m2",
          name: "Riya",
          joinedAt: "2026-12-05T08:00:00+05:30",
          leftAt: "2026-12-06T18:00:00+05:30",
        },
      ],
      stops: [
        { id: "s1", name: "Pune", lat: 18.5204, lng: 73.8567, mode_to_next: "car" },
        { id: "s2", name: "Lonavala", lat: 18.7557, lng: 73.4091, mode_to_next: "car" },
      ],
      expenses: [],
      settlements: [],
    });

    expect(scenes.map((s) => s.type)).toEqual([
      "intro",
      "arrive",
      "travel",
      "arrive",
      "leave",
      "outro",
    ]);
    const totalMs = scenes.reduce((sum, s) => sum + s.durationMs, 0);
    expect(totalMs).toBeGreaterThan(5_000);
    expect(totalMs).toBeLessThan(60_000);
    expect(scenes[0]?.camera.center).toHaveLength(2);
    expect(scenes[0]?.camera.zoom).toBeGreaterThan(0);
  });

  it("covers all 6 transport modes, all 6 expense categories, join & leave events inside 75s cap", () => {
    const fullMembers: MovieMemberInput[] = [
      { id: "aman", name: "Aman", role: "admin", joinedAt: "2026-12-01T05:30:00+05:30" },
      { id: "riya", name: "Riya", role: "member", joinedAt: "2026-12-01T05:30:00+05:30" },
      {
        id: "karan",
        name: "Karan",
        role: "member",
        joinedAt: "2026-12-01T05:30:00+05:30",
        leftAt: "2026-12-05T18:30:00+05:30",
      },
      { id: "neha", name: "Neha", role: "member", joinedAt: "2026-12-04T10:00:00+05:30" },
    ];

    const fullStops: MovieStopInput[] = [
      {
        id: "s-delhi",
        name: "Delhi",
        position: 1000,
        lat: 28.6139,
        lng: 77.209,
        arriveAt: "2026-12-01T05:30:00+05:30",
        departAt: "2026-12-01T06:00:00+05:30",
        mode_to_next: "train",
      },
      {
        id: "s-jaipur",
        name: "Jaipur",
        position: 2000,
        lat: 26.9124,
        lng: 75.7873,
        arriveAt: "2026-12-01T10:30:00+05:30",
        departAt: "2026-12-03T09:30:00+05:30",
        mode_to_next: "car",
      },
      {
        id: "s-ajmer",
        name: "Ajmer",
        position: 2500,
        lat: 26.4499,
        lng: 74.6399,
        arriveAt: "2026-12-03T12:00:00+05:30",
        departAt: "2026-12-03T15:00:00+05:30",
        mode_to_next: "car",
      },
      {
        id: "s-pushkar",
        name: "Pushkar",
        position: 3000,
        lat: 26.4897,
        lng: 74.5511,
        arriveAt: "2026-12-03T15:45:00+05:30",
        departAt: "2026-12-04T12:30:00+05:30",
        mode_to_next: "bus",
      },
      {
        id: "s-udaipur",
        name: "Udaipur",
        position: 4000,
        lat: 24.5854,
        lng: 73.7125,
        arriveAt: "2026-12-04T17:30:00+05:30",
        departAt: "2026-12-05T08:30:00+05:30",
        mode_to_next: "bike",
      },
      {
        id: "s-kumbhalgarh",
        name: "Kumbhalgarh",
        position: 5000,
        lat: 25.1528,
        lng: 73.587,
        arriveAt: "2026-12-05T11:00:00+05:30",
        departAt: "2026-12-05T13:30:00+05:30",
        mode_to_next: "walk",
      },
      {
        id: "s-ranakpur",
        name: "Ranakpur",
        position: 5500,
        lat: 25.1157,
        lng: 73.4728,
        arriveAt: "2026-12-05T16:00:00+05:30",
        departAt: "2026-12-06T15:30:00+05:30",
        mode_to_next: "flight",
      },
      {
        id: "s-delhi-ret",
        name: "Delhi (Return)",
        position: 6000,
        lat: 28.5562,
        lng: 77.1,
        arriveAt: "2026-12-06T18:30:00+05:30",
        mode_to_next: "car",
      },
    ];

    const fullExpenses: MovieExpenseInput[] = [
      {
        id: "e1",
        title: "Jaipur hotel",
        category: "stay",
        amountMinor: 900000,
        paidBy: "aman",
        spentAt: "2026-12-01T12:00:00+05:30",
        participants: ["aman", "riya", "karan"],
        kind: "planned",
      },
      {
        id: "e2",
        title: "Dinner",
        category: "food",
        amountMinor: 240000,
        paidBy: "riya",
        spentAt: "2026-12-02T20:30:00+05:30",
        participants: ["aman", "riya", "karan"],
        kind: "actual",
      },
      {
        id: "e3",
        title: "Ajmer lunch",
        category: "food",
        amountMinor: 100000,
        paidBy: "aman",
        spentAt: "2026-12-03T13:15:00+05:30",
        participants: ["aman", "riya", "karan"],
        kind: "actual",
      },
      {
        id: "e4",
        title: "Jaipur–Pushkar cab",
        category: "transport",
        amountMinor: 350000,
        paidBy: "aman",
        spentAt: "2026-12-03T18:00:00+05:30",
        participants: ["aman", "riya", "karan"],
        kind: "actual",
      },
      {
        id: "e5",
        title: "Scooter",
        category: "transport",
        amountMinor: 120000,
        paidBy: "karan",
        spentAt: "2026-12-04T11:30:00+05:30",
        participants: ["aman", "riya", "karan", "neha"],
        kind: "actual",
      },
      {
        id: "e6",
        title: "Lake Pichola boat & fort tickets",
        category: "activities",
        amountMinor: 280000,
        paidBy: "neha",
        spentAt: "2026-12-04T19:00:00+05:30",
        participants: ["aman", "riya", "karan", "neha"],
        kind: "actual",
      },
      {
        id: "e7",
        title: "Rajasthani handicrafts & silver",
        category: "shopping",
        amountMinor: 260000,
        paidBy: "riya",
        spentAt: "2026-12-05T16:30:00+05:30",
        participants: ["aman", "riya", "karan", "neha"],
        kind: "actual",
      },
      {
        id: "e8",
        title: "Medical kit, water & tips",
        category: "other",
        amountMinor: 90000,
        paidBy: "neha",
        spentAt: "2026-12-06T10:30:00+05:30",
        participants: ["aman", "riya", "neha"],
        kind: "actual",
      },
      {
        id: "e9",
        title: "Group photo prints & keepsake box",
        category: "other",
        amountMinor: 120000,
        paidBy: "aman",
        spentAt: "2026-12-06T19:00:00+05:30",
        participants: ["aman", "riya", "karan", "neha"],
        kind: "actual",
      },
    ];

    const engineMembers: EngineMember[] = fullMembers.map((m) => ({
      id: m.id,
      name: m.name,
      joinedAt: m.joinedAt,
      leftAt: m.leftAt,
      role: m.role ?? "member",
    }));
    const engineExpenses: EngineExpense[] = [
      {
        id: "e1",
        amountMinor: 900000,
        spentAt: "2026-12-01T12:00:00+05:30",
        paidBy: "aman",
        splitType: "equal",
        kind: "planned",
        participants: ["aman", "riya", "karan"],
        category: "stay",
      },
      {
        id: "e2",
        amountMinor: 240000,
        spentAt: "2026-12-02T20:30:00+05:30",
        paidBy: "riya",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan"],
        category: "food",
      },
      {
        id: "e3",
        amountMinor: 100000,
        spentAt: "2026-12-03T13:15:00+05:30",
        paidBy: "aman",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan"],
        category: "food",
      },
      {
        id: "e4",
        amountMinor: 350000,
        spentAt: "2026-12-03T18:00:00+05:30",
        paidBy: "aman",
        splitType: "exact",
        exact: { aman: 150000, riya: 120000, karan: 80000 },
        kind: "actual",
        participants: ["aman", "riya", "karan"],
        category: "transport",
      },
      {
        id: "e5",
        amountMinor: 120000,
        spentAt: "2026-12-04T11:30:00+05:30",
        paidBy: "karan",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan", "neha"],
        category: "transport",
      },
      {
        id: "e6",
        amountMinor: 280000,
        spentAt: "2026-12-04T19:00:00+05:30",
        paidBy: "neha",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan", "neha"],
        category: "activities",
      },
      {
        id: "e7",
        amountMinor: 260000,
        spentAt: "2026-12-05T16:30:00+05:30",
        paidBy: "riya",
        splitType: "exact",
        exact: { aman: 60000, riya: 110000, karan: 40000, neha: 50000 },
        kind: "actual",
        participants: ["aman", "riya", "karan", "neha"],
        category: "shopping",
      },
      {
        id: "e8",
        amountMinor: 90000,
        spentAt: "2026-12-06T10:30:00+05:30",
        paidBy: "neha",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "neha"],
        category: "other",
      },
      {
        id: "e9",
        amountMinor: 120000,
        spentAt: "2026-12-06T19:00:00+05:30",
        paidBy: "aman",
        splitType: "equal",
        kind: "actual",
        participants: ["aman", "riya", "karan", "neha"],
        forced: ["karan"],
        category: "other",
      },
    ];

    const settlements = simplifyDebts(
      computeBalances(engineExpenses, engineMembers, { timeZone: "Asia/Kolkata" })
    );
    expect(settlements.length).toBeGreaterThan(0);

    const scenes = buildTimeline({
      trip: {
        id: "trip-full-demo",
        name: "Rajasthan Trip",
        origin: "Delhi",
        destination: "Delhi (Return)",
        startDate: "2026-12-01",
        endDate: "2026-12-06",
        timezone: "Asia/Kolkata",
      },
      members: fullMembers,
      stops: fullStops,
      expenses: fullExpenses,
      settlements,
    });

    const travelModes = scenes
      .filter((s) => s.type === "travel")
      .map((s) => (s.payload as TravelScenePayload).mode);
    expect(new Set(travelModes)).toEqual(
      new Set(["train", "car", "bus", "bike", "walk", "flight"])
    );

    const sceneKinds = scenes
      .filter((s) => s.type === "expense")
      .map((s) => (s.payload as ExpenseScenePayload).sceneKind);
    expect(new Set(sceneKinds)).toEqual(
      new Set(["hotel", "restaurant", "ride", "fun", "shop", "generic"])
    );

    expect(scenes.some((s) => s.type === "join" && s.actors.includes("neha"))).toBe(true);
    expect(scenes.some((s) => s.type === "leave" && s.actors.includes("karan"))).toBe(true);
    expect(scenes.some((s) => s.type === "settle")).toBe(true);
    expect(scenes[scenes.length - 1]?.type).toBe("outro");

    const totalMs = scenes.reduce((sum, s) => sum + s.durationMs, 0);
    expect(totalMs).toBeLessThanOrEqual(75_000);
  });
});
