"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatPaiseToINR } from "@/components/ui-kit";
import type { ConflictDetails } from "@/lib/supabase/versioned-update";

export interface ConflictDiffDialogProps {
  conflict: ConflictDetails | null;
  onClose: () => void;
}

const FIELD_LABELS: Record<string, string> = {
  name: "Stop name",
  title: "Title",
  amount_minor: "Amount",
  category: "Category",
  spent_at: "Date & time",
  split_type: "Split type",
  kind: "Cost kind",
  notes: "Notes",
  stay_minutes: "Stay (min)",
  mode_to_next: "Travel mode",
  position: "Order position",
  arrive_at: "Arrival",
  depart_at: "Departure",
  deleted_at: "Deleted",
};

function formatDiffValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "amount_minor" && typeof value === "number") {
    return formatPaiseToINR(value);
  }
  if (
    (key === "spent_at" || key === "arrive_at" || key === "depart_at") &&
    typeof value === "string"
  ) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
  }
  return String(value);
}

/**
 * Side-by-side comparison modal opened from ConflictToast's "Review changes" button.
 */
export function ConflictDiffDialog({ conflict, onClose }: ConflictDiffDialogProps) {
  if (!conflict) return null;

  const keys = Object.keys(conflict.mine).filter((k) => k in FIELD_LABELS);
  const displayKeys = keys.length > 0 ? keys : Object.keys(conflict.mine);

  return (
    <Dialog open={Boolean(conflict)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <div className="mb-1 inline-flex h-10 w-10 items-center justify-center rounded-card bg-warning/15 text-warning">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <DialogTitle>Review conflicting changes</DialogTitle>
          <DialogDescription>
            Another traveler saved a newer version of this{" "}
            {conflict.table === "stops" ? "stop" : "expense"} while you were editing. The latest
            server values have been loaded.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2 px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Field</span>
            <span>Your changes</span>
            <span>Their latest</span>
          </div>

          <div className="divide-y divide-border rounded-card border border-border bg-surface">
            {displayKeys.map((key) => {
              const mineVal = formatDiffValue(key, conflict.mine[key]);
              const theirsRaw = conflict.theirs ? conflict.theirs[key] : undefined;
              const theirsVal = conflict.theirs ? formatDiffValue(key, theirsRaw) : "Reloaded";
              const isDifferent = mineVal !== theirsVal;

              return (
                <div
                  key={key}
                  className={`grid grid-cols-3 gap-2 px-3 py-2.5 text-xs ${
                    isDifferent ? "bg-warning/5" : ""
                  }`}
                >
                  <span className="font-semibold text-muted-foreground">
                    {FIELD_LABELS[key] ?? key}
                  </span>
                  <span className="break-words font-medium text-ink">{mineVal}</span>
                  <span className="break-words font-semibold text-primary">{theirsVal}</span>
                </div>
              );
            })}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" onClick={onClose}>
            Keep latest server version
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
