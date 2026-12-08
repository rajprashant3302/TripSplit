import type { DbTravelMode } from "@/lib/supabase/database.types";

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

const MODE_SPEED_KMH: Record<DbTravelMode, number> = {
  car: 52,
  bus: 42,
  train: 65,
  flight: 680,
  bike: 38,
  walk: 4.8,
};

const MODE_FIXED_OVERHEAD_MINUTES: Record<DbTravelMode, number> = {
  car: 0,
  bus: 15,
  train: 20,
  flight: 90,
  bike: 0,
  walk: 0,
};

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle Haversine distance in kilometers between two coordinates.
 */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return EARTH_RADIUS_KM * c;
}

/**
 * Estimates rough travel duration in minutes for a distance and travel mode.
 * Clearly meant for planning estimates (includes airport/station buffer for flight/train/bus).
 */
export function estimateTravelMinutes(distanceKm: number, mode: DbTravelMode): number {
  if (distanceKm <= 0) return 0;
  const speed = MODE_SPEED_KMH[mode];
  const overhead = MODE_FIXED_OVERHEAD_MINUTES[mode];
  const roadMultiplier = mode === "flight" ? 1 : 1.18;
  return Math.max(1, Math.round(((distanceKm * roadMultiplier) / speed) * 60 + overhead));
}

export function formatDistanceKm(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  if (distanceKm < 10) {
    return `${distanceKm.toFixed(1)} km`;
  }
  return `${Math.round(distanceKm)} km`;
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

/**
 * Computes auto-calculated stay duration in whole minutes when both arrival and departure exist.
 */
export function computeStayMinutes(
  arriveAt: string | null | undefined,
  departAt: string | null | undefined
): number | null {
  if (!arriveAt || !departAt) return null;
  const start = Date.parse(arriveAt);
  const end = Date.parse(departAt);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / 60_000);
}
