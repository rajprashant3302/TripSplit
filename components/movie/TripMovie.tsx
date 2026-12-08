/**
 * @module components/movie/TripMovie
 *
 * Architecture: Coordinates deterministic storyboard compilation (`buildTimeline`), real Leaflet
 * India camera choreography (`MovieLeafletMap`), illustrated full-screen scenario cards
 * (`MovieSceneStage`), and optional WebM tab-capture export over a shared `useMoviePlayback` rAF clock.
 */
"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { createAvatar } from "@dicebear/core";
import { adventurer } from "@dicebear/collection";
import { AnimatePresence, motion } from "framer-motion";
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
  type CategorySummaryItem,
  type MemberBalanceSummaryItem,
} from "@/components/movie/MovieSceneStage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMoviePlayback } from "@/hooks";
import { DEFAULT_AVATAR_COLORS } from "@/lib/constants";
import { formatClockMs } from "@/lib/date";
import { buildTimeline, type BuildTimelineInput, type Scene } from "@/lib/movie/buildTimeline";
import { cn } from "@/lib/utils";

const MovieLeafletMap = dynamic(() => import("@/components/movie/MovieLeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#DCEEF8] text-xs font-semibold text-muted-foreground dark:bg-[#091326]">
      Loading India map…
    </div>
  ),
});

export interface TripMovieProps extends BuildTimelineInput {
  scenes?: Scene[];
  totalSpentMinor?: number;
  plannedTotalMinor?: number;
  memberBalances?: MemberBalanceSummaryItem[];
  autoPlay?: boolean;
  className?: string;
}

const CATEGORY_META: Record<string, { label: string; color: string }> = {
  stay: { label: "Stay", color: "#4F46E5" },
  food: { label: "Food & Drinks", color: "#FF6B4A" },
  transport: { label: "Transport", color: "#F59E0B" },
  activities: { label: "Activities", color: "#10B981" },
  shopping: { label: "Shopping", color: "#EC4899" },
  other: { label: "Other", color: "#64748B" },
};

/** Interactive trip recap video player backed by deterministic timeline scenes and Leaflet maps. */
export function TripMovie({
  trip,
  members,
  stops,
  expenses,
  settlements,
  scenes: prebuiltScenes,
  totalSpentMinor,
  plannedTotalMinor,
  memberBalances,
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

  const playback = useMoviePlayback(timeline, autoPlay);
  const {
    audioRef,
    currentMs,
    totalDurationMs,
    isPlaying,
    speed,
    muted,
    prefersReducedMotion,
    activeScene,
    sceneProgress,
    setCurrentMs,
    setIsPlaying,
    setSpeed,
    setMuted,
    handleTogglePlay,
    handleRestart,
    handleScrub,
  } = playback;

  const avatarDataByMemberId = React.useMemo(() => {
    const map = new Map<string, { uri: string; color: string; name: string }>();
    members.forEach((member, idx) => {
      const color =
        member.color || DEFAULT_AVATAR_COLORS[idx % DEFAULT_AVATAR_COLORS.length] || "#4F46E5";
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

  const categorySummary = React.useMemo<CategorySummaryItem[]>(() => {
    const totals = new Map<string, number>();
    for (const exp of expenses) {
      if ((exp.kind ?? "actual") !== "actual") continue;
      totals.set(exp.category, (totals.get(exp.category) ?? 0) + exp.amountMinor);
    }
    return Array.from(totals.entries())
      .map(([category, amountMinor]) => ({
        category,
        label: CATEGORY_META[category]?.label ?? category,
        color: CATEGORY_META[category]?.color ?? "#6366F1",
        amountMinor,
      }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }, [expenses]);

  const [recording, setRecording] = React.useState(false);
  const [recordFallbackMsg, setRecordFallbackMsg] = React.useState<string | null>(null);
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  React.useEffect(() => {
    return () => {
      recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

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
      setRecordFallbackMsg(
        "This browser does not support screen capture export (getDisplayMedia + MediaRecorder). Enjoy the interactive Trip Movie player above instead!"
      );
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
    } catch (err) {
      console.warn("Tab recording dismissed or blocked:", err);
      setRecordFallbackMsg(
        "Screen capture was cancelled or blocked by the browser. Use the built-in player above to watch anytime."
      );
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

  const activeActors = (activeScene?.actors ?? [])
    .map((id) => ({ id, info: avatarDataByMemberId.get(id) }))
    .filter((entry): entry is { id: string; info: NonNullable<typeof entry.info> } =>
      Boolean(entry.info)
    );
  const isFullScenario = activeScene ? isFullScreenScenarioScene(activeScene.type) : false;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-sheet border border-border bg-surface-elevated shadow-soft",
        className
      )}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[#ECE8E1] dark:bg-[#0B1324]">
        <MovieLeafletMap
          stops={stops}
          activeScene={activeScene}
          travelProgress={sceneProgress}
          activeActors={activeActors}
          prefersReducedMotion={prefersReducedMotion}
        />

        <AnimatePresence mode="sync">
          {activeScene && isFullScenario ? (
            <motion.div
              key={`stage-${activeScene.id}`}
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: "easeInOut" }}
              className="pointer-events-none absolute inset-0 z-40"
            >
              <FullScreenScenarioStage
                scene={activeScene}
                tripStartDate={trip.startDate}
                tripEndDate={trip.endDate}
                totalSpentMinor={totalSpentMinor}
                plannedTotalMinor={plannedTotalMinor}
                memberBalances={memberBalances}
                categorySummary={categorySummary}
                avatarById={avatarDataByMemberId}
                memberNameById={memberNameById}
                prefersReducedMotion={prefersReducedMotion}
              />
            </motion.div>
          ) : activeScene ? (
            <motion.div
              key={`caption-${activeScene.id}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="bg-surface-elevated/92 pointer-events-none absolute bottom-3 left-3 z-30 max-w-md rounded-sheet border border-border px-3.5 py-2.5 shadow-soft backdrop-blur-md"
            >
              <MapCaptionOverlay
                scene={activeScene}
                tripStartDate={trip.startDate}
                tripEndDate={trip.endDate}
                totalSpentMinor={totalSpentMinor}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {!isFullScenario && activeActors.length > 0 && activeScene?.type === "arrive" ? (
          <div className="pointer-events-none absolute bottom-3 right-3 z-30 hidden -space-x-2 sm:flex">
            {activeActors.slice(0, 4).map((actor, idx) => (
              <motion.div
                key={`${activeScene?.id}-${actor.id}`}
                initial={prefersReducedMotion ? false : { scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className="relative h-9 w-9 overflow-hidden rounded-pill bg-surface-elevated shadow-soft"
                style={{ border: `2px solid ${actor.info.color}` }}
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

        <div className="pointer-events-none absolute inset-x-3 top-3 z-50 flex items-center justify-between gap-2">
          {!isFullScenario ? (
            <Badge variant="secondary" className="gap-1.5 bg-surface-elevated/90 backdrop-blur-sm">
              <Compass className="h-3.5 w-3.5 text-primary" />
              <span>Day {activeScene?.dayNumber ?? 1}</span>
            </Badge>
          ) : (
            <span />
          )}

          <Badge
            variant="secondary"
            className="bg-surface-elevated/90 font-mono text-[11px] backdrop-blur-sm"
          >
            Day {activeScene?.dayNumber ?? 1} · {formatClockMs(currentMs)} /{" "}
            {formatClockMs(totalDurationMs)}
          </Badge>
        </div>

        <audio ref={audioRef} src="/audio/trip-theme.wav" loop preload="none" />
      </div>

      <div className="space-y-3 border-t border-border bg-surface-elevated p-3.5 sm:p-4">
        <div className="flex items-center gap-3">
          <span className="w-10 font-mono text-xs text-muted-foreground">
            {formatClockMs(currentMs)}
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
            {formatClockMs(totalDurationMs)}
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
