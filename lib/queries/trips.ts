"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { signInAsGuest } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import type { DbMemberRole, Json, Tables } from "@/lib/supabase/database.types";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type TripRow = Tables<"trips">;
export type MemberRow = Tables<"members">;
export type StopRow = Tables<"stops">;
export type ExpenseRow = Tables<"expenses">;
export type ExpenseShareRow = Tables<"expense_shares">;
export type SettlementRow = Tables<"settlements">;
export type ActivityLogRow = Tables<"activity_log">;

export interface TripSummary {
  trip: TripRow;
  membership: MemberRow;
  members: Array<Pick<MemberRow, "id" | "name" | "color" | "role" | "left_at">>;
}

export interface TripPreview {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  currency: string;
  join_code: string;
  status: "open" | "closed";
  is_already_member: boolean;
  members: Array<{
    id: string;
    name: string;
    color: string;
    role: DbMemberRole;
    left_at: string | null;
  }>;
}

export interface TripDetailData {
  trip: TripRow;
  members: MemberRow[];
  stops: StopRow[];
  expenses: Array<ExpenseRow & { expense_shares: ExpenseShareRow[] }>;
  settlements: SettlementRow[];
  currentUserId: string | null;
  currentMember: MemberRow | null;
  isAdmin: boolean;
}

export const tripKeys = {
  all: ["trips"] as const,
  mine: (userId: string | null) => ["trips", "mine", userId] as const,
  detail: (tripId: string) => ["trips", "detail", tripId] as const,
  activity: (tripId: string) => ["trips", "activity", tripId] as const,
  preview: (code: string) => ["trips", "preview", code.toUpperCase()] as const,
};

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

/** Lists all trips where the current user holds a membership. */
export function useMyTripsQuery(userId: string | null) {
  return useQuery({
    queryKey: tripKeys.mine(userId),
    enabled: Boolean(userId) && isSupabaseConfigured(),
    queryFn: async (): Promise<TripSummary[]> => {
      const supabase = createClient();
      const { data: myMemberships, error } = await supabase
        .from("members")
        .select("*")
        .eq("user_id", userId!)
        .order("joined_at", { ascending: false });

      if (error) throw new Error(error.message);
      if (!myMemberships || myMemberships.length === 0) return [];

      const tripIds = myMemberships.map((m) => m.trip_id);

      const [{ data: trips, error: tripsErr }, { data: allMembers, error: membersErr }] =
        await Promise.all([
          supabase
            .from("trips")
            .select("*")
            .in("id", tripIds)
            .order("created_at", { ascending: false }),
          supabase
            .from("members")
            .select("id, trip_id, name, color, role, left_at, joined_at")
            .in("trip_id", tripIds)
            .order("joined_at", { ascending: true }),
        ]);

      if (tripsErr) throw new Error(tripsErr.message);
      if (membersErr) throw new Error(membersErr.message);

      const membershipByTrip = new Map<string, MemberRow>();
      for (const m of myMemberships) {
        membershipByTrip.set(m.trip_id, m);
      }

      const membersByTrip = new Map<
        string,
        Array<Pick<MemberRow, "id" | "name" | "color" | "role" | "left_at">>
      >();
      for (const m of allMembers ?? []) {
        const list = membersByTrip.get(m.trip_id) ?? [];
        list.push({
          id: m.id,
          name: m.name,
          color: m.color,
          role: m.role,
          left_at: m.left_at,
        });
        membersByTrip.set(m.trip_id, list);
      }

      const summaries: TripSummary[] = [];
      for (const trip of trips ?? []) {
        const membership = membershipByTrip.get(trip.id);
        if (membership) {
          summaries.push({
            trip,
            membership,
            members: membersByTrip.get(trip.id) ?? [],
          });
        }
      }
      return summaries;
    },
  });
}

/** Fetches full trip details, members, stops, and expenses for `/trip/[id]`. */
const OFFLINE_TRIP_PREFIX = "tripsplit_offline_trip_";

function saveOfflineTripSnapshot(tripId: string, data: TripDetailData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${OFFLINE_TRIP_PREFIX}${tripId}`,
      JSON.stringify({ savedAt: new Date().toISOString(), data })
    );
    window.localStorage.setItem("tripsplit_offline_last_trip_id", tripId);
  } catch {
    // Ignore storage quota issues
  }
}

export function readOfflineTripSnapshot(tripId: string): TripDetailData | undefined {
  if (typeof window === "undefined" || !tripId) return undefined;
  try {
    const raw = window.localStorage.getItem(`${OFFLINE_TRIP_PREFIX}${tripId}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { savedAt?: string; data?: TripDetailData };
    return parsed.data;
  } catch {
    return undefined;
  }
}

export function useTripDetailQuery(tripId: string) {
  return useQuery({
    queryKey: tripKeys.detail(tripId),
    enabled: Boolean(tripId) && isSupabaseConfigured(),
    initialData: () => readOfflineTripSnapshot(tripId),
    queryFn: async (): Promise<TripDetailData> => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        const [tripRes, membersRes, stopsRes, expensesRes, settlementsRes] = await Promise.all([
          supabase.from("trips").select("*").eq("id", tripId).single(),
          supabase
            .from("members")
            .select("*")
            .eq("trip_id", tripId)
            .order("joined_at", { ascending: true }),
          supabase
            .from("stops")
            .select("*")
            .eq("trip_id", tripId)
            .order("position", { ascending: true }),
          supabase
            .from("expenses")
            .select("*, expense_shares(*)")
            .eq("trip_id", tripId)
            .is("deleted_at", null)
            .order("spent_at", { ascending: false }),
          supabase
            .from("settlements")
            .select("*")
            .eq("trip_id", tripId)
            .order("created_at", { ascending: true }),
        ]);

        if (tripRes.error) throw new Error(tripRes.error.message);
        if (membersRes.error) throw new Error(membersRes.error.message);
        if (stopsRes.error) throw new Error(stopsRes.error.message);
        if (expensesRes.error) throw new Error(expensesRes.error.message);
        if (settlementsRes.error) throw new Error(settlementsRes.error.message);

        const rawMembers = membersRes.data ?? [];
        const userIds = Array.from(
          new Set(rawMembers.map((m) => m.user_id).filter((id): id is string => Boolean(id)))
        );
        const userUpiMap = new Map<string, string | null>();
        if (userIds.length > 0) {
          const { data: userRows } = await supabase
            .from("users")
            .select("id, upi_id")
            .in("id", userIds);
          for (const u of userRows ?? []) {
            userUpiMap.set(u.id, u.upi_id);
          }
        }

        const members = rawMembers.map((m) => ({
          ...m,
          upi_id: m.upi_id?.trim()
            ? m.upi_id
            : m.user_id
              ? (userUpiMap.get(m.user_id) ?? null)
              : null,
        }));
        const currentMember = user ? (members.find((m) => m.user_id === user.id) ?? null) : null;

        const result: TripDetailData = {
          trip: tripRes.data,
          members,
          stops: stopsRes.data ?? [],
          expenses: (expensesRes.data ?? []) as Array<
            ExpenseRow & { expense_shares: ExpenseShareRow[] }
          >,
          settlements: settlementsRes.data ?? [],
          currentUserId: user?.id ?? null,
          currentMember,
          isAdmin: currentMember?.role === "admin",
        };
        saveOfflineTripSnapshot(tripId, result);
        return result;
      } catch (err) {
        const cached = readOfflineTripSnapshot(tripId);
        if (cached && typeof navigator !== "undefined" && !navigator.onLine) {
          return cached;
        }
        throw err;
      }
    },
  });
}

/** Fetches the live chronological activity feed for a trip (`activity_log`). */
export function useTripActivityQuery(tripId: string) {
  return useQuery({
    queryKey: tripKeys.activity(tripId),
    enabled: Boolean(tripId) && isSupabaseConfigured(),
    queryFn: async (): Promise<ActivityLogRow[]> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("activity_log")
        .select("*")
        .eq("trip_id", tripId)
        .order("created_at", { ascending: false })
        .limit(25);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

/** Fetches a public-safe trip preview by 6-char join code using SECURITY DEFINER RPC. */
export function useTripPreviewQuery(code: string) {
  const normalized = code.trim().toUpperCase();
  return useQuery({
    queryKey: tripKeys.preview(normalized),
    enabled: normalized.length === 6 && isSupabaseConfigured(),
    queryFn: async (): Promise<TripPreview | null> => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        await supabase.auth.signInAnonymously();
      }
      const { data, error } = await supabase.rpc("get_trip_preview_by_code", {
        p_code: normalized,
      });
      if (error) throw new Error(error.message);
      return (data as unknown as TripPreview | null) ?? null;
    },
  });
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

      // Origin and destination automatically become the first and last stops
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
      if (ctx?.prev) {
        queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

export function useReinstateMemberMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memberId: string) => {
      const supabase = createClient();
      const { error } = await supabase.rpc("reinstate_member", {
        p_member_id: memberId,
      });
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
      if (ctx?.prev) {
        queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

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
      if (ctx?.prev) {
        queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

export function useCloseTripMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      settlements: Array<{
        from_member_id: string;
        to_member_id: string;
        amount_minor: number;
      }>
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
