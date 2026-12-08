import { renderHook, act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useIsDesktop } from "./use-is-desktop";
import { useOnlineStatus } from "./use-online-status";
import { useTripDerivedBalances } from "./use-trip-balances";
import type { TripDetailData } from "@/types";

describe("custom React hooks", () => {
  it("useOnlineStatus reflects window offline and online events", () => {
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(true);

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(result.current).toBe(false);

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(result.current).toBe(true);
  });

  it("useIsDesktop listens cleanly to matchMedia changes", () => {
    let listener: ((e: MediaQueryListEvent) => void) | null = null;
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: (_evt: string, cb: (e: MediaQueryListEvent) => void) => {
        listener = cb;
      },
      removeEventListener: vi.fn(),
    }));

    const { result } = renderHook(() => useIsDesktop());
    expect(result.current).toBe(true);

    act(() => {
      listener?.({ matches: false } as MediaQueryListEvent);
    });
    expect(result.current).toBe(false);
    vi.unstubAllGlobals();
  });

  it("useTripDerivedBalances memoizes balances from undefined or trip detail payload", () => {
    const { result: emptyRes } = renderHook(() => useTripDerivedBalances(undefined));
    expect(emptyRes.current).toBeNull();

    const data: TripDetailData = {
      trip: {
        id: "t1",
        name: "Goa",
        origin: "Pune",
        destination: "Goa",
        start_date: null,
        end_date: null,
        timezone: "Asia/Kolkata",
        currency: "INR",
        join_code: "GOA123",
        status: "open",
        demo_key: null,
        created_by: "u1",
        created_at: "2026-01-01T00:00:00Z",
        closed_at: null,
      },
      members: [
        {
          id: "m1",
          trip_id: "t1",
          user_id: "u1",
          name: "Aman",
          color: "#4F46E5",
          upi_id: null,
          role: "admin",
          joined_at: "2026-01-01T00:00:00Z",
          left_at: null,
        },
        {
          id: "m2",
          trip_id: "t1",
          user_id: "u2",
          name: "Riya",
          color: "#FF6B4A",
          upi_id: null,
          role: "member",
          joined_at: "2026-01-01T00:00:00Z",
          left_at: null,
        },
      ],
      stops: [],
      expenses: [],
      settlements: [],
      currentUserId: "u1",
      currentMember: null,
      isAdmin: true,
    };

    const { result } = renderHook(() => useTripDerivedBalances(data));
    expect(result.current?.suggestedTransfers).toEqual([]);
  });
});
