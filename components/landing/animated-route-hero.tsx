"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, MapPin, ShieldCheck, Split } from "lucide-react";

import { AnimatedMoney } from "@/components/ui-kit/animated-money";
import { LANDING_CONTENT } from "@/content/landing";

const HeroLeafletMap = dynamic(() => import("@/components/landing/hero-leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-52 w-full items-center justify-center rounded-[14px] border border-border/70 bg-surface text-xs font-medium text-muted-foreground sm:h-60">
      Loading India route map…
    </div>
  ),
});

/**
 * Premium SaaS Hero preview card featuring a live Leaflet OpenStreetMap of India,
 * JetBrains Mono count-up total spend, and Framer Motion scroll-parallax floating metric cards.
 */
export function AnimatedRouteHero() {
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [heroAmountPaise, setHeroAmountPaise] = React.useState(0);

  // Count-up trigger from ₹0 -> ₹15,600 on initial mount (instant if reduced-motion)
  React.useEffect(() => {
    if (prefersReducedMotion) {
      setHeroAmountPaise(LANDING_CONTENT.hero.preview.totalPaise);
      return;
    }
    const timer = window.setTimeout(() => {
      setHeroAmountPaise(LANDING_CONTENT.hero.preview.totalPaise);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion]);

  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ["start end", "end start"],
  });

  const floatLeftY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [10, -14]
  );
  const floatRightY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [16, -20]
  );

  return (
    <div ref={cardRef} className="relative">
      {/* Main Glass Product Card */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative overflow-hidden rounded-[20px] border border-border/70 bg-surface-elevated/90 p-5 shadow-[0_2px_6px_rgba(11,16,32,0.04),0_20px_50px_-14px_rgba(79,70,229,0.16)] backdrop-blur-xl transition-transform duration-200 hover:-translate-y-1 dark:border-white/10 dark:bg-surface-elevated/80 sm:p-6"
      >
        {/* Header Row */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-primary/20 bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
              <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
              {LANDING_CONTENT.hero.preview.tripTitle}
            </span>
            <p className="mt-1.5 truncate text-xs font-medium text-muted-foreground">
              {LANDING_CONTENT.hero.preview.tripSubtitle}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Actual spend
            </p>
            <AnimatedMoney
              paise={heroAmountPaise}
              tone="neutral"
              decimals="never"
              durationMs={750}
              className="text-lg font-extrabold sm:text-xl"
            />
          </div>
        </div>

        {/* Clean Uncluttered India Leaflet Map */}
        <HeroLeafletMap />

        {/* Parallax Floating Split & Settlement Summary Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <motion.div
            style={{ y: floatLeftY }}
            className="flex items-start justify-between gap-3 rounded-[20px] border border-border/70 bg-surface/90 p-3.5 shadow-soft backdrop-blur-md transition-transform duration-200 hover:-translate-y-1 dark:border-white/10 dark:bg-surface/80"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="bg-accent/12 mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-accent">
                <Split className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-ink">
                  {LANDING_CONTENT.hero.preview.floatingExpenseTitle}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  {LANDING_CONTENT.hero.preview.floatingExpenseNote}
                </p>
              </div>
            </div>
            <AnimatedMoney
              paise={
                prefersReducedMotion
                  ? LANDING_CONTENT.hero.preview.floatingExpensePaise
                  : heroAmountPaise > 0
                    ? LANDING_CONTENT.hero.preview.floatingExpensePaise
                    : 0
              }
              tone="neutral"
              decimals="never"
              className="shrink-0 text-xs font-bold"
            />
          </motion.div>

          <motion.div
            style={{ y: floatRightY }}
            className="flex items-start gap-2.5 rounded-[20px] border border-positive/25 bg-positive/10 p-3.5 shadow-soft backdrop-blur-md transition-transform duration-200 hover:-translate-y-1 dark:border-positive/20 dark:bg-positive/10"
          >
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-positive/15 text-positive">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-bold text-ink">
                  {LANDING_CONTENT.hero.preview.floatingSettleTitle}
                </p>
                <ArrowRight className="h-3 w-3 shrink-0 text-positive" strokeWidth={1.75} />
              </div>
              <p className="mt-0.5 line-clamp-1 font-mono text-[11px] font-medium text-positive">
                {LANDING_CONTENT.hero.preview.floatingSettleNote}
              </p>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
