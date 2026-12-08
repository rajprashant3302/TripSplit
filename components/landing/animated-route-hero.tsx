"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { MapPin, Plane, TrainFront, Utensils } from "lucide-react";

import { Money } from "@/components/ui-kit/money";

const ROUTE_PATH =
  "M 34 176 C 90 176, 102 74, 174 74 C 246 74, 240 162, 314 152 C 378 143, 392 46, 466 48";

const STOPS = [
  { id: "blr", label: "Bengaluru", x: 34, y: 176, delay: 0.15, tag: "Start" },
  { id: "cok", label: "Kochi", x: 174, y: 74, delay: 0.65, tag: "₹4,200" },
  { id: "mun", label: "Munnar", x: 314, y: 152, delay: 1.1, tag: "₹6,850" },
  { id: "goa", label: "Goa", x: 466, y: 48, delay: 1.55, tag: "Settled" },
];

/** Hero card with an animated self-drawing SVG multi-stop route and floating split preview. */
export function AnimatedRouteHero() {
  return (
    <div className="relative overflow-hidden rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft sm:p-6">
      {/* Subtle decorative glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-pill bg-primary/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-12 h-44 w-44 rounded-pill bg-accent/15 blur-3xl"
      />

      <div className="relative flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            <MapPin className="h-3.5 w-3.5" />
            4-Stop Western Ghats Loop
          </span>
          <p className="mt-1.5 text-sm font-semibold text-muted-foreground">
            5 travelers · 12 expenses · 2 transfers to settle
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Group Total
          </p>
          <Money paise={3845000} tone="neutral" decimals="never" className="text-lg sm:text-xl" />
        </div>
      </div>

      {/* Animated SVG Route */}
      <div className="relative mt-4 rounded-card border border-border/70 bg-surface/70 p-3">
        <svg
          viewBox="0 0 500 220"
          className="h-44 w-full overflow-visible sm:h-52"
          role="img"
          aria-label="Animated multi-stop travel route from Bengaluru to Goa"
        >
          <defs>
            <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4F46E5" />
              <stop offset="55%" stopColor="#FF6B4A" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>

          {/* Dashed background guide */}
          <path
            d={ROUTE_PATH}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="6 6"
            className="text-border"
          />

          {/* Self-drawing animated route line */}
          <motion.path
            d={ROUTE_PATH}
            fill="none"
            stroke="url(#routeGradient)"
            strokeWidth="4.5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.7, ease: "easeInOut" }}
          />

          {/* Stop Pins + Labels */}
          {STOPS.map((stop, idx) => (
            <motion.g
              key={stop.id}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: stop.delay, duration: 0.35, type: "spring", stiffness: 260 }}
              style={{ transformOrigin: `${stop.x}px ${stop.y}px` }}
            >
              <circle
                cx={stop.x}
                cy={stop.y}
                r="11"
                className={
                  idx === STOPS.length - 1
                    ? "fill-positive/20"
                    : idx === 0
                      ? "fill-primary/20"
                      : "fill-accent/20"
                }
              />
              <circle
                cx={stop.x}
                cy={stop.y}
                r="6"
                className={
                  idx === STOPS.length - 1
                    ? "fill-positive stroke-surface-elevated"
                    : idx === 0
                      ? "fill-primary stroke-surface-elevated"
                      : "fill-accent stroke-surface-elevated"
                }
                strokeWidth="2.5"
              />
              <text
                x={stop.x}
                y={stop.y > 120 ? stop.y + 24 : stop.y - 18}
                textAnchor="middle"
                className="fill-ink text-[12px] font-bold"
              >
                {stop.label}
              </text>
              <text
                x={stop.x}
                y={stop.y > 120 ? stop.y + 38 : stop.y - 32}
                textAnchor="middle"
                className="fill-muted-foreground font-mono text-[10px] font-semibold"
              >
                {stop.tag}
              </text>
            </motion.g>
          ))}
        </svg>
      </div>

      {/* Sample live activity strip */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-card border border-border bg-surface px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
              <TrainFront className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-ink">Vande Bharat</p>
              <p className="text-[11px] text-muted-foreground">Paid by Aarav</p>
            </div>
          </div>
          <Money paise={420000} tone="neutral" decimals="never" className="text-xs" />
        </div>

        <div className="flex items-center justify-between rounded-card border border-border bg-surface px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-accent/10 text-accent">
              <Utensils className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-ink">Fort Kochi Cafe</p>
              <p className="text-[11px] text-muted-foreground">Split 5 ways</p>
            </div>
          </div>
          <Money paise={245000} tone="neutral" decimals="never" className="text-xs" />
        </div>

        <div className="flex items-center justify-between rounded-card border border-border bg-surface px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-positive/10 text-positive">
              <Plane className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-ink">You get back</p>
              <p className="text-[11px] text-muted-foreground">Minimum transfers</p>
            </div>
          </div>
          <Money paise={185000} showSign decimals="never" className="text-xs" />
        </div>
      </div>
    </div>
  );
}
