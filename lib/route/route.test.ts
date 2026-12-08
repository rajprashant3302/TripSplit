import { describe, expect, it } from "vitest";

import {
  computeStayMinutes,
  estimateTravelMinutes,
  formatDistanceKm,
  formatDurationMinutes,
  haversineKm,
} from "./geo";
import {
  buildRebalancedPositions,
  computeInsertedPosition,
  computeMovedPosition,
  MIN_POSITION_GAP,
} from "./positions";
import { buildFlightArcPoints, buildLegPolylines, TRAVEL_MODE_COLORS } from "./map-geometry";
import type { StopRow } from "@/lib/queries/trips";

describe("route geo helpers", () => {
  it("computes approximate haversine distance between Bengaluru and Goa", () => {
    const blr = { lat: 12.9716, lng: 77.5946 };
    const goa = { lat: 15.2993, lng: 74.124 };
    const dist = haversineKm(blr, goa);
    expect(dist).toBeGreaterThan(430);
    expect(dist).toBeLessThan(480);
  });

  it("returns 0 distance for identical coordinates", () => {
    const p = { lat: 26.9124, lng: 75.7873 };
    expect(haversineKm(p, p)).toBe(0);
    expect(estimateTravelMinutes(0, "car")).toBe(0);
  });

  it("estimates faster travel times for flight than car over long legs", () => {
    const carMins = estimateTravelMinutes(1000, "car");
    const flightMins = estimateTravelMinutes(1000, "flight");
    expect(flightMins).toBeLessThan(carMins);
  });

  it("formats distance and duration cleanly", () => {
    expect(formatDistanceKm(0.45)).toBe("450 m");
    expect(formatDistanceKm(4.26)).toBe("4.3 km");
    expect(formatDistanceKm(268.4)).toBe("268 km");
    expect(formatDurationMinutes(45)).toBe("45m");
    expect(formatDurationMinutes(120)).toBe("2h");
    expect(formatDurationMinutes(155)).toBe("2h 35m");
  });

  it("auto-computes stay minutes when departure >= arrival", () => {
    expect(computeStayMinutes("2026-06-01T10:00:00Z", "2026-06-01T12:30:00Z")).toBe(150);
    expect(computeStayMinutes("2026-06-01T12:30:00Z", "2026-06-01T10:00:00Z")).toBeNull();
    expect(computeStayMinutes(null, "2026-06-01T10:00:00Z")).toBeNull();
  });
});

describe("route position helpers", () => {
  it("computes midpoint position between two stops", () => {
    expect(computeInsertedPosition(1, 2)).toEqual({
      position: 1.5,
      needsRebalance: false,
    });
    expect(computeInsertedPosition(null, 1)).toEqual({
      position: 0,
      needsRebalance: false,
    });
    expect(computeInsertedPosition(3, null)).toEqual({
      position: 4,
      needsRebalance: false,
    });
  });

  it("flags rebalance when gap falls below 1e-6", () => {
    const res = computeInsertedPosition(1, 1 + MIN_POSITION_GAP / 2);
    expect(res.needsRebalance).toBe(true);
  });

  it("computes moved stop position updating only the moved stop", () => {
    const stops = [
      { id: "s1", position: 1 },
      { id: "s2", position: 2 },
      { id: "s3", position: 3 },
      { id: "s4", position: 4 },
    ];
    const moveEndToSecond = computeMovedPosition(stops, 3, 1);
    expect(moveEndToSecond.position).toBe(1.5);
    expect(moveEndToSecond.needsRebalance).toBe(false);
    expect(moveEndToSecond.reorderedIds).toEqual(["s1", "s4", "s2", "s3"]);
  });

  it("rebalances positions sequentially 1..N", () => {
    const res = buildRebalancedPositions([
      { id: "a", position: 1.0000001 },
      { id: "b", position: 1.0000002 },
      { id: "c", position: 2 },
    ]);
    expect(res).toEqual([
      { id: "a", position: 1 },
      { id: "b", position: 2 },
      { id: "c", position: 3 },
    ]);
  });
});

describe("route map geometry helpers", () => {
  const mkStop = (
    id: string,
    pos: number,
    lat: number | null,
    lng: number | null,
    mode: StopRow["mode_to_next"] = "car"
  ): StopRow => ({
    id,
    trip_id: "t1",
    position: pos,
    name: id,
    lat,
    lng,
    arrive_at: null,
    depart_at: null,
    stay_minutes: null,
    notes: "",
    mode_to_next: mode,
    version: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  });

  it("builds curved multi-point arc for flight legs", () => {
    const pts = buildFlightArcPoints([12.97, 77.59], [28.61, 77.2], 12);
    expect(pts).toHaveLength(13);
    expect(pts[0]).toEqual([12.97, 77.59]);
    expect(pts[12]).toEqual([28.61, 77.2]);
  });

  it("colors legs by travel mode, dashes walking legs, and skips missing coordinates", () => {
    const stops: StopRow[] = [
      mkStop("s1", 1, 26.91, 75.78, "walk"),
      mkStop("s2", 2, 26.45, 74.63, "flight"),
      mkStop("s3", 3, 24.58, 73.71, "car"),
      mkStop("s4", 4, null, null, "bus"),
    ];

    const polylines = buildLegPolylines(stops);
    expect(polylines).toHaveLength(2);
    expect(polylines[0]?.dashArray).toBe("6 8");
    expect(polylines[0]?.color).toBe(TRAVEL_MODE_COLORS.walk);
    expect(polylines[1]?.positions.length).toBeGreaterThan(2);
    expect(polylines[1]?.color).toBe(TRAVEL_MODE_COLORS.flight);
  });
});
