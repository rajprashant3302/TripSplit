"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { markDemoAction } from "@/lib/demo/guide";
import {
  buildRebalancedPositions,
  computeInsertedPosition,
  computeMovedPosition,
} from "@/lib/route/positions";
import { createClient } from "@/lib/supabase/client";
import type { DbTravelMode } from "@/lib/supabase/database.types";
import { ConflictError, updateWithVersion } from "@/lib/supabase/versioned-update";
import { tripKeys, type StopRow, type TripDetailData } from "./trips";

export { ConflictError };

export interface InsertStopPayload {
  name: string;
  lat: number | null;
  lng: number | null;
  arriveAt: string | null;
  departAt: string | null;
  stayMinutes: number | null;
  notes: string;
  modeToNext: DbTravelMode;
  prevStop: StopRow | null;
  nextStop: StopRow | null;
  allStops: StopRow[];
}

export interface UpdateStopPayload {
  stopId: string;
  expectedVersion: number;
  name: string;
  lat: number | null;
  lng: number | null;
  arriveAt: string | null;
  departAt: string | null;
  stayMinutes: number | null;
  notes: string;
}

async function rebalanceStopsInDb(tripId: string, orderedStops: StopRow[]): Promise<void> {
  const supabase = createClient();
  const updates = buildRebalancedPositions(orderedStops);
  for (const item of updates) {
    const current = orderedStops.find((s) => s.id === item.id);
    if (!current || current.position === item.position) continue;
    await supabase
      .from("stops")
      .update({
        position: item.position,
        version: current.version + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("trip_id", tripId);
  }
}

export function useInsertStopMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: InsertStopPayload): Promise<StopRow> => {
      const supabase = createClient();
      const sorted = [...payload.allStops].sort((a, b) => a.position - b.position);

      let prevPos = payload.prevStop?.position ?? null;
      let nextPos = payload.nextStop?.position ?? null;
      let calc = computeInsertedPosition(prevPos, nextPos);

      if (calc.needsRebalance && sorted.length > 0) {
        await rebalanceStopsInDb(tripId, sorted);
        const rebalanced = buildRebalancedPositions(sorted);
        const prevIdx = payload.prevStop
          ? sorted.findIndex((s) => s.id === payload.prevStop!.id)
          : -1;
        const nextIdx = payload.nextStop
          ? sorted.findIndex((s) => s.id === payload.nextStop!.id)
          : -1;
        prevPos = prevIdx >= 0 ? (rebalanced[prevIdx]?.position ?? null) : null;
        nextPos = nextIdx >= 0 ? (rebalanced[nextIdx]?.position ?? null) : null;
        calc = computeInsertedPosition(prevPos, nextPos);
      }

      const { data, error } = await supabase
        .from("stops")
        .insert({
          trip_id: tripId,
          position: calc.position,
          name: payload.name.trim(),
          lat: payload.lat,
          lng: payload.lng,
          arrive_at: payload.arriveAt,
          depart_at: payload.departAt,
          stay_minutes: payload.stayMinutes,
          notes: payload.notes.trim(),
          mode_to_next: payload.modeToNext,
        })
        .select("*")
        .single();

      if (error) throw new Error(error.message);
      return data;
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        const calc = computeInsertedPosition(
          payload.prevStop?.position ?? null,
          payload.nextStop?.position ?? null
        );
        const optimisticStop: StopRow = {
          id: `optimistic-${Date.now()}`,
          trip_id: tripId,
          position: calc.position,
          name: payload.name.trim(),
          lat: payload.lat,
          lng: payload.lng,
          arrive_at: payload.arriveAt,
          depart_at: payload.departAt,
          stay_minutes: payload.stayMinutes,
          notes: payload.notes.trim(),
          mode_to_next: payload.modeToNext,
          version: 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        const nextStops = [...prev.stops, optimisticStop].sort((a, b) => a.position - b.position);
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          stops: nextStops,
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

export function useUpdateStopMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateStopPayload): Promise<StopRow> => {
      return updateWithVersion("stops", payload.stopId, payload.expectedVersion, {
        name: payload.name.trim(),
        lat: payload.lat,
        lng: payload.lng,
        arrive_at: payload.arriveAt,
        depart_at: payload.departAt,
        stay_minutes: payload.stayMinutes,
        notes: payload.notes.trim(),
      });
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          stops: prev.stops.map((s) =>
            s.id === payload.stopId
              ? {
                  ...s,
                  name: payload.name.trim(),
                  lat: payload.lat,
                  lng: payload.lng,
                  arrive_at: payload.arriveAt,
                  depart_at: payload.departAt,
                  stay_minutes: payload.stayMinutes,
                  notes: payload.notes.trim(),
                  version: payload.expectedVersion + 1,
                }
              : s
          ),
        });
      }
      return { prev };
    },
    onError: async (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

export function useChangeLegModeMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      stopId: string;
      expectedVersion: number;
      mode: DbTravelMode;
    }): Promise<StopRow> => {
      return updateWithVersion("stops", payload.stopId, payload.expectedVersion, {
        mode_to_next: payload.mode,
      });
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          stops: prev.stops.map((s) =>
            s.id === payload.stopId
              ? { ...s, mode_to_next: payload.mode, version: payload.expectedVersion + 1 }
              : s
          ),
        });
      }
      return { prev };
    },
    onError: async (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
    onSuccess: () => {
      markDemoAction(tripId, "changedMode");
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

export function useReorderStopMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      sortedStops: StopRow[];
      fromIndex: number;
      toIndex: number;
    }): Promise<void> => {
      const movedStop = payload.sortedStops[payload.fromIndex];
      if (!movedStop) return;

      const calc = computeMovedPosition(payload.sortedStops, payload.fromIndex, payload.toIndex);

      if (calc.needsRebalance) {
        const reorderedStops = calc.reorderedIds
          .map((id) => payload.sortedStops.find((s) => s.id === id))
          .filter((s): s is StopRow => Boolean(s));
        await rebalanceStopsInDb(tripId, reorderedStops);
        return;
      }

      await updateWithVersion("stops", movedStop.id, movedStop.version, {
        position: calc.position,
      });
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        const moved = payload.sortedStops[payload.fromIndex];
        if (moved) {
          const calc = computeMovedPosition(
            payload.sortedStops,
            payload.fromIndex,
            payload.toIndex
          );
          const nextStops = prev.stops
            .map((s) =>
              s.id === moved.id ? { ...s, position: calc.position, version: moved.version + 1 } : s
            )
            .sort((a, b) => a.position - b.position);
          queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
            ...prev,
            stops: nextStops,
          });
        }
      }
      return { prev };
    },
    onError: async (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
    onSuccess: () => {
      markDemoAction(tripId, "reorderedStop");
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

export function useDeleteStopMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (stopId: string): Promise<void> => {
      // Deleting a stop merges the two adjacent legs while preserving the earlier
      // stop's `mode_to_next` automatically.
      const supabase = createClient();
      const { error } = await supabase.from("stops").delete().eq("id", stopId);
      if (error) throw new Error(error.message);
    },
    onMutate: async (stopId) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          stops: prev.stops.filter((s) => s.id !== stopId),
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
