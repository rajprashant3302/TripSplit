"use client";

import * as React from "react";
import { createAvatar } from "@dicebear/core";
import { adventurer } from "@dicebear/collection";
import { motion } from "framer-motion";
import {
  BedDouble,
  Car,
  Compass,
  Film,
  MapPin,
  Pause,
  Play,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Ticket,
  UserMinus,
  UserPlus,
  Utensils,
  Volume2,
  VolumeX,
} from "lucide-react";

import { VehicleSvgIcon } from "@/components/movie/VehicleIcons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPaiseToINR, ModeChip, Money } from "@/components/ui-kit";
import {
  buildTimeline,
  type ArriveScenePayload,
  type BuildTimelineInput,
  type ExpenseSceneKind,
  type ExpenseScenePayload,
  type IntroScenePayload,
  type MembershipScenePayload,
  type OutroScenePayload,
  type Scene,
  type SettleScenePayload,
  type TravelScenePayload,
} from "@/lib/movie/buildTimeline";
import {
  buildProjectedLegs,
  interpolateViewBox,
  MOVIE_VIEWBOX_HEIGHT,
  MOVIE_VIEWBOX_WIDTH,
  projectStopsToViewBox,
  resolveSceneCameraRect,
  type ProjectedLeg,
  type ProjectedStop,
  type ViewBoxRect,
} from "@/lib/movie/projection";
import { TRAVEL_MODE_COLORS } from "@/lib/route/map-geometry";
import { cn } from "@/lib/utils";

export interface TripMovieProps extends BuildTimelineInput {
  /** Optional prebuilt timeline scenes (otherwise built deterministically via buildTimeline). */
  scenes?: Scene[];
  /** Auto-start playback when mounted (defaults to false unless requested). */
  autoPlay?: boolean;
  className?: string;
}

const DEFAULT_MEMBER_COLORS = ["#4F46E5", "#FF6B4A", "#10B981", "#F59E0B", "#0EA5E9", "#EC4899"];

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function playSoftSceneChime(sceneType: Scene["type"]) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freqMap: Record<Scene["type"], number> = {
      intro: 523.25,
      travel: 392.0,
      arrive: 587.33,
      expense: 440.0,
      join: 659.25,
      leave: 349.23,
      settle: 523.25,
      outro: 783.99,
    };

    osc.type = "sine";
    osc.frequency.setValueAtTime(freqMap[sceneType] ?? 440, ctx.currentTime);
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Ignore WebAudio restrictions cleanly
  }
}

function getExpenseKindIcon(kind: ExpenseSceneKind) {
  switch (kind) {
    case "restaurant":
      return <Utensils className="h-3.5 w-3.5 text-accent" />;
    case "hotel":
      return <BedDouble className="h-3.5 w-3.5 text-primary" />;
    case "ride":
      return <Car className="h-3.5 w-3.5 text-warning" />;
    case "fun":
      return <Ticket className="h-3.5 w-3.5 text-positive" />;
    case "shop":
      return <ShoppingBag className="h-3.5 w-3.5 text-pink-500" />;
    default:
      return <Receipt className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}

const EXPENSE_KIND_LABEL: Record<ExpenseSceneKind, string> = {
  restaurant: "Dining",
  hotel: "Stay",
  ride: "Transit",
  fun: "Activity",
  shop: "Shopping",
  generic: "Expense",
};

interface TimedScene {
  scene: Scene;
  index: number;
  startMs: number;
  endMs: number;
}

export function TripMovie({
  trip,
  members,
  stops,
  expenses,
  settlements,
  scenes: prebuiltScenes,
  autoPlay = false,
  className,
}: TripMovieProps) {
  const timeline = React.useMemo(
    () =>
      prebuiltScenes ??
      buildTimeline({
        trip,
        members,
        stops,
        expenses,
        settlements,
      }),
    [prebuiltScenes, trip, members, stops, expenses, settlements]
  );

  // Cumulative timing windows so any currentMs maps O(n) cleanly to scene + progress
  const { timedScenes, totalDurationMs } = React.useMemo(() => {
    let cursor = 0;
    const rows: TimedScene[] = timeline.map((scene, index) => {
      const startMs = cursor;
      const endMs = cursor + Math.max(250, scene.durationMs);
      cursor = endMs;
      return { scene, index, startMs, endMs };
    });
    return { timedScenes: rows, totalDurationMs: Math.max(1, cursor) };
  }, [timeline]);

  // Pre-compute equirectangular 1600x900 projected stops + legs
  const projectedStops = React.useMemo(() => projectStopsToViewBox(stops), [stops]);
  const projectedByStopId = React.useMemo(() => {
    const map = new Map<string, ProjectedStop>();
    for (const ps of projectedStops) map.set(ps.stop.id, ps);
    return map;
  }, [projectedStops]);

  const projectedLegs = React.useMemo(() => buildProjectedLegs(projectedStops), [projectedStops]);

  // Pre-render DiceBear 'adventurer' SVG data URIs offline matched to member.color
  const avatarDataByMemberId = React.useMemo(() => {
    const map = new Map<string, { uri: string; color: string; name: string }>();
    members.forEach((member, idx) => {
      const color = member.color || DEFAULT_MEMBER_COLORS[idx % DEFAULT_MEMBER_COLORS.length]!;
      const bgHex = color.replace(/^#/, "");
      const uri = createAvatar(adventurer, {
        seed: member.name || member.id,
        backgroundColor: /^[0-9a-fA-F]{6}$/.test(bgHex) ? [bgHex] : ["4f46e5"],
        radius: 50,
      }).toDataUri();
      map.set(member.id, { uri, color, name: member.name });
    });
    return map;
  }, [members]);

  const memberNameById = React.useMemo(
    () => new Map(members.map((m) => [m.id, m.name])),
    [members]
  );

  // SVG path refs for exact DOM getPointAtLength vehicle positioning & tangent rotation
  const legPathRefs = React.useRef<Record<string, SVGPathElement | null>>({});
  const shadowPathRefs = React.useRef<Record<string, SVGPathElement | null>>({});

  // Single rAF playback state
  const [currentMs, setCurrentMs] = React.useState(0);
  const [isPlaying, setIsPlaying] = React.useState(autoPlay);
  const [speed, setSpeed] = React.useState<1 | 2>(1);
  const [muted, setMuted] = React.useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);

  const lastSceneIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Single requestAnimationFrame clock
  React.useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastFrameTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - lastFrameTime));
      lastFrameTime = now;

      setCurrentMs((prev) => {
        const next = prev + dt * speed;
        if (next >= totalDurationMs) {
          setIsPlaying(false);
          return totalDurationMs;
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, totalDurationMs]);

  // Active timed scene + local progress p ∈ [0, 1]
  const activeEntry = React.useMemo(() => {
    if (timedScenes.length === 0) return null;
    return (
      timedScenes.find((item) => currentMs >= item.startMs && currentMs < item.endMs) ??
      timedScenes[timedScenes.length - 1]!
    );
  }, [timedScenes, currentMs]);

  const activeScene = activeEntry?.scene ?? null;
  const prevScene =
    activeEntry && activeEntry.index > 0
      ? (timedScenes[activeEntry.index - 1]?.scene ?? null)
      : null;

  const sceneProgress = React.useMemo(() => {
    if (!activeEntry) return 0;
    const span = Math.max(1, activeEntry.endMs - activeEntry.startMs);
    return Math.max(0, Math.min(1, (currentMs - activeEntry.startMs) / span));
  }, [activeEntry, currentMs]);

  // Optional soft sound cue on scene transitions when unmuted
  React.useEffect(() => {
    if (!activeScene) return;
    if (lastSceneIdRef.current !== activeScene.id) {
      if (lastSceneIdRef.current !== null && isPlaying && !muted) {
        playSoftSceneChime(activeScene.type);
      }
      lastSceneIdRef.current = activeScene.id;
    }
  }, [activeScene, isPlaying, muted]);

  // Compute exact vehicle position & rotation angle along current travel leg using SVGPathElement.getPointAtLength
  const activeLegId =
    activeScene?.type === "travel"
      ? `${(activeScene.payload as TravelScenePayload).fromStopId}-${(activeScene.payload as TravelScenePayload).toStopId}`
      : null;

  const vehicleTransform = React.useMemo(() => {
    if (!activeScene || activeScene.type !== "travel" || !activeLegId) {
      return null;
    }
    const payload = activeScene.payload as TravelScenePayload;
    const legEl = legPathRefs.current[activeLegId];
    const fromStop = projectedByStopId.get(payload.fromStopId);
    const toStop = projectedByStopId.get(payload.toStopId);

    if (legEl && typeof legEl.getTotalLength === "function") {
      const totalLen = legEl.getTotalLength();
      if (totalLen > 0) {
        const dist = sceneProgress * totalLen;
        const pt = legEl.getPointAtLength(dist);
        const stepDelta = 2;
        const ahead = legEl.getPointAtLength(Math.min(totalLen, dist + stepDelta));
        const behind = legEl.getPointAtLength(Math.max(0, dist - stepDelta));
        const dx = ahead.x - behind.x;
        const dy = ahead.y - behind.y;
        const angleDeg = Math.hypot(dx, dy) > 0.01 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0;

        let shadowPt: { x: number; y: number } | null = null;
        if (payload.mode === "flight") {
          const shadowEl = shadowPathRefs.current[activeLegId];
          if (shadowEl && typeof shadowEl.getTotalLength === "function") {
            const sLen = shadowEl.getTotalLength();
            if (sLen > 0) {
              const sPos = shadowEl.getPointAtLength(sceneProgress * sLen);
              shadowPt = { x: sPos.x, y: sPos.y };
            }
          }
        }

        return {
          x: pt.x,
          y: pt.y,
          angleDeg,
          mode: payload.mode,
          color: TRAVEL_MODE_COLORS[payload.mode] ?? "#4F46E5",
          shadowPt,
        };
      }
    }

    // Fallback before first ref commit / jsdom environments without SVGPathElement.getTotalLength
    if (fromStop && toStop) {
      const x = fromStop.x + (toStop.x - fromStop.x) * sceneProgress;
      const y = fromStop.y + (toStop.y - fromStop.y) * sceneProgress;
      const angleDeg = (Math.atan2(toStop.y - fromStop.y, toStop.x - fromStop.x) * 180) / Math.PI;
      return {
        x,
        y,
        angleDeg,
        mode: payload.mode,
        color: TRAVEL_MODE_COLORS[payload.mode] ?? "#4F46E5",
        shadowPt: payload.mode === "flight" ? { x, y } : null,
      };
    }

    return null;
  }, [activeScene, activeLegId, sceneProgress, projectedByStopId]);

  // Compute eased animated SVG camera viewBox from single clock
  const viewBoxRect: ViewBoxRect = React.useMemo(() => {
    if (!activeScene) {
      return { x: 0, y: 0, w: MOVIE_VIEWBOX_WIDTH, h: MOVIE_VIEWBOX_HEIGHT };
    }

    const targetRect = resolveSceneCameraRect(
      activeScene,
      projectedByStopId,
      projectedStops,
      vehicleTransform ? { x: vehicleTransform.x, y: vehicleTransform.y } : null
    );

    if (prefersReducedMotion || !prevScene) {
      return targetRect;
    }

    const prevRect = resolveSceneCameraRect(prevScene, projectedByStopId, projectedStops, null);

    // Smooth ease-in-out pan over first 38% of scene duration
    const transitionT = Math.min(1, sceneProgress / 0.38);
    return interpolateViewBox(prevRect, targetRect, transitionT);
  }, [
    activeScene,
    prevScene,
    projectedByStopId,
    projectedStops,
    vehicleTransform,
    sceneProgress,
    prefersReducedMotion,
  ]);

  const activeLegIndex = React.useMemo(() => {
    if (!activeScene) return -1;
    if (activeScene.type === "travel") {
      return projectedLegs.findIndex((l) => l.id === activeLegId);
    }
    const payload = activeScene.payload as { stopId?: string | null };
    if (payload.stopId) {
      const stopIdx = projectedStops.findIndex((ps) => ps.stop.id === payload.stopId);
      return Math.max(-1, stopIdx - 1);
    }
    if (activeScene.type === "settle" || activeScene.type === "outro") {
      return projectedLegs.length;
    }
    return -1;
  }, [activeScene, activeLegId, projectedLegs, projectedStops]);

  const handleTogglePlay = () => {
    if (currentMs >= totalDurationMs) {
      setCurrentMs(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleRestart = () => {
    setCurrentMs(0);
    setIsPlaying(true);
  };

  const handleScrub = (nextMs: number) => {
    setCurrentMs(Math.max(0, Math.min(totalDurationMs, nextMs)));
  };

  if (timeline.length === 0) {
    return (
      <div className="rounded-sheet border border-border bg-surface-elevated p-8 text-center">
        <Film className="mx-auto mb-3 h-8 w-8 text-primary" />
        <p className="font-bold text-ink">No storyboard scenes yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Add stops or expenses to generate your animated trip movie.
        </p>
      </div>
    );
  }

  const viewBoxAttr = `${viewBoxRect.x.toFixed(1)} ${viewBoxRect.y.toFixed(1)} ${viewBoxRect.w.toFixed(1)} ${viewBoxRect.h.toFixed(1)}`;
  const activeActors = (activeScene?.actors ?? [])
    .map((id) => ({ id, info: avatarDataByMemberId.get(id) }))
    .filter((entry): entry is { id: string; info: NonNullable<typeof entry.info> } =>
      Boolean(entry.info)
    );

  return (
    <div
      className={cn(
        "overflow-hidden rounded-sheet border border-border bg-surface-elevated shadow-soft",
        className
      )}
    >
      {/* 16:9 Pure SVG Stage */}
      <div className="relative aspect-video w-full overflow-hidden bg-[#F7F1E1] dark:bg-[#0F172A]">
        <svg
          viewBox={viewBoxAttr}
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full select-none"
          role="img"
          aria-label={`Animated map story for ${trip.name}`}
        >
          <defs>
            <linearGradient id="trip-land-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FAF5E8" />
              <stop offset="55%" stopColor="#F3EAD4" />
              <stop offset="100%" stopColor="#E9DEC3" />
            </linearGradient>
            <linearGradient id="trip-land-dark" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="55%" stopColor="#141E36" />
              <stop offset="100%" stopColor="#1A2542" />
            </linearGradient>
          </defs>

          {/* Soft land background (light + dark overlay) */}
          <rect
            x="0"
            y="0"
            width={MOVIE_VIEWBOX_WIDTH}
            height={MOVIE_VIEWBOX_HEIGHT}
            fill="url(#trip-land-bg)"
            className="dark:hidden"
          />
          <rect
            x="0"
            y="0"
            width={MOVIE_VIEWBOX_WIDTH}
            height={MOVIE_VIEWBOX_HEIGHT}
            fill="url(#trip-land-dark)"
            className="hidden dark:block"
          />

          {/* Soft stylised topographic landmass contours */}
          <g opacity="0.35">
            <ellipse
              cx="360"
              cy="280"
              rx="320"
              ry="190"
              className="fill-[#E5D8BA] dark:fill-[#1F2C4D]"
            />
            <ellipse
              cx="1180"
              cy="610"
              rx="410"
              ry="230"
              className="fill-[#E7DBC0] dark:fill-[#1D2948]"
            />
            <path
              d="M -40 720 Q 380 580 780 680 T 1640 620 L 1640 920 L -40 920 Z"
              className="fill-[#DFD1B0] dark:fill-[#16203A]"
            />
          </g>

          {/* Subtle equirectangular graticule grid */}
          <g className="stroke-[#C9BA97]/40 dark:stroke-slate-700/40" strokeWidth="1">
            {[180, 360, 540, 720].map((y) => (
              <line key={`h-${y}`} x1="0" y1={y} x2={MOVIE_VIEWBOX_WIDTH} y2={y} />
            ))}
            {[320, 640, 960, 1280].map((x) => (
              <line key={`v-${x}`} x1={x} y1="0" x2={x} y2={MOVIE_VIEWBOX_HEIGHT} />
            ))}
          </g>

          {/* Route legs coloured by travel mode */}
          {projectedLegs.map((leg: ProjectedLeg, idx) => {
            const isPast = idx < activeLegIndex;
            const isActive = leg.id === activeLegId;
            return (
              <g key={leg.id}>
                {/* Flight straight shadow track on the ground */}
                {leg.shadowPathD ? (
                  <path
                    ref={(el) => {
                      shadowPathRefs.current[leg.id] = el;
                    }}
                    d={leg.shadowPathD}
                    fill="none"
                    stroke="rgba(15, 23, 42, 0.2)"
                    strokeWidth={isActive ? 5 : 3}
                    strokeDasharray="6 10"
                    strokeLinecap="round"
                  />
                ) : null}

                {/* Base dotted route leg */}
                <path
                  ref={(el) => {
                    legPathRefs.current[leg.id] = el;
                  }}
                  d={leg.pathD}
                  fill="none"
                  stroke={leg.color}
                  strokeWidth={isActive ? 7 : 5}
                  strokeOpacity={isActive || isPast ? 0.92 : 0.32}
                  strokeDasharray={leg.mode === "flight" ? "14 10" : "8 10"}
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {/* City markers with labels */}
          {projectedStops.map((ps) => {
            const payload = activeScene?.payload as
              { stopId?: string | null; toStopId?: string; fromStopId?: string } | undefined;
            const isHighlighted =
              payload?.stopId === ps.stop.id ||
              payload?.toStopId === ps.stop.id ||
              payload?.fromStopId === ps.stop.id;

            const labelText = `${ps.index + 1}. ${ps.stop.name}`;
            const labelWidth = Math.max(96, labelText.length * 10.5 + 26);

            return (
              <g key={ps.stop.id} transform={`translate(${ps.x}, ${ps.y})`}>
                {isHighlighted ? <circle r="24" fill="#4F46E5" opacity="0.18" /> : null}
                <circle
                  r={isHighlighted ? 12 : 9}
                  fill="#4F46E5"
                  stroke="#FFFFFF"
                  strokeWidth="3.5"
                />
                <g transform={`translate(${-labelWidth / 2}, -46)`}>
                  <rect
                    width={labelWidth}
                    height="28"
                    rx="14"
                    className="fill-white/95 stroke-[#D5C9AE] dark:fill-slate-900/95 dark:stroke-slate-700"
                    strokeWidth="1.5"
                  />
                  <text
                    x={labelWidth / 2}
                    y="18.5"
                    textAnchor="middle"
                    fontSize="14"
                    fontWeight="700"
                    className="fill-[#0B1020] dark:fill-slate-100"
                  >
                    {labelText}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Animated vehicle + flight shadow + traveling crew beside the vehicle */}
          {vehicleTransform ? (
            <g>
              {vehicleTransform.shadowPt ? (
                <g
                  transform={`translate(${vehicleTransform.shadowPt.x}, ${vehicleTransform.shadowPt.y}) rotate(${vehicleTransform.angleDeg}) scale(0.85)`}
                  opacity="0.24"
                >
                  <VehicleSvgIcon mode="flight" color="#0F172A" />
                </g>
              ) : null}

              {/* Traveling crew avatars floating alongside the vehicle */}
              <g transform={`translate(${vehicleTransform.x}, ${vehicleTransform.y + 38})`}>
                {activeActors.slice(0, 4).map((actor, idx) => {
                  const offsetX = (idx - (Math.min(4, activeActors.length) - 1) / 2) * 32;
                  return (
                    <g key={actor.id} transform={`translate(${offsetX}, 0)`}>
                      <circle r="15" fill={actor.info.color} stroke="#FFFFFF" strokeWidth="2.5" />
                      <clipPath id={`clip-travel-${actor.id}`}>
                        <circle r="13" cx="0" cy="0" />
                      </clipPath>
                      <image
                        href={actor.info.uri}
                        x="-13"
                        y="-13"
                        width="26"
                        height="26"
                        clipPath={`url(#clip-travel-${actor.id})`}
                      />
                    </g>
                  );
                })}
              </g>

              {/* Main rotated SVG vehicle */}
              <g
                transform={`translate(${vehicleTransform.x}, ${vehicleTransform.y}) rotate(${vehicleTransform.angleDeg})`}
              >
                <VehicleSvgIcon mode={vehicleTransform.mode} color={vehicleTransform.color} />
              </g>
            </g>
          ) : null}
        </svg>

        {/* Top HUD: Scene Counter & Map Compass Badge */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <Badge variant="secondary" className="gap-1.5 bg-surface-elevated/90 backdrop-blur-sm">
            <Compass className="h-3.5 w-3.5 text-primary" />
            <span>
              Scene {(activeEntry?.index ?? 0) + 1} / {timedScenes.length} · Day{" "}
              {activeScene?.dayNumber ?? 1}
            </span>
          </Badge>

          <Badge variant="default" className="bg-primary/90 font-mono text-[11px]">
            {formatClock(currentMs)} / {formatClock(totalDurationMs)}
          </Badge>
        </div>

        {/* Active DiceBear Actors Strip (Bouncing Entrance on Scene Change) */}
        {activeActors.length > 0 && activeScene?.type !== "travel" ? (
          <div className="pointer-events-none absolute right-3 top-12 flex -space-x-2">
            {activeActors.map((actor, idx) => (
              <motion.div
                key={`${activeScene?.id}-${actor.id}`}
                initial={prefersReducedMotion ? false : { scale: 0.5, y: 12, opacity: 0 }}
                animate={
                  prefersReducedMotion ? { opacity: 1 } : { scale: 1, y: [10, -7, 0], opacity: 1 }
                }
                transition={{ duration: 0.42, delay: idx * 0.05, ease: "easeOut" }}
                className="relative h-10 w-10 overflow-hidden rounded-pill bg-surface-elevated shadow-soft"
                style={{ border: `2.5px solid ${actor.info.color}` }}
                title={actor.info.name}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={actor.info.uri}
                  alt={actor.info.name}
                  className="h-full w-full object-cover"
                />
              </motion.div>
            ))}
          </div>
        ) : null}

        {/* Story Scene Caption Overlay */}
        {activeScene ? (
          <motion.div
            key={activeScene.id}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-surface-elevated/92 pointer-events-none absolute bottom-3 left-3 right-3 max-w-xl rounded-sheet border border-border p-3.5 shadow-soft backdrop-blur-md"
          >
            <SceneOverlayBody scene={activeScene} memberNameById={memberNameById} />
          </motion.div>
        ) : null}
      </div>

      {/* Player Controls Bar (single rAF clock controls) */}
      <div className="space-y-3 border-t border-border bg-surface-elevated p-3.5 sm:p-4">
        {/* Scrubber */}
        <div className="flex items-center gap-3">
          <span className="w-10 font-mono text-xs text-muted-foreground">
            {formatClock(currentMs)}
          </span>
          <input
            type="range"
            min={0}
            max={totalDurationMs}
            step={50}
            value={currentMs}
            aria-label="Timeline scrubber"
            onChange={(e) => handleScrub(Number(e.target.value))}
            className="h-2 flex-1 cursor-pointer accent-primary"
          />
          <span className="w-10 text-right font-mono text-xs text-muted-foreground">
            {formatClock(totalDurationMs)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? "Pause trip movie" : "Play trip movie"}
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isPlaying ? "Pause" : currentMs >= totalDurationMs ? "Replay" : "Play"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRestart}
              aria-label="Restart trip movie"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">Restart</span>
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
              aria-label={`Playback speed ${speed}x`}
              className="font-mono"
            >
              {speed}x
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SceneOverlayBody({
  scene,
  memberNameById,
}: {
  scene: Scene;
  memberNameById: Map<string, string>;
}) {
  switch (scene.type) {
    case "intro": {
      const p = scene.payload as IntroScenePayload;
      return (
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Trip Story · {p.dayCount} Days
          </div>
          <h3 className="mt-0.5 text-base font-extrabold text-ink sm:text-lg">{p.title}</h3>
          <p className="text-xs text-muted-foreground">
            {p.origin} → {p.destination} · {p.stopNames.length} stops · {p.memberCount} travelers
          </p>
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
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
              {getExpenseKindIcon(p.sceneKind)}
              {EXPENSE_KIND_LABEL[p.sceneKind]} in {p.stopName}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">Day {p.dayNumber}</span>
          </div>
          <ul className="space-y-0.5 text-xs font-medium text-ink">
            {p.captions.slice(0, 3).map((cap) => (
              <li key={cap} className="truncate">
                • {cap}
              </li>
            ))}
          </ul>
        </div>
      );
    }

    case "join": {
      const p = scene.payload as MembershipScenePayload;
      return (
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-positive/15 text-positive">
            <UserPlus className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink">
              {p.memberName} joined the trip (Day {p.dayNumber})
            </p>
            {p.stopName ? (
              <p className="text-xs text-muted-foreground">Joined around {p.stopName}</p>
            ) : null}
          </div>
        </div>
      );
    }

    case "leave": {
      const p = scene.payload as MembershipScenePayload;
      return (
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-warning/15 text-warning">
            <UserMinus className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink">
              {p.memberName} headed back (Day {p.dayNumber})
            </p>
            {p.stopName ? (
              <p className="text-xs text-muted-foreground">Departed near {p.stopName}</p>
            ) : null}
          </div>
        </div>
      );
    }

    case "settle": {
      const p = scene.payload as SettleScenePayload;
      return (
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-positive">
            Settlement Preview ({p.transferCount} {p.transferCount === 1 ? "transfer" : "transfers"}
            )
          </p>
          {p.settlements.length === 0 ? (
            <p className="text-sm font-bold text-ink">Everyone is balanced — ₹0 owed!</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {p.settlements.slice(0, 3).map((t, i) => (
                <span
                  key={`${t.from}-${t.to}-${i}`}
                  className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink"
                >
                  <span>
                    {memberNameById.get(t.from) ?? "Member"} →{" "}
                    {memberNameById.get(t.to) ?? "Member"}
                  </span>
                  <Money paise={t.amountMinor} tone="positive" className="text-xs" />
                </span>
              ))}
            </div>
          )}
        </div>
      );
    }

    case "outro": {
      const p = scene.payload as OutroScenePayload;
      return (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">The End</p>
            <p className="text-sm font-extrabold text-ink">{p.tripName}</p>
            <p className="text-xs text-muted-foreground">
              {p.stopCount} stops · {p.expenseCount} expenses · {p.settlements.length}{" "}
              {p.settlements.length === 1 ? "payment" : "payments"} to settle
            </p>
          </div>
          {p.settlements.length > 0 ? (
            <Badge variant="positive" className="font-mono text-xs">
              {p.settlements
                .slice(0, 2)
                .map(
                  (t) =>
                    `${memberNameById.get(t.from) ?? "Member"} → ${memberNameById.get(t.to) ?? "Member"} ${formatPaiseToINR(t.amountMinor)}`
                )
                .join(" · ")}
            </Badge>
          ) : (
            <Badge variant="positive">All settled</Badge>
          )}
        </div>
      );
    }
  }
}
