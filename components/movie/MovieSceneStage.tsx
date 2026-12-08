"use client";

import * as React from "react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import {
  BedDouble,
  Car,
  MapPin,
  Receipt,
  ShoppingBag,
  Sparkles,
  Ticket,
  Utensils,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatPaiseToINR, ModeChip, Money } from "@/components/ui-kit";
import type {
  ArriveScenePayload,
  ExpenseScenePayload,
  IntroScenePayload,
  MembershipScenePayload,
  OutroScenePayload,
  Scene,
  SettleScenePayload,
  TravelScenePayload,
} from "@/lib/movie/buildTimeline";

export interface AvatarLookupEntry {
  uri: string;
  color: string;
  name: string;
}

export interface CategorySummaryItem {
  category: string;
  label: string;
  amountMinor: number;
  color: string;
}

export interface MemberBalanceSummaryItem {
  memberId: string;
  paid: number;
  owed: number;
  net: number;
}

interface MovieSceneStageProps {
  scene: Scene;
  tripStartDate?: string | null;
  tripEndDate?: string | null;
  totalSpentMinor?: number;
  plannedTotalMinor?: number;
  memberBalances?: MemberBalanceSummaryItem[];
  categorySummary?: CategorySummaryItem[];
  avatarById: Map<string, AvatarLookupEntry>;
  memberNameById: Map<string, string>;
  prefersReducedMotion: boolean;
}

function formatSplitDetail(
  item: {
    participants: string[];
    kind: "actual" | "planned";
    splitType?: "equal" | "exact";
    hasForced?: boolean;
  },
  payerName: string
): string {
  const parts = [`Paid by ${payerName}`];
  if (item.kind === "planned") {
    parts.push("Planned budget");
  } else if (item.splitType === "exact") {
    parts.push(`Exact split · ${item.participants.length} people`);
  } else {
    parts.push(`Equal · ${item.participants.length} people`);
  }
  if (item.hasForced) {
    parts.push("Admin override");
  }
  return parts.join(" · ");
}

function formatDateRange(start?: string | null, end?: string | null): string | null {
  if (!start && !end) return null;
  try {
    const s = start ? format(new Date(`${start}T00:00:00`), "dd MMM") : null;
    const e = end ? format(new Date(`${end}T00:00:00`), "dd MMM yyyy") : null;
    if (s && e) return `${s} – ${e}`;
    return s ?? e;
  } catch {
    return null;
  }
}

const CONFETTI_POINTS = [
  { x: 120, y: 80, color: "#4F46E5", delay: 0 },
  { x: 260, y: 110, color: "#FF6B4A", delay: 0.1 },
  { x: 430, y: 60, color: "#10B981", delay: 0.2 },
  { x: 640, y: 90, color: "#F59E0B", delay: 0.08 },
  { x: 890, y: 70, color: "#EC4899", delay: 0.18 },
  { x: 1140, y: 100, color: "#6366F1", delay: 0.14 },
  { x: 1320, y: 65, color: "#10B981", delay: 0.22 },
  { x: 1460, y: 95, color: "#FF6B4A", delay: 0.05 },
] as const;

export function isFullScreenScenarioScene(type: Scene["type"]): boolean {
  return (
    type === "expense" ||
    type === "join" ||
    type === "leave" ||
    type === "settle" ||
    type === "outro"
  );
}

/**
 * Compact map-overlay caption card shown during India map scenes (`intro`, `travel`, `arrive`).
 */
export function MapCaptionOverlay({
  scene,
  tripStartDate,
  tripEndDate,
  totalSpentMinor,
}: {
  scene: Scene;
  tripStartDate?: string | null;
  tripEndDate?: string | null;
  totalSpentMinor?: number;
}) {
  if (scene.type === "intro") {
    const p = scene.payload as IntroScenePayload;
    const dateRange = formatDateRange(tripStartDate, tripEndDate);
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-primary">
            <Sparkles className="h-3 w-3 shrink-0" />
            <span>{p.dayCount} Days</span>
            {dateRange ? (
              <span className="font-mono text-muted-foreground">· {dateRange}</span>
            ) : null}
          </div>
          <h3 className="truncate text-base font-extrabold tracking-tight text-ink sm:text-lg">
            {p.title}
          </h3>
          <p className="truncate text-xs text-muted-foreground">
            {p.origin} → {p.destination} · {p.stopNames.length} stops
          </p>
        </div>
        {typeof totalSpentMinor === "number" && totalSpentMinor > 0 ? (
          <div className="shrink-0 rounded-card border border-primary/20 bg-primary/10 px-2.5 py-1 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">Total</p>
            <Money paise={totalSpentMinor} tone="neutral" className="text-sm font-extrabold" />
          </div>
        ) : null}
      </div>
    );
  }

  if (scene.type === "travel") {
    const p = scene.payload as TravelScenePayload;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <p className="text-sm font-extrabold text-ink sm:text-base">
          {p.fromStopName} → {p.toStopName}
        </p>
        <div className="flex items-center gap-2">
          {p.distanceKm !== null ? (
            <span className="font-mono text-xs text-muted-foreground">{p.distanceKm} km</span>
          ) : null}
          <ModeChip mode={p.mode} />
        </div>
      </div>
    );
  }

  if (scene.type === "arrive") {
    const p = scene.payload as ArriveScenePayload;
    return (
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink sm:text-sm">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-500" />
          <span>{p.stopName}</span>
          <span className="font-mono text-[11px] font-semibold text-muted-foreground">
            · Stop {p.stopIndex + 1}
          </span>
        </div>
        {p.notes ? <p className="line-clamp-1 text-xs text-muted-foreground">{p.notes}</p> : null}
      </div>
    );
  }

  return null;
}

/**
 * Full-screen 16:9 illustrated scenario canvas for expenses (`restaurant`, `hotel`,
 * `ride`, `fun`, `shop`, `generic`), `join`, `leave`, `settle`, and `outro`.
 */
export function FullScreenScenarioStage({
  scene,
  tripStartDate,
  tripEndDate,
  totalSpentMinor,
  plannedTotalMinor,
  memberBalances,
  categorySummary,
  avatarById,
  memberNameById,
  prefersReducedMotion,
}: MovieSceneStageProps) {
  if (scene.type === "expense") {
    const payload = scene.payload as ExpenseScenePayload;
    return (
      <FullScreenExpenseScene
        payload={payload}
        avatarById={avatarById}
        memberNameById={memberNameById}
        prefersReducedMotion={prefersReducedMotion}
      />
    );
  }

  if (scene.type === "join") {
    const p = scene.payload as MembershipScenePayload;
    const joiner = avatarById.get(p.memberId);
    const others = Array.from(avatarById.entries())
      .filter(([id]) => id !== p.memberId)
      .slice(0, 3);

    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#E0F2FE] via-[#ECFDF5] to-[#D1FAE5] p-5 dark:from-[#0F172A] dark:via-[#112432] dark:to-[#0D2E28]">
        {/* Background scenery hills */}
        <svg
          viewBox="0 0 1600 900"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle cx="1320" cy="180" r="76" fill="#FDE047" opacity="0.85" />
          <path
            d="M0 640 Q420 500 840 620 T1600 580 L1600 900 L0 900 Z"
            fill="#10B981"
            opacity="0.18"
          />
          <rect x="0" y="680" width="1600" height="220" fill="#059669" opacity="0.2" />
        </svg>

        <div className="relative z-10 flex pt-1">
          <Badge
            variant="positive"
            className="px-3.5 py-1 text-xs font-extrabold shadow-soft sm:text-sm"
          >
            {p.memberName} joined · Day {p.dayNumber}
            {p.stopName ? ` (${p.stopName})` : ""}
          </Badge>
        </div>

        {/* Running joiner entering from left toward cheering group */}
        <div className="relative z-10 flex flex-1 items-center justify-around px-6">
          <motion.div
            initial={prefersReducedMotion ? false : { x: -240, opacity: 0 }}
            animate={
              prefersReducedMotion ? { opacity: 1 } : { x: 0, y: [0, -16, 0, -12, 0], opacity: 1 }
            }
            transition={{ duration: 0.85, ease: "easeOut" }}
            className="flex flex-col items-center gap-2"
          >
            {joiner ? (
              <div
                className="h-24 w-24 overflow-hidden rounded-pill bg-surface-elevated shadow-float sm:h-28 sm:w-28"
                style={{ border: `4px solid ${joiner.color}` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={joiner.uri} alt={joiner.name} className="h-full w-full object-cover" />
              </div>
            ) : null}
          </motion.div>

          <div className="flex items-center -space-x-3 sm:-space-x-4">
            {others.map(([id, av], idx) => (
              <motion.div
                key={id}
                animate={prefersReducedMotion ? undefined : { y: [0, -8, 0] }}
                transition={{ duration: 0.7, delay: idx * 0.1, repeat: Infinity }}
                className="h-16 w-16 overflow-hidden rounded-pill bg-surface-elevated shadow-soft sm:h-24 sm:w-24"
                style={{ border: `3.5px solid ${av.color}` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={av.uri} alt={av.name} className="h-full w-full object-cover" />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (scene.type === "leave") {
    const p = scene.payload as MembershipScenePayload;
    const leaver = avatarById.get(p.memberId);

    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#FEF3C7] via-[#FDE68A]/50 to-[#F3EAD4] p-5 dark:from-[#1E1B4B] dark:via-[#231F48] dark:to-[#181B30]">
        <div className="relative z-10 flex pt-1">
          <Badge
            variant="warning"
            className="px-3.5 py-1 text-xs font-extrabold shadow-soft sm:text-sm"
          >
            {p.memberName} left · Day {p.dayNumber}
            {p.stopName ? ` (${p.stopName})` : ""}
          </Badge>
        </div>

        <div className="relative z-10 flex flex-1 items-center justify-center">
          <motion.div
            initial={prefersReducedMotion ? false : { x: -40, opacity: 1 }}
            animate={
              prefersReducedMotion ? { opacity: 1 } : { x: [-40, 10, 140], opacity: [1, 1, 0.25] }
            }
            transition={{ duration: 2.0, ease: "easeInOut" }}
            className="flex items-center gap-3"
          >
            {leaver ? (
              <div
                className="h-24 w-24 overflow-hidden rounded-pill bg-surface-elevated shadow-float sm:h-28 sm:w-28"
                style={{ border: `4px solid ${leaver.color}` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={leaver.uri} alt={leaver.name} className="h-full w-full object-cover" />
              </div>
            ) : null}
            <motion.span
              animate={prefersReducedMotion ? undefined : { rotate: [0, 26, -12, 26, 0] }}
              transition={{ duration: 0.7, repeat: Infinity }}
              className="text-4xl sm:text-5xl"
              aria-hidden="true"
            >
              👋
            </motion.span>
          </motion.div>
        </div>
      </div>
    );
  }

  // Settlement stage (circle + who pays whom)
  if (scene.type === "settle") {
    const settlePayload = scene.payload as SettleScenePayload;
    return (
      <FullScreenSettlementStage
        settlements={settlePayload.settlements}
        memberBalances={memberBalances}
        avatarById={avatarById}
        memberNameById={memberNameById}
        prefersReducedMotion={prefersReducedMotion}
      />
    );
  }

  // Final Whole-Trip Detailed Summary Outro
  const outroPayload = scene.payload as OutroScenePayload;
  return (
    <FullScreenDetailedSummaryOutro
      payload={outroPayload}
      dateRange={formatDateRange(tripStartDate, tripEndDate)}
      totalSpentMinor={totalSpentMinor}
      plannedTotalMinor={plannedTotalMinor}
      memberBalances={memberBalances}
      categorySummary={categorySummary}
      avatarById={avatarById}
      memberNameById={memberNameById}
      prefersReducedMotion={prefersReducedMotion}
    />
  );
}

function FullScreenExpenseScene({
  payload,
  avatarById,
  memberNameById,
  prefersReducedMotion,
}: {
  payload: ExpenseScenePayload;
  avatarById: Map<string, AvatarLookupEntry>;
  memberNameById: Map<string, string>;
  prefersReducedMotion: boolean;
}) {
  const headline = payload.expenses[0];
  const payerId = headline?.paidBy ?? "";
  const payerName = memberNameById.get(payerId) ?? "Member";
  const payerAmount = headline ? formatPaiseToINR(headline.amountMinor) : "";
  const payerAv = avatarById.get(payerId);

  const participants = Array.from(
    new Set(payload.expenses.flatMap((e) => [e.paidBy, ...e.participants]))
  ).slice(0, 5);

  // 1. RESTAURANT FULL-SCREEN SCENARIO (table, plates, steam, chewing avatars, coin pop)
  if (payload.sceneKind === "restaurant") {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#FFF7ED] via-[#FFEDD5] to-[#FED7AA] p-4 dark:from-[#1F1510] dark:via-[#2C1B12] dark:to-[#1C120D] sm:p-6">
        {/* Pendant lamps & dining room backdrop */}
        <svg
          viewBox="0 0 1600 900"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {/* Warm pendant lamps */}
          {[420, 800, 1180].map((lx) => (
            <g key={lx}>
              <line x1={lx} y1="0" x2={lx} y2="120" stroke="#92400E" strokeWidth="5" />
              <path
                d={`M ${lx - 50} 150 L ${lx - 20} 115 L ${lx + 20} 115 L ${lx + 50} 150 Z`}
                fill="#F59E0B"
              />
              <ellipse cx={lx} cy="210" rx="110" ry="50" fill="#FEF08A" opacity="0.22" />
            </g>
          ))}

          {/* Big wooden dining table */}
          <rect x="200" y="540" width="1200" height="44" rx="16" fill="#B45309" />
          <rect x="280" y="584" width="38" height="240" rx="8" fill="#78350F" />
          <rect x="1282" y="584" width="38" height="240" rx="8" fill="#78350F" />

          {/* Plates + bowls + rising steam along the table */}
          {[400, 660, 940, 1200].map((px, idx) => (
            <g key={px}>
              <ellipse
                cx={px}
                cy="534"
                rx="74"
                ry="18"
                fill="#FFFFFF"
                stroke="#E2E8F0"
                strokeWidth="4"
              />
              <ellipse cx={px} cy="532" rx="44" ry="10" fill="#F97316" opacity="0.75" />
              <motion.path
                d={`M ${px - 18} 508 Q ${px - 32} 465 ${px - 10} 425`}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="5"
                strokeLinecap="round"
                animate={prefersReducedMotion ? undefined : { y: [0, -28], opacity: [0.85, 0] }}
                transition={{ duration: 1.4, delay: idx * 0.2, repeat: Infinity }}
              />
              <motion.path
                d={`M ${px + 18} 504 Q ${px + 32} 460 ${px + 10} 420`}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="5"
                strokeLinecap="round"
                animate={prefersReducedMotion ? undefined : { y: [0, -28], opacity: [0.85, 0] }}
                transition={{ duration: 1.6, delay: idx * 0.2 + 0.3, repeat: Infinity }}
              />
            </g>
          ))}
        </svg>

        {/* Top context badge (single clean chip) */}
        <div className="relative z-10 flex items-center pt-0.5">
          <Badge
            variant="default"
            className="gap-1.5 bg-accent px-3 py-1 text-xs font-extrabold text-white shadow-soft"
          >
            <Utensils className="h-3.5 w-3.5" />
            {payload.stopName}
          </Badge>
        </div>

        {/* Seated crew avatars chewing around the table */}
        <div className="relative z-10 flex items-center justify-center gap-4 sm:gap-8">
          {participants.map((id, idx) => {
            const av = avatarById.get(id);
            if (!av) return null;
            return (
              <motion.div
                key={id}
                animate={
                  prefersReducedMotion ? undefined : { scaleY: [1, 0.92, 1.04, 1], y: [0, 4, 0] }
                }
                transition={{ duration: 0.65, delay: idx * 0.12, repeat: Infinity }}
                className="flex flex-col items-center gap-1"
              >
                <div
                  className="relative h-16 w-16 overflow-hidden rounded-pill bg-surface-elevated shadow-float sm:h-24 sm:w-24"
                  style={{ border: `4px solid ${av.color}` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={av.uri} alt={av.name} className="h-full w-full object-cover" />
                </div>
                <span className="rounded-pill bg-surface-elevated/90 px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-sm">
                  {av.name}
                </span>
              </motion.div>
            );
          })}
        </div>

        {/* Single focused bottom bill strip */}
        <div className="bg-surface-elevated/92 relative z-10 mx-auto flex w-full max-w-lg items-center justify-between gap-3 rounded-sheet border border-border px-4 py-2.5 shadow-soft backdrop-blur-md">
          {payload.captions.length <= 1 && headline ? (
            <>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-ink">{headline.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {formatSplitDetail(headline, payerName)}
                </p>
              </div>
              <motion.span
                initial={prefersReducedMotion ? false : { scale: 0.7 }}
                animate={prefersReducedMotion ? undefined : { scale: [0.85, 1.12, 1] }}
                transition={{ duration: 0.45 }}
                className="shrink-0 rounded-pill bg-warning px-3 py-1 font-mono text-xs font-extrabold text-white shadow-sm sm:text-sm"
              >
                {payerAmount}
              </motion.span>
            </>
          ) : (
            <ul className="space-y-0.5 text-xs font-semibold text-ink sm:text-sm">
              {payload.captions.slice(0, 3).map((cap) => (
                <li key={cap} className="truncate">
                  • {cap}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  // 2. HOTEL FULL-SCREEN SCENARIO (hotel facade, moon/stars, sleeping avatars with floating "Z")
  if (payload.sceneKind === "hotel") {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0F172A] via-[#1E1B4B] to-[#312E81] p-4 text-white sm:p-6">
        <svg
          viewBox="0 0 1600 900"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {/* Crescent Moon & Twinkling Stars */}
          <circle cx="1360" cy="145" r="56" fill="#FDE047" />
          <circle cx="1386" cy="128" r="50" fill="#18184B" />
          {[180, 340, 560, 740, 1020, 1180, 1460].map((sx, i) => (
            <motion.circle
              key={sx}
              cx={sx}
              cy={90 + (i % 3) * 55}
              r={i % 2 === 0 ? 4 : 3}
              fill="#F8FAFC"
              animate={prefersReducedMotion ? undefined : { opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.5, delay: i * 0.2, repeat: Infinity }}
            />
          ))}

          {/* Hotel Building Silhouette */}
          <rect
            x="440"
            y="210"
            width="720"
            height="580"
            rx="22"
            fill="#3730A3"
            stroke="#6366F1"
            strokeWidth="4"
          />
          <rect x="520" y="155" width="560" height="60" rx="12" fill="#4F46E5" />
          <text x="800" y="196" textAnchor="middle" fontSize="28" fontWeight="800" fill="#FEF08A">
            HOTEL STAY
          </text>
          {/* Lit arched hotel windows */}
          {[520, 730, 940].map((wx) =>
            [270, 410].map((wy) => (
              <rect
                key={`${wx}-${wy}`}
                x={wx}
                y={wy}
                width="140"
                height="96"
                rx="16"
                fill="#FDE047"
                opacity="0.88"
              />
            ))
          )}
        </svg>

        <div className="relative z-10 flex items-center pt-0.5">
          <Badge className="gap-1.5 bg-indigo-500 px-3 py-1 text-xs font-extrabold text-white shadow-soft">
            <BedDouble className="h-3.5 w-3.5" />
            {payload.stopName} Stay
          </Badge>
        </div>

        {/* Sleeping crew avatars + floating Zzz */}
        <div className="relative z-10 flex items-center justify-center gap-5 sm:gap-8">
          {participants.map((id, idx) => {
            const av = avatarById.get(id);
            if (!av) return null;
            return (
              <div key={id} className="relative flex flex-col items-center gap-1.5">
                {!prefersReducedMotion ? (
                  <motion.span
                    className="absolute -right-3 -top-5 text-sm font-extrabold text-indigo-200 sm:text-base"
                    animate={{ y: [0, -14], opacity: [1, 0] }}
                    transition={{ duration: 1.6, delay: idx * 0.25, repeat: Infinity }}
                  >
                    zZ
                  </motion.span>
                ) : null}
                <div
                  className="h-16 w-16 overflow-hidden rounded-pill bg-slate-900 shadow-float sm:h-24 sm:w-24"
                  style={{ border: `4px solid ${av.color}` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={av.uri}
                    alt={av.name}
                    className="h-full w-full object-cover opacity-90"
                  />
                </div>
                <span className="rounded-pill bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-100">
                  {av.name}
                </span>
              </div>
            );
          })}
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-lg items-center justify-between gap-3 rounded-sheet border border-white/15 bg-slate-950/80 px-4 py-2.5 text-white backdrop-blur-md">
          {payload.captions.length <= 1 && headline ? (
            <>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">{headline.title}</p>
                <p className="truncate text-xs text-slate-300">
                  {formatSplitDetail(headline, payerName)}
                </p>
              </div>
              <span className="shrink-0 rounded-pill bg-indigo-500 px-3 py-1 font-mono text-xs font-extrabold text-white sm:text-sm">
                {payerAmount}
              </span>
            </>
          ) : (
            <ul className="space-y-0.5 text-xs font-semibold sm:text-sm">
              {payload.captions.slice(0, 3).map((cap) => (
                <li key={cap} className="truncate">
                  • {cap}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  // 3. RIDE / ACTIVITIES / SHOPPING / GENERIC FULL-SCREEN SCENARIOS
  const themeMap = {
    ride: {
      bg: "from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A] dark:from-[#1A160B] dark:via-[#261E0C] dark:to-[#1F1707]",
      label: `Ride & Transit · ${payload.stopName}`,
      icon: <Car className="h-4 w-4 text-warning" />,
    },
    fun: {
      bg: "from-[#ECFDF5] via-[#D1FAE5] to-[#A7F3D0] dark:from-[#0A1F18] dark:via-[#0D2B22] dark:to-[#071D17]",
      label: `Tickets & Activities · ${payload.stopName}`,
      icon: <Ticket className="h-4 w-4 text-positive" />,
    },
    shop: {
      bg: "from-[#FDF2F8] via-[#FCE7F3] to-[#FBCFE8] dark:from-[#26101B] dark:via-[#321224] dark:to-[#240D19]",
      label: `Bazaar & Shopping · ${payload.stopName}`,
      icon: <ShoppingBag className="h-4 w-4 text-pink-500" />,
    },
    generic: {
      bg: "from-[#F8FAFC] via-[#EEF2FF] to-[#E2E8F0] dark:from-[#0F172A] dark:via-[#161D35] dark:to-[#1E293B]",
      label: `Shared Expense · ${payload.stopName}`,
      icon: <Receipt className="h-4 w-4 text-primary" />,
    },
  } as const;

  const theme = themeMap[payload.sceneKind];

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b p-4 sm:p-6 ${theme.bg}`}
    >
      {/* Background motif SVG per kind */}
      <svg
        viewBox="0 0 1600 900"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {payload.sceneKind === "ride" ? (
          <g>
            <rect x="0" y="610" width="1600" height="290" fill="#334155" opacity="0.88" />
            <motion.line
              x1="0"
              y1="740"
              x2="1600"
              y2="740"
              stroke="#FDE047"
              strokeWidth="12"
              strokeDasharray="60 50"
              animate={prefersReducedMotion ? undefined : { strokeDashoffset: [0, -110] }}
              transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }}
            />
          </g>
        ) : payload.sceneKind === "fun" ? (
          <g>
            {!prefersReducedMotion
              ? CONFETTI_POINTS.map((c, idx) => (
                  <motion.circle
                    key={idx}
                    cx={c.x}
                    cy={c.y}
                    r="12"
                    fill={c.color}
                    animate={{ y: [0, 240, 0], opacity: [0.3, 0.95, 0.3] }}
                    transition={{ duration: 2.2, delay: c.delay, repeat: Infinity }}
                  />
                ))
              : null}
            <rect
              x="480"
              y="250"
              width="640"
              height="260"
              rx="28"
              fill="#10B981"
              opacity="0.22"
              stroke="#10B981"
              strokeWidth="6"
              strokeDasharray="18 14"
            />
          </g>
        ) : payload.sceneKind === "shop" ? (
          <g>
            <rect x="470" y="290" width="240" height="280" rx="26" fill="#EC4899" opacity="0.22" />
            <rect x="890" y="290" width="240" height="280" rx="26" fill="#8B5CF6" opacity="0.22" />
          </g>
        ) : (
          <rect
            x="520"
            y="210"
            width="560"
            height="460"
            rx="24"
            fill="#6366F1"
            opacity="0.12"
            stroke="#6366F1"
            strokeWidth="4"
            strokeDasharray="14 10"
          />
        )}
      </svg>

      <div className="relative z-10 flex items-center pt-0.5">
        <Badge
          variant="secondary"
          className="gap-1.5 bg-surface-elevated/95 px-3 py-1 text-xs font-extrabold shadow-soft"
        >
          {theme.icon}
          {theme.label}
        </Badge>
      </div>

      {/* Crew & Hero Focus */}
      <div className="relative z-10 flex items-center justify-center gap-4 sm:gap-7">
        {payerAv ? (
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, -8, 0] }}
            transition={{ duration: 1.1, repeat: Infinity }}
            className="flex flex-col items-center gap-1"
          >
            <div
              className="h-20 w-20 overflow-hidden rounded-pill bg-surface-elevated shadow-float sm:h-28 sm:w-28"
              style={{ border: `4px solid ${payerAv.color}` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={payerAv.uri} alt={payerAv.name} className="h-full w-full object-cover" />
            </div>
            <span className="rounded-pill bg-surface-elevated/90 px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-sm">
              {payerAv.name}
            </span>
          </motion.div>
        ) : null}

        <div className="flex -space-x-3">
          {participants
            .filter((id) => id !== payerId)
            .map((id) => {
              const av = avatarById.get(id);
              if (!av) return null;
              return (
                <div
                  key={id}
                  className="h-14 w-14 overflow-hidden rounded-pill bg-surface-elevated shadow-soft sm:h-20 sm:w-20"
                  style={{ border: `3.5px solid ${av.color}` }}
                  title={av.name}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={av.uri} alt={av.name} className="h-full w-full object-cover" />
                </div>
              );
            })}
        </div>
      </div>

      <div className="bg-surface-elevated/92 relative z-10 mx-auto flex w-full max-w-lg items-center justify-between gap-3 rounded-sheet border border-border px-4 py-2.5 shadow-soft backdrop-blur-md">
        {payload.captions.length <= 1 && headline ? (
          <>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-ink">{headline.title}</p>
              <p className="truncate text-xs text-muted-foreground">
                {formatSplitDetail(headline, payerName)}
              </p>
            </div>
            <span className="shrink-0 rounded-pill bg-primary px-3 py-1 font-mono text-xs font-extrabold text-white shadow-sm sm:text-sm">
              {payerAmount}
            </span>
          </>
        ) : (
          <ul className="space-y-0.5 text-xs font-semibold text-ink sm:text-sm">
            {payload.captions.slice(0, 3).map((cap) => (
              <li key={cap} className="truncate">
                • {cap}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function FullScreenSettlementStage({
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

      {/* Main Circular Settlement SVG + Transfer Cards */}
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

function FullScreenDetailedSummaryOutro({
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
      {/* Decorative celebration particles */}
      {!prefersReducedMotion ? (
        <svg
          viewBox="0 0 1600 900"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {CONFETTI_POINTS.map((c, idx) => (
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

      {/* Header + 4 Key Trip Metrics */}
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

      {/* 2-Column Detailed Breakdown: Categories (Left) + Traveler Ledger & Transfers (Right) */}
      <div className="relative z-10 grid flex-1 items-center gap-3 pt-2 md:grid-cols-12">
        {/* Spend by Category Bars */}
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

        {/* Final Balances & Settle Transfers */}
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
