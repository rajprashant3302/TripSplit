"use client";

import "leaflet/dist/leaflet.css";

import * as React from "react";
import L from "leaflet";

import { buildIndiaMapProjection } from "@/lib/movie/projection";
import { TRAVEL_MODE_COLORS } from "@/lib/route/map-geometry";

const HERO_STOPS = [
  { id: "del", name: "Delhi", lat: 28.6139, lng: 77.209, mode_to_next: "train" as const },
  { id: "jai", name: "Jaipur", lat: 26.9124, lng: 75.7873, mode_to_next: "car" as const },
  { id: "pus", name: "Pushkar", lat: 26.4897, lng: 74.5511, mode_to_next: "bus" as const },
  { id: "uda", name: "Udaipur", lat: 24.5854, lng: 73.7125, mode_to_next: "flight" as const },
];

interface ScreenPt {
  x: number;
  y: number;
}

/**
 * Clean, clutter-free India Leaflet OpenStreetMap preview for the landing hero.
 * Displays 4 well-spaced destinations across northern India with mode-colored
 * route legs and labels only at endpoints to avoid map clutter.
 */
export default function HeroLeafletMap() {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const [size, setSize] = React.useState<{ width: number; height: number }>({
    width: 520,
    height: 240,
  });
  const [tick, setTick] = React.useState(0);
  const [tilesUnavailable, setTilesUnavailable] = React.useState(false);
  const loadedOnceRef = React.useRef(false);
  const errorCountRef = React.useRef(0);

  const offlineIndia = React.useMemo(() => buildIndiaMapProjection(HERO_STOPS), []);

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
    });

    const bounds = L.latLngBounds(HERO_STOPS.map((s) => [s.lat, s.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [36, 48], animate: false });

    const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      keepBuffer: 4,
    });

    tileLayer.on("tileload", () => {
      loadedOnceRef.current = true;
      errorCountRef.current = 0;
      setTilesUnavailable(false);
    });

    tileLayer.on("tileerror", () => {
      errorCountRef.current += 1;
      if (!loadedOnceRef.current && errorCountRef.current >= 8) {
        setTilesUnavailable(true);
      }
    });

    tileLayer.addTo(map);
    mapRef.current = map;

    const sync = () => {
      const s = map.getSize();
      if (s.x > 0 && s.y > 0) setSize({ width: s.x, height: s.y });
      setTick((v) => v + 1);
    };

    map.on("move zoom resize viewreset", sync);
    sync();

    return () => {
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
      const bounds = L.latLngBounds(HERO_STOPS.map((s) => [s.lat, s.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 48], animate: false });
      const s = map.getSize();
      if (s.x > 0 && s.y > 0) setSize({ width: s.x, height: s.y });
      setTick((v) => v + 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const projectedPts = React.useMemo(() => {
    void tick;
    const map = mapRef.current;
    const pts = new Map<string, ScreenPt>();
    if (!map || tilesUnavailable) return pts;
    for (const s of HERO_STOPS) {
      const p = map.latLngToContainerPoint([s.lat, s.lng]);
      pts.set(s.id, { x: p.x, y: p.y });
    }
    return pts;
  }, [tick, tilesUnavailable]);

  return (
    <div className="relative h-52 w-full overflow-hidden rounded-[14px] border border-border/70 bg-[#DCEEF8] dark:bg-[#0B1324] sm:h-60">
      <div
        ref={containerRef}
        className="isolate z-0 h-full w-full [&_.leaflet-tile-pane]:brightness-[0.98] dark:[&_.leaflet-tile-pane]:brightness-[0.72] dark:[&_.leaflet-tile-pane]:contrast-[1.08] dark:[&_.leaflet-tile-pane]:hue-rotate-180 dark:[&_.leaflet-tile-pane]:invert-[0.92]"
        style={{ position: "absolute", inset: 0 }}
        aria-hidden="true"
      />

      {tilesUnavailable ? (
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          role="img"
          aria-label="India route preview map"
        >
          <rect width="1600" height="900" className="fill-[#DCEEF8] dark:fill-[#0B1324]" />
          {offlineIndia.indiaPathD ? (
            <path
              d={offlineIndia.indiaPathD}
              className="fill-[#FAF4E4] stroke-[#B8A47C] dark:fill-[#1B2844] dark:stroke-[#475B82]"
              strokeWidth="2.5"
            />
          ) : null}
          {offlineIndia.projectedStops.map((ps, idx) => (
            <circle
              key={ps.stop.id}
              cx={ps.x}
              cy={ps.y}
              r="14"
              fill={idx === 0 ? "#4F46E5" : idx === 3 ? "#10B981" : "#FF6B4A"}
              stroke="#FFFFFF"
              strokeWidth="4"
            />
          ))}
        </svg>
      ) : (
        <svg
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full select-none"
          role="img"
          aria-label="India route map showing Delhi to Udaipur"
        >
          {HERO_STOPS.slice(0, -1).map((stop, idx) => {
            const next = HERO_STOPS[idx + 1]!;
            const p0 = projectedPts.get(stop.id);
            const p1 = projectedPts.get(next.id);
            if (!p0 || !p1) return null;
            return (
              <line
                key={stop.id}
                x1={p0.x}
                y1={p0.y}
                x2={p1.x}
                y2={p1.y}
                stroke={TRAVEL_MODE_COLORS[stop.mode_to_next] ?? "#4F46E5"}
                strokeWidth="3.5"
                strokeDasharray="7 6"
                strokeLinecap="round"
                opacity="0.92"
              />
            );
          })}

          {HERO_STOPS.map((stop, idx) => {
            const pt = projectedPts.get(stop.id);
            if (!pt) return null;
            const isEndpoint = idx === 0 || idx === HERO_STOPS.length - 1;
            const color =
              idx === 0 ? "#4F46E5" : idx === HERO_STOPS.length - 1 ? "#10B981" : "#FF6B4A";

            return (
              <g key={stop.id} transform={`translate(${pt.x}, ${pt.y})`}>
                {isEndpoint ? <circle r="13" fill={color} opacity="0.2" /> : null}
                <circle r={isEndpoint ? 6.5 : 5} fill={color} stroke="#FFFFFF" strokeWidth="2.5" />
                {isEndpoint ? (
                  <g transform={`translate(0, ${idx === 0 ? -15 : 22})`}>
                    <rect
                      x="-34"
                      y="-14"
                      width="68"
                      height="20"
                      rx="10"
                      className="fill-white/95 stroke-slate-300/80 dark:fill-slate-900/95 dark:stroke-slate-700"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="0"
                      textAnchor="middle"
                      fontSize="11"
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
        </svg>
      )}
    </div>
  );
}
