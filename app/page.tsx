"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Calculator,
  Calendar,
  Film,
  GitBranch,
  KeyRound,
  Map as MapIcon,
  MapPin,
  Plus,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { useIdentity } from "@/components/auth/identity-provider";
import { AnimatedRouteHero } from "@/components/landing/animated-route-hero";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNavbar } from "@/components/landing/landing-navbar";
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
import { AvatarStack, EmptyState, ErrorState, SkeletonCard } from "@/components/ui-kit";
import { LANDING_CONTENT, type LandingFeatureItem } from "@/content/landing";
import { useMyTripsQuery } from "@/lib/queries/trips";
import { cn } from "@/lib/utils";

const FEATURE_ICON_MAP: Record<
  LandingFeatureItem["icon"],
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  map: MapIcon,
  calculator: Calculator,
  calendar: Calendar,
  gitBranch: GitBranch,
  qrCode: QrCode,
  film: Film,
};

const TONE_CLASSES: Record<"primary" | "accent" | "positive", string> = {
  primary: "bg-primary/12 text-primary border-primary/20",
  accent: "bg-accent/12 text-accent border-accent/20",
  positive: "bg-positive/12 text-positive border-positive/20",
};

function Reveal({
  children,
  index = 0,
  className,
}: {
  children: React.ReactNode;
  index?: number;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.42,
        delay: prefersReducedMotion ? 0 : index * 0.06,
        ease: "easeOut",
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { userId, ready } = useIdentity();
  const myTripsQuery = useMyTripsQuery(userId);
  const prefersReducedMotion = useReducedMotion();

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
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-surface text-ink">
        <LandingNavbar onOpenJoinDialog={() => setJoinOpen(true)} />

        <main>
          {/* 1. Hero Section: Mesh gradient + subtle dotted-map pattern */}
          <section className="relative overflow-hidden py-16 lg:py-28">
            {/* Soft indigo-to-violet mesh gradient with coral accent glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
            >
              <div className="from-primary/18 via-violet-500/14 to-accent/18 absolute -top-40 left-1/2 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-tr blur-3xl dark:from-primary/25 dark:via-violet-600/20 dark:to-accent/15" />
              <div className="bg-accent/12 absolute -bottom-24 right-[-10%] h-[360px] w-[420px] rounded-full blur-3xl dark:bg-accent/10" />

              {/* Faint dotted-map SVG grid texture */}
              <svg
                className="h-full w-full text-primary/[0.08] dark:text-white/[0.05]"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <pattern
                    id="landing-dotted-map"
                    width="28"
                    height="28"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="2" cy="2" r="1.35" fill="currentColor" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#landing-dotted-map)" />
              </svg>
            </div>

            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
                {/* Left Column Copy */}
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: "easeOut" }}
                  className="space-y-6 lg:col-span-6"
                >
                  <div className="inline-flex items-center gap-2 rounded-pill border border-primary/20 bg-surface-elevated/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-sm backdrop-blur-md dark:border-white/10">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                    <span>{LANDING_CONTENT.hero.eyebrow}</span>
                  </div>

                  <h1 className="text-[36px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[42px] lg:text-[62px] xl:text-[68px]">
                    {LANDING_CONTENT.hero.headlineBefore}
                    <span className="bg-gradient-to-r from-primary via-violet-500 to-accent bg-clip-text text-transparent">
                      {LANDING_CONTENT.hero.headlineHighlight}
                    </span>
                    {LANDING_CONTENT.hero.headlineAfter}
                  </h1>

                  <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                    {LANDING_CONTENT.hero.subheadline}
                  </p>

                  {/* Primary + Secondary CTAs + Text link */}
                  <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                    <Button
                      size="lg"
                      asChild
                      className="w-full rounded-[14px] px-6 shadow-float transition-transform duration-200 hover:-translate-y-0.5 sm:w-auto"
                    >
                      <Link href={LANDING_CONTENT.hero.primaryCta.href}>
                        <Plus className="h-5 w-5" strokeWidth={1.75} />
                        {LANDING_CONTENT.hero.primaryCta.label}
                      </Link>
                    </Button>

                    <Button
                      size="lg"
                      variant="outline"
                      asChild
                      className="w-full rounded-[14px] border-border/80 bg-surface-elevated/80 px-6 backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 dark:border-white/15 sm:w-auto"
                    >
                      <Link href={LANDING_CONTENT.hero.secondaryCta.href}>
                        {LANDING_CONTENT.hero.secondaryCta.label}
                        <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                      </Link>
                    </Button>

                    <button
                      type="button"
                      onClick={() => setJoinOpen(true)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-2 text-sm font-semibold text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline sm:justify-start"
                    >
                      <KeyRound className="h-4 w-4" strokeWidth={1.75} />
                      {LANDING_CONTENT.hero.joinLink.label}
                    </button>
                  </div>

                  {/* Trust Line */}
                  <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                    {LANDING_CONTENT.hero.trustLine}
                  </p>
                </motion.div>

                {/* Right Column Product Preview */}
                <div className="lg:col-span-6">
                  <AnimatedRouteHero />
                </div>
              </div>
            </div>
          </section>

          {/* 2. Engine Guarantees & Worked Proof */}
          <section className="border-y border-border/60 bg-surface-elevated/50 py-16 dark:border-white/10 dark:bg-surface-elevated/25 lg:py-24">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <Reveal className="max-w-2xl space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  {LANDING_CONTENT.proofSection.eyebrow}
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl lg:text-4xl">
                  {LANDING_CONTENT.proofSection.title}
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {LANDING_CONTENT.proofSection.subtitle}
                </p>
              </Reveal>

              <div className="mt-10 grid gap-5 sm:grid-cols-3">
                {LANDING_CONTENT.proofSection.items.map((item, idx) => (
                  <Reveal key={item.id} index={idx}>
                    <div className="flex h-full flex-col justify-between rounded-[20px] border border-border/70 bg-surface-elevated p-6 shadow-[0_1px_3px_rgba(11,16,32,0.04),0_12px_32px_-8px_rgba(79,70,229,0.08)] transition-all duration-200 hover:-translate-y-1 hover:shadow-md dark:border-white/10">
                      <div className="space-y-3">
                        <span
                          className={cn(
                            "inline-flex rounded-pill border px-2.5 py-1 text-[11px] font-bold",
                            TONE_CLASSES[item.tone]
                          )}
                        >
                          {item.label}
                        </span>
                        <h3 className="text-base font-bold text-ink">{item.headline}</h3>
                        <p className="font-mono text-sm font-semibold text-ink">
                          {item.amountLabel}
                        </p>
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                        {item.explanation}
                      </p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* 3. Your Trips Workspace */}
          <section className="py-16 lg:py-24">
            <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                    {LANDING_CONTENT.tripsSection.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {LANDING_CONTENT.tripsSection.subtitle}
                  </p>
                </div>
                <Button variant="outline" size="sm" asChild className="rounded-[12px]">
                  <Link href="/new">
                    <Plus className="h-4 w-4" strokeWidth={1.75} />
                    {LANDING_CONTENT.tripsSection.newButton}
                  </Link>
                </Button>
              </div>

              {!ready || (userId && myTripsQuery.isLoading) ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
                <div className="rounded-[20px] border border-border/70 bg-surface-elevated/80 p-2 shadow-soft dark:border-white/10">
                  <EmptyState
                    icon={<MapPin className="h-6 w-6" strokeWidth={1.75} />}
                    title={LANDING_CONTENT.tripsSection.emptyTitle}
                    description={LANDING_CONTENT.tripsSection.emptyDescription}
                    action={
                      <div className="flex flex-wrap justify-center gap-2.5">
                        <Button asChild>
                          <Link href="/new">
                            <Plus className="h-4 w-4" strokeWidth={1.75} />
                            {LANDING_CONTENT.hero.primaryCta.label}
                          </Link>
                        </Button>
                        <Button variant="outline" asChild>
                          <Link href="/demo">{LANDING_CONTENT.hero.secondaryCta.label}</Link>
                        </Button>
                        <Button variant="ghost" onClick={() => setJoinOpen(true)}>
                          {LANDING_CONTENT.hero.joinLink.label}
                        </Button>
                      </div>
                    }
                  />
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {myTripsQuery.data.map(({ trip, membership, members }, idx) => (
                    <Reveal key={trip.id} index={idx}>
                      <Link
                        href={`/trip/${trip.id}`}
                        className="group flex h-full flex-col justify-between rounded-[20px] border border-border/70 bg-surface-elevated p-5 shadow-[0_1px_3px_rgba(11,16,32,0.04),0_12px_32px_-8px_rgba(79,70,229,0.08)] transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-md dark:border-white/10"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-base font-bold text-ink transition-colors group-hover:text-primary">
                              {trip.name}
                            </h3>
                            <Badge variant={trip.status === "open" ? "positive" : "secondary"}>
                              {trip.status}
                            </Badge>
                          </div>

                          {trip.origin || trip.destination ? (
                            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
                              {trip.origin || "Start"} → {trip.destination || "End"}
                            </p>
                          ) : null}

                          {trip.start_date ? (
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                              {format(new Date(`${trip.start_date}T00:00:00`), "dd MMM yyyy")}
                              {trip.end_date
                                ? ` – ${format(new Date(`${trip.end_date}T00:00:00`), "dd MMM")}`
                                : ""}
                            </p>
                          ) : null}
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-3.5 dark:border-white/10">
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
                    </Reveal>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 4. Features Grid */}
          <section
            id="features"
            className="scroll-mt-16 border-t border-border/60 bg-surface-elevated/40 py-16 dark:border-white/10 dark:bg-surface-elevated/20 lg:py-28"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <Reveal className="max-w-2xl space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  {LANDING_CONTENT.featuresSection.eyebrow}
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl lg:text-4xl">
                  {LANDING_CONTENT.featuresSection.title}
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {LANDING_CONTENT.featuresSection.subtitle}
                </p>
              </Reveal>

              <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {LANDING_CONTENT.featuresSection.items.map((feature, idx) => {
                  const Icon = FEATURE_ICON_MAP[feature.icon];
                  return (
                    <Reveal key={feature.id} index={idx}>
                      <div className="flex h-full flex-col justify-between rounded-[20px] border border-border/70 bg-surface-elevated p-6 shadow-[0_1px_3px_rgba(11,16,32,0.04),0_12px_32px_-8px_rgba(79,70,229,0.07)] transition-all duration-200 hover:-translate-y-1 hover:shadow-md dark:border-white/10">
                        <div>
                          <div
                            className={cn(
                              "inline-flex h-11 w-11 items-center justify-center rounded-[14px] border",
                              TONE_CLASSES[feature.tone]
                            )}
                          >
                            <Icon className="h-5 w-5" strokeWidth={1.75} />
                          </div>
                          <h3 className="mt-4 text-lg font-bold tracking-tight text-ink">
                            {feature.title}
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            {feature.description}
                          </p>
                        </div>
                        <p className="mt-5 border-t border-border/60 pt-3 font-mono text-[11px] font-medium text-muted-foreground dark:border-white/10">
                          {feature.detail}
                        </p>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 5. How It Works */}
          <section id="how-it-works" className="scroll-mt-16 py-16 lg:py-28">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <Reveal className="max-w-xl space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  {LANDING_CONTENT.howItWorks.eyebrow}
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl lg:text-4xl">
                  {LANDING_CONTENT.howItWorks.title}
                </h2>
              </Reveal>

              <div className="mt-12 grid gap-6 md:grid-cols-3">
                {LANDING_CONTENT.howItWorks.steps.map((step, idx) => (
                  <Reveal key={step.number} index={idx}>
                    <div className="h-full rounded-[20px] border border-border/70 bg-surface-elevated p-6 shadow-[0_1px_3px_rgba(11,16,32,0.04),0_12px_32px_-8px_rgba(79,70,229,0.07)] transition-all duration-200 hover:-translate-y-1 dark:border-white/10">
                      <span className="inline-flex rounded-[10px] bg-primary/10 px-2.5 py-1 font-mono text-xs font-bold text-primary">
                        {step.number}
                      </span>
                      <h3 className="mt-4 text-lg font-bold tracking-tight text-ink">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* 6. Bottom Conversion Card */}
          <section className="py-16 lg:py-24">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <Reveal>
                <div className="relative overflow-hidden rounded-[20px] border border-primary/20 bg-gradient-to-br from-primary/10 via-surface-elevated to-accent/10 p-8 shadow-soft dark:border-white/10 dark:from-primary/20 dark:via-surface-elevated dark:to-accent/15 sm:p-12">
                  <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
                    <div className="max-w-xl space-y-3">
                      <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                        {LANDING_CONTENT.bottomCta.headline}
                      </h2>
                      <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                        {LANDING_CONTENT.bottomCta.description}
                      </p>
                    </div>
                    <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                      <Button
                        size="lg"
                        asChild
                        className="rounded-[14px] shadow-float transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <Link href={LANDING_CONTENT.bottomCta.primaryCta.href}>
                          <Plus className="h-5 w-5" strokeWidth={1.75} />
                          {LANDING_CONTENT.bottomCta.primaryCta.label}
                        </Link>
                      </Button>
                      <Button
                        size="lg"
                        variant="outline"
                        asChild
                        className="rounded-[14px] bg-surface-elevated/90 transition-transform duration-200 hover:-translate-y-0.5 dark:border-white/15"
                      >
                        <Link href={LANDING_CONTENT.bottomCta.secondaryCta.href}>
                          {LANDING_CONTENT.bottomCta.secondaryCta.label}
                          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </Reveal>
            </div>
          </section>
        </main>

        <LandingFooter />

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
    </MotionConfig>
  );
}
