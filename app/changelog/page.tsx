import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Layers, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TripSplitLogo } from "@/components/ui-kit";

export const metadata: Metadata = {
  title: "Changelog — Built in 1 day",
  description:
    "How TripSplit was architected and shipped in 1 day, including all declared open-source libraries.",
};

const MILESTONES = [
  {
    phase: "01 · Financial Engine",
    title: "Integer-paise arithmetic & optimal settlement graph",
    summary:
      "Pure TypeScript split engine (/lib/engine) with deterministic FNV-1a remainder rotation, late-joiner & early-leaver eligibility checks, and bitmask DP cycle cancellation.",
  },
  {
    phase: "02 · Multi-Stop Route & Map",
    title: "Collaborative itinerary on OpenStreetMap + Leaflet",
    summary:
      "Fractional stop ordering with @dnd-kit & keyboard controls, 6 travel modes (train, car, bus, bike, walk, flight arcs), and optimistic version-locked Supabase writes.",
  },
  {
    phase: "03 · Realtime & Close Flow",
    title: "Live presence, conflict diff, UPI QR & Trip Wrapped",
    summary:
      "Realtime room updates with 30s polling fallback, why-this-balance drilldown drawer, close-trip validation checklist, downloadable PDF/CSV reports, and shareable Wrapped.",
  },
  {
    phase: "04 · Demo & Trip Movie",
    title: "Isolated Rajasthan sandbox & animated India map recap",
    summary:
      "Per-visitor Rajasthan Trip + Cycle Test RPC seeding all 6 transport modes and 6 expense categories, plus an interactive Trip Movie player with WebM tab capture.",
  },
  {
    phase: "05 · Polish & Accessibility",
    title: "PWA offline shell, SaaS landing page & AA contrast",
    summary:
      "Plus Jakarta Sans & JetBrains Mono typography, Radix Sheet navigation, reduced-motion fallbacks, semantic landmarks, and 1200x630 OpenGraph preview.",
  },
] as const;

const DECLARED_LIBRARIES = [
  { name: "Next.js 14 & React 18", role: "App Router, Server Actions, Edge OG images" },
  { name: "TypeScript & Zod", role: "Strict static types & API schema validation" },
  { name: "Tailwind CSS & Radix UI", role: "Design tokens, accessible dialogs, tabs, sheets" },
  { name: "Supabase (@supabase/ssr & js)", role: "PostgreSQL, RLS, Anonymous Auth, Realtime" },
  { name: "TanStack Query", role: "Optimistic caching & background synchronization" },
  { name: "Leaflet", role: "Interactive & animated India OpenStreetMap views" },
  { name: "Framer Motion", role: "Reduced-motion-safe layout, scroll & modal motion" },
  { name: "@dnd-kit (core & sortable)", role: "Pointer & keyboard route stop reordering" },
  { name: "Recharts", role: "Dynamically loaded spending charts" },
  { name: "@dicebear/core & collection", role: "Zero-network deterministic traveler avatars" },
  { name: "Lucide React", role: "Consistent stroke iconography" },
  { name: "qrcode.react & html-to-image", role: "UPI QR codes & exportable Wrapped cards" },
  { name: "date-fns & canvas-confetti", role: "Timezone formatting & settle celebration" },
  { name: "Vitest & fast-check", role: "102 unit & property tests verifying money invariants" },
] as const;

export default function ChangelogPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-surface-elevated/85 backdrop-blur-xl dark:border-white/10">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <TripSplitLogo className="h-9 w-9" />
            <span className="text-lg font-extrabold tracking-tight text-ink">TripSplit</span>
          </Link>

          <Button variant="outline" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              Back home
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-12 px-4 py-12 sm:px-6 lg:py-16">
        <section className="space-y-4">
          <Badge variant="default" className="gap-1.5">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
            Built in 1 day · GDG IIT Patna x Hack2Skill
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Architecture Changelog &amp; Declared Stack
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Every feature, edge case rule, and open-source dependency shipped in TripSplit.
          </p>
        </section>

        <section aria-labelledby="milestones-heading" className="space-y-4">
          <h2 id="milestones-heading" className="text-xl font-extrabold text-ink">
            Build Timeline
          </h2>
          <div className="space-y-3">
            {MILESTONES.map((item) => (
              <article
                key={item.phase}
                className="rounded-[20px] border border-border/70 bg-surface-elevated p-5 shadow-soft dark:border-white/10"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-positive" strokeWidth={1.75} />
                  <span className="font-mono text-xs font-bold text-primary">{item.phase}</span>
                </div>
                <h3 className="mt-2 text-base font-bold text-ink">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.summary}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="stack-heading" className="space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" strokeWidth={1.75} />
            <h2 id="stack-heading" className="text-xl font-extrabold text-ink">
              Stack &amp; Declared Libraries
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {DECLARED_LIBRARIES.map((lib) => (
              <div
                key={lib.name}
                className="rounded-[16px] border border-border/70 bg-surface-elevated p-4 dark:border-white/10"
              >
                <p className="text-sm font-bold text-ink">{lib.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{lib.role}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
