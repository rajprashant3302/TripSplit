"use client";

import "leaflet/dist/leaflet.css";

import * as React from "react";
import L from "leaflet";

import { VehicleSvgIcon } from "@/components/movie/VehicleIcons";
import type { Scene, TravelScenePayload } from "@/lib/movie/buildTimeline";
import { buildIndiaMapProjection, buildProjectedLegs } from "@/lib/movie/projection";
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

interface ProjectedScreenLeg {
  id: string;
  fromStopId: string;
  toStopId: string;
  fromPt: ScreenPt;
  toPt: ScreenPt;
  controlPt: ScreenPt | null;
  pathD: string;
  shadowPathD: string | null;
  mode: DbTravelMode;
  color: string;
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

/**
 * Interactive-free cinematic Leaflet India map stage synchronized at 60fps with an SVG
 * route, locator-pin, curved flight-arc, and moving vehicle overlay.
 * Automatically falls back to the built-in India SVG outline when offline.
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
  const lastCameraKeyRef = React.useRef<string>("");

  const [size, setSize] = React.useState<{ width: number; height: number }>({
    width: 960,
    height: 540,
  });
  const [tilesUnavailable, setTilesUnavailable] = React.useState(false);
  const tileLoadedOnceRef = React.useRef(false);
  const tileErrorCountRef = React.useRef(0);

  // Version counter bumped on Leaflet move/zoom/resize so SVG coordinates stay locked to map tiles
  const [mapTick, setMapTick] = React.useState(0);

  const orderedStops = React.useMemo(() => {
    return [...stops].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  }, [stops]);

  // Fallback India SVG geometry for strict zero-network / offline mode
  const offlineIndia = React.useMemo(() => buildIndiaMapProjection(orderedStops), [orderedStops]);
  const offlineLegs = React.useMemo(
    () => buildProjectedLegs(offlineIndia.projectedStops),
    [offlineIndia.projectedStops]
  );

  // Initialize Leaflet map centered on India
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
      zoomSnap: 0.25,
    }).setView([23.5, 78.5], 5);

    const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      keepBuffer: 4,
    });

    tileLayer.on("tileload", () => {
      tileLoadedOnceRef.current = true;
      tileErrorCountRef.current = 0;
      setTilesUnavailable(false);
    });

    tileLayer.on("tileerror", () => {
      tileErrorCountRef.current += 1;
      if (!tileLoadedOnceRef.current && tileErrorCountRef.current >= 4) {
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

    return () => {
      map.off("move zoom resize viewreset", sync);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Re-measure Leaflet whenever container resizes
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

  // Move / zoom Leaflet camera when active scene changes (zoom in on active stop/leg, zoom out on intro)
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeScene) return;

    const animate = !prefersReducedMotion;
    const coordsStops = orderedStops.filter(isValidCoord);
    if (coordsStops.length === 0) return;

    const stopById = new Map(orderedStops.map((s) => [s.id, s]));
    let cameraKey = `${activeScene.id}`;

    if (
      activeScene.type === "intro" ||
      activeScene.type === "settle" ||
      activeScene.type === "outro"
    ) {
      cameraKey = `overview:${coordsStops.map((s) => s.id).join(",")}`;
      if (lastCameraKeyRef.current === cameraKey) return;
      lastCameraKeyRef.current = cameraKey;

      const bounds = L.latLngBounds(coordsStops.map((s) => [s.lat, s.lng] as [number, number]));
      if (bounds.isValid()) {
        map.fitBounds(bounds, {
          padding: [58, 58],
          maxZoom: 7,
          animate,
          duration: animate ? 0.85 : 0,
        });
      }
      return;
    }

    if (activeScene.type === "travel") {
      const p = activeScene.payload as TravelScenePayload;
      const from = stopById.get(p.fromStopId);
      const to = stopById.get(p.toStopId);
      if (from && to && isValidCoord(from) && isValidCoord(to)) {
        cameraKey = `travel:${from.id}->${to.id}`;
        if (lastCameraKeyRef.current === cameraKey) return;
        lastCameraKeyRef.current = cameraKey;

        const bounds = L.latLngBounds([
          [from.lat, from.lng],
          [to.lat, to.lng],
        ]);
        map.fitBounds(bounds, {
          padding: [78, 78],
          maxZoom: 11,
          animate,
          duration: animate ? 0.8 : 0,
        });
      }
      return;
    }

    const payload = activeScene.payload as { stopId?: string | null };
    const focusStop = payload?.stopId ? stopById.get(payload.stopId) : undefined;
    if (focusStop && isValidCoord(focusStop)) {
      cameraKey = `stop:${focusStop.id}`;
      if (lastCameraKeyRef.current === cameraKey) return;
      lastCameraKeyRef.current = cameraKey;

      const targetZoom = 10;
      if (animate) {
        map.flyTo([focusStop.lat, focusStop.lng], targetZoom, { duration: 0.75 });
      } else {
        map.setView([focusStop.lat, focusStop.lng], targetZoom, { animate: false });
      }
    } else if (activeScene.camera?.center) {
      const [lat, lng] = activeScene.camera.center;
      const zoom = Math.min(10, Math.max(5, activeScene.camera.zoom));
      cameraKey = `cam:${lat.toFixed(2)},${lng.toFixed(2)},${zoom}`;
      if (lastCameraKeyRef.current === cameraKey) return;
      lastCameraKeyRef.current = cameraKey;

      if (animate) {
        map.flyTo([lat, lng], zoom, { duration: 0.75 });
      } else {
        map.setView([lat, lng], zoom, { animate: false });
      }
    }
  }, [activeScene, orderedStops, prefersReducedMotion]);

  // Identify relevant stops / active leg for clutter-free selective rendering
  const travelPayload =
    activeScene?.type === "travel" ? (activeScene.payload as TravelScenePayload) : null;
  const activePayloadStopId =
    (activeScene?.payload as { stopId?: string | null } | undefined)?.stopId ?? null;

  const activeLegId = travelPayload
    ? `${travelPayload.fromStopId}__${travelPayload.toStopId}`
    : null;

  const { screenStopPts, screenLegs } = React.useMemo(() => {
    void mapTick;
    const map = mapRef.current;
    const pts = new Map<string, ScreenPt>();

    if (!map || tilesUnavailable) {
      return { screenStopPts: pts, screenLegs: [] as ProjectedScreenLeg[] };
    }

    const validStops = orderedStops.filter(isValidCoord);
    for (const stop of validStops) {
      const pt = map.latLngToContainerPoint([stop.lat, stop.lng]);
      pts.set(stop.id, { x: pt.x, y: pt.y });
    }

    const legs: ProjectedScreenLeg[] = [];
    for (let i = 0; i < validStops.length - 1; i += 1) {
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
        legs.push({
          id: `${a.id}__${b.id}`,
          fromStopId: a.id,
          toStopId: b.id,
          fromPt: p0,
          toPt: p2,
          controlPt: pc,
          pathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${pc.x.toFixed(1)} ${pc.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
          shadowPathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
          mode,
          color,
        });
      } else {
        legs.push({
          id: `${a.id}__${b.id}`,
          fromStopId: a.id,
          toStopId: b.id,
          fromPt: p0,
          toPt: p2,
          controlPt: null,
          pathD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
          shadowPathD: null,
          mode,
          color,
        });
      }
    }

    return { screenStopPts: pts, screenLegs: legs };
  }, [mapTick, orderedStops, tilesUnavailable]);

  const activeLegIdx = activeLegId ? screenLegs.findIndex((l) => l.id === activeLegId) : -1;
  const activeScreenLeg = activeLegIdx >= 0 ? screenLegs[activeLegIdx] : null;

  const vehiclePose = React.useMemo(() => {
    if (!travelPayload) return null;
    if (activeScreenLeg) {
      const pose = activeScreenLeg.controlPt
        ? quadPointAt(
            activeScreenLeg.fromPt,
            activeScreenLeg.controlPt,
            activeScreenLeg.toPt,
            travelProgress
          )
        : linePointAt(activeScreenLeg.fromPt, activeScreenLeg.toPt, travelProgress);

      const shadowPt = activeScreenLeg.controlPt
        ? linePointAt(activeScreenLeg.fromPt, activeScreenLeg.toPt, travelProgress)
        : null;

      return {
        x: pose.x,
        y: pose.y,
        angleDeg: pose.angleDeg,
        shadowPt,
        mode: travelPayload.mode,
        color: TRAVEL_MODE_COLORS[travelPayload.mode] ?? "#4F46E5",
      };
    }
    return null;
  }, [activeScreenLeg, travelPayload, travelProgress]);

  // Decide which stops deserve text labels right now so labels NEVER overlap or clutter
  const labeledStopIds = React.useMemo(() => {
    const ids = new Set<string>();
    if (!activeScene) return ids;

    if (activeScene.type === "travel") {
      const p = activeScene.payload as TravelScenePayload;
      ids.add(p.fromStopId);
      ids.add(p.toStopId);
      return ids;
    }

    if (activeScene.type === "arrive" && activePayloadStopId) {
      ids.add(activePayloadStopId);
      return ids;
    }

    // Intro / overview: show only origin & destination city labels to keep the map spotless
    if (orderedStops.length > 0) {
      ids.add(orderedStops[0]!.id);
      if (orderedStops.length > 1) {
        ids.add(orderedStops[orderedStops.length - 1]!.id);
      }
    }
    return ids;
  }, [activePayloadStopId, activeScene, orderedStops]);

  const highlightedStopId =
    activeScene?.type === "arrive" ? activePayloadStopId : (travelPayload?.toStopId ?? null);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#DCEEF8] dark:bg-[#091326]">
      {/* Real Leaflet OpenStreetMap / India Map Container */}
      <div
        ref={containerRef}
        className="h-full w-full [&_.leaflet-tile-pane]:brightness-[0.98] dark:[&_.leaflet-tile-pane]:brightness-[0.72] dark:[&_.leaflet-tile-pane]:contrast-[1.08] dark:[&_.leaflet-tile-pane]:hue-rotate-180 dark:[&_.leaflet-tile-pane]:invert-[0.92]"
        aria-hidden="true"
      />

      {/* Offline Vector India Fallback (active only if network tiles fail to load) */}
      {tilesUnavailable ? (
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 z-[410] h-full w-full"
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
                strokeWidth={isActiveOffline ? 6 : 4}
                strokeOpacity={isActiveOffline ? 0.95 : 0.4}
                strokeDasharray="10 8"
                strokeLinecap="round"
              />
            );
          })}
          {offlineIndia.projectedStops.map((ps) => {
            const isHighlighted = ps.stop.id === highlightedStopId;
            return (
              <g key={ps.stop.id} transform={`translate(${ps.x}, ${ps.y})`}>
                <circle
                  r={isHighlighted ? 12 : 8}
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
        /* Live Leaflet-synchronized SVG Route, Selective Pins & Moving Vehicle Overlay */
        <svg
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="pointer-events-none absolute inset-0 z-[410] h-full w-full select-none"
          role="img"
          aria-label="Animated route on India Leaflet map"
        >
          {/* Route legs synchronized to real lat/lng coordinates */}
          {screenLegs.map((leg, idx) => {
            const isActive = leg.id === activeLegId;
            const isPast = activeLegIdx >= 0 ? idx < activeLegIdx : false;
            const showFull = activeScene?.type === "intro" || isActive || isPast;
            return (
              <g key={leg.id}>
                {leg.shadowPathD && (isActive || activeScene?.type === "intro") ? (
                  <path
                    d={leg.shadowPathD}
                    fill="none"
                    stroke="rgba(15, 23, 42, 0.25)"
                    strokeWidth={isActive ? 3.5 : 2}
                    strokeDasharray="5 8"
                    strokeLinecap="round"
                  />
                ) : null}
                <path
                  d={leg.pathD}
                  fill="none"
                  stroke={leg.color}
                  strokeWidth={isActive ? 5 : 3.5}
                  strokeOpacity={showFull ? 0.92 : 0.22}
                  strokeDasharray={leg.mode === "flight" ? "10 8" : "7 7"}
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {/* Selective stop markers + crisp non-overlapping city labels */}
          {orderedStops.map((stop, idx) => {
            const pt = screenStopPts.get(stop.id);
            if (!pt) return null;
            const isHighlighted = stop.id === highlightedStopId;
            const showLabel = labeledStopIds.has(stop.id);

            return (
              <g key={stop.id} transform={`translate(${pt.x}, ${pt.y})`}>
                {isHighlighted ? (
                  <>
                    <circle r="22" fill="#E11D48" opacity="0.2" />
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
                  r={showLabel ? 7 : 5}
                  fill={isHighlighted ? "#E11D48" : showLabel ? "#4F46E5" : "#64748B"}
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                />

                {showLabel ? (
                  <g transform={`translate(0, ${isHighlighted ? -38 : -16})`}>
                    <rect
                      x={-(Math.max(70, stop.name.length * 8 + 26) / 2)}
                      y="-22"
                      width={Math.max(70, stop.name.length * 8 + 26)}
                      height="24"
                      rx="12"
                      className="fill-white/95 stroke-slate-300 dark:fill-slate-900/95 dark:stroke-slate-700"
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
                      {activeScene?.type === "arrive" ? `${idx + 1}. ${stop.name}` : stop.name}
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
                transform={`translate(${vehiclePose.x}, ${vehiclePose.y}) rotate(${vehiclePose.angleDeg}) scale(0.82)`}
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
