"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Lock, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatPaiseToINR } from "@/components/ui-kit";
import { buildTripReport } from "@/lib/queries/report";
import type { ExpenseWithShares } from "@/lib/queries/selectors";
import {
  useCloseTripMutation,
  type MemberRow,
  type StopRow,
  type TripRow,
} from "@/lib/queries/trips";

export interface CloseTripSheetProps {
  trip: TripRow;
  members: MemberRow[];
  stops: StopRow[];
  expenses: ExpenseWithShares[];
  isAdmin: boolean;
  triggerVariant?: "default" | "outline" | "destructive" | "secondary";
  triggerSize?: "default" | "sm" | "lg";
  className?: string;
}

/**
 * Admin-only "Close trip" button + confirmation sheet displaying the pre-close checklist
 * (missing UPI IDs, forced ineligible overrides, and unsettled planned costs).
 */
export function CloseTripSheet({
  trip,
  members,
  stops,
  expenses,
  isAdmin,
  triggerVariant = "outline",
  triggerSize = "sm",
  className,
}: CloseTripSheetProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const closeMutation = useCloseTripMutation(trip.id);

  if (!isAdmin || trip.status === "closed") {
    return null;
  }

  const report = buildTripReport(trip, members, stops, expenses);
  const { checklist, settlements } = report;

  const handleConfirmClose = async () => {
    try {
      await closeMutation.mutateAsync(
        settlements.map((t) => ({
          from_member_id: t.from,
          to_member_id: t.to,
          amount_minor: t.amountMinor,
        }))
      );
      toast.success("Trip closed and final settlement snapshot locked!");
      setOpen(false);
      router.push(`/trip/${trip.id}/report`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not close trip");
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant={triggerVariant} size={triggerSize} className={className}>
          <Lock className="h-4 w-4" />
          Close trip
        </Button>
      </SheetTrigger>

      <SheetContent side="bottom" className="mx-auto max-h-[90vh] max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Close &ldquo;{trip.name}&rdquo;?</SheetTitle>
          <SheetDescription>
            Closing snapshots {settlements.length} optimal{" "}
            {settlements.length === 1 ? "settlement" : "settlements"}, freezes all further route and
            expense edits, and generates the final trip report.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Pre-close checklist
          </p>

          {/* 1. Missing UPI IDs */}
          <div className="flex items-start gap-3 rounded-card border border-border bg-surface p-3.5 text-sm">
            {checklist.membersWithoutUpi.length > 0 ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-positive" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">
                {checklist.membersWithoutUpi.length === 0
                  ? "All active members have a UPI ID"
                  : `${checklist.membersWithoutUpi.length} active ${
                      checklist.membersWithoutUpi.length === 1 ? "member has" : "members have"
                    } no UPI ID`}
              </p>
              {checklist.membersWithoutUpi.length > 0 ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Missing: {checklist.membersWithoutUpi.map((m) => m.name).join(", ")} (they can add
                  one in Account / Profile).
                </p>
              ) : null}
            </div>
          </div>

          {/* 2. Forced Ineligible Overrides */}
          <div className="flex items-start gap-3 rounded-card border border-border bg-surface p-3.5 text-sm">
            {checklist.forcedExpenses.length > 0 ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-positive" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">
                {checklist.forcedExpenses.length === 0
                  ? "No admin force-includes on ineligible members"
                  : `${checklist.forcedExpenses.length} ${
                      checklist.forcedExpenses.length === 1 ? "expense uses" : "expenses use"
                    } admin force-include`}
              </p>
              {checklist.forcedExpenses.length > 0 ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Includes: {checklist.forcedExpenses.map((e) => e.title).join(", ")}.
                </p>
              ) : null}
            </div>
          </div>

          {/* 3. Unsettled Planned Costs */}
          <div className="flex items-start gap-3 rounded-card border border-border bg-surface p-3.5 text-sm">
            {checklist.plannedExpenses.length > 0 ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-positive" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">
                {checklist.plannedExpenses.length === 0
                  ? "No unsettled planned / fixed costs"
                  : `${checklist.plannedExpenses.length} planned cost${
                      checklist.plannedExpenses.length === 1 ? "" : "s"
                    } (${formatPaiseToINR(checklist.plannedTotalMinor)}) not converted to actual`}
              </p>
              {checklist.plannedExpenses.length > 0 ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Planned items are excluded from final net settlements unless switched to actual.
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <SheetFooter className="mt-6">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Keep trip open
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmClose}
            disabled={closeMutation.isPending}
          >
            <Lock className="h-4 w-4" />
            {closeMutation.isPending ? "Closing trip..." : "Confirm & close trip"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
