import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LegConnector } from "./leg-connector";
import { StopEditorSheet } from "./stop-editor-sheet";
import type { StopRow } from "@/types";

const DELHI: StopRow = {
  id: "stop-delhi",
  trip_id: "trip-1",
  position: 1000,
  name: "Delhi",
  lat: 28.61,
  lng: 77.2,
  arrive_at: null,
  depart_at: null,
  stay_minutes: null,
  notes: "",
  mode_to_next: "car",
  version: 1,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const JAIPUR: StopRow = {
  ...DELHI,
  id: "stop-jaipur",
  position: 2000,
  name: "Jaipur",
  lat: 26.91,
  lng: 75.78,
  mode_to_next: "train",
};

describe("Route timeline component tests", () => {
  it("triggers travel mode change and midpoint stop insertion on LegConnector", () => {
    const onChangeMode = vi.fn();
    const onAddStopHere = vi.fn();

    render(
      <LegConnector
        prevStop={DELHI}
        nextStop={JAIPUR}
        onChangeMode={onChangeMode}
        onAddStopHere={onAddStopHere}
      />
    );

    // Change mode: open popover then choose Train
    const modeTrigger = screen.getByLabelText("Change travel mode from Delhi to Jaipur");
    fireEvent.click(modeTrigger);
    const trainChoice = screen.getByRole("button", { name: /Train/i });
    fireEvent.click(trainChoice);
    expect(onChangeMode).toHaveBeenCalledWith("train");

    // Insert stop between Delhi and Jaipur
    fireEvent.click(screen.getByRole("button", { name: /Add stop here/i }));
    expect(onAddStopHere).toHaveBeenCalledTimes(1);
  });

  it("REGRESSION: inserts stop via StopEditorSheet and guards against rapid double-click", async () => {
    let releaseSave!: () => void;
    const onSave = vi.fn(
      (_values: unknown) =>
        new Promise<void>((resolve) => {
          releaseSave = resolve;
        })
    );

    render(<StopEditorSheet open={true} onOpenChange={vi.fn()} mode="add" onSave={onSave} />);

    const input = screen.getByLabelText("Place name");
    fireEvent.change(input, { target: { value: "Ajmer Sharif" } });

    const submitBtn = screen.getByRole("button", { name: /Save|Add stop/i });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: "Ajmer Sharif" }));

    releaseSave();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  });

  it("StopEditorSheet debounces Nominatim search and populates coordinates on selection", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            place_id: 99,
            display_name: "Udaipur, Rajasthan, India",
            lat: "24.5854",
            lon: "73.7125",
          },
        ],
      })
    );

    render(<StopEditorSheet open={true} onOpenChange={vi.fn()} mode="add" onSave={vi.fn()} />);
    const input = screen.getByLabelText("Place name");
    fireEvent.change(input, { target: { value: "Udaipur" } });

    await waitFor(
      () => {
        expect(screen.getByText("Udaipur, Rajasthan, India")).toBeInTheDocument();
      },
      { timeout: 2500 }
    );
    fireEvent.click(screen.getByText("Udaipur, Rajasthan, India"));
    expect(screen.getByText(/Pinned: 24\.5854, 73\.7125/)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
