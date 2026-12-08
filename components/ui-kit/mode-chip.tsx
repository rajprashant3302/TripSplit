import * as React from "react";
import { BedDouble, Bike, Bus, Car, Footprints, Plane, Ship, TrainFront } from "lucide-react";

import { cn } from "@/lib/utils";

export type TravelMode = "flight" | "train" | "bus" | "car" | "bike" | "ferry" | "walk" | "stay";

export const LEG_TRAVEL_MODES: Array<{
  value: "car" | "bus" | "train" | "flight" | "bike" | "walk";
  label: string;
}> = [
  { value: "car", label: "Car / Cab" },
  { value: "bus", label: "Bus" },
  { value: "train", label: "Train" },
  { value: "flight", label: "Flight" },
  { value: "bike", label: "Bike" },
  { value: "walk", label: "Walking" },
];

const MODE_CONFIG: Record<
  TravelMode,
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  flight: {
    label: "Flight",
    icon: Plane,
    tone: "bg-primary/12 text-primary border-primary/25",
  },
  train: {
    label: "Train",
    icon: TrainFront,
    tone: "bg-positive/12 text-positive border-positive/25",
  },
  bus: {
    label: "Bus",
    icon: Bus,
    tone: "bg-warning/12 text-warning border-warning/25",
  },
  car: {
    label: "Car / Cab",
    icon: Car,
    tone: "bg-accent/12 text-accent border-accent/25",
  },
  bike: {
    label: "Bike",
    icon: Bike,
    tone: "bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/25",
  },
  ferry: {
    label: "Ferry",
    icon: Ship,
    tone: "bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25",
  },
  walk: {
    label: "Walking",
    icon: Footprints,
    tone: "bg-secondary text-ink border-border",
  },
  stay: {
    label: "Stay",
    icon: BedDouble,
    tone: "bg-purple-500/12 text-purple-600 dark:text-purple-400 border-purple-500/25",
  },
};

export interface ModeChipProps {
  mode: TravelMode;
  className?: string;
}

/** Displays a route segment travel mode with icon and semantic tint. */
export function ModeChip({ mode, className }: ModeChipProps) {
  const cfg = MODE_CONFIG[mode];
  const Icon = cfg.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-xs font-semibold",
        cfg.tone,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}
