import { describe, expect, it } from "vitest";
import type { DbTravelMode } from "@/lib/supabase/database.types";
import { evaluateDemoGuideSteps } from "./guide";

const BASE_TS = "2026-12-08T06:00:00.000Z";

const BASE_STOPS: Array<{
  name: string;
  mode_to_next: DbTravelMode;
  position: number;
  version: number;
  updated_at: string;
}> = [
  { name: "Delhi", mode_to_next: "train", position: 1000, version: 1, updated_at: BASE_TS },
  { name: "Jaipur", mode_to_next: "car", position: 2000, version: 1, updated_at: BASE_TS },
  { name: "Ajmer", mode_to_next: "car", position: 2500, version: 1, updated_at: BASE_TS },
  { name: "Pushkar", mode_to_next: "bus", position: 3000, version: 1, updated_at: BASE_TS },
  { name: "Udaipur", mode_to_next: "bike", position: 4000, version: 1, updated_at: BASE_TS },
  { name: "Kumbhalgarh", mode_to_next: "walk", position: 5000, version: 1, updated_at: BASE_TS },
  { name: "Ranakpur", mode_to_next: "flight", position: 5500, version: 1, updated_at: BASE_TS },
  {
    name: "Delhi (Return)",
    mode_to_next: "car",
    position: 6000,
    version: 1,
    updated_at: BASE_TS,
  },
];

const BASE_EXPENSES = [
  { id: "e1", created_at: BASE_TS },
  { id: "e2", created_at: BASE_TS },
  { id: "e3", created_at: BASE_TS },
  { id: "e4", created_at: BASE_TS },
  { id: "e5", created_at: BASE_TS },
  { id: "e6", created_at: BASE_TS },
  { id: "e7", created_at: BASE_TS },
  { id: "e8", created_at: BASE_TS },
  { id: "e9", created_at: BASE_TS },
];

const BASE_MEMBERS = [{ id: "m1" }, { id: "m2" }, { id: "m3" }, { id: "m4" }];

describe("evaluateDemoGuideSteps", () => {
  it("starts with all 5 items unchecked on a fresh Rajasthan demo seed", () => {
    const steps = evaluateDemoGuideSteps({
      trip: { id: "t1", status: "open", created_at: BASE_TS, demo_key: "rajasthan" },
      stops: BASE_STOPS,
      expenses: BASE_EXPENSES,
      members: BASE_MEMBERS,
      onlineCount: 1,
      connectionCount: 1,
    });

    expect(steps.map((s) => s.completed)).toEqual([false, false, false, false, false, false]);
  });

  it("auto-checks each step as matching user interactions happen", () => {
    const reorderedStops = BASE_STOPS.map((s) =>
      s.name === "Ajmer" ? { ...s, position: 1500, mode_to_next: "train" as DbTravelMode } : s
    );

    const steps = evaluateDemoGuideSteps({
      trip: { id: "t1", status: "closed", created_at: BASE_TS, demo_key: "rajasthan" },
      stops: reorderedStops,
      expenses: [...BASE_EXPENSES, { id: "e6", created_at: "2026-12-08T06:01:00.000Z" }],
      members: BASE_MEMBERS,
      onlineCount: 1,
      connectionCount: 2,
      localProgress: { watchedMovie: true },
    });

    expect(steps.map((s) => s.completed)).toEqual([true, true, true, true, true, true]);
  });
});
