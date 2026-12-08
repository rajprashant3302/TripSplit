import type { StopRow } from "@/lib/queries/trips";
import type { DbTravelMode } from "@/lib/supabase/database.types";

export const TRAVEL_MODE_COLORS: Record<DbTravelMode, string> = {
  car: "#FF6B4A",
  bus: "#F59E0B",
  train: "#10B981",
  flight: "#4F46E5",
  bike: "#8B5CF6",
  walk: "#64748B",
};

export interface LegPolylineSpec {
  id: string;
  mode: DbTravelMode;
  color: string;
  dashArray?: string;
  positions: Array<[number, number]>;
}

/**
 * Generates a curved quadratic Bezier arc between two `[lat, lng]` points
 * for flight legs so air routes stand out visually on the map.
 */
export function buildFlightArcPoints(
  from: [number, number],
  to: [number, number],
  steps = 20
): Array<[number, number]> {
  const [lat1, lng1] = from;
  const [lat2, lng2] = to;
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;
  const dist = Math.hypot(dLat, dLng);

  if (dist === 0) return [from, to];

  // Control point offset perpendicular to the chord
  const curvature = Math.min(4.5, dist * 0.22);
  const midLat = (lat1 + lat2) / 2;
  const midLng = (lng1 + lng2) / 2;
  const perpLat = (-dLng / dist) * curvature;
  const perpLng = (dLat / dist) * curvature;
  const ctrlLat = midLat + perpLat;
  const ctrlLng = midLng + perpLng;

  const points: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const oneMinusT = 1 - t;
    const lat = oneMinusT * oneMinusT * lat1 + 2 * oneMinusT * t * ctrlLat + t * t * lat2;
    const lng = oneMinusT * oneMinusT * lng1 + 2 * oneMinusT * t * ctrlLng + t * t * lng2;
    points.push([lat, lng]);
  }
  return points;
}

/**
 * Computes memoisation-friendly polyline specs for consecutive stops that have valid coordinates.
 */
export function buildLegPolylines(sortedStops: readonly StopRow[]): LegPolylineSpec[] {
  const specs: LegPolylineSpec[] = [];

  for (let i = 0; i < sortedStops.length - 1; i += 1) {
    const prev = sortedStops[i];
    const next = sortedStops[i + 1];
    if (
      !prev ||
      !next ||
      prev.lat === null ||
      prev.lng === null ||
      next.lat === null ||
      next.lng === null
    ) {
      continue;
    }

    const from: [number, number] = [prev.lat, prev.lng];
    const to: [number, number] = [next.lat, next.lng];
    const mode = prev.mode_to_next;
    const color = TRAVEL_MODE_COLORS[mode] ?? "#4F46E5";

    const positions = mode === "flight" ? buildFlightArcPoints(from, to) : [from, to];
    const dashArray = mode === "walk" ? "6 8" : mode === "flight" ? "8 6" : undefined;

    specs.push({
      id: `${prev.id}-${next.id}`,
      mode,
      color,
      dashArray,
      positions,
    });
  }

  return specs;
}
