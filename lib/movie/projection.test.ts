import { describe, expect, it } from "vitest";
import {
  buildIndiaMapProjection,
  buildProjectedLegs,
  centeredViewBox,
  MOVIE_VIEWBOX_HEIGHT,
  MOVIE_VIEWBOX_WIDTH,
  projectStopsToViewBox,
} from "./projection";
import type { MovieStopInput } from "./buildTimeline";

const STOPS: MovieStopInput[] = [
  { id: "s1", name: "Delhi", lat: 28.6139, lng: 77.209, mode_to_next: "train" },
  { id: "s2", name: "Jaipur", lat: 26.9124, lng: 75.7873, mode_to_next: "car" },
  { id: "s3", name: "Udaipur", lat: 24.5854, lng: 73.7125, mode_to_next: "flight" },
  { id: "s4", name: "Delhi Return", lat: 28.5562, lng: 77.1, mode_to_next: "car" },
];

describe("buildIndiaMapProjection", () => {
  it("projects stop coordinates and India coastline cleanly into 1600x900 viewBox", () => {
    const mapProj = buildIndiaMapProjection(STOPS);
    expect(mapProj.indiaPathD).toMatch(/^M .* Z$/);
    expect(mapProj.sriLankaPathD).toMatch(/^M .* Z$/);
    expect(mapProj.projectedStops).toHaveLength(4);

    for (const p of mapProj.projectedStops) {
      expect(p.x).toBeGreaterThan(150);
      expect(p.x).toBeLessThan(MOVIE_VIEWBOX_WIDTH - 150);
      expect(p.y).toBeGreaterThan(40);
      expect(p.y).toBeLessThan(MOVIE_VIEWBOX_HEIGHT - 40);
    }

    // North-south orientation places Delhi above Udaipur on India's map
    expect(mapProj.projectedStops[0]!.y).toBeLessThan(mapProj.projectedStops[2]!.y);
  });

  it("produces fallback coordinates cleanly inside India when stops omit lat/lng", () => {
    const projected = projectStopsToViewBox([
      { id: "a", name: "Stop A", mode_to_next: "car" },
      { id: "b", name: "Stop B", mode_to_next: "bus" },
    ]);
    expect(projected).toHaveLength(2);
    expect(projected[0]!.x).toBeLessThan(projected[1]!.x);
  });

  it("supports zoomed camera windows clamped inside 1600x900", () => {
    const zoomed = centeredViewBox(500, 300, 340);
    expect(zoomed.w).toBe(340);
    expect(zoomed.h).toBeCloseTo(191.25);
    expect(zoomed.x).toBeGreaterThanOrEqual(0);
    expect(zoomed.y).toBeGreaterThanOrEqual(0);
  });
});

describe("buildProjectedLegs", () => {
  it("adds elevated flight curve and ground shadow path only on flight legs", () => {
    const projected = projectStopsToViewBox(STOPS);
    const legs = buildProjectedLegs(projected);

    expect(legs).toHaveLength(3);
    expect(legs[0]?.mode).toBe("train");
    expect(legs[0]?.shadowPathD).toBeNull();

    expect(legs[2]?.mode).toBe("flight");
    expect(legs[2]?.shadowPathD).toMatch(/^M /);
    expect(legs[2]?.pathD).toContain(" Q ");
  });
});
