/**
 * @module hooks/use-trip-realtime
 *
 * Architecture: Live multi-user room sync for `/trip/[id]`.
 * 1. Opens a single Supabase Realtime channel per trip (`trip-room-${tripId}`) combining:
 *    - `postgres_changes` listeners across trips, members, stops, expenses, expense_shares,
 *      settlements, and activity_log so any peer mutation invalidates React Query caches.
 *    - `presence` state keyed by `${memberId}:${tabSessionId}` so multi-tab sessions from the
 *      same traveler stay accurate while broadcasting active stop/expense editors.
 * 2. Resilience fallback: if the socket enters CHANNEL_ERROR/TIMED_OUT/CLOSED or the browser
 *    goes offline, waits 10s (`REALTIME_DISCONNECT_FALLBACK_MS`), surfaces `isReconnecting`,
 *    and polls every 30s (`REALTIME_POLL_INTERVAL_MS`) until re-subscribed or focused/online.
 */
"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";

import { REALTIME_DISCONNECT_FALLBACK_MS, REALTIME_POLL_INTERVAL_MS } from "@/lib/constants";
import { tripKeys } from "@/lib/queries/keys";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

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

const REALTIME_TABLES = [
  { table: "stops", filterColumn: "trip_id" },
  { table: "expenses", filterColumn: "trip_id" },
  { table: "expense_shares", filterColumn: null },
  { table: "members", filterColumn: "trip_id" },
  { table: "trips", filterColumn: "id" },
  { table: "activity_log", filterColumn: "trip_id" },
  { table: "settlements", filterColumn: "trip_id" },
] as const;

function parsePresenceState(
  state: Record<string, PresencePayload[]>,
  selfMemberId: string | undefined
): { online: Set<string>; totalConnections: number; editors: ActiveEditor[] } {
  const online = new Set<string>();
  const editors: ActiveEditor[] = [];
  let totalConnections = 0;

  for (const entries of Object.values(state)) {
    totalConnections += entries.length;
    for (const payload of entries) {
      if (payload.memberId) {
        online.add(payload.memberId);
      }
      if (payload.editing && payload.memberId && payload.memberId !== selfMemberId) {
        editors.push({
          memberId: payload.memberId,
          name: payload.name,
          editing: payload.editing,
        });
      }
    }
  }

  return { online, totalConnections, editors };
}

/**
 * Keeps a trip workspace synchronized across travelers in real time while grading gracefully
 * to focus/polling recovery on flaky mobile networks.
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
        pollTimer = setInterval(invalidateAll, REALTIME_POLL_INTERVAL_MS);
      }, REALTIME_DISCONNECT_FALLBACK_MS);
    };

    const presenceKey = currentMember?.id
      ? `${currentMember.id}:${tabSessionId}`
      : `anon-${tabSessionId}`;

    const channel = supabase.channel(`trip-room-${tripId}`, {
      config: { presence: { key: presenceKey } },
    });
    channelRef.current = channel;

    const syncPresence = () => {
      const parsed = parsePresenceState(
        channel.presenceState<PresencePayload>(),
        memberRef.current?.id
      );
      setOnlineMemberIds(parsed.online);
      setConnectionCount(parsed.totalConnections);
      setActiveEditors(parsed.editors);
    };

    channel
      .on("presence", { event: "sync" }, syncPresence)
      .on("presence", { event: "join" }, syncPresence)
      .on("presence", { event: "leave" }, syncPresence);

    for (const spec of REALTIME_TABLES) {
      channel.on(
        "postgres_changes",
        spec.filterColumn
          ? {
              event: "*",
              schema: "public",
              table: spec.table,
              filter: `${spec.filterColumn}=eq.${tripId}`,
            }
          : { event: "*", schema: "public", table: spec.table },
        invalidateAll
      );
    }

    channel.subscribe((status) => {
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
