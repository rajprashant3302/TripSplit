"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll } from "framer-motion";
import { KeyRound, Menu, Plus, Sparkles } from "lucide-react";

import { AuthStatusButton } from "@/components/auth/auth-status-button";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle, TripSplitLogo } from "@/components/ui-kit";
import { LANDING_CONTENT } from "@/content/landing";
import { cn } from "@/lib/utils";

export interface LandingNavbarProps {
  onOpenJoinDialog: () => void;
}

/**
 * Sticky frosted-glass SaaS navigation bar with scroll-progress bar, smooth anchor
 * scrolling, active section highlighting, 1-tap mobile demo access, and mobile Sheet menu.
 */
export function LandingNavbar({ onOpenJoinDialog }: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [activeHash, setActiveHash] = React.useState<string>("");
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();

  React.useEffect(() => {
    const ids = ["features", "how-it-works"];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveHash(`#${entry.target.id}`);
          }
        }
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0.05 }
    );

    const targets = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    targets.forEach((el) => observer.observe(el));

    const handleTopReset = () => {
      if (window.scrollY < 180) setActiveHash("");
    };
    window.addEventListener("scroll", handleTopReset, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleTopReset);
    };
  }, []);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith("#")) return;
    const id = href.slice(1);
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setActiveHash(href);
    setMobileOpen(false);
    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-surface-elevated/80 backdrop-blur-xl dark:border-white/10 dark:bg-surface/85">
      {/* Scroll Progress Indicator */}
      {!prefersReducedMotion ? (
        <motion.div
          style={{ scaleX: scrollYProgress }}
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2.5px] origin-left bg-gradient-to-r from-primary via-violet-500 to-accent"
        />
      ) : null}

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        {/* Brand Mark matching browser favicon */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <TripSplitLogo className="h-9 w-9" />
          <span className="text-lg font-extrabold tracking-tight text-ink">
            {LANDING_CONTENT.brand.name}
          </span>
        </Link>

        {/* Desktop Nav Links with Active Section Highlight */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          {LANDING_CONTENT.nav.links.map((item) => {
            const isActive = item.href.startsWith("#") && activeHash === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "relative rounded-sm py-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  isActive ? "text-primary" : "text-muted-foreground hover:text-ink"
                )}
              >
                {item.label}
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-pill bg-primary"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Actions + 1-tap Mobile Demo & Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2">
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
            {/* 1-tap reachable demo pill directly on mobile header */}
            <Button size="sm" variant="secondary" asChild className="h-9 px-2.5 text-xs font-bold">
              <Link href={LANDING_CONTENT.nav.demoCta.href}>
                <Sparkles className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
                Demo
              </Link>
            </Button>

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
                      <TripSplitLogo className="h-8 w-8" />
                      {LANDING_CONTENT.brand.name}
                    </SheetTitle>
                  </SheetHeader>

                  <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                    {LANDING_CONTENT.nav.links.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={(e) => {
                          if (item.href.startsWith("#")) {
                            handleNavClick(e, item.href);
                          } else {
                            setMobileOpen(false);
                          }
                        }}
                        className="flex min-h-[44px] items-center rounded-[12px] px-3 text-sm font-semibold text-ink transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
