"use client";

import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { format } from "date-fns";
import { ArrowDown, ArrowUp, Clock, GripVertical, MapPin, Pencil, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StopIdeasCard } from "@/components/route/stop-ideas-card";
import { formatDurationMinutes } from "@/lib/route/geo";
import type { StopRow } from "@/lib/queries/trips";
import { cn } from "@/lib/utils";

export interface SortableStopCardProps {
  stop: StopRow;
  index: number;
  totalStops: number;
  prevStopName?: string;
  nextStopName?: string;
  disabled?: boolean;
  isSelected?: boolean;
  onSelect?: (stop: StopRow) => void;
  onEdit: (stop: StopRow) => void;
  onDelete: (stop: StopRow) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onAddIdeasToNotes?: (stop: StopRow, formattedNotes: string) => Promise<void> | void;
}

export function SortableStopCard({
  stop,
  index,
  totalStops,
  prevStopName,
  nextStopName,
  disabled = false,
  isSelected = false,
  onSelect,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
  onAddIdeasToNotes,
}: SortableStopCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stop.id,
    disabled,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const roleLabel =
    index === 0
      ? "Origin"
      : index === totalStops - 1 && totalStops > 1
        ? "Destination"
        : `Stop ${index + 1}`;

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => onSelect?.(stop)}
      className={cn(
        "relative rounded-card border bg-surface-elevated p-4 shadow-soft transition-all",
        onSelect && "cursor-pointer",
        isSelected ? "border-primary ring-2 ring-primary/25" : "border-border",
        isDragging && "z-30 border-primary shadow-float ring-2 ring-primary/30"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          {!disabled ? (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Drag to reorder ${stop.name}`}
              className="inline-flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-ink active:cursor-grabbing"
            >
              <GripVertical className="h-5 w-5" />
            </button>
          ) : null}

          <span
            className={cn(
              "mt-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill text-xs font-bold text-white",
              index === 0
                ? "bg-primary"
                : index === totalStops - 1 && totalStops > 1
                  ? "bg-positive"
                  : "bg-accent"
            )}
          >
            {index + 1}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate text-base font-bold text-ink">{stop.name}</h3>
              <Badge
                variant={
                  index === 0
                    ? "default"
                    : index === totalStops - 1 && totalStops > 1
                      ? "positive"
                      : "secondary"
                }
              >
                {roleLabel}
              </Badge>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {stop.arrive_at ? (
                <span>Arr: {format(new Date(stop.arrive_at), "dd MMM, HH:mm")}</span>
              ) : null}
              {stop.depart_at ? (
                <span>Dep: {format(new Date(stop.depart_at), "dd MMM, HH:mm")}</span>
              ) : null}
              {stop.stay_minutes !== null && stop.stay_minutes > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-ink">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  {formatDurationMinutes(stop.stay_minutes)} stay
                </span>
              ) : null}
              {stop.lat !== null && stop.lng !== null ? (
                <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                  <MapPin className="h-3 w-3 text-positive" />
                  {stop.lat.toFixed(3)}, {stop.lng.toFixed(3)}
                </span>
              ) : null}
            </div>

            {stop.notes ? (
              <p className="mt-2 whitespace-pre-line rounded-sm bg-surface px-2.5 py-1.5 text-xs text-muted-foreground">
                {stop.notes}
              </p>
            ) : null}

            {onAddIdeasToNotes ? (
              <div onClick={(e) => e.stopPropagation()}>
                <StopIdeasCard
                  stopName={stop.name}
                  prevStopName={prevStopName}
                  nextStopName={nextStopName}
                  disabled={disabled}
                  onAddToNotes={(formattedNotes) => onAddIdeasToNotes(stop, formattedNotes)}
                />
              </div>
            ) : null}
          </div>
        </div>

        {!disabled ? (
          <div
            className="flex shrink-0 flex-wrap items-center gap-0.5"
            onClick={(e) => e.stopPropagation()}
          >
            {totalStops > 1 ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === 0 || !onMoveUp}
                  aria-label={`Move ${stop.name} earlier`}
                  onClick={onMoveUp}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === totalStops - 1 || !onMoveDown}
                  aria-label={`Move ${stop.name} later`}
                  onClick={onMoveDown}
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Edit ${stop.name}`}
              onClick={() => onEdit(stop)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Delete ${stop.name}`}
              onClick={() => onDelete(stop)}
              className="text-negative hover:bg-negative/10 hover:text-negative"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
