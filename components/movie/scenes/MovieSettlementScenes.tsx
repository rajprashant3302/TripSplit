"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatPaiseToINR, Money } from "@/components/ui-kit";
import type { OutroScenePayload } from "@/lib/movie/buildTimeline";
import {
  MOVIE_CONFETTI_POINTS,
  type AvatarLookupEntry,
  type CategorySummaryItem,
  type MemberBalanceSummaryItem,
} from "./stage-types";

export function FullScreenSettlementStage({
  settlements,
  memberBalances,
  avatarById,
  memberNameById,
  prefersReducedMotion,
}: {
  settlements: Array<{ from: string; to: string; amountMinor: number }>;
  memberBalances?: MemberBalanceSummaryItem[];
  avatarById: Map<string, AvatarLookupEntry>;
  memberNameById: Map<string, string>;
  prefersReducedMotion: boolean;
}) {
  const members = Array.from(avatarById.entries()).slice(0, 6);
  const cx = 420;
  const cy = 225;
  const radius = 148;

  const posById = new Map<string, { x: number; y: number }>();
  members.forEach(([id], idx) => {
    const angle = (idx / Math.max(1, members.length)) * Math.PI * 2 - Math.PI / 2;
    posById.set(id, {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    });
  });

  const paymentLabel =
    settlements.length === 0
      ? "All settled · 0 payments"
      : `${settlements.length} smart ${settlements.length === 1 ? "transfer" : "transfers"}`;

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#EEF2FF]/95 via-[#F8FAFC]/95 to-[#ECFDF5]/95 p-4 backdrop-blur-md dark:from-[#0F172A]/95 dark:via-[#161E3A]/95 dark:to-[#0C2621]/95 sm:p-6">
      <div className="relative z-10 flex items-center gap-2 pt-0.5">
        <span className="truncate text-sm font-extrabold text-ink sm:text-base">
          Minimal Settlement Graph
        </span>
        <Badge variant="positive" className="px-2.5 py-0.5 text-[11px] font-extrabold">
          {paymentLabel}
        </Badge>
      </div>

      <div className="relative z-10 grid flex-1 items-center gap-4 md:grid-cols-12">
        <div className="flex justify-center md:col-span-6">
          <svg viewBox="0 0 840 450" className="h-44 w-full max-w-md sm:h-60" aria-hidden="true">
            <defs>
              <marker
                id="full-settle-arrow"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 Z" fill="#10B981" />
              </marker>
            </defs>
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#6366F1"
              strokeOpacity="0.22"
              strokeWidth="3"
            />
            {settlements.slice(0, 5).map((t, idx) => {
              const from = posById.get(t.from);
              const to = posById.get(t.to);
              if (!from || !to) return null;
              return (
                <motion.line
                  key={`${t.from}-${t.to}-${idx}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#10B981"
                  strokeWidth="4"
                  markerEnd="url(#full-settle-arrow)"
                  initial={prefersReducedMotion ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.7, delay: idx * 0.2 }}
                />
              );
            })}
            {members.map(([id, av]) => {
              const pos = posById.get(id)!;
              return (
                <g key={id} transform={`translate(${pos.x}, ${pos.y})`}>
                  <circle r="32" fill={av.color} stroke="#FFFFFF" strokeWidth="4" />
                  <clipPath id={`clip-full-circle-${id}`}>
                    <circle r="27" cx="0" cy="0" />
                  </clipPath>
                  <image
                    href={av.uri}
                    x="-27"
                    y="-27"
                    width="54"
                    height="54"
                    clipPath={`url(#clip-full-circle-${id})`}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        <div className="space-y-2 md:col-span-6">
          {settlements.length === 0 ? (
            <div className="rounded-card border border-positive/30 bg-surface-elevated/90 p-3.5 text-center text-xs font-bold text-positive shadow-soft sm:text-sm">
              Zero transfers needed — circular debts canceled cleanly!
            </div>
          ) : (
            settlements.slice(0, 4).map((t, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-card border border-border bg-surface-elevated/95 px-3 py-2 text-xs font-bold text-ink shadow-soft sm:text-sm"
              >
                <span className="truncate">
                  {memberNameById.get(t.from) ?? "Member"} → {memberNameById.get(t.to) ?? "Member"}
                </span>
                <Money paise={t.amountMinor} tone="positive" className="text-xs sm:text-sm" />
              </div>
            ))
          )}

          {memberBalances && memberBalances.length > 0 ? (
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {memberBalances.slice(0, 4).map((b) => (
                <div
                  key={b.memberId}
                  className="flex items-center justify-between rounded-card border border-border/70 bg-surface/80 px-2.5 py-1 text-[11px]"
                >
                  <span className="truncate font-semibold text-muted-foreground">
                    {memberNameById.get(b.memberId) ?? "Member"}
                  </span>
                  <Money paise={b.net} showSign className="text-[11px] font-extrabold" />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function FullScreenDetailedSummaryOutro({
  payload,
  dateRange,
  totalSpentMinor,
  plannedTotalMinor,
  memberBalances,
  categorySummary,
  avatarById,
  memberNameById,
  prefersReducedMotion,
}: {
  payload: OutroScenePayload;
  dateRange: string | null;
  totalSpentMinor?: number;
  plannedTotalMinor?: number;
  memberBalances?: MemberBalanceSummaryItem[];
  categorySummary?: CategorySummaryItem[];
  avatarById: Map<string, AvatarLookupEntry>;
  memberNameById: Map<string, string>;
  prefersReducedMotion: boolean;
}) {
  const maxCatMinor = Math.max(1, ...(categorySummary ?? []).map((c) => c.amountMinor));

  return (
    <div className="from-[#EEF2FF]/92 via-[#FFFFFF]/92 to-[#ECFDF5]/92 dark:from-[#0B1120]/94 dark:via-[#111A30]/94 dark:to-[#0A221D]/94 relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br p-4 backdrop-blur-md sm:p-6">
      {!prefersReducedMotion ? (
        <svg
          viewBox="0 0 1600 900"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {MOVIE_CONFETTI_POINTS.map((c, idx) => (
            <motion.circle
              key={idx}
              cx={c.x}
              cy={c.y}
              r="7"
              fill={c.color}
              animate={{ y: [0, 36, 0], opacity: [0.2, 0.75, 0.2] }}
              transition={{ duration: 2.1, delay: c.delay, repeat: Infinity }}
            />
          ))}
        </svg>
      ) : null}

      <div className="relative z-10 space-y-2.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-extrabold tracking-tight text-ink sm:text-base">
            {payload.tripName} · Full Summary
          </h3>
          {dateRange ? (
            <Badge variant="secondary" className="font-mono text-[10px]">
              {dateRange}
            </Badge>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-card border border-border bg-surface-elevated/90 px-3 py-1.5 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Actual Spend
            </p>
            <Money paise={totalSpentMinor ?? 0} tone="neutral" className="text-sm font-extrabold" />
          </div>
          <div className="rounded-card border border-border bg-surface-elevated/90 px-3 py-1.5 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {plannedTotalMinor && plannedTotalMinor > 0 ? "Planned Costs" : "Expenses"}
            </p>
            {plannedTotalMinor && plannedTotalMinor > 0 ? (
              <Money paise={plannedTotalMinor} tone="neutral" className="text-sm font-extrabold" />
            ) : (
              <span className="font-mono text-sm font-extrabold text-ink">
                {payload.expenseCount}
              </span>
            )}
          </div>
          <div className="rounded-card border border-border bg-surface-elevated/90 px-3 py-1.5 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Route Stops
            </p>
            <p className="font-mono text-sm font-extrabold text-ink">
              {payload.stopCount} cities · {payload.memberCount} crew
            </p>
          </div>
          <div className="rounded-card border border-positive/30 bg-positive/10 px-3 py-1.5 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-positive">
              Final Settle
            </p>
            <p className="font-mono text-sm font-extrabold text-positive">
              {payload.settlements.length}{" "}
              {payload.settlements.length === 1 ? "payment" : "payments"}
            </p>
          </div>
        </div>
      </div>

      <div className="relative z-10 grid flex-1 items-center gap-3 pt-2 md:grid-cols-12">
        <div className="space-y-1.5 rounded-sheet border border-border bg-surface-elevated/90 p-3 shadow-soft md:col-span-6">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
            Spend Breakdown
          </p>
          {categorySummary && categorySummary.length > 0 ? (
            <div className="space-y-1.5">
              {categorySummary.slice(0, 5).map((cat) => {
                const widthPct = Math.max(8, Math.round((cat.amountMinor / maxCatMinor) * 100));
                return (
                  <div key={cat.category} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-ink">{cat.label}</span>
                      <Money paise={cat.amountMinor} tone="neutral" className="text-[11px]" />
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-pill bg-secondary">
                      <div
                        className="h-full rounded-pill"
                        style={{ width: `${widthPct}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No expenses recorded yet.</p>
          )}
        </div>

        <div className="space-y-1.5 rounded-sheet border border-border bg-surface-elevated/90 p-3 shadow-soft md:col-span-6">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
            Member Net &amp; Transfers
          </p>
          {memberBalances && memberBalances.length > 0 ? (
            <div className="space-y-1">
              {memberBalances.slice(0, 4).map((b) => {
                const av = avatarById.get(b.memberId);
                return (
                  <div
                    key={b.memberId}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      {av ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={av.uri}
                          alt={av.name}
                          className="h-4 w-4 rounded-pill object-cover"
                        />
                      ) : null}
                      <span className="truncate font-bold text-ink">
                        {memberNameById.get(b.memberId) ?? "Member"}
                      </span>
                      <span className="hidden text-[10px] text-muted-foreground sm:inline">
                        (Paid {formatPaiseToINR(b.paid)})
                      </span>
                    </div>
                    <Money paise={b.net} showSign className="shrink-0 text-[11px] font-extrabold" />
                  </div>
                );
              })}
            </div>
          ) : null}

          {payload.settlements.length > 0 ? (
            <div className="border-t border-border pt-1.5">
              <div className="flex flex-wrap gap-1.5">
                {payload.settlements.slice(0, 3).map((t, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 rounded-pill border border-positive/30 bg-positive/10 px-2 py-0.5 text-[10px] font-bold text-positive"
                  >
                    {memberNameById.get(t.from) ?? "M"} → {memberNameById.get(t.to) ?? "M"}{" "}
                    {formatPaiseToINR(t.amountMinor)}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
