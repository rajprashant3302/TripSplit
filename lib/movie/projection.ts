import type { MovieStopInput, Scene, SceneCamera } from "@/lib/movie/buildTimeline";
import { TRAVEL_MODE_COLORS } from "@/lib/route/map-geometry";
import type { DbTravelMode } from "@/lib/supabase/database.types";

export const MOVIE_VIEWBOX_WIDTH = 1600;
export const MOVIE_VIEWBOX_HEIGHT = 900;

export interface ProjectedStop {
  stop: MovieStopInput;
  x: number;
  y: number;
  index: number;
}

export interface ProjectedLeg {
  id: string;
  fromStopId: string;
  toStopId: string;
  mode: DbTravelMode;
  color: string;
  pathD: string;
  shadowPathD: string | null;
}

export interface ViewBoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function hasCoords(s: MovieStopInput): s is MovieStopInput & { lat: number; lng: number } {
  return (
    typeof s.lat === "number" &&
    Number.isFinite(s.lat) &&
    typeof s.lng === "number" &&
    Number.isFinite(s.lng)
  );
}

/**
 * Projects ordered stops into a 1600x900 SVG space using equirectangular projection
 * centered on the stops' average latitude with generous padding. Falls back to a
 * balanced left-to-right arc if stops lack geographic coordinates.
 */
export function projectStopsToViewBox(stops: readonly MovieStopInput[]): ProjectedStop[] {
  if (stops.length === 0) return [];

  const withCoords = stops.filter(hasCoords);
  const padX = 240;
  const padY = 170;
  const usableW = MOVIE_VIEWBOX_WIDTH - padX * 2;
  const usableH = MOVIE_VIEWBOX_HEIGHT - padY * 2;

  if (withCoords.length === 0) {
    return stops.map((stop, idx) => {
      const t = stops.length === 1 ? 0.5 : idx / (stops.length - 1);
      const x = padX + t * usableW;
      const y = MOVIE_VIEWBOX_HEIGHT / 2 + Math.sin(t * Math.PI * 1.5) * 140;
      return { stop, x, y, index: idx };
    });
  }

  const avgLat = withCoords.reduce((sum, s) => sum + s.lat, 0) / withCoords.length;
  const cosLat = Math.max(0.2, Math.cos((avgLat * Math.PI) / 180));

  const rawPoints = withCoords.map((s) => ({
    x: s.lng * cosLat,
    y: -s.lat,
  }));

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of rawPoints) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  const spanX = Math.max(0.01, maxX - minX);
  const spanY = Math.max(0.01, maxY - minY);
  const scale = Math.min(usableW / spanX, usableH / spanY);

  const offsetX = padX + (usableW - spanX * scale) / 2;
  const offsetY = padY + (usableH - spanY * scale) / 2;

  const projectCoord = (lat: number, lng: number): { x: number; y: number } => {
    const px = lng * cosLat;
    const py = -lat;
    return {
      x: offsetX + (px - minX) * scale,
      y: offsetY + (py - minY) * scale,
    };
  };

  return stops.map((stop, idx) => {
    if (hasCoords(stop)) {
      const pt = projectCoord(stop.lat, stop.lng);
      return { stop, x: pt.x, y: pt.y, index: idx };
    }
    const t = stops.length === 1 ? 0.5 : idx / (stops.length - 1);
    return {
      stop,
      x: padX + t * usableW,
      y: MOVIE_VIEWBOX_HEIGHT / 2,
      index: idx,
    };
  });
}

/**
 * Builds SVG path strings for each consecutive leg.
 * Flights get a pronounced elevated quadratic Bezier arc + a straight ground shadow path.
 */
export function buildProjectedLegs(projectedStops: readonly ProjectedStop[]): ProjectedLeg[] {
  const legs: ProjectedLeg[] = [];

  for (let i = 0; i < projectedStops.length - 1; i += 1) {
    const from = projectedStops[i]!;
    const to = projectedStops[i + 1]!;
    const mode = from.stop.mode_to_next;
    const color = TRAVEL_MODE_COLORS[mode] ?? "#4F46E5";

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);

    let pathD: string;
    let shadowPathD: string | null = null;

    if (mode === "flight") {
      // Lift flight arc skyward (negative SVG y) proportional to distance
      const lift = Math.max(95, Math.min(260, dist * 0.34));
      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2 - lift;
      pathD = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
      shadowPathD = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
    } else if (dist > 10) {
      // Slight gentle curve on road/rail legs so adjacent round-trip legs don't overlap identically
      const bend = Math.min(48, dist * 0.12);
      const nx = -dy / dist;
      const ny = dx / dist;
      const cx = (from.x + to.x) / 2 + nx * bend;
      const cy = (from.y + to.y) / 2 + ny * bend;
      pathD = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
    } else {
      pathD = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
    }

    legs.push({
      id: `${from.stop.id}-${to.stop.id}`,
      fromStopId: from.stop.id,
      toStopId: to.stop.id,
      mode,
      color,
      pathD,
      shadowPathD,
    });
  }

  return legs;
}

export function clampViewBoxRect(rect: ViewBoxRect): ViewBoxRect {
  const w = Math.max(380, Math.min(MOVIE_VIEWBOX_WIDTH, rect.w));
  const h = w * (MOVIE_VIEWBOX_HEIGHT / MOVIE_VIEWBOX_WIDTH);
  const x = Math.max(0, Math.min(MOVIE_VIEWBOX_WIDTH - w, rect.x));
  const y = Math.max(0, Math.min(MOVIE_VIEWBOX_HEIGHT - h, rect.y));
  return { x, y, w, h };
}

export function centeredViewBox(cx: number, cy: number, width: number): ViewBoxRect {
  const w = Math.max(420, Math.min(MOVIE_VIEWBOX_WIDTH, width));
  const h = w * (MOVIE_VIEWBOX_HEIGHT / MOVIE_VIEWBOX_WIDTH);
  return clampViewBoxRect({
    x: cx - w / 2,
    y: cy - h / 2,
    w,
    h,
  });
}

export function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5 ? 4 * clamped * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

export function interpolateViewBox(a: ViewBoxRect, b: ViewBoxRect, rawT: number): ViewBoxRect {
  const t = easeInOutCubic(rawT);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    w: a.w + (b.w - a.w) * t,
    h: a.h + (b.h - a.h) * t,
  };
}

/**
 * Computes the target SVG viewBox rectangle for a scene based on projected stops,
 * active camera center/zoom, and optional live vehicle focus point during travel.
 */
export function resolveSceneCameraRect(
  scene: Scene,
  projectedByStopId: Map<string, ProjectedStop>,
  projectedStops: readonly ProjectedStop[],
  vehiclePoint?: { x: number; y: number } | null
): ViewBoxRect {
  if (scene.type === "intro" || scene.type === "settle" || scene.type === "outro") {
    return { x: 0, y: 0, w: MOVIE_VIEWBOX_WIDTH, h: MOVIE_VIEWBOX_HEIGHT };
  }

  if (scene.type === "travel" && vehiclePoint) {
    return centeredViewBox(vehiclePoint.x, vehiclePoint.y, 760);
  }

  // Match stop coordinates if payload references a stop
  const payload = scene.payload as {
    stopId?: string | null;
    fromStopId?: string;
    toStopId?: string;
    stopName?: string | null;
  };
  const targetStopId = payload.stopId || payload.fromStopId;
  const matched =
    (targetStopId ? projectedByStopId.get(targetStopId) : undefined) ??
    (payload.stopName ? projectedStops.find((s) => s.stop.name === payload.stopName) : undefined);

  if (matched) {
    const targetWidth = scene.type === "expense" ? 640 : 720;
    return centeredViewBox(matched.x, matched.y, targetWidth);
  }

  return cameraToViewBoxFallback(scene.camera);
}

function cameraToViewBoxFallback(camera: SceneCamera): ViewBoxRect {
  if (camera.zoom <= 7) {
    return { x: 0, y: 0, w: MOVIE_VIEWBOX_WIDTH, h: MOVIE_VIEWBOX_HEIGHT };
  }
  return centeredViewBox(MOVIE_VIEWBOX_WIDTH / 2, MOVIE_VIEWBOX_HEIGHT / 2, 860);
}
