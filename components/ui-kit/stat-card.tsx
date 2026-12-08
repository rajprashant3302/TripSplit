import * as React from "react";

import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: {
    label: string;
    tone?: "positive" | "negative" | "neutral";
  };
  className?: string;
}

/** Compact metric card used for trip totals, per-person shares, and distance stats. */
export function StatCard({ label, value, subtitle, icon, trend, className }: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-card border border-border bg-surface-elevated p-4 shadow-soft transition-colors",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        {icon ? (
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</div>
      {(subtitle || trend) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          {trend ? (
            <span
              className={cn(
                "rounded-pill px-2 py-0.5 font-semibold",
                trend.tone === "positive" && "bg-positive/12 text-positive",
                trend.tone === "negative" && "bg-negative/12 text-negative",
                (!trend.tone || trend.tone === "neutral") && "bg-secondary text-muted-foreground"
              )}
            >
              {trend.label}
            </span>
          ) : null}
          {subtitle ? <span className="text-muted-foreground">{subtitle}</span> : null}
        </div>
      )}
    </div>
  );
}
