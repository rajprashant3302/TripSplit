"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";

import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { tripKeys } from "./trips";

export interface EditingPresence {
  type: "stop" | "expense";
  id: string;
  title?: string;
}

export interface ActiveEditor {
  memberId: string;
  name: string;
  editing: EditingPresence;
}

interface PresencePayload {
  memberId: string;
  name: string;
  editing: EditingPresence | null;
}

export interface TripRealtimeState {
  onlineMemberIds: Set<string>;
  connectionCount: number;
  activeEditors: ActiveEditor[];
  isReconnecting: boolean;
  setEditingPresence: (editing: EditingPresence | null) => void;
}

/**
 * Subscribes to Supabase Realtime postgres_changes (stops, expenses, expense_shares,
 * members, trips, activity_log) and Presence for online/editing indicators, with
 * window-focus/online refetch and a 10s disconnect -> 30s polling fallback.
 */
export function useTripRealtime(
  tripId: string | undefined,
  currentMember: { id: string; name: string } | null | undefined
): TripRealtimeState {
  const queryClient = useQueryClient();

  const [onlineMemberIds, setOnlineMemberIds] = React.useState<Set<string>>(() => new Set());
  const [connectionCount, setConnectionCount] = React.useState(0);
  const [tabSessionId] = React.useState(() => Math.random().toString(36).slice(2, 10));
  const [activeEditors, setActiveEditors] = React.useState<ActiveEditor[]>([]);
  const [isReconnecting, setIsReconnecting] = React.useState(false);

  const channelRef = React.useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(
    null
  );
  const editingRef = React.useRef<EditingPresence | null>(null);
  const memberRef = React.useRef(currentMember);
  memberRef.current = currentMember;

  const invalidateAll = React.useCallback(() => {
    if (!tripId) return;
    void queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    void queryClient.invalidateQueries({ queryKey: tripKeys.activity(tripId) });
  }, [queryClient, tripId]);

  const setEditingPresence = React.useCallback((editing: EditingPresence | null) => {
    editingRef.current = editing;
    const ch = channelRef.current;
    const member = memberRef.current;
    if (!ch || !member) return;
    void ch.track({
      memberId: member.id,
      name: member.name,
      editing,
    } satisfies PresencePayload);
  }, []);

  React.useEffect(() => {
    if (!tripId || !isSupabaseConfigured()) return;

    const supabase = createClient();
    let disconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const clearResilienceTimers = () => {
      if (disconnectTimer) {
        clearTimeout(disconnectTimer);
        disconnectTimer = null;
      }
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const startDisconnectFallback = () => {
      if (disconnectTimer || pollTimer) return;
      disconnectTimer = setTimeout(() => {
        setIsReconnecting(true);
        invalidateAll();
        pollTimer = setInterval(() => {
          invalidateAll();
        }, 30_000);
      }, 10_000);
    };

    const presenceKey = currentMember?.id
      ? `${currentMember.id}:${tabSessionId}`
      : `anon-${tabSessionId}`;

    const channel = supabase.channel(`trip-room-${tripId}`, {
      config: {
        presence: {
          key: presenceKey,
        },
      },
    });
    channelRef.current = channel;

    const syncPresence = () => {
      const state = channel.presenceState<PresencePayload>();
      const online = new Set<string>();
      const editors: ActiveEditor[] = [];
      let totalConnections = 0;

      for (const entries of Object.values(state)) {
        totalConnections += entries.length;
        for (const payload of entries) {
          if (payload.memberId) {
            online.add(payload.memberId);
          }
          if (payload.editing && payload.memberId && payload.memberId !== memberRef.current?.id) {
            editors.push({
              memberId: payload.memberId,
              name: payload.name,
              editing: payload.editing,
            });
          }
        }
      }

      setOnlineMemberIds(online);
      setConnectionCount(totalConnections);
      setActiveEditors(editors);
    };

    channel
      .on("presence", { event: "sync" }, syncPresence)
      .on("presence", { event: "join" }, syncPresence)
      .on("presence", { event: "leave" }, syncPresence)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stops", filter: `trip_id=eq.${tripId}` },
        invalidateAll
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "expenses", filter: `trip_id=eq.${tripId}` },
        invalidateAll
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "expense_shares" },
        invalidateAll
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "members", filter: `trip_id=eq.${tripId}` },
        invalidateAll
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trips", filter: `id=eq.${tripId}` },
        invalidateAll
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "activity_log", filter: `trip_id=eq.${tripId}` },
        invalidateAll
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "settlements", filter: `trip_id=eq.${tripId}` },
        invalidateAll
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearResilienceTimers();
          setIsReconnecting(false);
          if (memberRef.current) {
            void channel.track({
              memberId: memberRef.current.id,
              name: memberRef.current.name,
              editing: editingRef.current,
            } satisfies PresencePayload);
          }
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          startDisconnectFallback();
        }
      });

    const handleFocus = () => invalidateAll();
    const handleOnline = () => {
      invalidateAll();
      setIsReconnecting(false);
    };
    const handleOffline = () => startDisconnectFallback();

    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      clearResilienceTimers();
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [tripId, currentMember?.id, tabSessionId, invalidateAll]);

  // Update presence track if currentMember loads after initial subscription
  React.useEffect(() => {
    if (!channelRef.current || !currentMember) return;
    void channelRef.current.track({
      memberId: currentMember.id,
      name: currentMember.name,
      editing: editingRef.current,
    } satisfies PresencePayload);
  }, [currentMember]);

  return {
    onlineMemberIds,
    connectionCount,
    activeEditors,
    isReconnecting,
    setEditingPresence,
  };
}
