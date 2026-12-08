"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Film,
  GitBranch,
  MapPin,
  Receipt,
  RefreshCw,
  RotateCcw,
  Scale,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { createDemoTrip, type CreateDemoTripResult } from "@/app/demo/actions";
import { DemoGuide } from "@/components/demo/demo-guide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AppShell,
  AvatarStack,
  ErrorState,
  ModeChip,
  Money,
  SkeletonCard,
  StatCard,
} from "@/components/ui-kit";
import { clearDemoProgress } from "@/lib/demo/guide";
import {
  computeBalances,
  simplifyDebts,
  type Expense as EngineExpense,
  type Member as EngineMember,
} from "@/lib/engine";
import { useTripDerivedBalances } from "@/lib/queries/use-trip-balances";
import { useTripDetailQuery } from "@/lib/queries/trips";
import { useTripRealtime } from "@/lib/queries/use-trip-realtime";
import type { DbTravelMode } from "@/lib/supabase/database.types";

export default function DemoPage() {
  const [seedState, setSeedState] = React.useState<{
    loading: boolean;
    resetting: boolean;
    error: string | null;
    ids: CreateDemoTripResult | null;
  }>({
    loading: true,
    resetting: false,
    error: null,
    ids: null,
  });

  const seededOnceRef = React.useRef(false);

  const runSeed = React.useCallback(async (reset: boolean) => {
    setSeedState((prev) => ({
      ...prev,
      loading: !prev.ids,
      resetting: reset,
      error: null,
    }));

    try {
      const result = await createDemoTrip({ reset });
      if (reset) {
        clearDemoProgress(result.rajasthanTripId);
        clearDemoProgress(result.cycleTripId);
        toast.success("Reset private demo copy — back to clean Day 1-6 state!");
      }
      setSeedState({
        loading: false,
        resetting: false,
        error: null,
        ids: result,
      });
    } catch (err) {
      setSeedState((prev) => ({
        ...prev,
        loading: false,
        resetting: false,
        error: err instanceof Error ? err.message : "Could not launch demo workspace.",
      }));
    }
  }, []);

  React.useEffect(() => {
    if (seededOnceRef.current) return;
    seededOnceRef.current = true;
    void runSeed(false);
  }, [runSeed]);

  const rajasthanQuery = useTripDetailQuery(seedState.ids?.rajasthanTripId ?? "");
  const cycleQuery = useTripDetailQuery(seedState.ids?.cycleTripId ?? "");

  const rajasthan = rajasthanQuery.data;
  const rajasthanDerived = useTripDerivedBalances(rajasthan);

  const realtime = useTripRealtime(
    rajasthan?.trip.id,
    rajasthan?.currentMember
      ? { id: rajasthan.currentMember.id, name: rajasthan.currentMember.name }
      : null
  );

  // Live Circular-Debt proof from Cycle Test trip via /lib/engine
  const cycleProof = React.useMemo(() => {
    const cycle = cycleQuery.data;
    if (!cycle) return null;

    const engineMembers: EngineMember[] = cycle.members.map((m) => ({
      id: m.id,
      name: m.name,
      joinedAt: m.joined_at,
      leftAt: m.left_at,
      role: m.role,
    }));
    const engineExpenses: EngineExpense[] = cycle.expenses.map((e) => ({
      id: e.id,
      amountMinor: Number(e.amount_minor),
      spentAt: e.spent_at,
      paidBy: e.paid_by,
      splitType: e.split_type,
      kind: e.kind,
      participants: e.expense_shares.map((s) => s.member_id),
      exact:
        e.split_type === "exact"
          ? Object.fromEntries(e.expense_shares.map((s) => [s.member_id, Number(s.share_minor)]))
          : undefined,
      forced: e.expense_shares.filter((s) => s.forced).map((s) => s.member_id),
      category: e.category,
    }));

    const balances = computeBalances(engineExpenses, engineMembers);
    const settlements = simplifyDebts(balances);
    return {
      expenseCount: cycle.expenses.length,
      transferCount: settlements.length,
    };
  }, [cycleQuery.data]);

  return (
    <AppShell
      title="TripSplit Live Demo"
      subtitle="Private sandbox copy · You are Aman (Admin)"
      activeNavId="overview"
      headerRight={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={seedState.loading || seedState.resetting}
            onClick={() => {
              if (seedState.ids?.rajasthanTripId) {
                clearDemoProgress(seedState.ids.rajasthanTripId);
              }
              void runSeed(true);
            }}
          >
            <RotateCcw className={seedState.resetting ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            {seedState.resetting ? "Resetting..." : "Reset demo"}
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Home
            </Link>
          </Button>
        </div>
      }
    >
      <div className="space-y-6 pb-24">
        {seedState.loading ? (
          <div className="space-y-4">
            <SkeletonCard variant="card" />
            <div className="grid gap-4 sm:grid-cols-3">
              <SkeletonCard variant="stat" />
              <SkeletonCard variant="stat" />
              <SkeletonCard variant="stat" />
            </div>
            <SkeletonCard variant="card" />
          </div>
        ) : seedState.error ? (
          <ErrorState
            title="Could not prepare demo trips"
            message={seedState.error}
            onRetry={() => void runSeed(false)}
          />
        ) : !rajasthan ? (
          <div className="space-y-4">
            <SkeletonCard variant="card" />
            <SkeletonCard variant="card" />
          </div>
        ) : (
          <>
            {/* Private Evaluator Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/25 bg-primary/5 px-4 py-3 text-xs">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                <span className="font-semibold text-ink">
                  Fresh private demo copy created for you as{" "}
                  <span className="text-primary">Aman (Admin)</span> · Invite code:{" "}
                  <span className="font-mono font-bold">{rajasthan.trip.join_code}</span>
                </span>
              </div>
              <Badge variant="default">Isolated sandbox</Badge>
            </div>

            {/* 1. Rajasthan Trip Card */}
            <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold tracking-tight text-ink">
                      {rajasthan.trip.name}
                    </h2>
                    <Badge variant={rajasthan.trip.status === "closed" ? "secondary" : "positive"}>
                      Day 1–6 · {rajasthan.trip.status === "closed" ? "Closed" : "Open"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {rajasthan.members.length} travelers (Neha joined Day 4 · Karan left Day 5) ·{" "}
                    {rajasthan.stops.length} stops · {rajasthan.expenses.length} expenses
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                    Covers all 6 travel modes (train, car, bus, bike, walk, flight), all 6 expense
                    categories (stay, food, transport, activities, shopping, other), planned vs
                    actual, uneven paisa rounding, exact splits &amp; admin forced override.
                  </p>
                </div>

                <Button size="default" asChild>
                  <Link href={`/trip/${rajasthan.trip.id}`}>
                    Open Rajasthan Trip
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <AvatarStack
                  members={rajasthan.members.map((m) => ({
                    id: m.id,
                    name: m.name,
                    color: m.color,
                    isOnline: realtime.onlineMemberIds.has(m.id),
                  }))}
                />
                <span className="text-xs text-muted-foreground">
                  {rajasthan.members
                    .map((m) =>
                      m.name === "Neha"
                        ? "Neha (Joined Day 4)"
                        : m.name === "Karan" && m.left_at
                          ? "Karan (Left Day 5)"
                          : m.name
                    )
                    .join(" · ")}
                </span>
              </div>

              {/* Stop route + modes preview */}
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-card border border-border bg-surface p-3">
                {rajasthan.stops.map((stop, idx) => (
                  <React.Fragment key={stop.id}>
                    <span className="rounded-pill bg-surface-elevated px-2.5 py-1 text-xs font-bold text-ink shadow-sm">
                      {idx + 1}. {stop.name}
                    </span>
                    {idx < rajasthan.stops.length - 1 ? (
                      <ModeChip mode={stop.mode_to_next as DbTravelMode} />
                    ) : null}
                  </React.Fragment>
                ))}
              </div>

              {/* KPIs from /lib/engine */}
              {rajasthanDerived ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <StatCard
                    label="Total Trip Spend"
                    value={<Money paise={rajasthanDerived.totalSpentMinor} tone="neutral" />}
                  />
                  <StatCard
                    label="Per-Person Avg"
                    value={<Money paise={rajasthanDerived.perPersonAverageMinor} tone="neutral" />}
                  />
                  <StatCard
                    label={
                      (rajasthanDerived.currentUserEntry?.balance.net ?? 0) >= 0
                        ? "Your Net (Aman owed)"
                        : "Your Net (Aman owes)"
                    }
                    value={
                      <Money paise={rajasthanDerived.currentUserEntry?.balance.net ?? 0} showSign />
                    }
                    trend={{
                      label: `${rajasthanDerived.suggestedTransfers.length} smart transfers`,
                      tone:
                        (rajasthanDerived.currentUserEntry?.balance.net ?? 0) >= 0
                          ? "positive"
                          : "negative",
                    }}
                  />
                </div>
              ) : null}

              {/* Direct workspace jumps */}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/trip/${rajasthan.trip.id}/route`}>
                    <MapPin className="h-4 w-4" />
                    Route &amp; Map
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/trip/${rajasthan.trip.id}/expenses`}>
                    <Receipt className="h-4 w-4" />
                    Expenses ({rajasthan.expenses.length})
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/trip/${rajasthan.trip.id}/balances`}>
                    <Scale className="h-4 w-4" />
                    Balances
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/trip/${rajasthan.trip.id}/report`}>
                    <BarChart3 className="h-4 w-4" />
                    Report
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/trip/${rajasthan.trip.id}/movie`}>
                    <Film className="h-4 w-4 text-primary" />
                    Watch Trip Movie
                  </Link>
                </Button>
              </div>
            </section>

            {/* 2. Cycle Test Card (A -> B -> C -> A proving 0 transactions) */}
            {cycleQuery.data ? (
              <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <GitBranch className="h-5 w-5 text-positive" />
                      <h2 className="text-lg font-extrabold tracking-tight text-ink">
                        {cycleQuery.data.trip.name}
                      </h2>
                      <Badge variant="positive">A → B → C → A = 0 transfers</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Aman paid ₹1,000 for Bhavna, Bhavna paid ₹1,000 for Charan, and Charan paid
                      ₹1,000 for Aman. Naive pairwise debt shows 3 transfers;{" "}
                      <code>engine.simplifyDebts</code> proves{" "}
                      <strong>{cycleProof?.transferCount ?? 0} transactions</strong> needed.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-positive" />
                      {cycleProof?.transferCount ?? 0} transfers
                    </Badge>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/trip/${cycleQuery.data.trip.id}/balances`}>
                        Inspect Cycle Test
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </section>
            ) : (
              <SkeletonCard variant="row" />
            )}

            <div className="flex items-center justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  void rajasthanQuery.refetch();
                  void cycleQuery.refetch();
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh demo data
              </Button>
            </div>
          </>
        )}
      </div>

      {rajasthan ? (
        <DemoGuide
          trip={rajasthan.trip}
          stops={rajasthan.stops}
          expenses={rajasthan.expenses}
          members={rajasthan.members}
          onlineCount={realtime.onlineMemberIds.size}
          connectionCount={realtime.connectionCount}
          resetting={seedState.resetting}
          onResetDemo={() => {
            clearDemoProgress(rajasthan.trip.id);
            void runSeed(true);
          }}
        />
      ) : null}
    </AppShell>
  );
}
