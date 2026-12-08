"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { ArrowRight, KeyRound, Plus, ShieldCheck, Sparkles, X } from "lucide-react";
import { toast } from "sonner";

import { useIdentity } from "@/components/auth/identity-provider";
import { AnimatedRouteHero } from "@/components/landing/animated-route-hero";
import { LandingNavbar } from "@/components/landing/landing-navbar";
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
import { AvatarStack } from "@/components/ui-kit";
import { LANDING_CONTENT } from "@/content/landing";
import { useMyTripsQuery } from "@/lib/queries/trips";
import { serializeSafeJsonLd } from "@/lib/security";
import { cn } from "@/lib/utils";

const LandingBelowFold = dynamic(() => import("@/components/landing/landing-below-fold"), {
  loading: () => <div className="min-h-[600px]" aria-hidden="true" />,
});

const DEMO_TIP_KEY = "tripsplit_seen_demo_tip_v1";

const SOFTWARE_APP_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "TripSplit",
  applicationCategory: "TravelApplication",
  operatingSystem: "Any (Web, Android PWA, iOS PWA)",
  url: process.env.NEXT_PUBLIC_APP_URL || "https://tripsplit.vercel.app",
  description:
    "Collaborative multi-stop trip planner with a live India route map, date-aware expense splits in integer paise, and instant UPI settlements.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "INR",
  },
};

export default function LandingPage() {
  const router = useRouter();
  const { userId, ready } = useIdentity();
  const myTripsQuery = useMyTripsQuery(userId);

  const [joinOpen, setJoinOpen] = React.useState(false);
  const [inviteCode, setInviteCode] = React.useState("");
  const [showDemoTip, setShowDemoTip] = React.useState(false);
  const [hideStickyCta, setHideStickyCta] = React.useState(false);

  // First-visit tooltip check + final CTA intersection detection (for sticky mobile CTA bar)
  React.useEffect(() => {
    try {
      if (!window.localStorage.getItem(DEMO_TIP_KEY)) {
        setShowDemoTip(true);
      }
    } catch {
      // Ignore storage access errors
    }

    let observer: IntersectionObserver | null = null;
    const attach = () => {
      const target = document.getElementById("final-cta");
      if (!target || observer) return;
      observer = new IntersectionObserver(
        (entries) => {
          setHideStickyCta(entries.some((entry) => entry.isIntersecting));
        },
        { threshold: 0.08 }
      );
      observer.observe(target);
    };

    attach();
    const timer = window.setInterval(attach, 400);
    return () => {
      window.clearInterval(timer);
      observer?.disconnect();
    };
  }, []);

  const dismissDemoTip = React.useCallback(() => {
    setShowDemoTip(false);
    try {
      window.localStorage.setItem(DEMO_TIP_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Load DiceBear 'adventurer' portraits asynchronously after initial LCP paint (cuts ~110 kB First Load JS)
  const [heroCrewAvatars, setHeroCrewAvatars] = React.useState<
    Array<{ id: string; name: string; color: string; isOnline: boolean; avatarUrl?: string }>
  >(() => LANDING_CONTENT.hero.crewMembers.map((m) => ({ ...m })));

  React.useEffect(() => {
    let cancelled = false;
    void Promise.all([import("@dicebear/core"), import("@dicebear/collection")]).then(
      ([{ createAvatar }, { adventurer }]) => {
        if (cancelled) return;
        setHeroCrewAvatars(
          LANDING_CONTENT.hero.crewMembers.map((member) => {
            const bgHex = member.color.replace(/^#/, "");
            const uri = createAvatar(adventurer, {
              seed: member.name,
              backgroundColor: [bgHex],
              radius: 50,
            }).toDataUri();
            return { ...member, avatarUrl: uri };
          })
        );
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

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
      <div className="min-h-screen overflow-x-clip bg-surface text-ink">
        {/* Structured Data for Search & Sharing */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeSafeJsonLd(SOFTWARE_APP_JSON_LD) }}
        />

        <LandingNavbar onOpenJoinDialog={() => setJoinOpen(true)} />

        <main id="main-content" tabIndex={-1} className="pb-20 focus:outline-none md:pb-0">
          {/* Above-the-Fold Hero: Mesh gradient + dotted-map pattern + subtle SVG grain */}
          <section
            aria-labelledby="hero-heading"
            className="relative overflow-hidden py-14 sm:py-16 lg:py-24"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
            >
              {/* Soft indigo-to-violet mesh gradient + coral highlight */}
              <div className="via-violet-500/16 to-accent/18 dark:from-primary/28 absolute -top-40 left-1/2 h-[540px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-primary/20 blur-3xl dark:via-violet-600/20 dark:to-accent/15" />
              <div className="bg-accent/14 absolute -bottom-24 right-[-10%] h-[360px] w-[440px] rounded-full blur-3xl dark:bg-accent/10" />

              {/* Dotted-map texture + subtle SVG grain */}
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
                  <filter id="landing-grain">
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.85"
                      numOctaves="3"
                      stitchTiles="stitch"
                    />
                  </filter>
                </defs>
                <rect width="100%" height="100%" fill="url(#landing-dotted-map)" />
                <rect
                  width="100%"
                  height="100%"
                  filter="url(#landing-grain)"
                  opacity="0.03"
                  className="dark:opacity-[0.04]"
                />
              </svg>
            </div>

            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
                {/* Left Column: Instant first-frame paint for optimal LCP & zero CLS */}
                <div className="space-y-6 lg:col-span-6">
                  <div className="inline-flex max-w-full items-center gap-2 rounded-pill border border-primary/20 bg-surface-elevated/85 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-sm backdrop-blur-md dark:border-white/10">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{LANDING_CONTENT.hero.eyebrow}</span>
                  </div>

                  <h1
                    id="hero-heading"
                    className="text-[36px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[42px] lg:text-[62px] xl:text-[68px]"
                  >
                    {LANDING_CONTENT.hero.headlineBefore}
                    <span className="bg-gradient-to-r from-primary via-violet-500 to-accent bg-clip-text text-transparent">
                      {LANDING_CONTENT.hero.headlineHighlight}
                    </span>
                    {LANDING_CONTENT.hero.headlineAfter}
                  </h1>

                  <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                    {LANDING_CONTENT.hero.subheadline}
                  </p>

                  {/* Primary & Secondary CTAs + First-Visit Tooltip + Text Link */}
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

                    <div className="relative w-full sm:w-auto">
                      <Button
                        size="lg"
                        variant="outline"
                        asChild
                        onClick={dismissDemoTip}
                        className="w-full rounded-[14px] border-border/80 bg-surface-elevated/85 px-6 backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 dark:border-white/15 sm:w-auto"
                      >
                        <Link href={LANDING_CONTENT.hero.secondaryCta.href}>
                          {LANDING_CONTENT.hero.secondaryCta.label}
                          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                        </Link>
                      </Button>

                      {/* First-visit subtle tooltip pointing to "Try the live demo" */}
                      {showDemoTip ? (
                        <div
                          role="status"
                          className="absolute -bottom-11 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-pill border border-primary/25 bg-ink px-3 py-1 text-[11px] font-semibold text-surface shadow-soft dark:bg-surface-elevated dark:text-ink sm:inline-flex"
                        >
                          <Sparkles className="h-3 w-3 shrink-0 text-accent" strokeWidth={1.75} />
                          <span>{LANDING_CONTENT.hero.firstVisitTip}</span>
                          <button
                            type="button"
                            onClick={dismissDemoTip}
                            aria-label="Dismiss demo tip"
                            className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-pill hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <X className="h-3 w-3" strokeWidth={2} />
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => setJoinOpen(true)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-card px-2 text-sm font-semibold text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:justify-start"
                    >
                      <KeyRound className="h-4 w-4" strokeWidth={1.75} />
                      {LANDING_CONTENT.hero.joinLink.label}
                    </button>
                  </div>

                  {/* Trust line */}
                  <p className="pt-1 text-xs font-medium text-muted-foreground sm:pt-3 sm:text-sm">
                    {LANDING_CONTENT.hero.trustLine}
                  </p>

                  {/* Small AvatarStack of 4 DiceBear Avatars (Aman, Riya, Karan, Neha) + Caption */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <AvatarStack members={heroCrewAvatars} max={4} size="md" />
                    <span className="text-xs font-semibold text-muted-foreground sm:text-sm">
                      {LANDING_CONTENT.hero.crewCaption}
                    </span>
                  </div>
                </div>

                {/* Right Column (stacked below on mobile): Realistic Phone Mockup + Orbiting Cards */}
                <div className="lg:col-span-6">
                  <AnimatedRouteHero />
                </div>
              </div>
            </div>
          </section>

          {/* Lazy-loaded Below-the-Fold Sections */}
          <LandingBelowFold
            ready={ready}
            userId={userId}
            trips={myTripsQuery.data}
            isLoading={myTripsQuery.isLoading}
            isError={myTripsQuery.isError}
            errorMessage={
              myTripsQuery.error instanceof Error
                ? myTripsQuery.error.message
                : "Unable to fetch memberships."
            }
            onRetryTrips={() => void myTripsQuery.refetch()}
            onOpenJoinDialog={() => setJoinOpen(true)}
          />
        </main>

        {/* Sticky Mobile Bottom CTA Bar ("Try the live demo", hides near final CTA) */}
        <div
          className={cn(
            "fixed inset-x-4 bottom-3 z-30 transition-all duration-200 md:hidden",
            hideStickyCta
              ? "pointer-events-none translate-y-4 opacity-0"
              : "translate-y-0 opacity-100"
          )}
        >
          <Button
            size="lg"
            asChild
            className="min-h-[48px] w-full rounded-[16px] border border-primary/20 shadow-float backdrop-blur-md"
          >
            <Link href={LANDING_CONTENT.hero.secondaryCta.href}>
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
              {LANDING_CONTENT.hero.secondaryCta.label}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </Button>
        </div>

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
