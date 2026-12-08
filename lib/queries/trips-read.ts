"use client";

import { useQuery } from "@tanstack/react-query";

import { OFFLINE_LAST_TRIP_KEY, OFFLINE_TRIP_PREFIX } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type {
  ActivityLogRow,
  ExpenseWithShares,
  MemberRow,
  TripDetailData,
  TripPreview,
  TripSummary,
} from "@/types";
import { tripKeys } from "./keys";

function saveOfflineTripSnapshot(tripId: string, data: TripDetailData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${OFFLINE_TRIP_PREFIX}${tripId}`,
      JSON.stringify({ savedAt: new Date().toISOString(), data })
    );
    window.localStorage.setItem(OFFLINE_LAST_TRIP_KEY, tripId);
  } catch (err) {
    console.warn("Unable to cache offline trip snapshot:", err);
  }
}

export function readOfflineTripSnapshot(tripId: string): TripDetailData | undefined {
  if (typeof window === "undefined" || !tripId) return undefined;
  try {
    const raw = window.localStorage.getItem(`${OFFLINE_TRIP_PREFIX}${tripId}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { savedAt?: string; data?: TripDetailData };
    return parsed.data;
  } catch (err) {
    console.warn("Unable to read offline trip snapshot:", err);
    return undefined;
  }
}

/**
 * Fetches all trips where the signed-in user holds membership so Home and Switcher stay scoped to RLS.
 */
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

      const membershipByTrip = new Map(myMemberships.map((m) => [m.trip_id, m]));
      const membersByTrip = new Map<string, TripSummary["members"]>();
      for (const m of allMembers ?? []) {
        const list = membersByTrip.get(m.trip_id) ?? [];
        list.push({ id: m.id, name: m.name, color: m.color, role: m.role, left_at: m.left_at });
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

async function fetchTripPayload(tripId: string): Promise<TripDetailData> {
  const supabase = createClient();
  let {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    user = refreshed.user ?? null;
  }

  const [tripRes, membersRes, stopsRes, expensesRes, settlementsRes] = await Promise.all([
    supabase.from("trips").select("*").eq("id", tripId).single(),
    supabase
      .from("members")
      .select("*")
      .eq("trip_id", tripId)
      .order("joined_at", { ascending: true }),
    supabase.from("stops").select("*").eq("trip_id", tripId).order("position", { ascending: true }),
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

  if (tripRes.error) {
    if (!user) {
      throw new Error("Your guest session expired. Sign in or rejoin with the trip code.");
    }
    throw new Error(tripRes.error.message);
  }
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
    const { data: userRows } = await supabase.from("users").select("id, upi_id").in("id", userIds);
    for (const u of userRows ?? []) {
      userUpiMap.set(u.id, u.upi_id);
    }
  }

  const members: MemberRow[] = rawMembers.map((m) => ({
    ...m,
    upi_id: m.upi_id?.trim() ? m.upi_id : m.user_id ? (userUpiMap.get(m.user_id) ?? null) : null,
  }));
  const currentMember = user ? (members.find((m) => m.user_id === user.id) ?? null) : null;

  return {
    trip: tripRes.data,
    members,
    stops: stopsRes.data ?? [],
    expenses: (expensesRes.data ?? []) as ExpenseWithShares[],
    settlements: settlementsRes.data ?? [],
    currentUserId: user?.id ?? null,
    currentMember,
    isAdmin: currentMember?.role === "admin",
  };
}

/**
 * Loads trip workspace state with localStorage offline fallback so travelers keep access on flights/rural roads.
 */
export function useTripDetailQuery(tripId: string) {
  return useQuery({
    queryKey: tripKeys.detail(tripId),
    enabled: Boolean(tripId) && isSupabaseConfigured(),
    initialData: () => readOfflineTripSnapshot(tripId),
    queryFn: async (): Promise<TripDetailData> => {
      try {
        const result = await fetchTripPayload(tripId);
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

/**
 * Fetches recent trip `activity_log` events for the Overview live feed.
 */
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

/**
 * Fetches a public-safe trip preview by 6-char join code via SECURITY DEFINER RPC before joining.
 */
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
