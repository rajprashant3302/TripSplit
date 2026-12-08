"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Calendar, MapPin, Users } from "lucide-react";
import { toast } from "sonner";

import { useIdentity } from "@/components/auth/identity-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarStack, ErrorState, SkeletonCard, ThemeToggle } from "@/components/ui-kit";
import { useJoinTripMutation, useTripPreviewQuery } from "@/lib/queries/trips";

export default function JoinTripPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = decodeURIComponent(params.code ?? "")
    .trim()
    .toUpperCase();

  const { displayName, avatarColor, saveIdentity } = useIdentity();
  const previewQuery = useTripPreviewQuery(code);
  const joinMutation = useJoinTripMutation();

  const [name, setName] = React.useState("");
  const [nameError, setNameError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (displayName && !name) {
      setName(displayName);
    }
  }, [displayName, name]);

  React.useEffect(() => {
    if (previewQuery.data?.is_already_member) {
      router.replace(`/trip/${previewQuery.data.id}`);
    }
  }, [previewQuery.data, router]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      const msg = "Please enter your name (at least 2 characters)";
      setNameError(msg);
      toast.error(msg);
      return;
    }
    setNameError(null);

    try {
      await saveIdentity(trimmed, avatarColor);
      const tripId = await joinMutation.mutateAsync({
        code,
        name: trimmed,
        color: avatarColor,
      });
      toast.success("Joined trip!");
      router.push(`/trip/${tripId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not join trip");
    }
  };

  const preview = previewQuery.data;

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-20 border-b border-border bg-surface-elevated/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" asChild>
              <Link href="/" aria-label="Back to home">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-base font-bold text-ink">Join Trip</h1>
              <p className="font-mono text-xs text-muted-foreground">{code || "INVITE"}</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-xl px-4 py-8 focus:outline-none"
      >
        {code.length !== 6 ? (
          <ErrorState
            title="Invalid invite code"
            message={`"${code || "empty"}" is not a valid 6-character TripSplit code. Double-check the link with your trip organizer.`}
            onRetry={() => router.push("/")}
            retryLabel="Back to home"
          />
        ) : previewQuery.isLoading ? (
          <div className="space-y-4">
            <SkeletonCard variant="card" />
            <SkeletonCard variant="row" />
          </div>
        ) : previewQuery.isError ? (
          <ErrorState
            title="Could not load trip invite"
            message={
              previewQuery.error instanceof Error
                ? previewQuery.error.message
                : "Something went wrong."
            }
            onRetry={() => void previewQuery.refetch()}
          />
        ) : !preview ? (
          <ErrorState
            title="Trip not found"
            message={`No trip matches code "${code}". Ask the organizer for a fresh invite link.`}
            onRetry={() => router.push("/")}
            retryLabel="Back to home"
          />
        ) : preview.is_already_member ? (
          <div className="space-y-4">
            <SkeletonCard variant="card" />
            <p className="text-center text-sm text-muted-foreground">
              You are already in this trip — redirecting...
            </p>
          </div>
        ) : (
          <div className="space-y-5 rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge variant={preview.status === "open" ? "positive" : "secondary"}>
                  {preview.status === "open" ? "Open trip" : "Closed"}
                </Badge>
                <h2 className="mt-2 text-2xl font-extrabold text-ink">{preview.name}</h2>
                {preview.origin || preview.destination ? (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4 text-primary" />
                    {preview.origin || "Start"} → {preview.destination || "End"}
                  </p>
                ) : null}
              </div>
              <span className="rounded-card bg-primary/10 px-3 py-1.5 font-mono text-sm font-bold text-primary">
                {preview.join_code}
              </span>
            </div>

            {preview.start_date || preview.end_date ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <Calendar className="h-4 w-4 text-primary" />
                <span>
                  {preview.start_date
                    ? format(new Date(`${preview.start_date}T00:00:00`), "dd MMM yyyy")
                    : "TBD"}
                  {" – "}
                  {preview.end_date
                    ? format(new Date(`${preview.end_date}T00:00:00`), "dd MMM yyyy")
                    : "TBD"}
                </span>
              </div>
            ) : null}

            <div className="flex items-center justify-between rounded-card border border-border bg-surface p-3.5">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-semibold text-ink">
                  {preview.members.length} {preview.members.length === 1 ? "traveler" : "travelers"}
                </span>
              </div>
              <AvatarStack
                members={preview.members.map((m) => ({
                  id: m.id,
                  name: m.name,
                  color: m.color,
                }))}
                max={5}
                size="sm"
              />
            </div>

            {preview.status === "closed" ? (
              <ErrorState
                title="This trip is closed"
                message="The trip organizer has closed this trip for settlements, so new members cannot join."
              />
            ) : (
              <form onSubmit={handleJoin} className="space-y-4 pt-1">
                <div className="space-y-2">
                  <Label htmlFor="join-member-name">What should we call you?</Label>
                  <Input
                    id="join-member-name"
                    placeholder="e.g. Neha"
                    value={name}
                    aria-invalid={Boolean(nameError)}
                    aria-describedby={nameError ? "join-name-error" : undefined}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (nameError) setNameError(null);
                    }}
                    required
                  />
                  {nameError ? (
                    <p
                      id="join-name-error"
                      role="alert"
                      className="text-xs font-medium text-negative"
                    >
                      {nameError}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  className="w-full shadow-float"
                  size="lg"
                  disabled={joinMutation.isPending}
                >
                  {joinMutation.isPending ? "Joining trip..." : "Join trip"}
                </Button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
