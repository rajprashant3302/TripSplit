"use client";

import * as React from "react";
import Link from "next/link";
import { Compass, KeyRound, Menu, Plus } from "lucide-react";

import { AuthStatusButton } from "@/components/auth/auth-status-button";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ui-kit";
import { LANDING_CONTENT } from "@/content/landing";

export interface LandingNavbarProps {
  onOpenJoinDialog: () => void;
}

/**
 * Sticky frosted-glass SaaS navigation bar with responsive Radix mobile Sheet drawer.
 */
export function LandingNavbar({ onOpenJoinDialog }: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-surface-elevated/75 backdrop-blur-xl dark:border-white/10 dark:bg-surface/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand Mark */}
        <Link href="/" className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] bg-gradient-to-br from-primary to-violet-600 text-white shadow-soft">
            <Compass className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <span className="text-lg font-extrabold tracking-tight text-ink">
            {LANDING_CONTENT.brand.name}
          </span>
        </Link>

        {/* Desktop Nav Links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          {LANDING_CONTENT.nav.links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-semibold text-muted-foreground transition-colors hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Actions + Mobile Controls */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle />
            <AuthStatusButton />
            <Button size="sm" asChild className="shadow-soft">
              <Link href={LANDING_CONTENT.nav.primaryCta.href}>
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                {LANDING_CONTENT.nav.primaryCta.label}
              </Link>
            </Button>
          </div>

          <div className="flex items-center gap-1.5 md:hidden">
            <ThemeToggle />
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Open navigation menu"
                  className="h-10 w-10 rounded-[12px]"
                >
                  <Menu className="h-5 w-5" strokeWidth={1.75} />
                </Button>
              </SheetTrigger>

              <SheetContent side="right" className="flex flex-col justify-between">
                <div className="space-y-6 pt-2">
                  <SheetHeader>
                    <SheetTitle className="flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary text-white">
                        <Compass className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      {LANDING_CONTENT.brand.name}
                    </SheetTitle>
                  </SheetHeader>

                  <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                    {LANDING_CONTENT.nav.links.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className="flex min-h-[44px] items-center rounded-[12px] px-3 text-sm font-semibold text-ink transition-colors hover:bg-secondary"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </nav>

                  <div className="space-y-2.5 border-t border-border pt-4">
                    <Button className="w-full" asChild onClick={() => setMobileOpen(false)}>
                      <Link href={LANDING_CONTENT.nav.primaryCta.href}>
                        <Plus className="h-4 w-4" strokeWidth={1.75} />
                        {LANDING_CONTENT.nav.primaryCta.label}
                      </Link>
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full"
                      asChild
                      onClick={() => setMobileOpen(false)}
                    >
                      <Link href={LANDING_CONTENT.nav.demoCta.href}>
                        {LANDING_CONTENT.nav.demoCta.label}
                      </Link>
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenJoinDialog();
                      }}
                    >
                      <KeyRound className="h-4 w-4" strokeWidth={1.75} />
                      {LANDING_CONTENT.nav.joinCta.label}
                    </Button>
                  </div>
                </div>

                <div className="border-t border-border pt-4">
                  <AuthStatusButton />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
