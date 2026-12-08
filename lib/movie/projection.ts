import { INDIA_OUTLINE_COORDS, SRI_LANKA_OUTLINE_COORDS } from "@/lib/movie/geo-outlines";
import type { MovieStopInput, Scene, SceneCamera } from "@/lib/movie/buildTimeline";
import { TRAVEL_MODE_COLORS } from "@/lib/route/map-geometry";
import type { DbTravelMode } from "@/lib/supabase/database.types";

export { INDIA_OUTLINE_COORDS, SRI_LANKA_OUTLINE_COORDS };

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

export interface MapProjectionResult {
  projectedStops: ProjectedStop[];
  indiaPathD: string;
  sriLankaPathD: string;
  projectLatLng: (lat: number, lng: number) => { x: number; y: number };
}

/**
 * Projects stops AND India's geographic coastline into the shared 1600x900 equirectangular
 * coordinate space so city markers and travel vehicles relocate across India accurately.
 */
export function buildIndiaMapProjection(stops: readonly MovieStopInput[]): MapProjectionResult {
  const withCoords = stops.filter(hasCoords);

  // Default India viewport bounds; expand only if a trip has stops outside India
  let minLat = 5.5;
  let maxLat = 37.8;
  let minLng = 67.2;
  let maxLng = 98.2;

  for (const s of withCoords) {
    if (s.lat < minLat) minLat = s.lat - 2;
    if (s.lat > maxLat) maxLat = s.lat + 2;
    if (s.lng < minLng) minLng = s.lng - 2;
    if (s.lng > maxLng) maxLng = s.lng + 2;
  }

  const avgLat = (minLat + maxLat) / 2;
  const cosLat = Math.max(0.25, Math.cos((avgLat * Math.PI) / 180));

  const minPx = minLng * cosLat;
  const maxPx = maxLng * cosLat;
  const minPy = -maxLat;
  const maxPy = -minLat;

  const padX = 180;
  const padY = 48;
  const usableW = MOVIE_VIEWBOX_WIDTH - padX * 2;
  const usableH = MOVIE_VIEWBOX_HEIGHT - padY * 2;

  const spanX = Math.max(0.1, maxPx - minPx);
  const spanY = Math.max(0.1, maxPy - minPy);
  const scale = Math.min(usableW / spanX, usableH / spanY);

  const offsetX = padX + (usableW - spanX * scale) / 2;
  const offsetY = padY + (usableH - spanY * scale) / 2;

  const projectLatLng = (lat: number, lng: number): { x: number; y: number } => {
    const px = lng * cosLat;
    const py = -lat;
    return {
      x: offsetX + (px - minPx) * scale,
      y: offsetY + (py - minPy) * scale,
    };
  };

  const toClosedPathD = (ring: ReadonlyArray<readonly [number, number]>): string => {
    const pts = ring.map(([lat, lng]) => projectLatLng(lat, lng));
    if (pts.length === 0) return "";
    const cmds = pts.map(
      (p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    );
    return `${cmds.join(" ")} Z`;
  };

  const indiaPathD = toClosedPathD(INDIA_OUTLINE_COORDS);
  const sriLankaPathD = toClosedPathD(SRI_LANKA_OUTLINE_COORDS);

  const projectedStops: ProjectedStop[] =
    withCoords.length === 0
      ? stops.map((stop, idx) => {
          // Place stops neatly inside central India when stops lack coordinates
          const t = stops.length <= 1 ? 0.5 : idx / (stops.length - 1);
          const lat = 26.5 - t * 6.0;
          const lng = 74.5 + t * 5.0;
          const pt = projectLatLng(lat, lng);
          return { stop, x: pt.x, y: pt.y, index: idx };
        })
      : stops.map((stop, idx) => {
          if (hasCoords(stop)) {
            const pt = projectLatLng(stop.lat, stop.lng);
            return { stop, x: pt.x, y: pt.y, index: idx };
          }
          const t = stops.length <= 1 ? 0.5 : idx / (stops.length - 1);
          const pt = projectLatLng(24.0, 74.0 + t * 8.0);
          return { stop, x: pt.x, y: pt.y, index: idx };
        });

  return {
    projectedStops,
    indiaPathD,
    sriLankaPathD,
    projectLatLng,
  };
}

export function projectStopsToViewBox(stops: readonly MovieStopInput[]): ProjectedStop[] {
  return buildIndiaMapProjection(stops).projectedStops;
}

/**
 * Builds SVG path strings for each consecutive leg on the projected India map.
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
      const lift = Math.max(45, Math.min(160, dist * 0.42));
      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2 - lift;
      pathD = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
      shadowPathD = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
    } else if (dist > 6) {
      const bend = Math.min(26, dist * 0.14);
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
  const w = Math.max(260, Math.min(MOVIE_VIEWBOX_WIDTH, rect.w));
  const h = w * (MOVIE_VIEWBOX_HEIGHT / MOVIE_VIEWBOX_WIDTH);
  const x = Math.max(0, Math.min(MOVIE_VIEWBOX_WIDTH - w, rect.x));
  const y = Math.max(0, Math.min(MOVIE_VIEWBOX_HEIGHT - h, rect.y));
  return { x, y, w, h };
}

export function centeredViewBox(cx: number, cy: number, width: number): ViewBoxRect {
  const w = Math.max(280, Math.min(MOVIE_VIEWBOX_WIDTH, width));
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
 * Computes the target SVG viewBox rectangle for a scene:
 * - Intro / Settle / Outro: Full India wide shot (1600x900)
 * - Arrive / Expense / Join / Leave: Zoomed tightly in pointing at the city on India's map
 * - Travel: Follows moving vehicle smoothly at regional zoom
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
    const payload = scene.payload as { mode?: DbTravelMode };
    // Zoom slightly wider for long-distance flights, tighter for road/train legs
    const travelZoomWidth = payload.mode === "flight" ? 560 : 420;
    return centeredViewBox(vehiclePoint.x, vehiclePoint.y, travelZoomWidth);
  }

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
    return centeredViewBox(matched.x, matched.y, 340);
  }

  return cameraToViewBoxFallback(scene.camera);
}

function cameraToViewBoxFallback(camera: SceneCamera): ViewBoxRect {
  if (camera.zoom <= 7) {
    return { x: 0, y: 0, w: MOVIE_VIEWBOX_WIDTH, h: MOVIE_VIEWBOX_HEIGHT };
  }
  return centeredViewBox(MOVIE_VIEWBOX_WIDTH / 2, MOVIE_VIEWBOX_HEIGHT / 2, 540);
}
