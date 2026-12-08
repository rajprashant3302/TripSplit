import { afterEach, describe, expect, it, vi } from "vitest";

import { ConflictError } from "@/lib/supabase/versioned-update";
import { rebalanceStopsInDb } from "./stop-db";
import { ExpenseConflictError, upsertExpenseViaApi } from "./expense-api";
import type { StopRow } from "@/types";

const mockStopMaybeSingle = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: () => ({
      update: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({
                maybeSingle: mockStopMaybeSingle,
              }),
            }),
          }),
        }),
      }),
      select: () => ({
        eq: () => ({
          maybeSingle: mockStopMaybeSingle,
        }),
      }),
    }),
  }),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const SAMPLE_STOPS: StopRow[] = [
  {
    id: "s1",
    trip_id: "t1",
    position: 1000,
    name: "Delhi",
    lat: 28.61,
    lng: 77.2,
    arrive_at: null,
    depart_at: null,
    stay_minutes: null,
    notes: "",
    mode_to_next: "car",
    version: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "s2",
    trip_id: "t1",
    position: 1001,
    name: "Jaipur",
    lat: 26.91,
    lng: 75.78,
    arrive_at: null,
    depart_at: null,
    stay_minutes: null,
    notes: "",
    mode_to_next: "train",
    version: 2,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

describe("query-layer regressions", () => {
  it("REGRESSION: rebalanceStopsInDb surfaces DB write failures and ConflictError on stale versions", async () => {
    mockStopMaybeSingle.mockResolvedValueOnce({ data: null, error: { message: "Trip is closed" } });
    await expect(rebalanceStopsInDb("t1", SAMPLE_STOPS)).rejects.toThrow("Trip is closed");

    mockStopMaybeSingle
      .mockResolvedValueOnce({ data: { id: "s1" }, error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { id: "s2", version: 9 }, error: null });

    await expect(rebalanceStopsInDb("t1", SAMPLE_STOPS)).rejects.toBeInstanceOf(ConflictError);
  });

  it("upsertExpenseViaApi throws ExpenseConflictError on 409 and returns row on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 409,
          json: async () => ({ error: "Conflict", latest: { id: "e1", version: 2 } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: async () => ({ expense: { id: "e1", title: "Chai" } }),
        })
    );

    const payload = {
      id: "e1",
      title: "Chai",
      amountMinor: 2000,
      category: "food" as const,
      spentAt: "2026-01-02T10:00:00Z",
      paidBy: "m1",
      splitType: "equal" as const,
      kind: "actual" as const,
      participants: ["m1"],
      expectedVersion: 1,
      members: [
        {
          id: "m1",
          trip_id: "t1",
          user_id: "u1",
          name: "Aman",
          color: "#4F46E5",
          upi_id: null,
          role: "admin" as const,
          joined_at: "2026-01-01T00:00:00Z",
          left_at: null,
        },
      ],
      actorIsAdmin: true,
      actorUserId: "u1",
      timeZone: "Asia/Kolkata",
    };

    await expect(upsertExpenseViaApi("t1", "PATCH", payload)).rejects.toBeInstanceOf(
      ExpenseConflictError
    );
    const created = await upsertExpenseViaApi("t1", "POST", payload);
    expect(created?.title).toBe("Chai");
  });
});
