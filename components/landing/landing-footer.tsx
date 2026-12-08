import Link from "next/link";
import { Compass, ExternalLink, GitBranch } from "lucide-react";

import { LANDING_CONTENT } from "@/content/landing";

/**
 * Minimal, spacious SaaS landing page footer with navigation links, GitHub repository
 * link, and the required competition attribution credit line.
 */
export function LandingFooter() {
  return (
    <footer className="border-t border-border/70 bg-surface-elevated/60 dark:border-white/10 dark:bg-surface-elevated/30">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Brand Summary */}
          <div className="space-y-3 lg:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] bg-gradient-to-br from-primary to-violet-600 text-white shadow-soft">
                <Compass className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-ink">
                {LANDING_CONTENT.brand.name}
              </span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              {LANDING_CONTENT.brand.tagline}
            </p>
          </div>

          {/* Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            {LANDING_CONTENT.footer.columns.map((col) => (
              <div key={col.heading} className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
                  {col.heading}
                </h3>
                <ul className="space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      {"external" in link && link.external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-ink"
                        >
                          <GitBranch className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                          <span>{link.label}</span>
                          <ExternalLink className="h-3 w-3 opacity-60" strokeWidth={1.75} />
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="text-sm font-medium text-muted-foreground transition-colors hover:text-ink"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Attribution Bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground dark:border-white/10 sm:flex-row sm:items-center">
          <p className="font-semibold text-ink">{LANDING_CONTENT.footer.credit}</p>
          <p className="font-mono">Integer-paise arithmetic · Privacy-first guest rooms</p>
        </div>
      </div>
    </footer>
  );
}
