/**
 * @module hooks/use-movie-playback
 *
 * Architecture: Drives the Trip Movie's single requestAnimationFrame (rAF) master clock,
 * reduced-motion detection, optional WebAudio scene chimes, and background music playback.
 */
"use client";

import * as React from "react";

import type { Scene } from "@/lib/movie/buildTimeline";

interface TimedScene {
  scene: Scene;
  index: number;
  startMs: number;
  endMs: number;
}

const SCENE_CHIME_FREQUENCIES: Record<Scene["type"], number> = {
  intro: 523.25,
  travel: 392.0,
  arrive: 587.33,
  expense: 440.0,
  join: 659.25,
  leave: 349.23,
  settle: 523.25,
  outro: 783.99,
};

function playSoftSceneChime(sceneType: Scene["type"]): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(SCENE_CHIME_FREQUENCIES[sceneType] ?? 440, ctx.currentTime);
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
    osc.onended = () => {
      void ctx.close();
    };
  } catch (err) {
    console.warn("WebAudio cue skipped:", err);
  }
}

/**
 * Coordinates frame-accurate storyboard playback, audio accompaniment, and reduced-motion
 * accessibility for TripMovie without scattering rAF/timer state inside the JSX stage.
 */
export function useMoviePlayback(timeline: readonly Scene[], autoPlay: boolean) {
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

  const [currentMs, setCurrentMs] = React.useState(0);
  const [isPlaying, setIsPlaying] = React.useState(autoPlay);
  const [speed, setSpeed] = React.useState<1 | 2>(1);
  const [muted, setMuted] = React.useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);

  const lastSceneIdRef = React.useRef<string | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  React.useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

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

  const activeEntry = React.useMemo(() => {
    if (timedScenes.length === 0) return null;
    return (
      timedScenes.find((item) => currentMs >= item.startMs && currentMs < item.endMs) ??
      timedScenes[timedScenes.length - 1] ??
      null
    );
  }, [timedScenes, currentMs]);

  const activeScene = activeEntry?.scene ?? null;
  const sceneProgress = React.useMemo(() => {
    if (!activeEntry) return 0;
    const span = Math.max(1, activeEntry.endMs - activeEntry.startMs);
    return Math.max(0, Math.min(1, (currentMs - activeEntry.startMs) / span));
  }, [activeEntry, currentMs]);

  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = muted;
    audio.volume = 0.25;
    if (isPlaying && !muted) {
      void audio.play().catch((err) => {
        console.warn("Audio autoplay paused until gesture:", err);
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, muted]);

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

  return {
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
    handleTogglePlay: () => {
      if (currentMs >= totalDurationMs) {
        setCurrentMs(0);
        setIsPlaying(true);
        return;
      }
      setIsPlaying((p) => !p);
    },
    handleRestart: () => {
      setCurrentMs(0);
      setIsPlaying(true);
    },
    handleScrub: (nextMs: number) => {
      setCurrentMs(Math.max(0, Math.min(totalDurationMs, nextMs)));
    },
  };
}
