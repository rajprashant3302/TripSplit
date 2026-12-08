"use client";

import { MapPin, Sparkles } from "lucide-react";

import { ModeChip, Money } from "@/components/ui-kit";
import { formatDateRange } from "@/lib/date";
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
import { FullScreenExpenseScene } from "./scenes/MovieExpenseScenes";
import { MovieJoinScene, MovieLeaveScene } from "./scenes/MovieMembershipScenes";
import {
  FullScreenDetailedSummaryOutro,
  FullScreenSettlementStage,
} from "./scenes/MovieSettlementScenes";
import type {
  AvatarLookupEntry,
  CategorySummaryItem,
  MemberBalanceSummaryItem,
} from "./scenes/stage-types";

export type { AvatarLookupEntry, CategorySummaryItem, MemberBalanceSummaryItem };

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

export function isFullScreenScenarioScene(type: Scene["type"]): boolean {
  return (
    type === "expense" ||
    type === "join" ||
    type === "leave" ||
    type === "settle" ||
    type === "outro"
  );
}

/** Compact map-overlay caption card shown during India map scenes (`intro`, `travel`, `arrive`). */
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

/** Dispatches full-screen 16:9 illustrated scenario canvases for Trip Movie playback. */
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
    return (
      <FullScreenExpenseScene
        payload={scene.payload as ExpenseScenePayload}
        avatarById={avatarById}
        memberNameById={memberNameById}
        prefersReducedMotion={prefersReducedMotion}
      />
    );
  }

  if (scene.type === "join") {
    return (
      <MovieJoinScene
        payload={scene.payload as MembershipScenePayload}
        avatarById={avatarById}
        prefersReducedMotion={prefersReducedMotion}
      />
    );
  }

  if (scene.type === "leave") {
    return (
      <MovieLeaveScene
        payload={scene.payload as MembershipScenePayload}
        avatarById={avatarById}
        prefersReducedMotion={prefersReducedMotion}
      />
    );
  }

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

  return (
    <FullScreenDetailedSummaryOutro
      payload={scene.payload as OutroScenePayload}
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
