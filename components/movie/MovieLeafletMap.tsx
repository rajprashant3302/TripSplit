"use client";

import "leaflet/dist/leaflet.css";

import * as React from "react";
import L from "leaflet";

import { VehicleSvgIcon } from "@/components/movie/VehicleIcons";
import type { Scene, TravelScenePayload } from "@/lib/movie/buildTimeline";
import { buildIndiaMapProjection, buildProjectedLegs } from "@/lib/movie/projection";
import { haversineKm } from "@/lib/route/geo";
import { TRAVEL_MODE_COLORS } from "@/lib/route/map-geometry";
import type { DbTravelMode } from "@/lib/supabase/database.types";

export interface MovieLeafletStop {
  id: string;
  name: string;
  position?: number;
  lat?: number | null;
  lng?: number | null;
  mode_to_next: DbTravelMode;
}

export interface MovieActorBubble {
  id: string;
  info: {
    uri: string;
    color: string;
    name: string;
  };
}

export interface MovieLeafletMapProps {
  stops: readonly MovieLeafletStop[];
  activeScene: Scene | null;
  travelProgress: number;
  activeActors: readonly MovieActorBubble[];
  prefersReducedMotion: boolean;
}

interface ScreenPt {
  x: number;
  y: number;
}

function isValidCoord<T extends { lat?: number | null; lng?: number | null }>(
  stop: T
): stop is T & {
  lat: number;
  lng: number;
} {
  return (
    typeof stop.lat === "number" &&
    Number.isFinite(stop.lat) &&
    typeof stop.lng === "number" &&
    Number.isFinite(stop.lng)
  );
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function quadPointAt(
  p0: ScreenPt,
  pc: ScreenPt,
  p2: ScreenPt,
  t: number
): {
  x: number;
  y: number;
  angleDeg: number;
} {
  const mt = 1 - t;
  const x = mt * mt * p0.x + 2 * mt * t * pc.x + t * t * p2.x;
  const y = mt * mt * p0.y + 2 * mt * t * pc.y + t * t * p2.y;
  const dx = 2 * mt * (pc.x - p0.x) + 2 * t * (p2.x - pc.x);
  const dy = 2 * mt * (pc.y - p0.y) + 2 * t * (p2.y - pc.y);
  const angleDeg = dx === 0 && dy === 0 ? 0 : (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angleDeg };
}

function quadSubCurvePath(p0: ScreenPt, pc: ScreenPt, p2: ScreenPt, t: number): string {
  const ct = Math.max(0, Math.min(1, t));
  const q0x = lerp(p0.x, pc.x, ct);
  const q0y = lerp(p0.y, pc.y, ct);
  const pos = quadPointAt(p0, pc, p2, ct);
  return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${q0x.toFixed(1)} ${q0y.toFixed(1)} ${pos.x.toFixed(1)} ${pos.y.toFixed(1)}`;
}

function linePointAt(
  p0: ScreenPt,
  p2: ScreenPt,
  t: number
): {
  x: number;
  y: number;
  angleDeg: number;
} {
  const x = p0.x + (p2.x - p0.x) * t;
  const y = p0.y + (p2.y - p0.y) * t;
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  const angleDeg = dx === 0 && dy === 0 ? 0 : (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angleDeg };
}

function computeTripOverview(validStops: ReadonlyArray<{ lat: number; lng: number }>): {
  center: [number, number];
  zoom: number;
} {
  if (validStops.length === 0) {
    return { center: [22.8, 78.5], zoom: 5.0 };
  }
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const s of validStops) {
    minLat = Math.min(minLat, s.lat);
    maxLat = Math.max(maxLat, s.lat);
    minLng = Math.min(minLng, s.lng);
    maxLng = Math.max(maxLng, s.lng);
  }
  const center: [number, number] = [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
  const spread = Math.max(maxLat - minLat, maxLng - minLng);
  const zoom = spread > 14 ? 4.8 : spread > 8 ? 5.5 : spread > 4 ? 6.2 : spread > 1.5 ? 7.2 : 9.0;
  return { center, zoom };
}

function getCruiseZoomForDistance(distanceKm: number): number {
  if (distanceKm > 550) return 6.2;
  if (distanceKm > 250) return 7.1;
  if (distanceKm > 100) return 8.3;
  if (distanceKm > 35) return 9.6;
  return 10.6;
}

/**
 * Interactive-free continuous Leaflet map stage (CartoDB Voyager basemap + offline India vector
 * fallback). Camera zoom-in, zoom-out, and center pan glide continuously every frame locked to
 * the timeline clock while rendering ONLY the route legs and stop markers needed for the moment.
 */
export default function MovieLeafletMap({
  stops,
  activeScene,
  travelProgress,
  activeActors,
  prefersReducedMotion,
}: MovieLeafletMapProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);

  const [size, setSize] = React.useState<{ width: number; height: number }>({
    width: 960,
    height: 540,
  });
  const [tilesUnavailable, setTilesUnavailable] = React.useState(false);
  const tileLoadedOnceRef = React.useRef(false);
  const tileErrorCountRef = React.useRef(0);
  const [mapTick, setMapTick] = React.useState(0);

  const orderedStops = React.useMemo(() => {
    return [...stops].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  }, [stops]);

  const validStops = React.useMemo(() => orderedStops.filter(isValidCoord), [orderedStops]);
  const overview = React.useMemo(() => computeTripOverview(validStops), [validStops]);
  const initialOverviewRef = React.useRef(overview);
  const lastCameraRef = React.useRef<{ lat: number; lng: number; zoom: number } | null>(null);

  const stopIndexById = React.useMemo(() => {
    const map = new Map<string, number>();
    orderedStops.forEach((s, idx) => map.set(s.id, idx));
    return map;
  }, [orderedStops]);

  // Fallback India SVG geometry for strict offline / blocked-tile environments
  const offlineIndia = React.useMemo(() => buildIndiaMapProjection(orderedStops), [orderedStops]);
  const offlineLegs = React.useMemo(
    () => buildProjectedLegs(offlineIndia.projectedStops),
    [offlineIndia.projectedStops]
  );

  // Initialize Leaflet map ONCE on mount (`[]`) with fractional continuous zoom (`zoomSnap: 0`)
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const startCam = initialOverviewRef.current;
    const map = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
      zoomSnap: 0,
      fadeAnimation: false,
    }).setView(startCam.center, startCam.zoom);

    const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      keepBuffer: 6,
      updateWhenZooming: false,
    });

    tileLayer.on("tileload", () => {
      tileLoadedOnceRef.current = true;
      tileErrorCountRef.current = 0;
      setTilesUnavailable(false);
    });

    tileLayer.on("tileerror", () => {
      tileErrorCountRef.current += 1;
      if (!tileLoadedOnceRef.current && tileErrorCountRef.current >= 16) {
        setTilesUnavailable(true);
      }
    });

    tileLayer.addTo(map);
    mapRef.current = map;

    const sync = () => {
      const s = map.getSize();
      if (s.x > 0 && s.y > 0) {
        setSize({ width: s.x, height: s.y });
      }
      setMapTick((v) => v + 1);
    };

    map.on("move zoom resize viewreset", sync);
    sync();
    const rafId = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      sync();
    });

    return () => {
      cancelAnimationFrame(rafId);
      map.off("move zoom resize viewreset", sync);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const el = containerRef.current;
    const map = mapRef.current;
    if (!el || !map || typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      const s = map.getSize();
      if (s.x > 0 && s.y > 0) {
        setSize({ width: s.x, height: s.y });
      }
      setMapTick((v) => v + 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Continuous 60fps camera tracking driven by the timeline clock (`travelProgress` ∈ [0, 1])
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeScene) return;

    const stopById = new Map(validStops.map((s) => [s.id, s]));
    const firstStop = validStops[0];
    const lastStop = validStops[validStops.length - 1];
    const t = prefersReducedMotion ? 1 : easeInOutCubic(travelProgress);

    let camLat = overview.center[0];
    let camLng = overview.center[1];
    let camZoom = overview.zoom;

    if (activeScene.type === "intro") {
      // Gently glide from wide India view into the trip overview toward Departure Stop 1
      const targetLat = firstStop
        ? lerp(overview.center[0], firstStop.lat, 0.25)
        : overview.center[0];
      const targetLng = firstStop
        ? lerp(overview.center[1], firstStop.lng, 0.25)
        : overview.center[1];
      camLat = lerp(overview.center[0], targetLat, t);
      camLng = lerp(overview.center[1], targetLng, t);
      camZoom = lerp(Math.max(4.4, overview.zoom - 0.55), overview.zoom + 0.65, t);
    } else if (activeScene.type === "travel") {
      const p = activeScene.payload as TravelScenePayload;
      const from = stopById.get(p.fromStopId);
      const to = stopById.get(p.toStopId);
      if (from && to) {
        const distKm =
          p.distanceKm ??
          haversineKm({ lat: from.lat, lng: from.lng }, { lat: to.lat, lng: to.lng });
        const cruiseZoom = getCruiseZoomForDistance(distKm);
        const cityZoom = 11.0;

        // Smooth continuous zoom-out -> cruise -> zoom-in curve cleanly matching both city arrivals
        const dip = Math.pow(Math.sin(Math.PI * travelProgress), 0.72);
        camLat = lerp(from.lat, to.lat, travelProgress);
        camLng = lerp(from.lng, to.lng, travelProgress);
        camZoom = prefersReducedMotion ? cruiseZoom : cityZoom - (cityZoom - cruiseZoom) * dip;
      }
    } else if (activeScene.type === "arrive") {
      const payload = activeScene.payload as { stopId?: string | null };
      const focus = payload?.stopId ? stopById.get(payload.stopId) : undefined;
      if (focus) {
        const isFirst = firstStop?.id === focus.id;
        const startZoom = isFirst ? Math.min(9.5, overview.zoom + 1.8) : 11.0;
        const startLat = isFirst ? lerp(overview.center[0], focus.lat, 0.4) : focus.lat;
        const startLng = isFirst ? lerp(overview.center[1], focus.lng, 0.4) : focus.lng;
        camLat = lerp(startLat, focus.lat, t);
        camLng = lerp(startLng, focus.lng, t);
        camZoom = lerp(startZoom, 11.6, t);
      }
    } else if (activeScene.type === "settle" || activeScene.type === "outro") {
      // Smoothly zoom out to full completed India route overview
      const fromLat = lastStop?.lat ?? overview.center[0];
      const fromLng = lastStop?.lng ?? overview.center[1];
      if (activeScene.type === "settle") {
        camLat = lerp(fromLat, overview.center[0], t);
        camLng = lerp(fromLng, overview.center[1], t);
        camZoom = lerp(10.8, overview.zoom, t);
      } else {
        camLat = overview.center[0];
        camLng = overview.center[1];
        camZoom = overview.zoom;
      }
    } else {
      // Background position during full-screen scenarios keeps camera quietly aligned
      const payload = activeScene.payload as { stopId?: string | null };
      const focus = payload?.stopId ? stopById.get(payload.stopId) : undefined;
      if (focus) {
        camLat = focus.lat;
        camLng = focus.lng;
        camZoom = 11.0;
      }
    }

    const prevCam = lastCameraRef.current;
    if (
      prevCam &&
      Math.abs(camLat - prevCam.lat) < 1e-5 &&
      Math.abs(camLng - prevCam.lng) < 1e-5 &&
      Math.abs(camZoom - prevCam.zoom) < 0.002
    ) {
      return;
    }
    lastCameraRef.current = { lat: camLat, lng: camLng, zoom: camZoom };
    map.setView([camLat, camLng], camZoom, { animate: false });
  }, [activeScene, overview, prefersReducedMotion, travelProgress, validStops]);

  const travelPayload =
    activeScene?.type === "travel" ? (activeScene.payload as TravelScenePayload) : null;
  const activePayloadStopId =
    (activeScene?.payload as { stopId?: string | null } | undefined)?.stopId ?? null;

  // Determine which stops & legs are currently necessary to show (no clutter!)
  const arriveStopIdx =
    activeScene?.type === "arrive" && activePayloadStopId
      ? (stopIndexById.get(activePayloadStopId) ?? orderedStops.length - 1)
      : null;

  const activeLegIdx = React.useMemo(() => {
    if (!travelPayload) return -1;
    const fromIdx = stopIndexById.get(travelPayload.fromStopId) ?? -1;
    return fromIdx;
  }, [stopIndexById, travelPayload]);

  const { screenStopPts, activeLegGeometry, pastLegs } = React.useMemo(() => {
    void mapTick;
    const map = mapRef.current;
    const pts = new Map<string, ScreenPt>();

    if (!map || tilesUnavailable) {
      return {
        screenStopPts: pts,
        activeLegGeometry: null as {
          fromPt: ScreenPt;
          toPt: ScreenPt;
          controlPt: ScreenPt | null;
          fullPathD: string;
          traveledPathD: string;
          shadowPathD: string | null;
          mode: DbTravelMode;
          color: string;
        } | null,
        pastLegs: [] as Array<{ id: string; pathD: string; color: string; mode: DbTravelMode }>,
      };
    }

    for (const stop of validStops) {
      const pt = map.latLngToContainerPoint([stop.lat, stop.lng]);
      pts.set(stop.id, { x: pt.x, y: pt.y });
    }

    // Build only already-visited legs (for arrive / intro)
    const past: Array<{ id: string; pathD: string; color: string; mode: DbTravelMode }> = [];
    const maxCompletedLegIdx =
      activeScene?.type === "intro" ||
      activeScene?.type === "settle" ||
      activeScene?.type === "outro"
        ? validStops.length - 2
        : arriveStopIdx !== null
          ? arriveStopIdx - 1
          : activeLegIdx - 1;

    for (let i = 0; i <= maxCompletedLegIdx && i < validStops.length - 1; i += 1) {
      const a = validStops[i]!;
      const b = validStops[i + 1]!;
      const p0 = pts.get(a.id);
      const p2 = pts.get(b.id);
      if (!p0 || !p2) continue;

      const mode = a.mode_to_next ?? "car";
      const color = TRAVEL_MODE_COLORS[mode] ?? "#4F46E5";
      const dist = Math.hypot(p2.x - p0.x, p2.y - p0.y);

      if (mode === "flight") {
        const pc: ScreenPt = {
          x: (p0.x + p2.x) / 2,
          y: (p0.y + p2.y) / 2 - Math.max(42, dist * 0.25),
        };
        past.push({
          id: `${a.id}->${b.id}`,
          pathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${pc.x.toFixed(1)} ${pc.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
          color,
          mode,
        });
      } else {
        past.push({
          id: `${a.id}->${b.id}`,
          pathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
          color,
          mode,
        });
      }
    }

    // Build ONLY the current active travel leg + progressive trail behind the moving vehicle
    let activeGeo: {
      fromPt: ScreenPt;
      toPt: ScreenPt;
      controlPt: ScreenPt | null;
      fullPathD: string;
      traveledPathD: string;
      shadowPathD: string | null;
      mode: DbTravelMode;
      color: string;
    } | null = null;

    if (travelPayload) {
      const p0 = pts.get(travelPayload.fromStopId);
      const p2 = pts.get(travelPayload.toStopId);
      if (p0 && p2) {
        const mode = travelPayload.mode;
        const color = TRAVEL_MODE_COLORS[mode] ?? "#4F46E5";
        const dist = Math.hypot(p2.x - p0.x, p2.y - p0.y);

        if (mode === "flight") {
          const pc: ScreenPt = {
            x: (p0.x + p2.x) / 2,
            y: (p0.y + p2.y) / 2 - Math.max(44, dist * 0.26),
          };
          activeGeo = {
            fromPt: p0,
            toPt: p2,
            controlPt: pc,
            fullPathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${pc.x.toFixed(1)} ${pc.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
            traveledPathD: quadSubCurvePath(p0, pc, p2, travelProgress),
            shadowPathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
            mode,
            color,
          };
        } else {
          const cur = linePointAt(p0, p2, travelProgress);
          activeGeo = {
            fromPt: p0,
            toPt: p2,
            controlPt: null,
            fullPathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
            traveledPathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`,
            shadowPathD: null,
            mode,
            color,
          };
        }
      }
    }

    return { screenStopPts: pts, activeLegGeometry: activeGeo, pastLegs: past };
  }, [
    activeLegIdx,
    activeScene?.type,
    arriveStopIdx,
    mapTick,
    tilesUnavailable,
    travelPayload,
    travelProgress,
    validStops,
  ]);

  const vehiclePose = React.useMemo(() => {
    if (!travelPayload || !activeLegGeometry) return null;
    const pose = activeLegGeometry.controlPt
      ? quadPointAt(
          activeLegGeometry.fromPt,
          activeLegGeometry.controlPt,
          activeLegGeometry.toPt,
          travelProgress
        )
      : linePointAt(activeLegGeometry.fromPt, activeLegGeometry.toPt, travelProgress);

    const shadowPt = activeLegGeometry.controlPt
      ? linePointAt(activeLegGeometry.fromPt, activeLegGeometry.toPt, travelProgress)
      : null;

    return {
      x: pose.x,
      y: pose.y,
      angleDeg: pose.angleDeg,
      shadowPt,
      mode: activeLegGeometry.mode,
      color: activeLegGeometry.color,
    };
  }, [activeLegGeometry, travelPayload, travelProgress]);

  // Filter which stop markers & city labels render right now so frame stays spotless
  const visibleStops = React.useMemo(() => {
    if (!activeScene) return orderedStops;

    if (activeScene.type === "travel" && travelPayload) {
      return orderedStops.filter(
        (s) => s.id === travelPayload.fromStopId || s.id === travelPayload.toStopId
      );
    }

    if (activeScene.type === "arrive" && arriveStopIdx !== null) {
      // Show only current stop + immediate previous stop dot
      return orderedStops.filter((_, idx) => idx <= arriveStopIdx);
    }

    return orderedStops;
  }, [activeScene, arriveStopIdx, orderedStops, travelPayload]);

  const labeledStopIds = React.useMemo(() => {
    const ids = new Set<string>();
    if (!activeScene) return ids;
    if (activeScene.type === "travel" && travelPayload) {
      ids.add(travelPayload.toStopId);
      const pFrom = screenStopPts.get(travelPayload.fromStopId);
      const pTo = screenStopPts.get(travelPayload.toStopId);
      if (!pFrom || !pTo || Math.hypot(pTo.x - pFrom.x, pTo.y - pFrom.y) >= 85) {
        ids.add(travelPayload.fromStopId);
      }
    } else if (activeScene.type === "arrive" && activePayloadStopId) {
      ids.add(activePayloadStopId);
    } else if (orderedStops.length > 0) {
      const startStop = orderedStops[0]!;
      ids.add(startStop.id);
      // Label the furthest stop geographically from origin so round-trips don't collide on origin
      const pStart = screenStopPts.get(startStop.id);
      let furthestId: string | null = null;
      let maxPixelDist = 75;
      for (let i = 1; i < orderedStops.length; i += 1) {
        const cand = orderedStops[i]!;
        const pCand = screenStopPts.get(cand.id);
        if (pStart && pCand) {
          const d = Math.hypot(pCand.x - pStart.x, pCand.y - pStart.y);
          if (d > maxPixelDist) {
            maxPixelDist = d;
            furthestId = cand.id;
          }
        }
      }
      if (furthestId) ids.add(furthestId);
    }
    return ids;
  }, [activePayloadStopId, activeScene, orderedStops, screenStopPts, travelPayload]);

  const highlightedStopId =
    activeScene?.type === "arrive" ? activePayloadStopId : (travelPayload?.toStopId ?? null);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#DCEEF8] dark:bg-[#091326]">
      {/* Real OpenStreetMap India Leaflet Basemap (`absolute inset-0` ensures non-zero height inside aspect-video) */}
      <div
        ref={containerRef}
        className="isolate z-0 h-full w-full [&_.leaflet-tile-pane]:saturate-[0.95] dark:[&_.leaflet-tile-pane]:brightness-[0.68] dark:[&_.leaflet-tile-pane]:contrast-[1.12] dark:[&_.leaflet-tile-pane]:hue-rotate-180 dark:[&_.leaflet-tile-pane]:invert-[0.92]"
        style={{ position: "absolute", inset: 0 }}
        aria-hidden="true"
      />

      {/* Soft cinematic vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_70px_rgba(15,23,42,0.14)] dark:shadow-[inset_0_0_85px_rgba(0,0,0,0.5)]"
        aria-hidden="true"
      />

      {/* Offline Vector India Fallback (only active if network tiles cannot load) */}
      {tilesUnavailable ? (
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          aria-label="Offline India route map"
        >
          <rect width="1600" height="900" className="fill-[#DCEEF8] dark:fill-[#091326]" />
          {offlineIndia.indiaPathD ? (
            <path
              d={offlineIndia.indiaPathD}
              className="fill-[#FAF4E4] stroke-[#B8A47C] dark:fill-[#1B2844] dark:stroke-[#475B82]"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          ) : null}
          {offlineIndia.sriLankaPathD ? (
            <path
              d={offlineIndia.sriLankaPathD}
              className="fill-[#FAF4E4] stroke-[#B8A47C] dark:fill-[#1B2844] dark:stroke-[#475B82]"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          ) : null}
          {offlineLegs.map((leg) => {
            const isActiveOffline =
              leg.fromStopId === travelPayload?.fromStopId &&
              leg.toStopId === travelPayload?.toStopId;
            return (
              <path
                key={leg.id}
                d={leg.pathD}
                fill="none"
                stroke={leg.color}
                strokeWidth={isActiveOffline ? 6 : 3.5}
                strokeOpacity={isActiveOffline ? 0.95 : 0.35}
                strokeDasharray="10 8"
                strokeLinecap="round"
              />
            );
          })}
          {offlineIndia.projectedStops.map((ps) => {
            if (!visibleStops.some((vs) => vs.id === ps.stop.id)) return null;
            const isHighlighted = ps.stop.id === highlightedStopId;
            return (
              <g key={ps.stop.id} transform={`translate(${ps.x}, ${ps.y})`}>
                <circle
                  r={isHighlighted ? 12 : 7}
                  fill={isHighlighted ? "#E11D48" : "#4F46E5"}
                  stroke="#FFFFFF"
                  strokeWidth="3"
                />
                {labeledStopIds.has(ps.stop.id) ? (
                  <text
                    y="-18"
                    textAnchor="middle"
                    fontSize="16"
                    fontWeight="800"
                    className="fill-[#0B1020] dark:fill-white"
                  >
                    {ps.stop.name}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      ) : (
        /* Live Leaflet-synchronized SVG Overlay: ONLY active & visited geometry */
        <svg
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full select-none"
          role="img"
          aria-label="Animated route on India Leaflet map"
        >
          {/* Subtle completed / intro legs */}
          {pastLegs.map((leg) => (
            <path
              key={leg.id}
              d={leg.pathD}
              fill="none"
              stroke={leg.color}
              strokeWidth={activeScene?.type === "intro" ? 3.5 : 2.5}
              strokeOpacity={activeScene?.type === "intro" ? 0.72 : 0.28}
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
          ))}

          {/* Active Travel Leg: faint look-ahead + solid glowing progressive line drawn behind vehicle */}
          {activeLegGeometry ? (
            <g>
              {activeLegGeometry.shadowPathD ? (
                <path
                  d={activeLegGeometry.shadowPathD}
                  fill="none"
                  stroke="rgba(15, 23, 42, 0.22)"
                  strokeWidth="3"
                  strokeDasharray="4 7"
                  strokeLinecap="round"
                />
              ) : null}

              {/* Dotted full leg preview */}
              <path
                d={activeLegGeometry.fullPathD}
                fill="none"
                stroke={activeLegGeometry.color}
                strokeWidth="3.5"
                strokeOpacity="0.28"
                strokeDasharray="6 8"
                strokeLinecap="round"
              />

              {/* Crisp animated route line drawn up to vehicle progress */}
              <path
                d={activeLegGeometry.traveledPathD}
                fill="none"
                stroke={activeLegGeometry.color}
                strokeWidth="5.5"
                strokeOpacity="0.95"
                strokeLinecap="round"
              />
            </g>
          ) : null}

          {/* Necessary stop markers + clean non-overlapping city labels */}
          {visibleStops.map((stop) => {
            const pt = screenStopPts.get(stop.id);
            if (!pt) return null;
            const isHighlighted = stop.id === highlightedStopId;
            const showLabel = labeledStopIds.has(stop.id);

            return (
              <g key={stop.id} transform={`translate(${pt.x}, ${pt.y})`}>
                {isHighlighted ? (
                  <>
                    <circle r="20" fill="#E11D48" opacity="0.18" />
                    <path
                      d="M 0 -2 L -9 -20 A 10 10 0 1 1 9 -20 Z"
                      fill="#E11D48"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <circle cx="0" cy="-22" r="3.5" fill="#FFFFFF" />
                  </>
                ) : null}

                <circle
                  r={showLabel ? 7 : 4.5}
                  fill={isHighlighted ? "#E11D48" : showLabel ? "#4F46E5" : "#64748B"}
                  stroke="#FFFFFF"
                  strokeWidth={showLabel ? 2.5 : 1.5}
                />

                {showLabel ? (
                  <g transform={`translate(0, ${isHighlighted ? -38 : -16})`}>
                    <rect
                      x={-(Math.max(70, stop.name.length * 8 + 26) / 2)}
                      y="-22"
                      width={Math.max(70, stop.name.length * 8 + 26)}
                      height="24"
                      rx="12"
                      className="fill-white/95 stroke-slate-300/80 dark:fill-slate-900/95 dark:stroke-slate-700"
                      strokeWidth="1.2"
                    />
                    <text
                      x="0"
                      y="-6"
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      className="fill-slate-900 dark:fill-slate-100"
                    >
                      {stop.name}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}

          {/* Moving SVG vehicle + traveling crew bubbles */}
          {vehiclePose ? (
            <g>
              {vehiclePose.shadowPt ? (
                <g
                  transform={`translate(${vehiclePose.shadowPt.x}, ${vehiclePose.shadowPt.y}) rotate(${vehiclePose.angleDeg}) scale(0.7)`}
                  opacity="0.22"
                >
                  <VehicleSvgIcon mode="flight" color="#0F172A" />
                </g>
              ) : null}

              <g transform={`translate(${vehiclePose.x}, ${vehiclePose.y + 32})`}>
                {activeActors.slice(0, 4).map((actor, idx) => {
                  const offsetX = (idx - (Math.min(4, activeActors.length) - 1) / 2) * 24;
                  return (
                    <g key={actor.id} transform={`translate(${offsetX}, 0)`}>
                      <circle r="12" fill={actor.info.color} stroke="#FFFFFF" strokeWidth="2" />
                      <clipPath id={`leaflet-crew-${actor.id}`}>
                        <circle r="10" cx="0" cy="0" />
                      </clipPath>
                      <image
                        href={actor.info.uri}
                        x="-10"
                        y="-10"
                        width="20"
                        height="20"
                        clipPath={`url(#leaflet-crew-${actor.id})`}
                      />
                    </g>
                  );
                })}
              </g>

              <g
                transform={`translate(${vehiclePose.x}, ${vehiclePose.y}) rotate(${vehiclePose.angleDeg}) scale(0.84)`}
              >
                <VehicleSvgIcon mode={vehiclePose.mode} color={vehiclePose.color} />
              </g>
            </g>
          ) : null}
        </svg>
      )}
    </div>
  );
}
