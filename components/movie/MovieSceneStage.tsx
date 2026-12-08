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

interface MovieSceneStageProps {
  scene: Scene;
  tripStartDate?: string | null;
  tripEndDate?: string | null;
  totalSpentMinor?: number;
  avatarById: Map<string, AvatarLookupEntry>;
  memberNameById: Map<string, string>;
  prefersReducedMotion: boolean;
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

const CONFETTI_SPECS = [
  { x: 24, y: 18, color: "#4F46E5", delay: 0 },
  { x: 56, y: 12, color: "#FF6B4A", delay: 0.12 },
  { x: 92, y: 24, color: "#10B981", delay: 0.2 },
  { x: 132, y: 14, color: "#F59E0B", delay: 0.08 },
  { x: 168, y: 20, color: "#EC4899", delay: 0.16 },
  { x: 204, y: 15, color: "#6366F1", delay: 0.24 },
] as const;

/**
 * Renders animated, story-rich scene overlays inside the TripMovie stage
 * for intro title card, restaurant, hotel, ride, activities, shopping, generic,
 * join/leave character entrances, and circular settlement outro.
 */
export function MovieSceneStage({
  scene,
  tripStartDate,
  tripEndDate,
  totalSpentMinor,
  avatarById,
  memberNameById,
  prefersReducedMotion,
}: MovieSceneStageProps) {
  switch (scene.type) {
    case "intro": {
      const p = scene.payload as IntroScenePayload;
      const dateRange = formatDateRange(tripStartDate, tripEndDate);
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Trip Movie · {p.dayCount} Days
            </span>
            {dateRange ? (
              <Badge variant="secondary" className="font-mono text-[11px]">
                {dateRange}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                {p.title}
              </h3>
              <p className="text-xs text-muted-foreground">
                {p.origin} → {p.destination} · {p.stopNames.length} stops · {p.memberCount}{" "}
                travelers
              </p>
            </div>
            {typeof totalSpentMinor === "number" ? (
              <div className="rounded-card border border-primary/20 bg-primary/10 px-3 py-1.5 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                  Total spent
                </p>
                <Money paise={totalSpentMinor} tone="neutral" className="text-sm font-extrabold" />
              </div>
            ) : null}
          </div>
        </div>
      );
    }

    case "travel": {
      const p = scene.payload as TravelScenePayload;
      return (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">On the move</p>
            <p className="text-sm font-extrabold text-ink sm:text-base">
              {p.fromStopName} → {p.toStopName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {p.distanceKm !== null ? (
              <span className="font-mono text-xs text-muted-foreground">{p.distanceKm} km</span>
            ) : null}
            <ModeChip mode={p.mode} />
          </div>
        </div>
      );
    }

    case "arrive": {
      const p = scene.payload as ArriveScenePayload;
      return (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
            <MapPin className="h-3.5 w-3.5" />
            Arrived at Stop {p.stopIndex + 1}
          </div>
          <p className="text-base font-extrabold text-ink">{p.stopName}</p>
          {p.notes ? <p className="line-clamp-1 text-xs text-muted-foreground">{p.notes}</p> : null}
        </div>
      );
    }

    case "expense": {
      const p = scene.payload as ExpenseScenePayload;
      return (
        <ExpenseSceneIllustration
          payload={p}
          avatarById={avatarById}
          memberNameById={memberNameById}
          prefersReducedMotion={prefersReducedMotion}
        />
      );
    }

    case "join": {
      const p = scene.payload as MembershipScenePayload;
      const actor = avatarById.get(p.memberId);
      return (
        <div className="flex items-center gap-3 overflow-hidden">
          <motion.div
            initial={prefersReducedMotion ? false : { x: -130, opacity: 0 }}
            animate={
              prefersReducedMotion ? { opacity: 1 } : { x: 0, y: [0, -6, 0, -4, 0], opacity: 1 }
            }
            transition={{ duration: 0.65, ease: "easeOut" }}
            className="flex shrink-0 items-center gap-2"
          >
            {actor ? (
              <div
                className="h-11 w-11 overflow-hidden rounded-pill bg-surface shadow-sm"
                style={{ border: `2.5px solid ${actor.color}` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={actor.uri} alt={actor.name} className="h-full w-full object-cover" />
              </div>
            ) : null}
          </motion.div>

          <div className="min-w-0 flex-1">
            <Badge variant="positive" className="mb-1 text-[10px]">
              Crew Update · Day {p.dayNumber}
            </Badge>
            <p className="text-sm font-extrabold text-ink">
              {p.memberName} joined on Day {p.dayNumber}
            </p>
            {p.stopName ? (
              <p className="text-xs text-muted-foreground">Met up near {p.stopName}</p>
            ) : null}
          </div>
        </div>
      );
    }

    case "leave": {
      const p = scene.payload as MembershipScenePayload;
      const actor = avatarById.get(p.memberId);
      return (
        <div className="flex items-center justify-between gap-3 overflow-hidden">
          <div>
            <Badge variant="warning" className="mb-1 text-[10px]">
              Farewell · Day {p.dayNumber}
            </Badge>
            <p className="text-sm font-extrabold text-ink">
              {p.memberName} waved goodbye &amp; headed home
            </p>
            {p.stopName ? (
              <p className="text-xs text-muted-foreground">Departed after {p.stopName}</p>
            ) : null}
          </div>

          <motion.div
            initial={prefersReducedMotion ? false : { x: 0, opacity: 1 }}
            animate={
              prefersReducedMotion ? { opacity: 1 } : { x: [0, 14, 72], opacity: [1, 1, 0.25] }
            }
            transition={{ duration: 1.8, ease: "easeInOut" }}
            className="flex shrink-0 items-center gap-1"
          >
            <motion.span
              animate={prefersReducedMotion ? undefined : { rotate: [0, 22, -14, 22, 0] }}
              transition={{ duration: 0.7, repeat: Infinity }}
              className="inline-block text-lg"
              aria-hidden="true"
            >
              👋
            </motion.span>
            {actor ? (
              <div
                className="h-11 w-11 overflow-hidden rounded-pill bg-surface shadow-sm"
                style={{ border: `2.5px solid ${actor.color}` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={actor.uri} alt={actor.name} className="h-full w-full object-cover" />
              </div>
            ) : null}
          </motion.div>
        </div>
      );
    }

    case "settle":
    case "outro": {
      const settlements =
        scene.type === "settle"
          ? (scene.payload as SettleScenePayload).settlements
          : (scene.payload as OutroScenePayload).settlements;
      const title =
        scene.type === "outro"
          ? `${(scene.payload as OutroScenePayload).tripName} · Final Settlement`
          : "Smart Settlement Circle";

      return (
        <SettlementCircleOutro
          title={title}
          settlements={settlements}
          avatarById={avatarById}
          memberNameById={memberNameById}
          prefersReducedMotion={prefersReducedMotion}
        />
      );
    }
  }
}

function ExpenseSceneIllustration({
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
  const participants = Array.from(
    new Set(payload.expenses.flatMap((e) => [e.paidBy, ...e.participants]))
  ).slice(0, 4);

  if (payload.sceneKind === "restaurant") {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {/* Animated Table, Plates & Steam */}
          <svg viewBox="0 0 110 64" className="h-14 w-24 shrink-0" aria-hidden="true">
            <rect x="10" y="38" width="90" height="8" rx="4" fill="#D97706" />
            <rect x="24" y="46" width="6" height="14" rx="2" fill="#92400E" />
            <rect x="80" y="46" width="6" height="14" rx="2" fill="#92400E" />
            <ellipse
              cx="34"
              cy="36"
              rx="11"
              ry="4"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />
            <ellipse
              cx="74"
              cy="36"
              rx="11"
              ry="4"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />
            <motion.path
              d="M31 28 Q28 21 33 14"
              fill="none"
              stroke="#94A3B8"
              strokeWidth="2"
              strokeLinecap="round"
              animate={prefersReducedMotion ? undefined : { y: [0, -6], opacity: [0.85, 0] }}
              transition={{ duration: 1.2, repeat: Infinity }}
            />
            <motion.path
              d="M74 28 Q78 21 72 13"
              fill="none"
              stroke="#94A3B8"
              strokeWidth="2"
              strokeLinecap="round"
              animate={prefersReducedMotion ? undefined : { y: [0, -6], opacity: [0.85, 0] }}
              transition={{ duration: 1.4, delay: 0.2, repeat: Infinity }}
            />
          </svg>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-accent">
              <Utensils className="h-3.5 w-3.5" />
              <span>
                {payerName} paid {payerAmount}
              </span>
              <motion.span
                initial={prefersReducedMotion ? false : { scale: 0, y: 6 }}
                animate={prefersReducedMotion ? undefined : { scale: [0.7, 1.2, 1], y: [4, -4, 0] }}
                transition={{ duration: 0.55 }}
                className="inline-flex h-5 w-5 items-center justify-center rounded-pill bg-warning text-[10px] font-extrabold text-white"
              >
                ₹
              </motion.span>
            </div>
            <ul className="mt-0.5 space-y-0.5 text-xs font-medium text-ink">
              {payload.captions.slice(0, 3).map((c) => (
                <li key={c} className="truncate">
                  • {c}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex shrink-0 -space-x-1.5">
          {participants.map((id, idx) => {
            const av = avatarById.get(id);
            if (!av) return null;
            return (
              <motion.div
                key={id}
                animate={
                  prefersReducedMotion ? undefined : { scaleY: [1, 0.92, 1.04, 1], y: [0, 1.5, 0] }
                }
                transition={{ duration: 0.65, delay: idx * 0.1, repeat: Infinity }}
                className="h-8 w-8 overflow-hidden rounded-pill bg-surface shadow-sm"
                style={{ border: `2px solid ${av.color}` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={av.uri} alt={av.name} className="h-full w-full object-cover" />
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }

  if (payload.sceneKind === "hotel") {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {/* Hotel + Moon + Stars + Floating "Z" */}
          <svg viewBox="0 0 110 68" className="h-14 w-24 shrink-0" aria-hidden="true">
            <rect x="4" y="4" width="102" height="60" rx="10" fill="#1E1B4B" />
            <circle cx="88" cy="17" r="7" fill="#FDE047" />
            <circle cx="91" cy="15" r="6" fill="#1E1B4B" />
            <circle cx="22" cy="14" r="1.5" fill="#F8FAFC" />
            <circle cx="38" cy="10" r="1.2" fill="#F8FAFC" />
            <rect x="26" y="20" width="44" height="44" rx="4" fill="#4F46E5" />
            <rect x="33" y="27" width="8" height="8" rx="1.5" fill="#FDE047" />
            <rect x="47" y="27" width="8" height="8" rx="1.5" fill="#FDE047" />
            <rect x="33" y="40" width="8" height="8" rx="1.5" fill="#FDE047" />
            <rect x="47" y="40" width="8" height="8" rx="1.5" fill="#FDE047" />
            <motion.text
              x="74"
              y="32"
              fontSize="11"
              fontWeight="800"
              fill="#E0E7FF"
              animate={prefersReducedMotion ? undefined : { y: [0, -8], opacity: [1, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              z
            </motion.text>
            <motion.text
              x="81"
              y="24"
              fontSize="13"
              fontWeight="800"
              fill="#C7D2FE"
              animate={prefersReducedMotion ? undefined : { y: [0, -9], opacity: [1, 0] }}
              transition={{ duration: 1.7, delay: 0.4, repeat: Infinity }}
            >
              Z
            </motion.text>
          </svg>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <BedDouble className="h-3.5 w-3.5" />
              <span>
                Stay · {payerName} paid {payerAmount}
              </span>
            </div>
            <ul className="mt-0.5 space-y-0.5 text-xs font-medium text-ink">
              {payload.captions.slice(0, 3).map((c) => (
                <li key={c} className="truncate">
                  • {c}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // Ride, Fun (activities + ticket/confetti), Shop (bags), Generic (receipt)
  const iconBadge =
    payload.sceneKind === "ride" ? (
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-warning/15 text-warning">
        <Car className="h-5 w-5" />
      </span>
    ) : payload.sceneKind === "fun" ? (
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-positive/15 text-positive">
        <Ticket className="h-5 w-5" />
      </span>
    ) : payload.sceneKind === "shop" ? (
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-pink-500/15 text-pink-500">
        <ShoppingBag className="h-5 w-5" />
      </span>
    ) : (
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-secondary text-ink">
        <Receipt className="h-5 w-5" />
      </span>
    );

  return (
    <div className="relative flex items-center gap-3 overflow-hidden">
      {payload.sceneKind === "fun" && !prefersReducedMotion ? (
        <div className="pointer-events-none absolute right-2 top-0 h-12 w-24" aria-hidden="true">
          {CONFETTI_SPECS.slice(0, 4).map((c, idx) => (
            <motion.span
              key={idx}
              className="absolute h-2 w-2 rounded-full"
              style={{ left: `${idx * 18 + 6}px`, backgroundColor: c.color }}
              animate={{ y: [0, 26], opacity: [1, 0], rotate: [0, 180] }}
              transition={{ duration: 1.2, delay: c.delay, repeat: Infinity }}
            />
          ))}
        </div>
      ) : null}

      {iconBadge}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-primary">
          {payerName} paid {payerAmount} · Day {payload.dayNumber}
        </p>
        <ul className="mt-0.5 space-y-0.5 text-xs font-medium text-ink">
          {payload.captions.slice(0, 3).map((c) => (
            <li key={c} className="truncate">
              • {c}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SettlementCircleOutro({
  title,
  settlements,
  avatarById,
  memberNameById,
  prefersReducedMotion,
}: {
  title: string;
  settlements: Array<{ from: string; to: string; amountMinor: number }>;
  avatarById: Map<string, AvatarLookupEntry>;
  memberNameById: Map<string, string>;
  prefersReducedMotion: boolean;
}) {
  const members = Array.from(avatarById.entries()).slice(0, 6);
  const cx = 120;
  const cy = 62;
  const radius = 44;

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
      : `${settlements.length} ${settlements.length === 1 ? "payment" : "payments"}`;

  return (
    <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Circle Graph of Member Avatars + Animated Arrows */}
      <svg viewBox="0 0 240 124" className="h-24 w-48 shrink-0" aria-hidden="true">
        <defs>
          <marker
            id="movie-settle-arrow"
            markerWidth="6"
            markerHeight="6"
            refX="5"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L6,3 L0,6 Z" fill="#10B981" />
          </marker>
        </defs>

        {/* Confetti specks */}
        {!prefersReducedMotion
          ? CONFETTI_SPECS.map((c, idx) => (
              <motion.circle
                key={idx}
                cx={c.x}
                cy={c.y}
                r="3"
                fill={c.color}
                animate={{ y: [0, 14, 0], opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.6, delay: c.delay, repeat: Infinity }}
              />
            ))
          : null}

        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="rgba(99,102,241,0.2)"
          strokeWidth="1.5"
        />

        {settlements.slice(0, 4).map((t, idx) => {
          const from = posById.get(t.from);
          const to = posById.get(t.to);
          if (!from || !to) return null;
          const mx = (from.x + to.x) / 2;
          const my = (from.y + to.y) / 2;
          return (
            <g key={`${t.from}-${t.to}-${idx}`}>
              <motion.line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="#10B981"
                strokeWidth="2.5"
                markerEnd="url(#movie-settle-arrow)"
                initial={prefersReducedMotion ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.65, delay: idx * 0.18 }}
              />
              <rect
                x={mx - 22}
                y={my - 8}
                width="44"
                height="15"
                rx="7"
                fill="#0B1020"
                opacity="0.82"
              />
              <text
                x={mx}
                y={my + 2.5}
                textAnchor="middle"
                fontSize="8"
                fontWeight="700"
                fill="#FFFFFF"
              >
                {formatPaiseToINR(t.amountMinor)}
              </text>
            </g>
          );
        })}

        {members.map(([id, av]) => {
          const pos = posById.get(id)!;
          return (
            <g key={id} transform={`translate(${pos.x}, ${pos.y})`}>
              <circle r="13" fill={av.color} stroke="#FFFFFF" strokeWidth="2" />
              <clipPath id={`clip-circle-${id}`}>
                <circle r="11" cx="0" cy="0" />
              </clipPath>
              <image
                href={av.uri}
                x="-11"
                y="-11"
                width="22"
                height="22"
                clipPath={`url(#clip-circle-${id})`}
              />
            </g>
          );
        })}
      </svg>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="positive">{paymentLabel}</Badge>
          <span className="truncate text-xs font-bold text-ink">{title}</span>
        </div>
        {settlements.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Zero transfers needed — everyone broke even!
          </p>
        ) : (
          <ul className="space-y-0.5 text-xs font-semibold text-ink">
            {settlements.slice(0, 3).map((t, idx) => (
              <li key={idx} className="flex items-center justify-between gap-2">
                <span className="truncate">
                  {memberNameById.get(t.from) ?? "Member"} → {memberNameById.get(t.to) ?? "Member"}
                </span>
                <Money paise={t.amountMinor} tone="positive" className="text-xs" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
