"use client";

import "leaflet/dist/leaflet.css";

import * as React from "react";
import L from "leaflet";
import { MapPinOff, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { StopRow } from "@/lib/queries/trips";
import { buildLegPolylines } from "@/lib/route/map-geometry";

export interface RouteMapProps {
  stops: readonly StopRow[];
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
  isDragging?: boolean;
  className?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Interactive Leaflet + OpenStreetMap route map (client-only, dynamically imported with ssr:false).
 * Renders numbered markers, mode-colored polylines (dashed walking, curved flight arcs),
 * auto-fits bounds, and falls back gracefully to a friendly "Map unavailable" state.
 */
export default function RouteMap({
  stops,
  selectedStopId,
  onSelectStop,
  isDragging = false,
  className,
}: RouteMapProps) {
  const mapContainerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const layerGroupRef = React.useRef<L.LayerGroup | null>(null);
  const tileLayerRef = React.useRef<L.TileLayer | null>(null);
  const lastFittedCoordsRef = React.useRef<string>("");
  const onSelectRef = React.useRef(onSelectStop);
  onSelectRef.current = onSelectStop;

  const [tilesUnavailable, setTilesUnavailable] = React.useState(false);
  const tileLoadedOnceRef = React.useRef(false);
  const tileErrorCountRef = React.useRef(0);

  const mappableStops = React.useMemo(
    () =>
      stops.filter(
        (s): s is StopRow & { lat: number; lng: number } => s.lat !== null && s.lng !== null
      ),
    [stops]
  );

  // Memoise polylines so drag operations or unrelated re-renders avoid recalculating arcs
  const polylines = React.useMemo(() => buildLegPolylines(stops), [stops]);

  // Initialize Leaflet map once
  React.useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      zoomControl: true,
      scrollWheelZoom: false,
    }).setView([20.5937, 78.9629], 5);

    const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    });

    tileLayer.on("tileload", () => {
      tileLoadedOnceRef.current = true;
      tileErrorCountRef.current = 0;
      setTilesUnavailable(false);
    });

    tileLayer.on("tileerror", () => {
      tileErrorCountRef.current += 1;
      if (!tileLoadedOnceRef.current && tileErrorCountRef.current >= 3) {
        setTilesUnavailable(true);
      }
    });

    tileLayer.addTo(map);
    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Sync markers and memoised polylines whenever stops or selection changes (skip while actively dragging)
  React.useEffect(() => {
    if (isDragging) return;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Draw polylines first so markers appear on top
    for (const leg of polylines) {
      L.polyline(leg.positions, {
        color: leg.color,
        weight: 4,
        opacity: 0.9,
        dashArray: leg.dashArray,
      }).addTo(group);
    }

    // Draw numbered markers
    stops.forEach((stop, idx) => {
      if (stop.lat === null || stop.lng === null) return;

      const isSelected = stop.id === selectedStopId;
      const bg =
        idx === 0
          ? "#4F46E5"
          : idx === stops.length - 1 && stops.length > 1
            ? "#10B981"
            : "#FF6B4A";

      const icon = L.divIcon({
        className: "tripsplit-stop-marker",
        html: `<div style="display:flex;align-items:center;justify-content:center;width:${isSelected ? 34 : 28}px;height:${isSelected ? 34 : 28}px;border-radius:999px;background:${bg};color:#fff;font-weight:800;font-size:12px;border:3px solid ${isSelected ? "#0B1020" : "#ffffff"};box-shadow:0 4px 12px rgba(11,16,32,0.28);transition:transform 150ms;">${idx + 1}</div>`,
        iconSize: [isSelected ? 34 : 28, isSelected ? 34 : 28],
        iconAnchor: [isSelected ? 17 : 14, isSelected ? 17 : 14],
      });

      const marker = L.marker([stop.lat, stop.lng], { icon });
      marker.bindTooltip(escapeHtml(stop.name), {
        direction: "top",
        offset: [0, -14],
      });
      marker.on("click", () => {
        onSelectRef.current(stop.id);
      });
      marker.addTo(group);
    });

    // Auto-fit bounds only when the coordinate set actually changes
    const coordsKey = mappableStops
      .map((s) => `${s.id}:${s.lat.toFixed(4)},${s.lng.toFixed(4)}`)
      .join("|");

    if (mappableStops.length > 0 && coordsKey !== lastFittedCoordsRef.current) {
      lastFittedCoordsRef.current = coordsKey;
      const bounds = L.latLngBounds(mappableStops.map((s) => [s.lat, s.lng]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 11 });
    }
  }, [stops, mappableStops, polylines, selectedStopId, isDragging]);

  // Smoothly pan to selected stop when triggered from the timeline
  React.useEffect(() => {
    if (!selectedStopId || isDragging) return;
    const map = mapRef.current;
    if (!map) return;
    const target = mappableStops.find((s) => s.id === selectedStopId);
    if (!target) return;
    map.panTo([target.lat, target.lng], { animate: true });
  }, [selectedStopId, mappableStops, isDragging]);

  const handleRetryTiles = () => {
    tileErrorCountRef.current = 0;
    setTilesUnavailable(false);
    tileLayerRef.current?.redraw();
  };

  const noCoordinates = mappableStops.length === 0;
  const showUnavailableOverlay = noCoordinates || tilesUnavailable;

  return (
    <div
      className={`relative overflow-hidden rounded-sheet border border-border bg-surface-elevated shadow-soft ${className ?? ""}`}
    >
      <div
        ref={mapContainerRef}
        className="h-64 w-full bg-surface lg:h-[460px]"
        aria-label="Trip route map"
      />

      {showUnavailableOverlay ? (
        <div className="bg-surface/92 absolute inset-0 z-[500] flex flex-col items-center justify-center px-5 text-center backdrop-blur-sm">
          <div className="mb-2.5 inline-flex h-11 w-11 items-center justify-center rounded-pill bg-secondary text-muted-foreground">
            <MapPinOff className="h-5 w-5" />
          </div>
          <p className="text-sm font-bold text-ink">Map unavailable</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">
            {noCoordinates
              ? "None of the current stops have coordinates yet. Search a place when editing a stop to pin it here — your timeline still works normally."
              : "OpenStreetMap tiles could not load right now. Your route timeline continues working normally."}
          </p>
          {tilesUnavailable && !noCoordinates ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRetryTiles}
              className="mt-3"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry map
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
