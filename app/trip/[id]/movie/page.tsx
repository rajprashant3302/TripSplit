"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, BarChart3, Film, Sparkles } from "lucide-react";

import { TripMovie } from "@/components/movie/TripMovie";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, SkeletonCard } from "@/components/ui-kit";
import { markDemoAction } from "@/lib/demo/guide";
import { simplifyDebtsOptimal } from "@/lib/engine";
import { useTripDetailQuery } from "@/lib/queries/trips";
import { useTripDerivedBalances } from "@/lib/queries/use-trip-balances";

export default function TripMoviePage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;
  const tripQuery = useTripDetailQuery(tripId);
  const derived = useTripDerivedBalances(tripQuery.data);

  const data = tripQuery.data;

  React.useEffect(() => {
    if (data?.trip.demo_key) {
      markDemoAction(tripId, "watchedMovie");
    }
  }, [data?.trip.demo_key, tripId]);

  const optimalSettlements = React.useMemo(() => {
    if (!derived) return [];
    if (data?.settlements && data.settlements.length > 0 && data.trip.status === "closed") {
      return data.settlements.map((s) => ({
        from: s.from_member_id,
        to: s.to_member_id,
        amountMinor: Number(s.amount_minor),
      }));
    }
    return simplifyDebtsOptimal(
      derived.ledger.map((entry) => ({
        memberId: entry.balance.memberId,
        net: entry.balance.net,
      }))
    );
  }, [derived, data?.settlements, data?.trip.status]);

  const movieTrip = React.useMemo(
    () =>
      data
        ? {
            id: data.trip.id,
            name: data.trip.name,
            origin: data.trip.origin,
            destination: data.trip.destination,
            startDate: data.trip.start_date,
            endDate: data.trip.end_date,
            timezone: data.trip.timezone,
            currency: data.trip.currency,
            createdAt: data.trip.created_at,
          }
        : null,
    [data]
  );

  const movieMembers = React.useMemo(
    () =>
      (data?.members ?? []).map((m) => ({
        id: m.id,
        name: m.name,
        color: m.color,
        joinedAt: m.joined_at,
        leftAt: m.left_at,
        role: m.role,
      })),
    [data?.members]
  );

  const movieStops = React.useMemo(
    () =>
      (data?.stops ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        position: Number(s.position),
        lat: s.lat,
        lng: s.lng,
        arriveAt: s.arrive_at,
        departAt: s.depart_at,
        stayMinutes: s.stay_minutes,
        mode_to_next: s.mode_to_next,
        notes: s.notes,
      })),
    [data?.stops]
  );

  const movieExpenses = React.useMemo(
    () =>
      (data?.expenses ?? []).map((e) => ({
        id: e.id,
        title: e.title,
        category: e.category,
        amountMinor: Number(e.amount_minor),
        paidBy: e.paid_by,
        spentAt: e.spent_at,
        participants: e.expense_shares.map((s) => s.member_id),
        kind: e.kind,
        splitType: e.split_type,
        hasForced: e.expense_shares.some((s) => s.forced),
      })),
    [data?.expenses]
  );

  const movieBalances = React.useMemo(
    () =>
      (derived?.ledger ?? []).map((entry) => ({
        memberId: entry.balance.memberId,
        paid: entry.balance.paid,
        owed: entry.balance.owed,
        net: entry.balance.net,
      })),
    [derived?.ledger]
  );

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard variant="card" className="aspect-video w-full" />
        <SkeletonCard variant="row" />
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load Trip Movie"
        message={
          tripQuery.error instanceof Error
            ? tripQuery.error.message
            : "We couldn't fetch this trip's timeline right now."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  if (!data || !derived) return null;

  const { trip, stops, expenses } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-ink">
            <Film className="h-5 w-5 text-primary" />
            Trip Movie
          </h2>
          <p className="text-xs text-muted-foreground">
            Animated India route map &amp; full-screen expense scenes for {trip.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/trip/${tripId}`}>
              <ArrowLeft className="h-4 w-4" />
              Overview
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/trip/${tripId}/report`}>
              <BarChart3 className="h-4 w-4" />
              Report
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/trip/${tripId}/wrapped`}>
              <Sparkles className="h-4 w-4 text-accent" />
              Wrapped
            </Link>
          </Button>
        </div>
      </div>

      {stops.length === 0 && expenses.length === 0 ? (
        <EmptyState
          icon={<Film className="h-6 w-6" />}
          title="Add stops or expenses to direct your movie"
          description="Once your route has stops or shared bills, TripSplit turns your trip into a playable map story."
          action={
            <Button asChild>
              <Link href={`/trip/${tripId}/route`}>Add first stop</Link>
            </Button>
          }
        />
      ) : movieTrip ? (
        <TripMovie
          trip={movieTrip}
          members={movieMembers}
          stops={movieStops}
          expenses={movieExpenses}
          settlements={optimalSettlements}
          totalSpentMinor={derived.totalSpentMinor}
          plannedTotalMinor={derived.plannedTotalMinor}
          memberBalances={movieBalances}
        />
      ) : null}
    </div>
  );
}
