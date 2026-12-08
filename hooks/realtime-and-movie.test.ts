import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMoviePlayback } from "./use-movie-playback";
import { useTripRealtime } from "./use-trip-realtime";
import type { Scene } from "@/lib/movie/buildTimeline";

const mockTrack = vi.fn(async () => {});
const mockRemoveChannel = vi.fn(async () => {});
const mockPresenceState = vi.fn(() => ({
  "m1:tab1": [{ memberId: "m1", name: "Aman", editing: null }],
  "m2:tab2": [
    { memberId: "m2", name: "Riya", editing: { type: "stop", id: "s1", title: "Jaipur" } },
  ],
}));

let subscribeHandler: ((status: string) => void) | null = null;
let presenceSyncHandler: (() => void) | null = null;

vi.mock("@/lib/supabase/env", () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    channel: () => {
      const ch = {
        on: (type: string, opts: { event?: string }, cb: () => void) => {
          if (type === "presence" && opts.event === "sync") {
            presenceSyncHandler = cb;
          }
          return ch;
        },
        subscribe: (cb: (status: string) => void) => {
          subscribeHandler = cb;
          return ch;
        },
        presenceState: mockPresenceState,
        track: mockTrack,
      };
      return ch;
    },
    removeChannel: mockRemoveChannel,
  }),
}));

const SCENES: Scene[] = [
  {
    id: "sc-intro",
    type: "intro",
    dayNumber: 1,
    timestamp: "2026-01-01T00:00:00Z",
    durationMs: 2000,
    camera: { center: [26.9, 75.8], zoom: 6 },
    actors: ["m1"],
    payload: {
      title: "Rajasthan",
      origin: "Delhi",
      destination: "Pushkar",
      dayCount: 6,
      memberCount: 2,
      stopNames: ["Delhi", "Pushkar"],
    },
  },
  {
    id: "sc-outro",
    type: "outro",
    dayNumber: 6,
    timestamp: "2026-01-06T00:00:00Z",
    durationMs: 2000,
    camera: { center: [26.5, 74.5], zoom: 6 },
    actors: ["m1"],
    payload: {
      tripName: "Rajasthan",
      stopCount: 2,
      expenseCount: 1,
      memberCount: 2,
      settlements: [],
    },
  },
];

describe("useMoviePlayback & useTripRealtime hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    subscribeHandler = null;
    presenceSyncHandler = null;
  });

  it("useMoviePlayback toggles play/pause, scrubs, restarts, and updates speed/mute", () => {
    const { result } = renderHook(() => useMoviePlayback(SCENES, false));
    expect(result.current.totalDurationMs).toBe(4000);
    expect(result.current.activeScene?.id).toBe("sc-intro");

    act(() => {
      result.current.handleScrub(2500);
    });
    expect(result.current.activeScene?.id).toBe("sc-outro");

    act(() => {
      result.current.handleTogglePlay();
    });
    expect(result.current.isPlaying).toBe(true);

    act(() => {
      result.current.setSpeed(2);
      result.current.setMuted(false);
      result.current.handleRestart();
    });
    expect(result.current.speed).toBe(2);
    expect(result.current.currentMs).toBe(0);
    expect(result.current.isPlaying).toBe(true);
    vi.useRealTimers();
  });

  it("useTripRealtime syncs active editors and activates disconnect fallback timer", () => {
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: qc }, children);

    const { result, unmount } = renderHook(
      () => useTripRealtime("trip-1", { id: "m1", name: "Aman" }),
      { wrapper }
    );

    act(() => {
      subscribeHandler?.("SUBSCRIBED");
      presenceSyncHandler?.();
    });

    expect(mockTrack).toHaveBeenCalled();
    expect(result.current.onlineMemberIds.has("m2")).toBe(true);
    expect(result.current.activeEditors).toHaveLength(1);

    act(() => {
      result.current.setEditingPresence({ type: "expense", id: "e1", title: "Hotel" });
      subscribeHandler?.("CHANNEL_ERROR");
      vi.advanceTimersByTime(10_500);
    });
    expect(result.current.isReconnecting).toBe(true);

    act(() => {
      subscribeHandler?.("SUBSCRIBED");
    });
    expect(result.current.isReconnecting).toBe(false);

    unmount();
    expect(mockRemoveChannel).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
