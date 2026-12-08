import * as React from "react";

import { cn } from "@/lib/utils";

export interface ChipProps extends React.HTMLAttributes<HTMLElement> {
  variant?: "default" | "primary" | "positive" | "negative" | "warning" | "accent" | "outline";
  active?: boolean;
  interactive?: boolean;
  icon?: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
}

const variantClasses: Record<NonNullable<ChipProps["variant"]>, string> = {
  default: "bg-secondary text-ink border-transparent",
  primary: "bg-primary/12 text-primary border-primary/25",
  positive: "bg-positive/12 text-positive border-positive/25",
  negative: "bg-negative/12 text-negative border-negative/25",
  warning: "bg-warning/12 text-warning border-warning/25",
  accent: "bg-accent/12 text-accent border-accent/25",
  outline: "bg-surface-elevated text-ink border-border",
};

/** Pill badge / filter chip. Renders as a 44px-tall button when interactive or onClick is provided. */
export function Chip({
  variant = "default",
  active = false,
  interactive = false,
  icon,
  children,
  className,
  onClick,
  ...props
}: ChipProps) {
  const isButton = interactive || Boolean(onClick);
  const baseClass = cn(
    "inline-flex items-center gap-1.5 rounded-pill border px-3 text-xs font-semibold transition-colors",
    isButton ? "min-h-[44px] px-4 text-sm cursor-pointer active:scale-[0.98]" : "py-1",
    active
      ? "border-primary bg-primary text-primary-foreground shadow-sm"
      : variantClasses[variant],
    className
  );

  if (isButton) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={baseClass}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {icon ? <span className="shrink-0">{icon}</span> : null}
        <span>{children}</span>
      </button>
    );
  }

  return (
    <span className={baseClass} {...props}>
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span>{children}</span>
    </span>
  );
}
