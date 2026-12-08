import { describe, expect, it } from "vitest";
import {
  buildProjectedLegs,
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

describe("projectStopsToViewBox", () => {
  it("projects stop coordinates with padding inside 1600x900 viewBox", () => {
    const projected = projectStopsToViewBox(STOPS);
    expect(projected).toHaveLength(4);

    for (const p of projected) {
      expect(p.x).toBeGreaterThanOrEqual(200);
      expect(p.x).toBeLessThanOrEqual(MOVIE_VIEWBOX_WIDTH - 200);
      expect(p.y).toBeGreaterThanOrEqual(150);
      expect(p.y).toBeLessThanOrEqual(MOVIE_VIEWBOX_HEIGHT - 150);
    }

    // North-south orientation preserves Delhi above Udaipur in SVG y
    expect(projected[0]!.y).toBeLessThan(projected[2]!.y);
  });

  it("produces fallback coordinates cleanly when stops omit lat/lng", () => {
    const projected = projectStopsToViewBox([
      { id: "a", name: "Stop A", mode_to_next: "car" },
      { id: "b", name: "Stop B", mode_to_next: "bus" },
    ]);
    expect(projected).toHaveLength(2);
    expect(projected[0]!.x).toBeLessThan(projected[1]!.x);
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
