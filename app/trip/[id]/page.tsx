"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import {
  Activity,
  ArrowRight,
  Calendar,
  Clock,
  Film,
  MapPin,
  Receipt,
  Scale,
  Users,
} from "lucide-react";

import { CloseTripSheet } from "@/components/trips/close-trip-sheet";
import { ShareTripCard } from "@/components/trips/share-trip-card";
import { useTripWorkspace } from "@/components/trips/trip-shell";
import { Button } from "@/components/ui/button";
import {
  AnimatedMoney,
  AvatarStack,
  EmptyState,
  ErrorState,
  formatPaiseToINR,
  SkeletonCard,
  StatCard,
} from "@/components/ui-kit";
import {
  useTripActivityQuery,
  useTripDetailQuery,
  type ActivityLogRow,
  type MemberRow,
} from "@/lib/queries/trips";
import { useTripDerivedBalances } from "@/lib/queries/use-trip-balances";

function formatActivityLine(item: ActivityLogRow, memberByUserId: Map<string, MemberRow>): string {
  const actor = item.actor_user_id ? memberByUserId.get(item.actor_user_id)?.name : undefined;
  const meta = (item.metadata ?? {}) as { amount_minor?: number };

  if (item.entity_type === "expenses") {
    const match = /^Expense "([^"]+)"/.exec(item.summary);
    const expTitle = match?.[1] ?? "expense";
    const verb =
      item.action === "insert"
        ? "added"
        : item.action === "deleted" || item.action === "delete"
          ? "deleted"
          : "updated";
    const amt =
      typeof meta.amount_minor === "number" ? ` ${formatPaiseToINR(meta.amount_minor)}` : "";
    return `${actor ?? "Someone"} ${verb} ${expTitle}${amt}`;
  }

  if (item.entity_type === "stops") {
    const match = /^Stop "([^"]+)"/.exec(item.summary);
    const stopName = match?.[1] ?? "stop";
    const verb =
      item.action === "insert"
        ? "added stop"
        : item.action === "delete"
          ? "removed stop"
          : "updated stop";
    return `${actor ?? "Someone"} ${verb} ${stopName}`;
  }

  if (item.entity_type === "members" && item.action === "joined") {
    return item.summary.replace(" the trip", "");
  }

  return actor ? `${actor}: ${item.summary}` : item.summary;
}

export default function TripOverviewPage() {
  const params = useParams<{ id: string }>();
  const { onlineMemberIds } = useTripWorkspace();
  const tripQuery = useTripDetailQuery(params.id);
  const activityQuery = useTripActivityQuery(params.id);
  const derived = useTripDerivedBalances(tripQuery.data);

  const memberByUserId = React.useMemo(() => {
    const map = new Map<string, MemberRow>();
    for (const m of tripQuery.data?.members ?? []) {
      if (m.user_id) map.set(m.user_id, m);
    }
    return map;
  }, [tripQuery.data?.members]);

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard variant="card" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonCard variant="stat" />
          <SkeletonCard variant="stat" />
          <SkeletonCard variant="stat" />
          <SkeletonCard variant="stat" />
        </div>
        <SkeletonCard variant="card" />
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load trip overview"
        message={
          tripQuery.error instanceof Error
            ? tripQuery.error.message
            : "We couldn't fetch this trip right now. Check your connection and try again."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  const data = tripQuery.data;
  if (!data || !derived) return null;

  const { trip, members, stops } = data;
  const myNet = derived.currentUserEntry?.balance.net ?? 0;

  const balanceHeadline =
    myNet > 0 ? "You are owed" : myNet < 0 ? "You owe" : "You are all settled up";

  return (
    <div className="space-y-6">
      {/* Gradient Primary Balance Card */}
      <section className="relative overflow-hidden rounded-sheet bg-gradient-to-br from-primary to-primary-deep p-5 text-white shadow-float sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-pill bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
              Your Live Position
            </p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-xl font-bold sm:text-2xl">{balanceHeadline}</h2>
              {myNet !== 0 ? (
                <AnimatedMoney
                  paise={Math.abs(myNet)}
                  tone="neutral"
                  className="text-3xl font-extrabold text-white sm:text-4xl"
                />
              ) : (
                <AnimatedMoney
                  paise={0}
                  tone="neutral"
                  className="text-2xl font-extrabold text-white/95"
                />
              )}
            </div>
            <p className="mt-1 text-xs text-white/80">
              {derived.hasActualExpenses
                ? `${derived.suggestedTransfers.length} suggested ${
                    derived.suggestedTransfers.length === 1 ? "transfer" : "transfers"
                  } if everyone settled now`
                : "Log an expense to start tracking group balances"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              asChild
              variant="secondary"
              className="shrink-0 bg-white text-primary-deep hover:bg-white/90"
            >
              <Link href={`/trip/${trip.id}/balances`}>
                <Scale className="h-4 w-4" />
                View Balances
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="shrink-0 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <Link href={`/trip/${trip.id}/movie`}>
                <Film className="h-4 w-4" />
                Watch Trip Movie
              </Link>
            </Button>
            <CloseTripSheet
              trip={trip}
              members={members}
              stops={stops}
              expenses={data.expenses}
              isAdmin={data.isAdmin}
              triggerVariant="outline"
              triggerSize="default"
              className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            />
          </div>
        </div>
      </section>

      {/* 4 KPI Chips / StatCards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total spent"
          value={<AnimatedMoney paise={derived.totalSpentMinor} tone="neutral" />}
          subtitle={
            derived.plannedTotalMinor > 0 ? `+ planned costs` : `${data.expenses.length} expenses`
          }
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label="Per-person avg"
          value={<AnimatedMoney paise={derived.perPersonAverageMinor} tone="neutral" />}
          subtitle={`${derived.activeMemberCount} active`}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Days left"
          value={
            trip.status === "closed"
              ? "Closed"
              : derived.daysLeft !== null
                ? derived.daysLeft
                : "Flexible"
          }
          subtitle={
            trip.end_date
              ? `Ends ${format(new Date(`${trip.end_date}T00:00:00`), "dd MMM")}`
              : "No end date"
          }
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label="Stops"
          value={derived.stopsCount}
          subtitle={
            trip.origin && trip.destination ? `${trip.origin} → ${trip.destination}` : "Multi-stop"
          }
          icon={<MapPin className="h-4 w-4" />}
        />
      </div>

      {/* Crew (with live Presence green dots) & Route Snapshot */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Group Crew</h2>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/trip/${trip.id}/people`}>Manage people</Link>
            </Button>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <AvatarStack
              members={members.map((m) => ({
                id: m.id,
                name: m.name,
                color: m.color,
                isOnline: onlineMemberIds.has(m.id) || m.id === data.currentMember?.id,
              }))}
              max={6}
            />
            {trip.start_date ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                {format(new Date(`${trip.start_date}T00:00:00`), "dd MMM yyyy")}
                {trip.end_date
                  ? ` – ${format(new Date(`${trip.end_date}T00:00:00`), "dd MMM")}`
                  : ""}
              </span>
            ) : null}
          </div>
        </div>

        <div className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Route Snapshot</h2>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/trip/${trip.id}/route`}>Open route</Link>
            </Button>
          </div>
          {stops.length === 0 ? (
            <EmptyState
              title="No stops yet"
              description="Add stops in the Route tab."
              className="mt-3 py-6"
            />
          ) : (
            <ol className="mt-3 space-y-2">
              {stops.slice(0, 4).map((stop, idx) => (
                <li
                  key={stop.id}
                  className="flex items-center gap-2.5 rounded-card border border-border bg-surface px-3 py-2 text-sm"
                >
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-pill bg-primary/15 text-xs font-bold text-primary">
                    {idx + 1}
                  </span>
                  <span className="truncate font-semibold text-ink">{stop.name}</span>
                </li>
              ))}
              {stops.length > 4 ? (
                <li className="px-1 text-xs font-semibold text-muted-foreground">
                  +{stops.length - 4} more stops
                </li>
              ) : null}
            </ol>
          )}
        </div>
      </div>

      {/* Live Realtime Activity Feed */}
      <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold text-ink">Live Activity</h2>
          </div>
          <span className="text-[11px] font-semibold text-muted-foreground">Realtime</span>
        </div>

        {activityQuery.isLoading ? (
          <div className="mt-3 space-y-2">
            <SkeletonCard variant="row" />
            <SkeletonCard variant="row" />
          </div>
        ) : activityQuery.isError ? (
          <div className="mt-3">
            <ErrorState
              title="Activity feed paused"
              message="Couldn't load recent activity. Your expenses and route are unaffected."
              onRetry={() => void activityQuery.refetch()}
            />
          </div>
        ) : !activityQuery.data || activityQuery.data.length === 0 ? (
          <p className="mt-3 rounded-card border border-dashed border-border px-4 py-4 text-center text-xs text-muted-foreground">
            Activity updates will appear here in real time as your group adds stops and expenses.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {activityQuery.data.slice(0, 10).map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs sm:text-sm"
              >
                <span className="font-medium text-ink">
                  {formatActivityLine(item, memberByUserId)}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ShareTripCard
        tripId={trip.id}
        tripName={trip.name}
        joinCode={trip.join_code}
        showOpenTrip={false}
      />
    </div>
  );
}
