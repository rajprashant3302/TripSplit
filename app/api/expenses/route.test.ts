import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetRateLimitBuckets } from "@/lib/security";
import { DELETE, PATCH, POST } from "./route";

const mockAuthGetUser = vi.fn();
const mockTripSingle = vi.fn();
const mockMembersSelect = vi.fn();
const mockRpc = vi.fn();
const mockLatestMaybeSingle = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(async () => ({
    auth: {
      getUser: mockAuthGetUser,
    },
    from: (table: string) => {
      if (table === "trips") {
        return {
          select: () => ({
            eq: () => ({
              single: mockTripSingle,
            }),
          }),
        };
      }
      if (table === "members") {
        return {
          select: () => ({
            eq: mockMembersSelect,
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: mockLatestMaybeSingle,
          }),
        }),
      };
    },
    rpc: mockRpc,
  })),
}));

const TRIP_ID = "11111111-1111-4111-8111-111111111111";
const EXPENSE_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_MEMBER = {
  id: "33333333-3333-4333-8333-333333333333",
  user_id: "user-admin",
  name: "Aman",
  joined_at: "2026-01-01T00:00:00Z",
  left_at: null,
  role: "admin",
};
const LATE_MEMBER = {
  id: "44444444-4444-4444-8444-444444444444",
  user_id: "user-neha",
  name: "Neha",
  joined_at: "2026-01-04T00:00:00Z",
  left_at: null,
  role: "member",
};

function makeJsonRequest(method: string, body: unknown): Request {
  return new Request("http://localhost:3000/api/expenses", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/expenses route regression & hostile security tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthGetUser.mockResolvedValue({ data: { user: { id: "user-neha" } } });
    mockTripSingle.mockResolvedValue({
      data: { id: TRIP_ID, status: "open", timezone: "Asia/Kolkata" },
      error: null,
    });
    mockMembersSelect.mockResolvedValue({
      data: [ADMIN_MEMBER, LATE_MEMBER],
      error: null,
    });
  });

  it("returns 401 when request is unauthenticated", async () => {
    mockAuthGetUser.mockResolvedValueOnce({ data: { user: null } });
    const res = await POST(
      makeJsonRequest("POST", {
        id: EXPENSE_ID,
        trip_id: TRIP_ID,
        title: "Chai",
        amount_minor: 200,
        category: "food",
        spent_at: "2026-01-02T10:00:00Z",
        paid_by: ADMIN_MEMBER.id,
        split_type: "equal",
        kind: "actual",
        participants: [ADMIN_MEMBER.id],
      })
    );
    expect(res.status).toBe(401);
  });

  it("REGRESSION: returns 403 Forbidden when a non-admin attempts to force-include a late joiner", async () => {
    const res = await POST(
      makeJsonRequest("POST", {
        id: EXPENSE_ID,
        trip_id: TRIP_ID,
        title: "Day 2 Breakfast",
        amount_minor: 1000,
        category: "food",
        spent_at: "2026-01-02T10:00:00Z",
        paid_by: ADMIN_MEMBER.id,
        split_type: "equal",
        kind: "actual",
        participants: [ADMIN_MEMBER.id, LATE_MEMBER.id],
        forced: [LATE_MEMBER.id],
      })
    );
    expect(res.status).toBe(403);
    const json = (await res.json()) as { error: string };
    expect(json.error).toMatch(/admin/i);
  });

  it("returns 403 when trip is closed or actor is not a member", async () => {
    mockTripSingle.mockResolvedValueOnce({
      data: { id: TRIP_ID, status: "closed", timezone: "Asia/Kolkata" },
      error: null,
    });
    const closedRes = await POST(
      makeJsonRequest("POST", {
        id: EXPENSE_ID,
        trip_id: TRIP_ID,
        title: "Locked",
        amount_minor: 500,
        category: "food",
        spent_at: "2026-01-04T10:00:00Z",
        paid_by: ADMIN_MEMBER.id,
        split_type: "equal",
        kind: "actual",
        participants: [ADMIN_MEMBER.id],
      })
    );
    expect(closedRes.status).toBe(403);

    mockAuthGetUser.mockResolvedValueOnce({ data: { user: { id: "stranger-uid" } } });
    const outsiderRes = await POST(
      makeJsonRequest("POST", {
        id: EXPENSE_ID,
        trip_id: TRIP_ID,
        title: "Unauthorized",
        amount_minor: 500,
        category: "food",
        spent_at: "2026-01-04T10:00:00Z",
        paid_by: ADMIN_MEMBER.id,
        split_type: "equal",
        kind: "actual",
        participants: [ADMIN_MEMBER.id],
      })
    );
    expect(outsiderRes.status).toBe(403);
  });

  it("rejects spoofed client_shares with 400 and succeeds with 201 for valid payload", async () => {
    const spoofRes = await POST(
      makeJsonRequest("POST", {
        id: EXPENSE_ID,
        trip_id: TRIP_ID,
        title: "Dinner",
        amount_minor: 1000,
        category: "food",
        spent_at: "2026-01-05T10:00:00Z",
        paid_by: ADMIN_MEMBER.id,
        split_type: "equal",
        kind: "actual",
        participants: [ADMIN_MEMBER.id, LATE_MEMBER.id],
        client_shares: [
          { member_id: ADMIN_MEMBER.id, share_minor: 900 },
          { member_id: LATE_MEMBER.id, share_minor: 100 },
        ],
      })
    );
    expect(spoofRes.status).toBe(400);

    mockRpc.mockResolvedValueOnce({ data: { id: EXPENSE_ID, version: 1 }, error: null });
    const okRes = await POST(
      makeJsonRequest("POST", {
        id: EXPENSE_ID,
        trip_id: TRIP_ID,
        title: "Dinner",
        amount_minor: 1000,
        category: "food",
        spent_at: "2026-01-05T10:00:00Z",
        paid_by: ADMIN_MEMBER.id,
        split_type: "equal",
        kind: "actual",
        participants: [ADMIN_MEMBER.id, LATE_MEMBER.id],
        client_shares: [
          { member_id: ADMIN_MEMBER.id, share_minor: 500, forced: false },
          { member_id: LATE_MEMBER.id, share_minor: 500, forced: false },
        ],
      })
    );
    expect(okRes.status).toBe(201);
  });

  it("returns 409 conflict on concurrent PATCH and 403/409 on DELETE failures", async () => {
    mockLatestMaybeSingle.mockResolvedValue({ data: { id: EXPENSE_ID, version: 3 }, error: null });
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "VERSION_CONFLICT: stale" } });

    const patchConflict = await PATCH(
      makeJsonRequest("PATCH", {
        id: EXPENSE_ID,
        trip_id: TRIP_ID,
        title: "Edited",
        amount_minor: 1000,
        category: "food",
        spent_at: "2026-01-05T10:00:00Z",
        paid_by: ADMIN_MEMBER.id,
        split_type: "equal",
        kind: "actual",
        participants: [ADMIN_MEMBER.id, LATE_MEMBER.id],
        expected_version: 2,
      })
    );
    expect(patchConflict.status).toBe(409);

    // REGRESSION: closed-trip delete maps to 403 instead of 400
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "Trip is closed" } });
    const delClosed = await DELETE(
      makeJsonRequest("DELETE", { id: EXPENSE_ID, expected_version: 1 })
    );
    expect(delClosed.status).toBe(403);

    // Concurrent delete version conflict -> 409
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "VERSION_CONFLICT" } });
    const delConflict = await DELETE(
      makeJsonRequest("DELETE", { id: EXPENSE_ID, expected_version: 1 })
    );
    expect(delConflict.status).toBe(409);

    // Clean delete -> 200
    mockRpc.mockResolvedValueOnce({ data: null, error: null });
    const delOk = await DELETE(makeJsonRequest("DELETE", { id: EXPENSE_ID, expected_version: 3 }));
    expect(delOk.status).toBe(200);
  });

  it("returns 400 on malformed JSON and 429 when write rate limit is exceeded", async () => {
    resetRateLimitBuckets("expenses-write");

    const malformed = new Request("http://localhost:3000/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.7" },
      body: "{bad-json",
    });
    expect((await POST(malformed)).status).toBe(400);

    for (let i = 0; i < 60; i++) {
      mockAuthGetUser.mockResolvedValueOnce({ data: { user: null } });
      await POST(
        new Request("http://localhost:3000/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.8" },
          body: JSON.stringify({}),
        })
      );
    }

    const throttled = await POST(
      new Request("http://localhost:3000/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.8" },
        body: JSON.stringify({}),
      })
    );
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get("Retry-After")).toBeTruthy();
  });
});
