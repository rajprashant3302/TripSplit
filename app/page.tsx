"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowRight,
  Calendar,
  KeyRound,
  MapPin,
  Palette,
  Plus,
  ShieldCheck,
  Sparkles,
  Split,
} from "lucide-react";
import { toast } from "sonner";

import { AuthStatusButton } from "@/components/auth/auth-status-button";
import { useIdentity } from "@/components/auth/identity-provider";
import { AnimatedRouteHero } from "@/components/landing/animated-route-hero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AvatarStack,
  EmptyState,
  ErrorState,
  SkeletonCard,
  ThemeToggle,
} from "@/components/ui-kit";
import { useMyTripsQuery } from "@/lib/queries/trips";

const SAMPLE_MEMBERS = [
  { id: "1", name: "Aarav Mehta", color: "#4F46E5", isOnline: true },
  { id: "2", name: "Diya Nair", color: "#FF6B4A", isOnline: true },
  { id: "3", name: "Kabir Rao", color: "#10B981", isOnline: true },
  { id: "4", name: "Meera Shah", color: "#F59E0B" },
];

export default function LandingPage() {
  const router = useRouter();
  const { userId, displayName, ready, openNamePrompt } = useIdentity();
  const myTripsQuery = useMyTripsQuery(userId);

  const [joinOpen, setJoinOpen] = React.useState(false);
  const [inviteCode, setInviteCode] = React.useState("");

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inviteCode.trim().toUpperCase();
    if (clean.length !== 6) {
      toast.error("Enter a 6-character invite code (e.g. GOA428)");
      return;
    }
    setJoinOpen(false);
    setInviteCode("");
    router.push(`/join/${clean}`);
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface-elevated/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-primary text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink">TripSplit</span>
          </Link>

          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild className="hidden sm:inline-flex">
              <Link href="/design">
                <Palette className="h-4 w-4" />
                Styleguide
              </Link>
            </Button>
            <Button variant="outline" asChild className="hidden sm:inline-flex">
              <Link href="/demo">Live demo</Link>
            </Button>
            <AuthStatusButton />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-pill border border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-primary">
                Multi-stop routes + paise-exact splits
              </span>
              {displayName ? (
                <button
                  type="button"
                  onClick={openNamePrompt}
                  className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-ink"
                >
                  Hi, {displayName}
                </button>
              ) : null}
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Plan together.{" "}
              <span className="bg-gradient-to-r from-primary via-accent to-positive bg-clip-text text-transparent">
                Split fairly.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Build your multi-stop route on a live map, log shared expenses in seconds, and settle
              up with the minimum number of transfers — exact to the last paisa.
            </p>

            {/* Primary CTA Buttons (44px+ touch targets, mobile-first stack) */}
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button size="lg" asChild className="w-full shadow-float sm:w-auto">
                <Link href="/new">
                  <Plus className="h-5 w-5" />
                  Create a trip
                </Link>
              </Button>

              <Button
                size="lg"
                variant="outline"
                onClick={() => setJoinOpen(true)}
                className="w-full sm:w-auto"
              >
                <KeyRound className="h-4 w-4" />
                Join with code
              </Button>

              <Button size="lg" variant="secondary" asChild className="w-full sm:w-auto">
                <Link href="/demo">
                  Try the live demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            {/* Social Proof / Guarantees */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <AvatarStack members={SAMPLE_MEMBERS} size="sm" />
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-ink">Zero-signup crew rooms</span> · Works on
                390px mobile &amp; desktop
              </div>
            </div>
          </div>

          {/* Animated SVG Route Card */}
          <div className="lg:col-span-6">
            <AnimatedRouteHero />
          </div>
        </div>

        {/* Your Trips (via Supabase memberships + TanStack Query) */}
        <section className="mt-12 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-extrabold text-ink">Your Trips</h2>
              <p className="text-xs text-muted-foreground">
                Trips you created or joined on this device or account.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/new">
                <Plus className="h-4 w-4" />
                New trip
              </Link>
            </Button>
          </div>

          {!ready || (userId && myTripsQuery.isLoading) ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <SkeletonCard variant="card" />
              <SkeletonCard variant="card" />
            </div>
          ) : myTripsQuery.isError ? (
            <ErrorState
              title="Could not load your trips"
              message={
                myTripsQuery.error instanceof Error
                  ? myTripsQuery.error.message
                  : "Unable to fetch memberships."
              }
              onRetry={() => void myTripsQuery.refetch()}
            />
          ) : !myTripsQuery.data || myTripsQuery.data.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" />}
              title="No trips yet"
              description="Start a new trip in 3 quick steps or join a friend's room with their 6-character code."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button asChild>
                    <Link href="/new">
                      <Plus className="h-4 w-4" />
                      Create a trip
                    </Link>
                  </Button>
                  <Button variant="outline" onClick={() => setJoinOpen(true)}>
                    Join with code
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {myTripsQuery.data.map(({ trip, membership, members }) => (
                <Link
                  key={trip.id}
                  href={`/trip/${trip.id}`}
                  className="group flex flex-col justify-between rounded-card border border-border bg-surface-elevated p-5 shadow-soft transition-all hover:border-primary/40 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-ink group-hover:text-primary">
                        {trip.name}
                      </h3>
                      <Badge variant={trip.status === "open" ? "positive" : "secondary"}>
                        {trip.status}
                      </Badge>
                    </div>

                    {trip.origin || trip.destination ? (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 text-primary" />
                        {trip.origin || "Start"} → {trip.destination || "End"}
                      </p>
                    ) : null}

                    {trip.start_date ? (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        {format(new Date(`${trip.start_date}T00:00:00`), "dd MMM yyyy")}
                        {trip.end_date
                          ? ` – ${format(new Date(`${trip.end_date}T00:00:00`), "dd MMM")}`
                          : ""}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <AvatarStack
                      members={members.map((m) => ({
                        id: m.id,
                        name: m.name,
                        color: m.color,
                      }))}
                      max={4}
                      size="sm"
                    />
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {trip.join_code}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] capitalize">
                        {membership.role}
                      </Badge>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* 3 Core Pillars */}
        <section className="mt-14 grid gap-4 sm:grid-cols-3">
          <div className="rounded-card border border-border bg-surface-elevated p-5 shadow-soft">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-bold text-ink">Drag-and-drop multi-stop routes</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Reorder stops, track travel modes, and visualize every leg on OpenStreetMap.
            </p>
          </div>

          <div className="rounded-card border border-border bg-surface-elevated p-5 shadow-soft">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-accent/10 text-accent">
              <Split className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-bold text-ink">Deterministic paise-first math</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Equal, exact, percentage, or weight splits computed in integer paise with zero
              floating-point drift.
            </p>
          </div>

          <div className="rounded-card border border-border bg-surface-elevated p-5 shadow-soft">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-positive/10 text-positive">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-bold text-ink">Minimal settlement transfers</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Turn 20 messy group IOUs into 2 clean UPI-ready transfers when the trip closes.
            </p>
          </div>
        </section>

        <div className="mt-10 flex justify-center sm:hidden">
          <Button variant="ghost" asChild>
            <Link href="/design">
              <Palette className="h-4 w-4" />
              Explore /design styleguide
            </Link>
          </Button>
        </div>
      </main>

      {/* Join Code Dialog */}
      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Join with invite code</DialogTitle>
            <DialogDescription>
              Paste the 6-character code shared by your trip organizer.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-code">Trip code</Label>
              <Input
                id="invite-code"
                placeholder="e.g. GOA428"
                maxLength={6}
                className="font-mono uppercase"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setJoinOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Continue</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
