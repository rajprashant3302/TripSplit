import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface SkeletonCardProps {
  variant?: "stat" | "row" | "card";
  className?: string;
}

/** Loading skeleton preset for stats, expense rows, or route stop cards. */
export function SkeletonCard({ variant = "card", className }: SkeletonCardProps) {
  if (variant === "stat") {
    return (
      <div
        className={cn(
          "rounded-card border border-border bg-surface-elevated p-4 shadow-soft",
          className
        )}
      >
        <div className="flex items-center justify-between">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-8 w-8 rounded-md" />
        </div>
        <Skeleton className="mt-3 h-7 w-28" />
        <Skeleton className="mt-2 h-3.5 w-36" />
      </div>
    );
  }

  if (variant === "row") {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-card border border-border bg-surface-elevated p-3.5",
          className
        )}
      >
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-pill" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <Skeleton className="h-5 w-16" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "space-y-3 rounded-card border border-border bg-surface-elevated p-4 shadow-soft",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-6 w-16 rounded-pill" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
      <div className="flex items-center gap-2 pt-1">
        <Skeleton className="h-7 w-7 rounded-pill" />
        <Skeleton className="h-7 w-7 rounded-pill" />
        <Skeleton className="h-7 w-7 rounded-pill" />
      </div>
    </div>
  );
}
