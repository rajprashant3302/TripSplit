"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, ChevronRight, Info, Plus, Scale } from "lucide-react";

import { WhyBalanceDrawer } from "@/components/balances/why-balance-drawer";
import { CloseTripSheet } from "@/components/trips/close-trip-sheet";
import { useExpenseComposer } from "@/components/trips/trip-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnimatedMoney, ErrorState, SkeletonCard } from "@/components/ui-kit";
import type { MemberLedgerEntry } from "@/lib/queries/selectors";
import { useTripDetailQuery, type MemberRow } from "@/lib/queries/trips";
import { useTripDerivedBalances } from "@/lib/queries/use-trip-balances";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")
  ).toUpperCase();
}

function ZeroExpensesIllustration() {
  return (
    <div className="flex flex-col items-center justify-center rounded-sheet border border-dashed border-border bg-surface-elevated/80 px-6 py-12 text-center">
      <svg
        viewBox="0 0 180 120"
        className="mb-4 h-28 w-44"
        role="img"
        aria-label="Balanced scale illustration"
      >
        <rect x="24" y="96" width="132" height="8" rx="4" className="fill-border" />
        <rect x="86" y="28" width="8" height="70" rx="4" className="fill-primary/70" />
        <rect x="34" y="32" width="112" height="6" rx="3" className="fill-primary" />
        <circle cx="90" cy="35" r="7" className="fill-accent" />
        <path
          d="M44 38 L30 68 L58 68 Z"
          className="fill-positive/25 stroke-positive"
          strokeWidth="2"
        />
        <path
          d="M136 38 L122 68 L150 68 Z"
          className="fill-positive/25 stroke-positive"
          strokeWidth="2"
        />
        <circle cx="44" cy="70" r="14" className="fill-positive/15" />
        <circle cx="136" cy="70" r="14" className="fill-positive/15" />
      </svg>
      <h3 className="text-lg font-extrabold text-ink">Everyone is even at ₹0</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
        Log your first trip expense and TripSplit will automatically compute who owes whom in
        integer paise.
      </p>
    </div>
  );
}

export default function TripBalancesPage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;

  const { openAddExpense } = useExpenseComposer();
  const tripQuery = useTripDetailQuery(tripId);
  const derived = useTripDerivedBalances(tripQuery.data);

  const [selectedMemberId, setSelectedMemberId] = React.useState<string | null>(null);

  const selectedEntry: MemberLedgerEntry | null = React.useMemo(() => {
    if (!derived || !selectedMemberId) return null;
    return derived.ledger.find((e) => e.member.id === selectedMemberId) ?? null;
  }, [derived, selectedMemberId]);

  const memberById = React.useMemo(() => {
    const map = new Map<string, MemberRow>();
    for (const m of tripQuery.data?.members ?? []) map.set(m.id, m);
    return map;
  }, [tripQuery.data?.members]);

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-3">
        <SkeletonCard variant="stat" />
        <SkeletonCard variant="row" />
        <SkeletonCard variant="row" />
        <SkeletonCard variant="row" />
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load balances"
        message={
          tripQuery.error instanceof Error ? tripQuery.error.message : "Unable to derive balances."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  if (!derived || !derived.hasActualExpenses) {
    return (
      <div className="space-y-4">
        <ZeroExpensesIllustration />
        {tripQuery.data?.trip.status === "open" ? (
          <div className="flex justify-center">
            <Button type="button" size="lg" onClick={openAddExpense} className="shadow-float">
              <Plus className="h-4 w-4" />
              Add first expense
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">Net Balances</h2>
          <p className="text-xs text-muted-foreground">
            Tap any person to inspect what they paid, consumed, and why.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1 font-mono text-[11px]">
            <Scale className="h-3 w-3 text-primary" />
            Derived live
          </Badge>
          {tripQuery.data ? (
            <CloseTripSheet
              trip={tripQuery.data.trip}
              members={tripQuery.data.members}
              stops={tripQuery.data.stops}
              expenses={tripQuery.data.expenses}
              isAdmin={tripQuery.data.isAdmin}
            />
          ) : null}
        </div>
      </div>

      {/* Diverging Horizontal Bars */}
      <section className="space-y-2.5 rounded-sheet border border-border bg-surface-elevated p-4 shadow-soft">
        <div className="flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span className="text-negative">← Owes group</span>
          <span>₹0</span>
          <span className="text-positive">Owed to them →</span>
        </div>

        <div className="space-y-2">
          {derived.ledger.map((entry) => {
            const { member, balance, isCurrentUser } = entry;
            const ratio = Math.min(1, Math.abs(balance.net) / derived.maxAbsNetMinor);
            const widthPct = balance.net === 0 ? 0 : Math.max(6, Math.round(ratio * 100));

            return (
              <button
                key={member.id}
                type="button"
                onClick={() => setSelectedMemberId(member.id)}
                className={cn(
                  "group min-h-[56px] w-full rounded-card border p-3 text-left transition-all hover:border-primary/50 active:scale-[0.99]",
                  isCurrentUser
                    ? "border-primary/45 bg-primary/5 ring-1 ring-primary/20"
                    : "border-border bg-surface/60"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill text-xs font-bold text-white"
                      style={{ backgroundColor: member.color }}
                    >
                      {getInitials(member.name)}
                    </span>
                    <span className="truncate text-sm font-bold text-ink">{member.name}</span>
                    {isCurrentUser ? (
                      <Badge variant="default" className="text-[10px]">
                        You
                      </Badge>
                    ) : null}
                    {member.left_at ? (
                      <Badge variant="secondary" className="text-[10px]">
                        Left
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <AnimatedMoney paise={balance.net} showSign className="text-sm sm:text-base" />
                    <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>

                {/* Diverging Bar Track */}
                <div className="mt-2.5 grid grid-cols-2 items-center gap-0">
                  {/* Left half (negative / owes) */}
                  <div className="flex h-2.5 justify-end overflow-hidden rounded-l-pill bg-secondary/70">
                    {balance.net < 0 ? (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${widthPct}%` }}
                        transition={{ duration: 0.45, ease: "easeOut" }}
                        className="h-full rounded-l-pill bg-negative"
                      />
                    ) : null}
                  </div>

                  {/* Right half (positive / owed) */}
                  <div className="relative flex h-2.5 justify-start overflow-hidden rounded-r-pill bg-secondary/70">
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 top-0 w-px bg-border"
                    />
                    {balance.net > 0 ? (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${widthPct}%` }}
                        transition={{ duration: 0.45, ease: "easeOut" }}
                        className="h-full rounded-r-pill bg-positive"
                      />
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Suggested settlement so far preview */}
      <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-ink">Suggested settlement so far</h3>
              <Badge variant="secondary">If everyone settled now</Badge>
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <Info className="h-3.5 w-3.5" />
              Preview only — updates automatically as expenses change.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-muted-foreground">
              {derived.suggestedTransfers.length}{" "}
              {derived.suggestedTransfers.length === 1 ? "transfer" : "transfers"}
            </span>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/trip/${tripId}/settle`}>Settle &amp; UPI</Link>
            </Button>
          </div>
        </div>

        {derived.suggestedTransfers.length === 0 ? (
          <p className="mt-4 rounded-card border border-dashed border-border px-4 py-4 text-center text-sm font-medium text-positive">
            Everyone is completely squared up!
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {derived.suggestedTransfers.map((transfer, idx) => {
              const from = memberById.get(transfer.from);
              const to = memberById.get(transfer.to);
              return (
                <div
                  key={`${transfer.from}-${transfer.to}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
                    <span
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold text-white"
                      style={{ backgroundColor: from?.color ?? "#EF4444" }}
                    >
                      {getInitials(from?.name ?? "?")}
                    </span>
                    <span className="truncate">{from?.name ?? "Member"}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold text-white"
                      style={{ backgroundColor: to?.color ?? "#10B981" }}
                    >
                      {getInitials(to?.name ?? "?")}
                    </span>
                    <span className="truncate">{to?.name ?? "Member"}</span>
                  </div>

                  <AnimatedMoney
                    paise={transfer.amountMinor}
                    tone="neutral"
                    className="shrink-0 text-sm sm:text-base"
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      <WhyBalanceDrawer
        open={Boolean(selectedEntry)}
        onOpenChange={(open) => !open && setSelectedMemberId(null)}
        entry={selectedEntry}
      />
    </div>
  );
}
