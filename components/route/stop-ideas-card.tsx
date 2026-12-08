"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  Sparkles,
  Utensils,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { isAiFeaturesEnabled } from "@/lib/ai/config";
import type { StopSuggestion } from "@/lib/ai/stop-suggestions";
import { cn } from "@/lib/utils";

interface StopIdeasCardProps {
  stopName: string;
  prevStopName?: string;
  nextStopName?: string;
  disabled?: boolean;
  onAddToNotes: (formattedNotes: string) => Promise<void> | void;
}

export function StopIdeasCard({
  stopName,
  prevStopName,
  nextStopName,
  disabled = false,
  onAddToNotes,
}: StopIdeasCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [addingNotes, setAddingNotes] = useState(false);
  const [notesAdded, setNotesAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<StopSuggestion | null>(null);

  if (!isAiFeaturesEnabled()) {
    return null;
  }

  async function fetchIdeas() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stopName,
          prevStopName,
          nextStopName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to load stop ideas.");
      }
      setData(json as StopSuggestion);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load ideas.");
    } finally {
      setLoading(false);
    }
  }

  function handleToggle() {
    const next = !expanded;
    setExpanded(next);
    if (next && !data && !loading) {
      void fetchIdeas();
    }
  }

  async function handleAddNotes() {
    if (!data || addingNotes) return;
    setAddingNotes(true);
    try {
      const lines = [
        `AI suggestion for ${data.stopName}:`,
        `• Travel: ${data.travelTimeHint}`,
        `• Places: ${data.placesToVisit.join(", ")}`,
        `• Foods: ${data.localFoods.join(", ")}`,
        `• Tip: ${data.tip}`,
      ];
      await onAddToNotes(lines.join("\n"));
      setNotesAdded(true);
    } finally {
      setAddingNotes(false);
    }
  }

  return (
    <div className="mt-2.5 rounded-card border border-primary/20 bg-primary/5">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={expanded}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-primary transition hover:bg-primary/10"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>Ideas for this stop</span>
          <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
            AI suggestion
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0" />
        )}
      </button>

      {expanded ? (
        <div className="border-t border-primary/15 px-3 pb-3 pt-2.5">
          {loading ? (
            <div className="space-y-2 py-1" aria-label="Loading ideas">
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-primary/15" />
              <div className="h-3.5 w-full animate-pulse rounded bg-primary/10" />
              <div className="h-3.5 w-5/6 animate-pulse rounded bg-primary/10" />
            </div>
          ) : error ? (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-negative/10 px-2.5 py-2 text-xs text-negative">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void fetchIdeas()}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md bg-surface-elevated px-2 py-1 font-semibold text-negative shadow-sm"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          ) : data ? (
            <div className="space-y-2.5 text-xs text-ink">
              <div className="flex items-start gap-1.5 text-ink">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{data.travelTimeHint}</span>
              </div>

              <div>
                <p className="mb-1 flex items-center gap-1 font-semibold text-ink">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  Places to visit
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-ink/90">
                  {data.placesToVisit.map((place) => (
                    <li key={place}>{place}</li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="mb-1 flex items-center gap-1 font-semibold text-ink">
                  <Utensils className="h-3.5 w-3.5 text-primary" />
                  Local foods
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-ink/90">
                  {data.localFoods.map((food) => (
                    <li key={food}>{food}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg bg-surface-elevated px-2.5 py-2 text-[11px] text-ink ring-1 ring-primary/15">
                <span className="font-semibold text-primary">Tip: </span>
                {data.tip}
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[10px] font-medium text-muted-foreground">
                  AI suggestion
                  {data.source === "fallback" ? " · Offline guide" : ""}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={notesAdded ? "secondary" : "outline"}
                  disabled={disabled || addingNotes}
                  onClick={() => void handleAddNotes()}
                  className={cn("min-h-[44px] px-3 text-xs")}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  {addingNotes ? "Adding..." : notesAdded ? "Added to notes" : "+ Add to notes"}
                </Button>
              </div>
            </div>
          ) : (
            <p className="py-1 text-xs text-muted-foreground">
              No suggestions available for this stop yet.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
