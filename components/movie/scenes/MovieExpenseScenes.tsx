"use client";

import { motion } from "framer-motion";
import { BedDouble, Car, Receipt, ShoppingBag, Ticket, Utensils } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatPaiseToINR } from "@/components/ui-kit";
import type { ExpenseSceneItem, ExpenseScenePayload } from "@/lib/movie/buildTimeline";
import {
  formatMovieSplitDetail,
  MOVIE_CONFETTI_POINTS,
  type AvatarLookupEntry,
} from "./stage-types";

function ExpenseBottomStrip({
  headline,
  captions,
  payerName,
  payerAmount,
  badgeClass,
  dark = false,
  animateAmount = false,
  prefersReducedMotion,
}: {
  headline?: ExpenseSceneItem;
  captions: readonly string[];
  payerName: string;
  payerAmount: string;
  badgeClass: string;
  dark?: boolean;
  animateAmount?: boolean;
  prefersReducedMotion: boolean;
}) {
  return (
    <div
      className={
        dark
          ? "relative z-10 mx-auto flex w-full max-w-lg items-center justify-between gap-3 rounded-sheet border border-white/15 bg-slate-950/80 px-4 py-2.5 text-white backdrop-blur-md"
          : "bg-surface-elevated/92 relative z-10 mx-auto flex w-full max-w-lg items-center justify-between gap-3 rounded-sheet border border-border px-4 py-2.5 shadow-soft backdrop-blur-md"
      }
    >
      {captions.length <= 1 && headline ? (
        <>
          <div className="min-w-0">
            <p className={`truncate text-sm font-extrabold ${dark ? "" : "text-ink"}`}>
              {headline.title}
            </p>
            <p className={`truncate text-xs ${dark ? "text-slate-300" : "text-muted-foreground"}`}>
              {formatMovieSplitDetail(headline, payerName)}
            </p>
          </div>
          <motion.span
            initial={animateAmount && !prefersReducedMotion ? { scale: 0.7 } : false}
            animate={
              animateAmount && !prefersReducedMotion ? { scale: [0.85, 1.12, 1] } : undefined
            }
            transition={{ duration: 0.45 }}
            className={`shrink-0 rounded-pill px-3 py-1 font-mono text-xs font-extrabold text-white shadow-sm sm:text-sm ${badgeClass}`}
          >
            {payerAmount}
          </motion.span>
        </>
      ) : (
        <ul className={`space-y-0.5 text-xs font-semibold sm:text-sm ${dark ? "" : "text-ink"}`}>
          {captions.slice(0, 3).map((cap) => (
            <li key={cap} className="truncate">
              • {cap}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Full-screen illustrated vignette per expense category so bills feel anchored to moments. */
export function FullScreenExpenseScene({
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

  if (payload.sceneKind === "restaurant") {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#FFF7ED] via-[#FFEDD5] to-[#FED7AA] p-4 dark:from-[#1F1510] dark:via-[#2C1B12] dark:to-[#1C120D] sm:p-6">
        <svg
          viewBox="0 0 1600 900"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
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
          <rect x="200" y="540" width="1200" height="44" rx="16" fill="#B45309" />
          <rect x="280" y="584" width="38" height="240" rx="8" fill="#78350F" />
          <rect x="1282" y="584" width="38" height="240" rx="8" fill="#78350F" />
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
            </g>
          ))}
        </svg>

        <div className="relative z-10 flex items-center pt-0.5">
          <Badge
            variant="default"
            className="gap-1.5 bg-accent px-3 py-1 text-xs font-extrabold text-white shadow-soft"
          >
            <Utensils className="h-3.5 w-3.5" />
            {payload.stopName}
          </Badge>
        </div>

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

        <ExpenseBottomStrip
          headline={headline}
          captions={payload.captions}
          payerName={payerName}
          payerAmount={payerAmount}
          badgeClass="bg-warning"
          animateAmount
          prefersReducedMotion={prefersReducedMotion}
        />
      </div>
    );
  }

  if (payload.sceneKind === "hotel") {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0F172A] via-[#1E1B4B] to-[#312E81] p-4 text-white sm:p-6">
        <svg
          viewBox="0 0 1600 900"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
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

        <ExpenseBottomStrip
          headline={headline}
          captions={payload.captions}
          payerName={payerName}
          payerAmount={payerAmount}
          badgeClass="bg-indigo-500"
          dark
          prefersReducedMotion={prefersReducedMotion}
        />
      </div>
    );
  }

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
              ? MOVIE_CONFETTI_POINTS.map((c, idx) => (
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

      <ExpenseBottomStrip
        headline={headline}
        captions={payload.captions}
        payerName={payerName}
        payerAmount={payerAmount}
        badgeClass="bg-primary"
        prefersReducedMotion={prefersReducedMotion}
      />
    </div>
  );
}
