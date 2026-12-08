import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getFallbackStopSuggestion } from "@/lib/ai/stop-suggestions";
import { searchNominatimPlaces } from "@/lib/route/nominatim";
import { SortableStopCard } from "./sortable-stop-card";
import type { StopRow } from "@/types";

const STOP: StopRow = {
  id: "s1",
  trip_id: "t1",
  position: 1000,
  name: "Jaipur",
  lat: 26.9124,
  lng: 75.7873,
  arrive_at: "2026-01-02T09:00:00Z",
  depart_at: "2026-01-03T11:00:00Z",
  stay_minutes: 150,
  notes: "Check in at Haveli",
  mode_to_next: "car",
  version: 1,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("Nominatim, AI stop suggestions, and SortableStopCard", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("searchNominatimPlaces returns [] for short queries and parses OSM results cleanly", async () => {
    expect(await searchNominatimPlaces("a")).toEqual([]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { place_id: 42, display_name: "Jaipur, Rajasthan, India", lat: "26.91", lon: "75.78" },
        ],
      })
    );

    const results = await searchNominatimPlaces("Jaipur");
    expect(results).toHaveLength(1);
    expect(results[0]?.name).toBe("Jaipur");
    expect(results[0]?.lat).toBeCloseTo(26.91);
  });

  it("getFallbackStopSuggestion returns rich suggestions for named cities and unknown towns", () => {
    const jaipur = getFallbackStopSuggestion("Jaipur");
    expect(jaipur.source).toBe("fallback");
    expect(jaipur.placesToVisit).toHaveLength(3);

    const custom = getFallbackStopSuggestion("Bikaner", "Jaipur", "Jaisalmer");
    expect(custom.travelTimeHint).toContain("Jaipur");
    expect(custom.travelTimeHint).toContain("Jaisalmer");
  });

  it("SortableStopCard renders accessible action buttons and triggers move/edit/delete/ideas", async () => {
    const prevAi = process.env.NEXT_PUBLIC_ENABLE_AI;
    process.env.NEXT_PUBLIC_ENABLE_AI = "true";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          stopName: "Jaipur",
          source: "fallback",
          travelTimeHint: "Arrive morning.",
          placesToVisit: ["Amber Fort", "Hawa Mahal", "Nahargarh"],
          localFoods: ["Dal Baati", "Kachori", "Lassi"],
          tip: "Book online.",
        }),
      })
    );

    try {
      const onMoveUp = vi.fn();
      const onMoveDown = vi.fn();
      const onEdit = vi.fn();
      const onDelete = vi.fn();
      const onAddIdeasToNotes = vi.fn();

      render(
        <DndContext>
          <SortableContext items={[STOP.id]}>
            <SortableStopCard
              stop={STOP}
              index={1}
              totalStops={3}
              onMoveUp={onMoveUp}
              onMoveDown={onMoveDown}
              onEdit={onEdit}
              onDelete={onDelete}
              onAddIdeasToNotes={onAddIdeasToNotes}
            />
          </SortableContext>
        </DndContext>
      );

      fireEvent.click(screen.getByLabelText("Move Jaipur earlier"));
      fireEvent.click(screen.getByLabelText("Move Jaipur later"));
      fireEvent.click(screen.getByLabelText("Edit Jaipur"));
      fireEvent.click(screen.getByLabelText("Delete Jaipur"));
      fireEvent.click(screen.getByRole("button", { name: /Ideas for this stop/i }));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /\+ Add to notes/i })).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole("button", { name: /\+ Add to notes/i }));

      expect(onMoveUp).toHaveBeenCalledTimes(1);
      expect(onMoveDown).toHaveBeenCalledTimes(1);
      expect(onEdit).toHaveBeenCalledWith(STOP);
      expect(onDelete).toHaveBeenCalledWith(STOP);
      expect(onAddIdeasToNotes).toHaveBeenCalledTimes(1);
    } finally {
      process.env.NEXT_PUBLIC_ENABLE_AI = prevAi;
    }
  });
});
