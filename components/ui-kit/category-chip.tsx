import * as React from "react";
import { Bed, Car, Compass, ShoppingBag, Tag, Utensils } from "lucide-react";

import { cn } from "@/lib/utils";

export type ExpenseCategory = "food" | "stay" | "transport" | "activities" | "shopping" | "other";

const CATEGORY_CONFIG: Record<
  ExpenseCategory,
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  food: {
    label: "Food & Drinks",
    icon: Utensils,
    tone: "bg-accent/12 text-accent border-accent/25",
  },
  stay: {
    label: "Stay",
    icon: Bed,
    tone: "bg-primary/12 text-primary border-primary/25",
  },
  transport: {
    label: "Transport",
    icon: Car,
    tone: "bg-warning/12 text-warning border-warning/25",
  },
  activities: {
    label: "Activities",
    icon: Compass,
    tone: "bg-positive/12 text-positive border-positive/25",
  },
  shopping: {
    label: "Shopping",
    icon: ShoppingBag,
    tone: "bg-pink-500/12 text-pink-700 dark:text-pink-300 border-pink-500/25",
  },
  other: {
    label: "Other",
    icon: Tag,
    tone: "bg-secondary text-ink border-border",
  },
};

export interface CategoryChipProps {
  category: ExpenseCategory;
  className?: string;
}

/** Displays an expense category pill with icon and semantic color tint. */
export function CategoryChip({ category, className }: CategoryChipProps) {
  const cfg = CATEGORY_CONFIG[category];
  const Icon = cfg.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-xs font-semibold",
        cfg.tone,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}
