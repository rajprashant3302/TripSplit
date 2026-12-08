import { afterEach, describe, expect, it, vi } from "vitest";

import {
  combineDateAndTime,
  computeTripDay,
  formatClockMs,
  formatDateRange,
  splitIsoToDateAndTime,
} from "./date";
import { formatPaiseToINR, formatShortRupees } from "./money/format";
import { cn, getInitials } from "./utils";
import { ConflictError, updateWithVersion } from "./supabase/versioned-update";

const mockMaybeSingle = vi.fn();
const mockUpdate = vi.fn();
const mockSelect = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: () => ({
      update: (payload: unknown) => {
        mockUpdate(payload);
        return {
          eq: () => ({
            eq: () => ({
              select: () => ({
                maybeSingle: mockMaybeSingle,
              }),
            }),
          }),
        };
      },
      select: () => {
        mockSelect();
        return {
          eq: () => ({
            maybeSingle: mockMaybeSingle,
          }),
        };
      },
    }),
  }),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe("date helpers", () => {
  it("combines and splits dates/times safely without crashing on bad strings", () => {
    expect(combineDateAndTime(undefined, "10:00")).toBeNull();
    const d = new Date(2026, 0, 5, 0, 0, 0);
    const iso = combineDateAndTime(d, "14:30");
    expect(iso).toBeTruthy();

    const parts = splitIsoToDateAndTime(iso);
    expect(parts.date).toBeInstanceOf(Date);
    expect(parts.time).toBe("14:30");

    expect(splitIsoToDateAndTime(null, "09:15")).toEqual({ date: undefined, time: "09:15" });
    expect(splitIsoToDateAndTime("bad-iso")).toEqual({ date: undefined, time: "10:00" });
  });

  it("computes trip day numbers, readable date spans, and movie clocks", () => {
    expect(computeTripDay("2026-01-07T12:00:00Z", "2026-01-04", "2026-01-01T00:00:00Z")).toBe(4);
    expect(computeTripDay("2026-01-01T00:00:00Z", "2026-01-04", "2026-01-01T00:00:00Z")).toBe(1);
    expect(computeTripDay("2026-01-05T10:00:00Z", null, "2026-01-04T00:00:00Z")).toBe(2);

    expect(formatDateRange(null, null)).toBeNull();
    expect(formatDateRange("invalid", null)).toBeNull();
    expect(formatDateRange("2026-01-04", null)).toContain("Jan");
    expect(formatDateRange("2026-01-04", "invalid")).toContain("Jan");
    expect(formatDateRange("2026-01-04", "2026-01-08")).toContain("–");

    expect(formatClockMs(0)).toBe("0:00");
    expect(formatClockMs(65_400)).toBe("1:05");
  });
});

describe("money and utility helpers", () => {
  it("formats INR paise and compact rupee abbreviations across ranges", () => {
    expect(formatPaiseToINR(12345678, { showSign: true, decimals: "always" })).toBe(
      "+₹1,23,456.78"
    );
    expect(formatPaiseToINR(-50000, { decimals: "never" })).toBe("-₹500");

    expect(formatShortRupees(12_500_000)).toBe("₹1.3L");
    expect(formatShortRupees(-2_450_000)).toBe("-₹24.5K");
    expect(formatShortRupees(45_000)).toBe("₹450");
  });

  it("merges class names and computes initials cleanly", () => {
    expect(cn("px-2", false && "hidden", "px-4")).toBe("px-4");
    expect(getInitials("")).toBe("?");
    expect(getInitials("Aman")).toBe("A");
    expect(getInitials("Riya Sharma")).toBe("RS");
  });
});

describe("updateWithVersion OCC helper", () => {
  it("returns updated row on version match and throws ConflictError when concurrent update won", async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: "s1", version: 2, name: "Jaipur" },
      error: null,
    });
    const updated = await updateWithVersion("stops", "s1", 1, { name: "Jaipur" });
    expect(updated.version).toBe(2);

    // Concurrent edit causes 0 matching rows -> fetches latest and throws ConflictError
    mockMaybeSingle
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { id: "e1", version: 5, title: "Peer edit" }, error: null });

    await expect(
      updateWithVersion("expenses", "e1", 4, { title: "My edit" })
    ).rejects.toBeInstanceOf(ConflictError);

    // Supabase error bubbles cleanly
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: { message: "RLS denied" } });
    await expect(updateWithVersion("stops", "s1", 1, { name: "Blocked" })).rejects.toThrow(
      "RLS denied"
    );
  });
});
