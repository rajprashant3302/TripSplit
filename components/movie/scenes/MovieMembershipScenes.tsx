"use client";

import { motion } from "framer-motion";

import { Badge } from "@/components/ui/badge";
import type { MembershipScenePayload } from "@/lib/movie/buildTimeline";
import type { AvatarLookupEntry } from "./stage-types";

export function MovieJoinScene({
  payload,
  avatarById,
  prefersReducedMotion,
}: {
  payload: MembershipScenePayload;
  avatarById: Map<string, AvatarLookupEntry>;
  prefersReducedMotion: boolean;
}) {
  const joiner = avatarById.get(payload.memberId);
  const others = Array.from(avatarById.entries())
    .filter(([id]) => id !== payload.memberId)
    .slice(0, 3);

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#E0F2FE] via-[#ECFDF5] to-[#D1FAE5] p-5 dark:from-[#0F172A] dark:via-[#112432] dark:to-[#0D2E28]">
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
          {payload.memberName} joined · Day {payload.dayNumber}
          {payload.stopName ? ` (${payload.stopName})` : ""}
        </Badge>
      </div>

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

export function MovieLeaveScene({
  payload,
  avatarById,
  prefersReducedMotion,
}: {
  payload: MembershipScenePayload;
  avatarById: Map<string, AvatarLookupEntry>;
  prefersReducedMotion: boolean;
}) {
  const leaver = avatarById.get(payload.memberId);

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#FEF3C7] via-[#FDE68A]/50 to-[#F3EAD4] p-5 dark:from-[#1E1B4B] dark:via-[#231F48] dark:to-[#181B30]">
      <div className="relative z-10 flex pt-1">
        <Badge
          variant="warning"
          className="px-3.5 py-1 text-xs font-extrabold shadow-soft sm:text-sm"
        >
          {payload.memberName} left · Day {payload.dayNumber}
          {payload.stopName ? ` (${payload.stopName})` : ""}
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
