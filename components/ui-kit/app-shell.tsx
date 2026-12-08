"use client";

import * as React from "react";
import Link from "next/link";
import { BarChart3, MapPin, Plus, Receipt, Scale, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui-kit/theme-toggle";
import { cn } from "@/lib/utils";

export interface NavItem {
  id: string;
  label: string;
  href?: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}

export interface AppShellProps {
  title?: string;
  subtitle?: string;
  navItems?: NavItem[];
  activeNavId?: string;
  onAddClick?: () => void;
  addLabel?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

const DEFAULT_NAV_ITEMS: NavItem[] = [
  { id: "route", label: "Route", href: "#route", icon: <MapPin className="h-5 w-5" /> },
  { id: "expenses", label: "Expenses", href: "#expenses", icon: <Receipt className="h-5 w-5" /> },
  { id: "settle", label: "Settle", href: "#settle", icon: <Scale className="h-5 w-5" /> },
  { id: "stats", label: "Analytics", href: "#stats", icon: <BarChart3 className="h-5 w-5" /> },
];

/**
 * Responsive application shell:
 * - Mobile (390px+): compact top bar + bottom navigation with centered floating + button.
 * - Desktop (md+): fixed left sidebar + scrollable main workspace.
 */
export function AppShell({
  title = "TripSplit",
  subtitle,
  navItems = DEFAULT_NAV_ITEMS,
  activeNavId,
  onAddClick,
  addLabel = "Add expense",
  headerRight,
  children,
}: AppShellProps) {
  const leftNav = navItems.slice(0, 2);
  const rightNav = navItems.slice(2, 4);

  const renderNavItem = (item: NavItem, mobile = false) => {
    const isActive = item.active ?? item.id === activeNavId;
    const classes = cn(
      "flex items-center rounded-card text-sm font-semibold transition-colors",
      mobile
        ? "min-h-[44px] min-w-[56px] flex-col justify-center gap-0.5 px-2 py-1 text-[11px]"
        : "min-h-[44px] w-full gap-3 px-3.5 py-2.5",
      isActive
        ? mobile
          ? "text-primary"
          : "bg-primary/12 text-primary"
        : "text-muted-foreground hover:bg-secondary hover:text-ink"
    );

    if (item.onClick) {
      return (
        <button key={item.id} type="button" onClick={item.onClick} className={classes}>
          {item.icon}
          <span>{item.label}</span>
        </button>
      );
    }

    return (
      <Link key={item.id} href={item.href ?? "#"} className={classes}>
        {item.icon}
        <span>{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-surface-elevated p-4 md:flex">
        <div className="flex items-center justify-between px-2 py-1">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-card bg-primary text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink">TripSplit</span>
          </Link>
        </div>

        <div className="mt-5">
          <Button type="button" onClick={onAddClick} className="w-full justify-center shadow-float">
            <Plus className="h-4 w-4" />
            {addLabel}
          </Button>
        </div>

        <nav aria-label="Primary navigation" className="mt-6 flex-1 space-y-1.5">
          {navItems.map((item) => renderNavItem(item, false))}
        </nav>

        <div className="mt-auto flex items-center justify-between border-t border-border pt-4">
          <div className="text-xs text-muted-foreground">
            <p className="font-semibold text-ink">Design Tokens</p>
            <Link href="/design" className="hover:text-primary hover:underline">
              View styleguide
            </Link>
          </div>
          <ThemeToggle />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen flex-col md:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex min-h-[60px] items-center justify-between gap-3 border-b border-border bg-surface-elevated/90 px-4 py-2 backdrop-blur-md md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-primary text-white md:hidden"
              aria-label="TripSplit Home"
            >
              <Sparkles className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-ink md:text-lg">{title}</h1>
              {subtitle ? (
                <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <div className="md:hidden">
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 md:px-6 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav with Floating + Button */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface-elevated/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center">
          <div className="col-span-2 flex items-center justify-around">
            {leftNav.map((item) => renderNavItem(item, true))}
          </div>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onAddClick}
              aria-label={addLabel}
              className="-mt-6 inline-flex h-14 min-h-[44px] w-14 min-w-[44px] items-center justify-center rounded-pill bg-primary text-white shadow-float ring-4 ring-surface transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>

          <div className="col-span-2 flex items-center justify-around">
            {rightNav.map((item) => renderNavItem(item, true))}
          </div>
        </div>
      </nav>
    </div>
  );
}
