"use client";

import * as React from "react";
import { Check, Lock, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatPaiseToINR } from "@/components/ui-kit";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { computeTripDay } from "@/lib/date";
import { isEligible } from "@/lib/engine";
import { cn, getInitials } from "@/lib/utils";
import type { DbExpenseKind, DbSplitType, MemberRow, TripRow } from "@/types";

export interface ParticipantsSplitSectionProps {
  trip: TripRow;
  members: MemberRow[];
  paidBy: string;
  onSelectPaidBy: (memberId: string) => void;
  selectedIds: string[];
  forcedIds: string[];
  kind: DbExpenseKind;
  splitType: DbSplitType;
  onSplitTypeChange: (splitType: DbSplitType) => void;
  spentAtIso: string;
  isAdmin: boolean;
  onToggleParticipant: (member: MemberRow, eligible: boolean) => void;
  exactStrings: Record<string, string>;
  onExactStringChange: (memberId: string, value: string) => void;
  exactRemainingMinor: number;
  equalShareCount: number | null;
}

/**
 * Renders Payer selector, eligibility-aware Participant toggles (with admin override locks),
 * and Equal/Exact share editors for ExpenseComposer.
 */
export function ParticipantsSplitSection({
  trip,
  members,
  paidBy,
  onSelectPaidBy,
  selectedIds,
  forcedIds,
  kind,
  splitType,
  onSplitTypeChange,
  spentAtIso,
  isAdmin,
  onToggleParticipant,
  exactStrings,
  onExactStringChange,
  exactRemainingMinor,
  equalShareCount,
}: ParticipantsSplitSectionProps) {
  const timeZone = trip.timezone || DEFAULT_TIMEZONE;

  return (
    <>
      <div className="space-y-1.5">
        <Label>Paid by</Label>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => {
            const active = paidBy === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectPaidBy(m.id)}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-2 rounded-pill border px-3 text-xs font-semibold transition-all",
                  active
                    ? "bg-primary/12 border-primary text-primary ring-1 ring-primary"
                    : "border-border bg-surface text-ink hover:bg-secondary"
                )}
              >
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-pill text-[10px] font-bold text-white"
                  style={{ backgroundColor: m.color }}
                >
                  {getInitials(m.name)}
                </span>
                <span>{m.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label>Split among ({selectedIds.length})</Label>
          {forcedIds.length > 0 ? (
            <Badge variant="warning" className="gap-1">
              <ShieldAlert className="h-3 w-3" />
              Admin override
            </Badge>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {members.map((m) => {
            const eligible = isEligible(
              { joinedAt: m.joined_at, leftAt: m.left_at },
              spentAtIso,
              timeZone
            );
            const isSelected = selectedIds.includes(m.id);
            const isForced = forcedIds.includes(m.id);
            const lockedForNonAdmin = kind === "actual" && !eligible && !isAdmin;

            const eligibilityReason = !eligible
              ? m.left_at && Date.parse(spentAtIso) >= Date.parse(m.left_at)
                ? `Left Day ${computeTripDay(m.left_at, trip.start_date, trip.created_at)}`
                : `Joined Day ${computeTripDay(m.joined_at, trip.start_date, trip.created_at)}`
              : null;

            return (
              <button
                key={m.id}
                type="button"
                disabled={lockedForNonAdmin}
                onClick={() => onToggleParticipant(m, eligible)}
                className={cn(
                  "flex min-h-[44px] items-center justify-between gap-2 rounded-card border px-3 py-2 text-left text-xs transition-all",
                  isSelected
                    ? "border-primary bg-primary/10 text-ink"
                    : "border-border bg-surface text-muted-foreground",
                  kind === "actual" && !eligible && !isSelected && "opacity-55",
                  lockedForNonAdmin && "cursor-not-allowed opacity-45"
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold text-white"
                    style={{ backgroundColor: m.color }}
                  >
                    {getInitials(m.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{m.name}</p>
                    {eligibilityReason && kind === "actual" ? (
                      <p className="text-[10px] font-medium text-warning">
                        {eligibilityReason}
                        {isForced ? " · Admin override" : isAdmin ? " · Tap to override" : ""}
                      </p>
                    ) : null}
                  </div>
                </div>

                {lockedForNonAdmin ? (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : isSelected ? (
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-primary text-white">
                    <Check className="h-3 w-3" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <Tabs value={splitType} onValueChange={(v) => onSplitTypeChange(v as DbSplitType)}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="equal">Equal</TabsTrigger>
          <TabsTrigger value="exact">Exact</TabsTrigger>
        </TabsList>

        <TabsContent value="equal" className="pt-1">
          {equalShareCount !== null ? (
            <div className="rounded-card border border-border bg-surface p-3 text-xs text-muted-foreground">
              Split deterministically across {equalShareCount}{" "}
              {equalShareCount === 1 ? "person" : "people"} in integer paise.
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="exact" className="space-y-2.5 pt-2">
          <div
            className={cn(
              "flex items-center justify-between rounded-card border px-3 py-2 text-xs font-semibold",
              exactRemainingMinor === 0
                ? "border-positive/30 bg-positive/10 text-positive"
                : "border-warning/30 bg-warning/10 text-warning"
            )}
          >
            <span>Remaining</span>
            <span className="font-mono tabular-nums">{formatPaiseToINR(exactRemainingMinor)}</span>
          </div>

          {selectedIds.length === 0 ? (
            <p className="text-xs text-muted-foreground">Select participants above first.</p>
          ) : (
            <div className="space-y-2">
              {selectedIds.map((id) => {
                const member = members.find((m) => m.id === id);
                if (!member) return null;
                return (
                  <div key={id} className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium text-ink">{member.name}</span>
                    <div className="relative w-32">
                      <span className="pointer-events-none absolute left-3 top-3 font-mono text-xs text-muted-foreground">
                        ₹
                      </span>
                      <Input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Exact share for ${member.name}`}
                        placeholder="0"
                        className="pl-7 text-right font-mono tabular-nums"
                        value={exactStrings[id] ?? ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) {
                            onExactStringChange(id, v);
                          }
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}
