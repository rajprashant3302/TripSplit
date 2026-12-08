"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { signInAsGuest } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import type { DbMemberRole, Json } from "@/lib/supabase/database.types";
import type { TripDetailData, TripRow } from "@/types";
import { tripKeys } from "./keys";

async function ensureUserSession(fallbackName: string): Promise<string> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) return user.id;

  const res = await signInAsGuest({ displayName: fallbackName || "Traveler" });
  if (!res.user) {
    throw new Error("Could not establish an anonymous session.");
  }
  return res.user.id;
}

export interface CreateTripPayload {
  name: string;
  origin: string;
  destination: string;
  originCoords?: { lat: number; lng: number } | null;
  destinationCoords?: { lat: number; lng: number } | null;
  startDate: string | null;
  endDate: string | null;
  currency: string;
  creatorName: string;
  creatorColor: string;
}

/** Creates a new trip + creator admin membership and seeds initial origin/destination stops. */
export function useCreateTripMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateTripPayload): Promise<TripRow> => {
      await ensureUserSession(payload.creatorName);
      const supabase = createClient();

      const { data: tripId, error: rpcErr } = await supabase.rpc("create_trip", {
        p_name: payload.name.trim(),
        p_origin: payload.origin.trim(),
        p_destination: payload.destination.trim(),
        p_start_date: payload.startDate,
        p_end_date: payload.endDate,
        p_currency: payload.currency,
        p_creator_name: payload.creatorName.trim(),
        p_creator_color: payload.creatorColor,
      });

      if (rpcErr || !tripId) {
        throw new Error(rpcErr?.message ?? "Failed to create trip");
      }

      const stopsToInsert: Array<{
        trip_id: string;
        position: number;
        name: string;
        lat: number | null;
        lng: number | null;
        mode_to_next: "car";
      }> = [];

      if (payload.origin.trim()) {
        stopsToInsert.push({
          trip_id: tripId,
          position: 1,
          name: payload.origin.trim(),
          lat: payload.originCoords?.lat ?? null,
          lng: payload.originCoords?.lng ?? null,
          mode_to_next: "car",
        });
      }

      if (payload.destination.trim()) {
        stopsToInsert.push({
          trip_id: tripId,
          position: stopsToInsert.length + 1,
          name: payload.destination.trim(),
          lat: payload.destinationCoords?.lat ?? null,
          lng: payload.destinationCoords?.lng ?? null,
          mode_to_next: "car",
        });
      }

      if (stopsToInsert.length > 0) {
        const { error: stopsErr } = await supabase.from("stops").insert(stopsToInsert);
        if (stopsErr) {
          throw new Error(`Trip created, but failed to add initial stops: ${stopsErr.message}`);
        }
      }

      const { data: tripRow, error: tripErr } = await supabase
        .from("trips")
        .select("*")
        .eq("id", tripId)
        .single();

      if (tripErr) throw new Error(tripErr.message);
      return tripRow;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
}

/** Joins an open trip using a 6-character code, establishing a guest session automatically if needed. */
export function useJoinTripMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      code: string;
      name: string;
      color?: string;
    }): Promise<string> => {
      await ensureUserSession(payload.name);
      const supabase = createClient();
      const { data: tripId, error } = await supabase.rpc("join_trip", {
        p_code: payload.code.trim().toUpperCase(),
        p_name: payload.name.trim(),
        p_color: payload.color ?? "#10B981",
      });
      if (error || !tripId) {
        throw new Error(error?.message ?? "Could not join trip");
      }
      return tripId;
    },
    onSuccess: async (tripId) => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.all });
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

/** Stamps a member's `left_at` cutoff (admin-only) so future actual expenses skip them. */
export function useLeaveMemberMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { memberId: string; atIso: string }) => {
      const supabase = createClient();
      const { error } = await supabase.rpc("leave_member", {
        p_member_id: payload.memberId,
        p_at: payload.atIso,
      });
      if (error) throw new Error(error.message);
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          members: prev.members.map((m) =>
            m.id === payload.memberId ? { ...m, left_at: payload.atIso } : m
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

/** Reinstates a departed member (admin-only) by clearing `left_at`. */
export function useReinstateMemberMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memberId: string) => {
      const supabase = createClient();
      const { error } = await supabase.rpc("reinstate_member", { p_member_id: memberId });
      if (error) throw new Error(error.message);
    },
    onMutate: async (memberId) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          members: prev.members.map((m) => (m.id === memberId ? { ...m, left_at: null } : m)),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

/** Promotes or changes a member's trip role (admin-only). */
export function useSetMemberRoleMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { memberId: string; role: DbMemberRole }) => {
      const supabase = createClient();
      const { error } = await supabase.rpc("set_member_role", {
        p_member_id: payload.memberId,
        p_role: payload.role,
      });
      if (error) throw new Error(error.message);
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          members: prev.members.map((m) =>
            m.id === payload.memberId ? { ...m, role: payload.role } : m
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

/** Locks the trip read-only and persists simplified settlements inside one atomic transaction. */
export function useCloseTripMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      settlements: Array<{ from_member_id: string; to_member_id: string; amount_minor: number }>
    ) => {
      const supabase = createClient();
      const { error } = await supabase.rpc("close_trip", {
        p_trip_id: tripId,
        p_settlements: settlements as unknown as Json,
      });
      if (error) throw new Error(error.message);
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.all });
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

/** Marks a closed-trip settlement transfer as paid or unpaid with optimistic UI state. */
export function useMarkSettlementPaidMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { settlementId: string; isSettled: boolean }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("mark_settlement_paid", {
        p_settlement_id: payload.settlementId,
        p_is_settled: payload.isSettled,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          settlements: prev.settlements.map((s) =>
            s.id === payload.settlementId
              ? {
                  ...s,
                  is_settled: payload.isSettled,
                  settled_at: payload.isSettled ? new Date().toISOString() : null,
                }
              : s
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}
