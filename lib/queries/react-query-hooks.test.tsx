import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  useCreateExpenseMutation,
  useDeleteExpenseMutation,
  useUpdateExpenseMutation,
} from "./expenses";
import {
  useChangeLegModeMutation,
  useDeleteStopMutation,
  useInsertStopMutation,
  useReorderStopMutation,
  useUpdateStopMutation,
} from "./stops";
import {
  useCloseTripMutation,
  useCreateTripMutation,
  useJoinTripMutation,
  useLeaveMemberMutation,
  useMarkSettlementPaidMutation,
  useMyTripsQuery,
  useReinstateMemberMutation,
  useSetMemberRoleMutation,
  useTripActivityQuery,
  useTripDetailQuery,
  useTripPreviewQuery,
} from "./trips";

vi.mock("@/lib/supabase/env", () => ({
  isSupabaseConfigured: () => true,
}));

const mockRpc = vi.fn(async () => ({ data: "trip-1", error: null }));
const mockChain = (table: string) => {
  const rowList =
    table === "trips"
      ? [
          {
            id: "trip-1",
            name: "Rajasthan",
            origin: "Delhi",
            destination: "Jaipur",
            start_date: "2026-01-01",
            end_date: "2026-01-06",
            timezone: "Asia/Kolkata",
            currency: "INR",
            join_code: "RAJ402",
            status: "open",
            demo_key: null,
            created_by: "u1",
            created_at: "2026-01-01T00:00:00Z",
            closed_at: null,
          },
        ]
      : table === "members"
        ? [
            {
              id: "m1",
              trip_id: "trip-1",
              user_id: "u1",
              name: "Aman",
              color: "#4F46E5",
              upi_id: "aman@upi",
              role: "admin",
              joined_at: "2026-01-01T00:00:00Z",
              left_at: null,
            },
          ]
        : [];
  const baseSingle =
    table === "trips"
      ? rowList[0]
      : { id: "s-new", version: 1, name: "Ajmer", position: 1500, mode_to_next: "car" };

  const obj = {
    data: rowList,
    error: null,
    select: () => obj,
    insert: () => obj,
    update: () => obj,
    delete: () => obj,
    eq: () => obj,
    in: () => obj,
    is: () => obj,
    order: () => obj,
    limit: () => obj,
    then: (resolve: (val: { data: unknown; error: null }) => void) =>
      resolve({ data: rowList, error: null }),
    single: async () => ({
      data: baseSingle,
      error: null,
    }),
    maybeSingle: async () => ({
      data: { id: "s1", version: 2, name: "Jaipur", position: 1000, mode_to_next: "train" },
      error: null,
    }),
  };
  return obj;
};

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: "u1" } } }),
      signInAnonymously: async () => ({ data: { user: { id: "u1" } } }),
      refreshSession: async () => ({ data: { user: { id: "u1" } } }),
    },
    rpc: mockRpc,
    from: mockChain,
  }),
}));

vi.mock("@/lib/supabase/auth", () => ({
  signInAsGuest: async () => ({ user: { id: "u1" } }),
}));

describe("React Query stop, expense, and trip mutations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ expense: { id: "e1", title: "Chai" }, deleted: true }),
      }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function makeWrapper() {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    function Wrapper({ children }: { children: React.ReactNode }) {
      return React.createElement(QueryClientProvider, { client: qc }, children);
    }
    return Wrapper;
  }

  it("executes expense create/update/delete hooks cleanly", async () => {
    const wrapper = makeWrapper();
    const { result: createRes } = renderHook(() => useCreateExpenseMutation("t1"), { wrapper });
    const { result: updateRes } = renderHook(() => useUpdateExpenseMutation("t1"), { wrapper });
    const { result: delRes } = renderHook(() => useDeleteExpenseMutation("t1"), { wrapper });

    const base = {
      id: "e1",
      title: "Chai",
      amountMinor: 1000,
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

    await act(async () => {
      await createRes.current.mutateAsync(base);
      await updateRes.current.mutateAsync(base);
      await delRes.current.mutateAsync({ id: "e1", expectedVersion: 2 });
    });

    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("executes stop and trip lifecycle hooks cleanly", async () => {
    const wrapper = makeWrapper();
    const { result: ins } = renderHook(() => useInsertStopMutation("t1"), { wrapper });
    const { result: upd } = renderHook(() => useUpdateStopMutation("t1"), { wrapper });
    const { result: mode } = renderHook(() => useChangeLegModeMutation("t1"), { wrapper });
    const { result: reord } = renderHook(() => useReorderStopMutation("t1"), { wrapper });
    const { result: del } = renderHook(() => useDeleteStopMutation("t1"), { wrapper });
    const { result: join } = renderHook(() => useJoinTripMutation(), { wrapper });
    const { result: leave } = renderHook(() => useLeaveMemberMutation("t1"), { wrapper });
    const { result: rein } = renderHook(() => useReinstateMemberMutation("t1"), { wrapper });
    const { result: role } = renderHook(() => useSetMemberRoleMutation("t1"), { wrapper });
    const { result: close } = renderHook(() => useCloseTripMutation("t1"), { wrapper });
    const { result: paid } = renderHook(() => useMarkSettlementPaidMutation("t1"), { wrapper });

    const s1 = {
      id: "s1",
      trip_id: "t1",
      position: 1000,
      name: "Delhi",
      lat: null,
      lng: null,
      arrive_at: null,
      depart_at: null,
      stay_minutes: null,
      notes: "",
      mode_to_next: "car" as const,
      version: 1,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };

    await act(async () => {
      await ins.current.mutateAsync({
        name: "Ajmer",
        lat: null,
        lng: null,
        arriveAt: null,
        departAt: null,
        stayMinutes: null,
        notes: "",
        modeToNext: "car",
        prevStop: s1,
        nextStop: null,
        allStops: [s1],
      });
      await upd.current.mutateAsync({
        stopId: "s1",
        expectedVersion: 1,
        name: "Delhi",
        lat: null,
        lng: null,
        arriveAt: null,
        departAt: null,
        stayMinutes: null,
        notes: "",
      });
      await mode.current.mutateAsync({ stopId: "s1", expectedVersion: 1, mode: "train" });
      await reord.current.mutateAsync({
        sortedStops: [s1, { ...s1, id: "s2", position: 2000 }],
        fromIndex: 1,
        toIndex: 0,
      });
      await del.current.mutateAsync("s2");
      await join.current.mutateAsync({ code: "RAJ402", name: "Neha" });
      await leave.current.mutateAsync({ memberId: "m2", atIso: "2026-01-05T00:00:00Z" });
      await rein.current.mutateAsync("m2");
      await role.current.mutateAsync({ memberId: "m2", role: "admin" });
      await close.current.mutateAsync([]);
      await paid.current.mutateAsync({ settlementId: "st1", isSettled: true });
    });

    expect(mockRpc).toHaveBeenCalledTimes(6);
  });

  it("executes trip read queries and create trip mutation", async () => {
    const wrapper = makeWrapper();
    const { result: myTrips } = renderHook(() => useMyTripsQuery("u1"), { wrapper });
    const { result: detail } = renderHook(() => useTripDetailQuery("trip-1"), { wrapper });
    const { result: activity } = renderHook(() => useTripActivityQuery("trip-1"), { wrapper });
    const { result: preview } = renderHook(() => useTripPreviewQuery("RAJ402"), { wrapper });
    const { result: createTrip } = renderHook(() => useCreateTripMutation(), { wrapper });

    await waitFor(() => expect(myTrips.current.isSuccess).toBe(true));
    await waitFor(() => expect(detail.current.isSuccess).toBe(true));
    await waitFor(() => expect(activity.current.isSuccess).toBe(true));
    await waitFor(() => expect(preview.current.isSuccess).toBe(true));

    await act(async () => {
      const created = await createTrip.current.mutateAsync({
        name: "Goa",
        origin: "Pune",
        destination: "Goa",
        startDate: null,
        endDate: null,
        currency: "INR",
        creatorName: "Aman",
        creatorColor: "#4F46E5",
      });
      expect(created.name).toBe("Rajasthan");
    });
  });
});
