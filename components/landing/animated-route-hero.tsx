"use client";

import * as React from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import {
  Car,
  ChevronRight,
  GitBranch,
  MapPin,
  ShieldCheck,
  UserPlus,
  Utensils,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { AnimatedMoney, CategoryChip, ModeChip, Money, TripSplitLogo } from "@/components/ui-kit";
import { LANDING_CONTENT } from "@/content/landing";

const BEHIND_ROUTE_PATH =
  "M 24 355 C 110 345, 95 140, 210 135 C 325 130, 345 315, 455 280 C 510 262, 525 110, 545 68";

/**
 * Realistic smartphone mockup rendering live TripSplit UI components (gradient balance card,
 * route chips, and Rajasthan expense list), orbited by parallax glass badges over a
 * self-drawing route line with a moving travel vehicle.
 */
export function AnimatedRouteHero() {
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [owedPaise, setOwedPaise] = React.useState(0);

  React.useEffect(() => {
    if (prefersReducedMotion) {
      setOwedPaise(LANDING_CONTENT.hero.phoneMockup.owedPaise);
      return;
    }
    const timer = window.setTimeout(() => {
      setOwedPaise(LANDING_CONTENT.hero.phoneMockup.owedPaise);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion]);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });

  const parallaxTop = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [14, -18]
  );
  const parallaxBottom = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [-8, 16]
  );

  const phoneData = LANDING_CONTENT.hero.phoneMockup;
  const orbit = LANDING_CONTENT.hero.orbitCards;

  return (
    <div
      ref={stageRef}
      className="relative mx-auto flex w-full max-w-[540px] flex-col items-center justify-center py-4 lg:min-h-[560px]"
    >
      {/* Self-drawing route arc + animated vehicle behind the phone */}
      <svg
        viewBox="0 0 560 440"
        className="pointer-events-none absolute inset-0 h-full w-full select-none overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="heroRouteGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#FF6B4A" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.85" />
          </linearGradient>
        </defs>

        {/* Faint dashed guide */}
        <path
          d={BEHIND_ROUTE_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="6 8"
          className="text-primary/15 dark:text-white/10"
        />

        {/* Animated self-drawing path */}
        <motion.path
          d={BEHIND_ROUTE_PATH}
          fill="none"
          stroke="url(#heroRouteGrad)"
          strokeWidth="4"
          strokeLinecap="round"
          initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.8, ease: "easeInOut" }}
        />

        {/* Moving compact cab icon gliding along path behind phone */}
        {!prefersReducedMotion ? (
          <g>
            <animateMotion
              dur="9s"
              repeatCount="indefinite"
              rotate="auto"
              path={BEHIND_ROUTE_PATH}
            />
            <rect
              x="-16"
              y="-10"
              width="32"
              height="20"
              rx="6"
              fill="#4F46E5"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <rect x="-8" y="-6" width="16" height="12" rx="3" fill="#E0E7FF" />
          </g>
        ) : null}
      </svg>

      {/* Realistic Phone Frame rendering actual app components (fixed min-dimensions prevent CLS) */}
      <div className="relative z-10 w-full max-w-[304px] rounded-[36px] border-[6px] border-[#0B1020] bg-surface shadow-[0_24px_60px_-14px_rgba(11,16,32,0.28)] dark:border-slate-700 sm:max-w-[318px]">
        {/* Subtle Phone Top Speaker / Island */}
        <div className="flex items-center justify-between px-5 pb-2 pt-3 text-[10px] font-semibold text-muted-foreground">
          <span className="font-mono">9:41</span>
          <span
            className="h-3.5 w-16 rounded-pill bg-[#0B1020] dark:bg-slate-800"
            aria-hidden="true"
          />
          <span className="font-mono">5G</span>
        </div>

        {/* Real App Screen Content */}
        <div className="space-y-3 px-3.5 pb-4 pt-1">
          {/* App Top Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <TripSplitLogo className="h-6 w-6 rounded-[7px]" />
              <span className="truncate text-xs font-extrabold text-ink">{phoneData.tripName}</span>
            </div>
            <Badge variant="positive" className="px-2 py-0.5 text-[10px] font-bold">
              {phoneData.statusLabel}
            </Badge>
          </div>

          {/* Gradient Balance Card */}
          <div className="rounded-[18px] bg-gradient-to-br from-primary via-indigo-600 to-violet-600 p-3.5 text-white shadow-soft">
            <p className="text-[11px] font-medium text-indigo-100">{phoneData.balanceTitle}</p>
            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <AnimatedMoney
                paise={owedPaise}
                tone="neutral"
                decimals="never"
                durationMs={700}
                className="text-2xl font-extrabold text-white"
              />
              <span className="rounded-pill bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                {phoneData.balanceSub}
              </span>
            </div>
          </div>

          {/* Route Chips Chain */}
          <div className="rounded-[14px] border border-border/80 bg-surface-elevated p-2.5 dark:border-white/10">
            <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <MapPin className="h-3 w-3 text-primary" strokeWidth={1.75} />
              <span>Route stops</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {phoneData.routeChips.map((stop, idx) => (
                <React.Fragment key={stop}>
                  <span className="rounded-pill bg-secondary px-2 py-0.5 text-[10px] font-bold text-ink">
                    {stop}
                  </span>
                  {idx < phoneData.routeChips.length - 1 ? (
                    <ChevronRight
                      className="h-3 w-3 shrink-0 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                  ) : null}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Recent Expenses List using real CategoryChip & Money */}
          <div className="space-y-1.5 rounded-[14px] border border-border/80 bg-surface-elevated p-2.5 dark:border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Recent expenses
            </p>
            <div className="divide-y divide-border/60 dark:divide-white/10">
              {phoneData.recentExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <CategoryChip
                        category={exp.category}
                        className="px-1.5 py-0 text-[9px] font-bold [&>svg]:h-2.5 [&>svg]:w-2.5"
                      />
                      <span className="truncate text-[11px] font-bold text-ink">{exp.title}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                      {exp.subtitle}
                    </p>
                  </div>
                  <Money
                    paise={exp.amountMinor}
                    tone="neutral"
                    decimals="never"
                    className="shrink-0 text-[11px] font-bold"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop / Tablet Orbiting Parallax Floating Glass Cards */}
      <div className="hidden lg:block">
        {/* 1. Top-Left: Neha joined on Day 4 (Green) */}
        <motion.div
          style={{ y: parallaxTop }}
          animate={prefersReducedMotion ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-0 top-14 z-20 flex items-center gap-2 rounded-[16px] border border-positive/35 bg-positive/15 px-3 py-2 shadow-soft backdrop-blur-xl dark:bg-positive/20"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-positive text-white">
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
          <span className="text-xs font-bold text-ink">{orbit.join}</span>
        </motion.div>

        {/* 2. Top-Right: 3 payments instead of 9 (Indigo) */}
        <motion.div
          style={{ y: parallaxBottom }}
          animate={prefersReducedMotion ? undefined : { y: [0, 6, 0] }}
          transition={{ duration: 4.8, delay: 0.4, repeat: Infinity, ease: "easeInOut" }}
          className="absolute right-0 top-24 z-20 flex items-center gap-2 rounded-[16px] border border-primary/30 bg-primary/15 px-3 py-2 shadow-soft backdrop-blur-xl dark:bg-primary/25"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-primary text-white">
            <GitBranch className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
          <span className="text-xs font-bold text-ink">{orbit.settlements}</span>
        </motion.div>

        {/* 3. Bottom-Left: Riya paid ₹2,400 for dinner (Coral) */}
        <motion.div
          style={{ y: parallaxBottom }}
          animate={prefersReducedMotion ? undefined : { y: [0, 5, 0] }}
          transition={{ duration: 4.5, delay: 0.2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-24 left-0 z-20 flex items-center gap-2 rounded-[16px] border border-accent/35 bg-accent/15 px-3 py-2 shadow-soft backdrop-blur-xl dark:bg-accent/20"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-accent text-white">
            <Utensils className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
          <span className="text-xs font-bold text-ink">{orbit.dinner}</span>
        </motion.div>

        {/* 4. Bottom-Right: Jaipur > Ajmer by cab (ModeChip) */}
        <motion.div
          style={{ y: parallaxTop }}
          animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 5.0, delay: 0.6, repeat: Infinity, ease: "easeInOut" }}
          className="bg-surface-elevated/88 absolute bottom-14 right-0 z-20 flex items-center gap-2 rounded-[16px] border border-border/80 px-3 py-2 shadow-soft backdrop-blur-xl dark:border-white/15"
        >
          <span className="text-xs font-bold text-ink">{orbit.legPrefix} by cab</span>
          <ModeChip mode="car" className="px-2 py-0.5 text-[10px]" />
        </motion.div>
      </div>

      {/* Mobile Compact Floating Cards Grid (390px zero-overflow layout) */}
      <div className="mt-4 grid w-full grid-cols-2 gap-2 lg:hidden">
        <div className="bg-positive/12 flex items-center gap-1.5 rounded-[14px] border border-positive/30 px-2.5 py-2 text-[11px] font-bold text-ink">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-positive" strokeWidth={1.75} />
          <span className="truncate">{orbit.join}</span>
        </div>
        <div className="bg-accent/12 flex items-center gap-1.5 rounded-[14px] border border-accent/30 px-2.5 py-2 text-[11px] font-bold text-ink">
          <Utensils className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={1.75} />
          <span className="truncate">{orbit.dinner}</span>
        </div>
        <div className="bg-primary/12 flex items-center gap-1.5 rounded-[14px] border border-primary/30 px-2.5 py-2 text-[11px] font-bold text-ink">
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.75} />
          <span className="truncate">{orbit.settlements}</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-[14px] border border-border/80 bg-surface-elevated/90 px-2.5 py-2 text-[11px] font-bold text-ink dark:border-white/15">
          <Car className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={1.75} />
          <span className="truncate">{orbit.legPrefix} by cab</span>
        </div>
      </div>
    </div>
  );
}
