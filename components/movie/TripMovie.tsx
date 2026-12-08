"use client";

import * as React from "react";
import { createAvatar } from "@dicebear/core";
import { adventurer } from "@dicebear/collection";
import { motion } from "framer-motion";
import {
  Compass,
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";

import {
  FullScreenScenarioStage,
  isFullScreenScenarioScene,
  MapCaptionOverlay,
} from "@/components/movie/MovieSceneStage";
import { VehicleSvgIcon } from "@/components/movie/VehicleIcons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  buildTimeline,
  type BuildTimelineInput,
  type Scene,
  type TravelScenePayload,
} from "@/lib/movie/buildTimeline";
import {
  buildIndiaMapProjection,
  buildProjectedLegs,
  interpolateViewBox,
  MOVIE_VIEWBOX_HEIGHT,
  MOVIE_VIEWBOX_WIDTH,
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
  /** Total spent in integer minor units (passed from /lib/engine, never recomputed). */
  totalSpentMinor?: number;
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
  totalSpentMinor,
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

  // Pre-compute equirectangular 1600x900 India map projection + stops + legs
  const { projectedStops, indiaPathD, sriLankaPathD } = React.useMemo(
    () => buildIndiaMapProjection(stops),
    [stops]
  );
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
  const [recording, setRecording] = React.useState(false);
  const [recordFallbackMsg, setRecordFallbackMsg] = React.useState<string | null>(null);

  const lastSceneIdRef = React.useRef<string | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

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

  // Sync optional background audio track with Play/Pause and Mute
  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = muted;
    audio.volume = 0.25;
    if (isPlaying && !muted) {
      void audio.play().catch(() => {
        // Autoplay policy ignores silently until user gesture
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, muted]);

  // Optional soft sound cue + outro celebration on scene transition
  React.useEffect(() => {
    if (!activeScene) return;
    if (lastSceneIdRef.current !== activeScene.id) {
      if (lastSceneIdRef.current !== null && isPlaying && !muted) {
        playSoftSceneChime(activeScene.type);
      }
      if (activeScene.type === "outro" && isPlaying && !prefersReducedMotion) {
        void import("canvas-confetti").then(({ default: confetti }) => {
          confetti({ particleCount: 55, spread: 60, origin: { y: 0.72 } });
        });
      }
      lastSceneIdRef.current = activeScene.id;
    }
  }, [activeScene, isPlaying, muted, prefersReducedMotion]);

  // Clean up display capture stream if user stops movie or leaves page
  React.useEffect(() => {
    return () => {
      recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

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

  const handleStopRecording = React.useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
  }, []);

  const handleSaveVideo = async () => {
    if (recording) {
      handleStopRecording();
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getDisplayMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      const msg =
        "This browser does not support screen capture export (getDisplayMedia + MediaRecorder). Enjoy the interactive Trip Movie player above instead!";
      setRecordFallbackMsg(msg);
      toast.info("Video export unavailable on this browser");
      return;
    }

    setRecordFallbackMsg(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: false,
      });
      streamRef.current = stream;

      const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) =>
        MediaRecorder.isTypeSupported(m)
      );

      const chunks: BlobPart[] = [];
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType ?? "video/webm" });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          const slug = trip.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "");
          a.href = url;
          a.download = `${slug || "tripsplit"}-movie.webm`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          toast.success("Downloaded Trip Movie (.webm)!");
        }
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setRecording(false);
      };

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => handleStopRecording();
      }

      setCurrentMs(0);
      setIsPlaying(true);
      setRecording(true);
      recorder.start(500);
      toast.success("Recording tab — press Stop recording when done!");
    } catch {
      const msg =
        "Screen capture was cancelled or blocked by the browser. Use the built-in player above to watch anytime.";
      setRecordFallbackMsg(msg);
      setRecording(false);
    }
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
      <div className="relative aspect-video w-full overflow-hidden bg-[#DCEEF8] dark:bg-[#091326]">
        <svg
          viewBox={viewBoxAttr}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full select-none"
          role="img"
          aria-label={`Animated India map story for ${trip.name}`}
        >
          <defs>
            <linearGradient id="trip-sea-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E1F0FA" />
              <stop offset="100%" stopColor="#CBE4F6" />
            </linearGradient>
            <linearGradient id="trip-sea-dark" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#081122" />
              <stop offset="100%" stopColor="#0E1D37" />
            </linearGradient>
            <linearGradient id="india-land-bg" x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#FAF4E4" />
              <stop offset="55%" stopColor="#F4E8CA" />
              <stop offset="100%" stopColor="#EADBB8" />
            </linearGradient>
            <linearGradient id="india-land-dark" x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#1B2844" />
              <stop offset="55%" stopColor="#15213A" />
              <stop offset="100%" stopColor="#101A2F" />
            </linearGradient>
          </defs>

          {/* Sea / Ocean backdrop */}
          <rect
            x="0"
            y="0"
            width={MOVIE_VIEWBOX_WIDTH}
            height={MOVIE_VIEWBOX_HEIGHT}
            fill="url(#trip-sea-bg)"
            className="dark:hidden"
          />
          <rect
            x="0"
            y="0"
            width={MOVIE_VIEWBOX_WIDTH}
            height={MOVIE_VIEWBOX_HEIGHT}
            fill="url(#trip-sea-dark)"
            className="hidden dark:block"
          />

          {/* Subtle lat/lng graticule grid across sea + India */}
          <g className="stroke-[#9EC3DD]/45 dark:stroke-slate-700/35" strokeWidth="1">
            {[150, 300, 450, 600, 750].map((y) => (
              <line key={`h-${y}`} x1="0" y1={y} x2={MOVIE_VIEWBOX_WIDTH} y2={y} />
            ))}
            {[260, 520, 780, 1040, 1300].map((x) => (
              <line key={`v-${x}`} x1={x} y1="0" x2={x} y2={MOVIE_VIEWBOX_HEIGHT} />
            ))}
          </g>

          {/* Recognizable India & Sri Lanka landmass silhouette */}
          {indiaPathD ? (
            <g>
              <path
                d={indiaPathD}
                fill="url(#india-land-bg)"
                stroke="#B8A47C"
                strokeWidth="2.5"
                strokeLinejoin="round"
                className="dark:hidden"
              />
              <path
                d={indiaPathD}
                fill="url(#india-land-dark)"
                stroke="#475B82"
                strokeWidth="2.5"
                strokeLinejoin="round"
                className="hidden dark:block"
              />
            </g>
          ) : null}
          {sriLankaPathD ? (
            <g opacity="0.88">
              <path
                d={sriLankaPathD}
                fill="url(#india-land-bg)"
                stroke="#B8A47C"
                strokeWidth="1.8"
                strokeLinejoin="round"
                className="dark:hidden"
              />
              <path
                d={sriLankaPathD}
                fill="url(#india-land-dark)"
                stroke="#475B82"
                strokeWidth="1.8"
                strokeLinejoin="round"
                className="hidden dark:block"
              />
            </g>
          ) : null}

          {/* Subtle regional compass label when zoomed across India */}
          <text
            x="160"
            y="840"
            fontSize="16"
            fontWeight="700"
            letterSpacing="3"
            className="fill-[#6F95B5]/70 dark:fill-slate-500/70"
          >
            ARABIAN SEA
          </text>
          <text
            x="1190"
            y="810"
            fontSize="16"
            fontWeight="700"
            letterSpacing="3"
            className="fill-[#6F95B5]/70 dark:fill-slate-500/70"
          >
            BAY OF BENGAL
          </text>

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
                {isHighlighted ? (
                  <>
                    <circle r="28" fill="#4F46E5" opacity="0.2" />
                    <circle r="17" fill="none" stroke="#4F46E5" strokeWidth="2.5" opacity="0.55" />
                  </>
                ) : null}
                <circle
                  r={isHighlighted ? 10 : 7}
                  fill={isHighlighted ? "#E11D48" : "#4F46E5"}
                  stroke="#FFFFFF"
                  strokeWidth="3"
                />
                {isHighlighted ? (
                  /* Animated locator pin pointing directly to the highlighted city */
                  <g transform="translate(0, -14)">
                    <path
                      d="M 0 10 L -9 -9 A 10 10 0 1 1 9 -9 Z"
                      fill="#E11D48"
                      stroke="#FFFFFF"
                      strokeWidth="2.2"
                    />
                    <circle cx="0" cy="-11" r="3.5" fill="#FFFFFF" />
                  </g>
                ) : null}
                <g transform={`translate(${-labelWidth / 2}, ${isHighlighted ? -62 : -44})`}>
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

        {/* Full-screen Scenario Stage (food restaurant, hotel, ride, fun, shop, join, leave, settle) */}
        {activeScene && isFullScreenScenarioScene(activeScene.type) ? (
          <motion.div
            key={`stage-${activeScene.id}`}
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 z-10"
          >
            <FullScreenScenarioStage
              scene={activeScene}
              tripStartDate={trip.startDate}
              tripEndDate={trip.endDate}
              totalSpentMinor={totalSpentMinor}
              avatarById={avatarDataByMemberId}
              memberNameById={memberNameById}
              prefersReducedMotion={prefersReducedMotion}
            />
          </motion.div>
        ) : (
          <>
            {/* Active DiceBear Actors Strip (Bouncing Entrance on Scene Change) */}
            {activeActors.length > 0 && activeScene?.type !== "travel" ? (
              <div className="pointer-events-none absolute right-3 top-12 z-10 flex -space-x-2">
                {activeActors.map((actor, idx) => (
                  <motion.div
                    key={`${activeScene?.id}-${actor.id}`}
                    initial={prefersReducedMotion ? false : { scale: 0.5, y: 12, opacity: 0 }}
                    animate={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { scale: 1, y: [10, -7, 0], opacity: 1 }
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

            {/* Map Scene Caption Overlay (Intro, Travel, Arrive) */}
            {activeScene ? (
              <motion.div
                key={activeScene.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="bg-surface-elevated/92 pointer-events-none absolute bottom-3 left-3 right-3 z-10 max-w-xl rounded-sheet border border-border p-3.5 shadow-soft backdrop-blur-md"
              >
                <MapCaptionOverlay
                  scene={activeScene}
                  tripStartDate={trip.startDate}
                  tripEndDate={trip.endDate}
                  totalSpentMinor={totalSpentMinor}
                />
              </motion.div>
            ) : null}
          </>
        )}

        {/* Top HUD: Scene Counter & Map Compass Badge (always visible above map & scenarios) */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2">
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

        <audio ref={audioRef} src="/audio/trip-theme.wav" loop preload="none" />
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
              variant={recording ? "destructive" : "outline"}
              size="sm"
              onClick={() => void handleSaveVideo()}
              aria-label={recording ? "Stop saving video" : "Save video as WebM"}
            >
              {recording ? (
                <>
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop recording</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Save video</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setMuted((m) => !m)}
              aria-label={
                muted ? "Unmute background music & chimes" : "Mute background music & chimes"
              }
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {recordFallbackMsg ? (
          <p className="rounded-card border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
            {recordFallbackMsg}
          </p>
        ) : null}
      </div>
    </div>
  );
}
