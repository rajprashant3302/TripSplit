"use client";

import * as React from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LEG_TRAVEL_MODES, ModeChip } from "@/components/ui-kit/mode-chip";
import {
  estimateTravelMinutes,
  formatDistanceKm,
  formatDurationMinutes,
  haversineKm,
} from "@/lib/route/geo";
import type { StopRow } from "@/lib/queries/trips";
import type { DbTravelMode } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

export interface LegConnectorProps {
  prevStop: StopRow;
  nextStop: StopRow;
  disabled?: boolean;
  onChangeMode: (mode: DbTravelMode) => void;
  onAddStopHere: () => void;
}

/**
 * Vertical connector rendered between two consecutive stops:
 * - Tappable travel-mode pill (opens mode picker)
 * - Haversine distance & rough travel-time estimate
 * - "Add stop here" midpoint button
 */
export function LegConnector({
  prevStop,
  nextStop,
  disabled = false,
  onChangeMode,
  onAddStopHere,
}: LegConnectorProps) {
  const [open, setOpen] = React.useState(false);

  const hasCoords =
    prevStop.lat !== null &&
    prevStop.lng !== null &&
    nextStop.lat !== null &&
    nextStop.lng !== null;

  const distanceKm = hasCoords
    ? haversineKm(
        { lat: prevStop.lat!, lng: prevStop.lng! },
        { lat: nextStop.lat!, lng: nextStop.lng! }
      )
    : null;

  const estMinutes =
    distanceKm !== null ? estimateTravelMinutes(distanceKm, prevStop.mode_to_next) : null;

  return (
    <div className="relative flex flex-col items-stretch py-1 pl-4 sm:pl-6">
      {/* Vertical timeline spine */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-[23px] top-0 w-0.5 bg-border sm:left-[31px]"
      />

      <div className="relative z-10 ml-6 flex flex-wrap items-center justify-between gap-2 rounded-card border border-dashed border-border bg-surface/80 px-3 py-2 sm:ml-8">
        <div className="flex flex-wrap items-center gap-2">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Change travel mode from ${prevStop.name} to ${nextStop.name}`}
                className="inline-flex min-h-[44px] items-center rounded-pill transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ModeChip mode={prevStop.mode_to_next} />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-60 p-2" align="start">
              <p className="px-2 py-1 text-xs font-semibold text-muted-foreground">
                Travel mode to {nextStop.name}
              </p>
              <div className="mt-1 grid grid-cols-1 gap-1">
                {LEG_TRAVEL_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => {
                      onChangeMode(m.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex min-h-[44px] w-full items-center justify-between rounded-sm px-2.5 text-sm font-medium transition-colors hover:bg-secondary",
                      prevStop.mode_to_next === m.value && "bg-primary/10"
                    )}
                  >
                    <ModeChip mode={m.value} />
                    {prevStop.mode_to_next === m.value ? (
                      <span className="text-[11px] font-bold text-primary">Selected</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {distanceKm !== null && estMinutes !== null ? (
            <span className="font-mono text-xs text-muted-foreground">
              ~{formatDistanceKm(distanceKm)} · ~{formatDurationMinutes(estMinutes)} est.
            </span>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              Add map coordinates for distance est.
            </span>
          )}
        </div>

        {!disabled ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onAddStopHere}
            className="text-primary hover:bg-primary/10 hover:text-primary"
          >
            <Plus className="h-4 w-4" />
            Add stop here
          </Button>
        ) : null}
      </div>
    </div>
  );
}
