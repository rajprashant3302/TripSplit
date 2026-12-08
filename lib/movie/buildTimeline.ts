import { toCalendarDay, type ExpenseCategory, type Transfer } from "@/lib/engine";
import { haversineKm } from "@/lib/route/geo";
import type { DbTravelMode } from "@/lib/supabase/database.types";

export type SceneType =
  "intro" | "travel" | "arrive" | "expense" | "join" | "leave" | "settle" | "outro";

export type ExpenseSceneKind = "restaurant" | "hotel" | "ride" | "fun" | "shop" | "generic";

export interface SceneCamera {
  center: [number, number];
  zoom: number;
}

export interface MovieTripInput {
  id: string;
  name: string;
  origin?: string;
  destination?: string;
  startDate?: string | null;
  endDate?: string | null;
  timezone?: string;
  currency?: string;
  createdAt?: string;
}

export interface MovieMemberInput {
  id: string;
  name: string;
  color?: string;
  joinedAt: string;
  leftAt?: string | null;
  role?: "admin" | "member";
}

export interface MovieStopInput {
  id: string;
  name: string;
  position?: number;
  lat?: number | null;
  lng?: number | null;
  arriveAt?: string | null;
  departAt?: string | null;
  stayMinutes?: number | null;
  mode_to_next: DbTravelMode;
  notes?: string;
}

export interface MovieExpenseInput {
  id: string;
  title?: string;
  category: ExpenseCategory;
  amountMinor: number;
  paidBy: string;
  spentAt: string;
  participants: string[];
  kind?: "actual" | "planned";
  splitType?: "equal" | "exact";
  hasForced?: boolean;
  stopId?: string | null;
}

export interface BuildTimelineInput {
  trip: MovieTripInput;
  members: MovieMemberInput[];
  stops: MovieStopInput[];
  expenses: MovieExpenseInput[];
  settlements: Transfer[];
}

export interface ExpenseSceneItem {
  id: string;
  title: string;
  category: ExpenseCategory;
  sceneKind: ExpenseSceneKind;
  amountMinor: number;
  paidBy: string;
  spentAt: string;
  participants: string[];
  kind: "actual" | "planned";
  splitType?: "equal" | "exact";
  hasForced?: boolean;
}

export interface IntroScenePayload {
  title: string;
  origin: string;
  destination: string;
  dayCount: number;
  stopNames: string[];
  memberCount: number;
}

export interface TravelScenePayload {
  fromStopId: string;
  fromStopName: string;
  toStopId: string;
  toStopName: string;
  mode: DbTravelMode;
  distanceKm: number | null;
  fromCoords: [number, number] | null;
  toCoords: [number, number] | null;
}

export interface ArriveScenePayload {
  stopId: string;
  stopName: string;
  stopIndex: number;
  stayMinutes: number | null;
  notes: string;
}

export interface ExpenseScenePayload {
  stopId: string | null;
  stopName: string;
  day: string;
  dayNumber: number;
  sceneKind: ExpenseSceneKind;
  captions: string[];
  expenses: ExpenseSceneItem[];
}

export interface MembershipScenePayload {
  memberId: string;
  memberName: string;
  dayNumber: number;
  stopName: string | null;
  timestamp: string;
}

export interface SettleScenePayload {
  settlements: Transfer[];
  transferCount: number;
}

export interface OutroScenePayload {
  tripName: string;
  stopCount: number;
  memberCount: number;
  expenseCount: number;
  settlements: Transfer[];
}

export type ScenePayload =
  | IntroScenePayload
  | TravelScenePayload
  | ArriveScenePayload
  | ExpenseScenePayload
  | MembershipScenePayload
  | SettleScenePayload
  | OutroScenePayload;

export interface Scene {
  id: string;
  type: SceneType;
  durationMs: number;
  camera: SceneCamera;
  actors: string[];
  payload: ScenePayload;
  dayNumber: number;
  timestamp: string;
}

const MAX_MOVIE_DURATION_MS = 72_000;
const MIN_SCALED_SCENE_MS = 1_100;
const DEFAULT_CENTER: [number, number] = [26.9124, 75.7873]; // Jaipur / Rajasthan default fallback
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

const CATEGORY_TO_SCENE_KIND: Record<string, ExpenseSceneKind> = {
  food: "restaurant",
  stay: "hotel",
  transport: "ride",
  activities: "fun",
  shopping: "shop",
  other: "generic",
};

/**
 * Maps an expense category to a visual storyboard scene kind.
 */
export function mapExpenseCategoryToSceneKind(category: ExpenseCategory): ExpenseSceneKind {
  return CATEGORY_TO_SCENE_KIND[category] ?? "generic";
}

function hasValidCoords<T extends Pick<MovieStopInput, "lat" | "lng">>(
  stop: T
): stop is T & { lat: number; lng: number } {
  return (
    typeof stop.lat === "number" &&
    Number.isFinite(stop.lat) &&
    typeof stop.lng === "number" &&
    Number.isFinite(stop.lng)
  );
}

function computeOverviewCamera(stops: MovieStopInput[]): SceneCamera {
  const coords = stops.filter(hasValidCoords);
  if (coords.length === 0) {
    return { center: DEFAULT_CENTER, zoom: 5 };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const s of coords) {
    minLat = Math.min(minLat, s.lat);
    maxLat = Math.max(maxLat, s.lat);
    minLng = Math.min(minLng, s.lng);
    maxLng = Math.max(maxLng, s.lng);
  }

  const center: [number, number] = [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
  const spread = Math.max(maxLat - minLat, maxLng - minLng);
  const zoom = spread > 12 ? 4 : spread > 5 ? 6 : spread > 1.5 ? 7 : 10;
  return { center, zoom };
}

function computeLegCamera(from: MovieStopInput, to: MovieStopInput): SceneCamera {
  const fromValid = hasValidCoords(from);
  const toValid = hasValidCoords(to);
  if (fromValid && toValid) {
    const center: [number, number] = [(from.lat + to.lat) / 2, (from.lng + to.lng) / 2];
    const dist = haversineKm({ lat: from.lat, lng: from.lng }, { lat: to.lat, lng: to.lng });
    const zoom = dist > 500 ? 5 : dist > 200 ? 7 : dist > 40 ? 9 : 11;
    return { center, zoom };
  }
  if (fromValid) return { center: [from.lat, from.lng], zoom: 9 };
  if (toValid) return { center: [to.lat, to.lng], zoom: 9 };
  return { center: DEFAULT_CENTER, zoom: 6 };
}

function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function dayDiffFromStart(dayStr: string, startDayStr: string): number {
  const d1 = Date.parse(`${startDayStr}T00:00:00Z`);
  const d2 = Date.parse(`${dayStr}T00:00:00Z`);
  if (Number.isNaN(d1) || Number.isNaN(d2)) return 1;
  return Math.max(1, Math.round((d2 - d1) / 86_400_000) + 1);
}

function formatShortRupees(amountMinor: number): string {
  const safe = Number.isInteger(amountMinor)
    ? Math.abs(amountMinor)
    : Math.abs(Math.trunc(amountMinor));
  const rupees = Math.floor(safe / 100);
  const rem = safe % 100;
  const formatted = new Intl.NumberFormat("en-IN").format(rupees);
  return rem === 0 ? `₹${formatted}` : `₹${formatted}.${String(rem).padStart(2, "0")}`;
}

interface TimelineEventDraft {
  id: string;
  type: SceneType;
  sortMs: number;
  priority: number;
  dayNumber: number;
  timestamp: string;
  durationMs: number;
  camera: SceneCamera;
  actors: string[];
  payload: ScenePayload;
}

/**
 * Pure deterministic storyboard compiler converting trip entities into an ordered Scene[]
 * timeline capped around 60–75 seconds. Never recomputes money math; passes through
 * engine settlements and expense amounts verbatim.
 */
export function buildTimeline(input: BuildTimelineInput): Scene[] {
  const { trip, members, stops, expenses, settlements } = input;
  const timeZone = trip.timezone || "Asia/Kolkata";

  // Sort stops canonically if position is present, preserving array order on ties
  const orderedStops = [...stops].sort((a, b) => {
    if (a.position !== undefined && b.position !== undefined && a.position !== b.position) {
      return a.position - b.position;
    }
    return 0;
  });

  const allMemberIds = members.map((m) => m.id);
  const memberNameById = new Map(members.map((m) => [m.id, m.name]));

  // Determine trip start & end baseline timestamps
  const memberJoinTimes = members
    .map((m) => parseTimestampMs(m.joinedAt))
    .filter((ms): ms is number => ms !== null);
  const stopTimes = orderedStops
    .map((s) => parseTimestampMs(s.arriveAt))
    .filter((ms): ms is number => ms !== null);
  const expenseTimes = expenses
    .map((e) => parseTimestampMs(e.spentAt))
    .filter((ms): ms is number => ms !== null);

  const startDateMs = trip.startDate ? parseTimestampMs(`${trip.startDate}T04:00:00Z`) : null;
  const endDateMs = trip.endDate ? parseTimestampMs(`${trip.endDate}T12:00:00Z`) : null;
  const createdMs = parseTimestampMs(trip.createdAt);

  const candidateStarts = [
    ...(startDateMs !== null ? [startDateMs] : []),
    ...stopTimes,
    ...expenseTimes,
    ...memberJoinTimes,
    ...(createdMs !== null ? [createdMs] : []),
  ];
  const baselineStartMs =
    candidateStarts.length > 0 ? Math.min(...candidateStarts) : Date.parse("2026-01-01T09:00:00Z");

  const startDayStr =
    trip.startDate && /^\d{4}-\d{2}-\d{2}$/.test(trip.startDate)
      ? trip.startDate
      : toCalendarDay(new Date(baselineStartMs).toISOString(), timeZone);

  const memberLeftTimes = members
    .map((m) => parseTimestampMs(m.leftAt))
    .filter((ms): ms is number => ms !== null);

  const candidateEnds = [
    ...(endDateMs !== null ? [endDateMs] : []),
    ...stopTimes,
    ...expenseTimes,
    ...memberJoinTimes,
    ...memberLeftTimes,
    baselineStartMs + Math.max(1, orderedStops.length - 1) * 86_400_000,
  ];
  const baselineEndMs = Math.max(...candidateEnds, baselineStartMs + 3_600_000);

  // Assign deterministic arrival timestamps to stops lacking explicit arriveAt
  const stopTimestampsMs: number[] = orderedStops.map((stop, idx) => {
    const explicit = parseTimestampMs(stop.arriveAt);
    if (explicit !== null) return explicit;
    if (orderedStops.length <= 1) return baselineStartMs;
    const ratio = idx / (orderedStops.length - 1);
    return Math.round(
      baselineStartMs + ratio * Math.max(86_400_000, baselineEndMs - baselineStartMs)
    );
  });

  const overviewCamera = computeOverviewCamera(orderedStops);

  const findStopForTimestamp = (tsMs: number): { stop: MovieStopInput | null; index: number } => {
    if (orderedStops.length === 0) return { stop: null, index: -1 };
    let chosenIdx = 0;
    for (let i = 0; i < orderedStops.length; i += 1) {
      const stopTs = stopTimestampsMs[i] ?? baselineStartMs;
      if (stopTs <= tsMs) {
        chosenIdx = i;
      } else {
        break;
      }
    }
    return { stop: orderedStops[chosenIdx] ?? null, index: chosenIdx };
  };

  const getStopCamera = (stop: MovieStopInput | null, zoom = 12): SceneCamera => {
    if (stop && hasValidCoords(stop)) {
      return { center: [stop.lat, stop.lng], zoom };
    }
    return overviewCamera;
  };

  const getDayNumberForMs = (tsMs: number): number => {
    const dayStr = toCalendarDay(new Date(tsMs).toISOString(), timeZone);
    return dayDiffFromStart(dayStr, startDayStr);
  };

  // Identify founding Day-1 crew vs late joiners
  const earliestJoinMs =
    memberJoinTimes.length > 0 ? Math.min(...memberJoinTimes) : baselineStartMs;
  const earliestJoinDay = toCalendarDay(new Date(earliestJoinMs).toISOString(), timeZone);
  const initialActors = members
    .filter((m) => {
      const jMs = parseTimestampMs(m.joinedAt);
      if (jMs === null) return true;
      const jDay = toCalendarDay(m.joinedAt, timeZone);
      return jDay === earliestJoinDay && jMs - earliestJoinMs <= TWO_HOURS_MS;
    })
    .map((m) => m.id);

  const activeCrewAt = (tsMs: number): string[] => {
    const dayStr = toCalendarDay(new Date(tsMs).toISOString(), timeZone);
    const active = members
      .filter((m) => {
        const jMs = parseTimestampMs(m.joinedAt);
        if (jMs !== null) {
          const jDay = toCalendarDay(m.joinedAt, timeZone);
          if (jDay > dayStr) return false;
        }
        const lMs = parseTimestampMs(m.leftAt);
        if (lMs !== null && tsMs >= lMs) return false;
        return true;
      })
      .map((m) => m.id);
    return active.length > 0 ? active : allMemberIds;
  };

  const drafts: TimelineEventDraft[] = [];

  // 1. Intro Scene
  const totalTripDays = Math.max(1, getDayNumberForMs(baselineEndMs));
  drafts.push({
    id: `scene-intro-${trip.id}`,
    type: "intro",
    sortMs: baselineStartMs - 10_000,
    priority: 0,
    dayNumber: 1,
    timestamp: new Date(baselineStartMs).toISOString(),
    durationMs: 3_500,
    camera: overviewCamera,
    actors: initialActors.length > 0 ? initialActors : allMemberIds,
    payload: {
      title: trip.name,
      origin: trip.origin || orderedStops[0]?.name || "Start",
      destination: trip.destination || orderedStops[orderedStops.length - 1]?.name || "Destination",
      dayCount: totalTripDays,
      stopNames: orderedStops.map((s) => s.name),
      memberCount: members.length,
    } satisfies IntroScenePayload,
  });

  // 2. Travel & Arrive Scenes per stop
  for (let i = 0; i < orderedStops.length; i += 1) {
    const stop = orderedStops[i]!;
    const arriveMs = stopTimestampsMs[i] ?? baselineStartMs;
    const arriveIso = new Date(arriveMs).toISOString();

    if (i > 0) {
      const prevStop = orderedStops[i - 1]!;
      const prevDepartExplicit = parseTimestampMs(prevStop.departAt);
      const prevArriveMs = stopTimestampsMs[i - 1] ?? baselineStartMs;
      const travelMs =
        prevDepartExplicit !== null && prevDepartExplicit < arriveMs
          ? prevDepartExplicit
          : Math.max(prevArriveMs + 1_000, Math.round((prevArriveMs + arriveMs) / 2));

      const distKm =
        hasValidCoords(prevStop) && hasValidCoords(stop)
          ? Math.round(
              haversineKm(
                { lat: prevStop.lat, lng: prevStop.lng },
                { lat: stop.lat, lng: stop.lng }
              )
            )
          : null;

      drafts.push({
        id: `scene-travel-${prevStop.id}-to-${stop.id}`,
        type: "travel",
        sortMs: travelMs,
        priority: 1,
        dayNumber: getDayNumberForMs(travelMs),
        timestamp: new Date(travelMs).toISOString(),
        durationMs: prevStop.mode_to_next === "flight" ? 4_400 : 3_600,
        camera: computeLegCamera(prevStop, stop),
        actors: activeCrewAt(travelMs),
        payload: {
          fromStopId: prevStop.id,
          fromStopName: prevStop.name,
          toStopId: stop.id,
          toStopName: stop.name,
          mode: prevStop.mode_to_next,
          distanceKm: distKm,
          fromCoords: hasValidCoords(prevStop) ? [prevStop.lat, prevStop.lng] : null,
          toCoords: hasValidCoords(stop) ? [stop.lat, stop.lng] : null,
        } satisfies TravelScenePayload,
      });
    }

    drafts.push({
      id: `scene-arrive-${stop.id}`,
      type: "arrive",
      sortMs: arriveMs,
      priority: 2,
      dayNumber: getDayNumberForMs(arriveMs),
      timestamp: arriveIso,
      durationMs: 2_600,
      camera: getStopCamera(stop, 12),
      actors: activeCrewAt(arriveMs),
      payload: {
        stopId: stop.id,
        stopName: stop.name,
        stopIndex: i,
        stayMinutes: stop.stayMinutes ?? null,
        notes: stop.notes ?? "",
      } satisfies ArriveScenePayload,
    });
  }

  // 3. Member Join & Leave Scenes
  for (const member of members) {
    const joinMs = parseTimestampMs(member.joinedAt);
    if (joinMs !== null) {
      const joinDayStr = toCalendarDay(member.joinedAt, timeZone);
      const isLateJoiner = joinDayStr > earliestJoinDay || joinMs - earliestJoinMs > TWO_HOURS_MS;

      if (isLateJoiner) {
        const { stop } = findStopForTimestamp(joinMs);
        drafts.push({
          id: `scene-join-${member.id}`,
          type: "join",
          sortMs: joinMs,
          priority: 3,
          dayNumber: dayDiffFromStart(joinDayStr, startDayStr),
          timestamp: member.joinedAt,
          durationMs: 2_600,
          camera: getStopCamera(stop, 12),
          actors: [member.id],
          payload: {
            memberId: member.id,
            memberName: member.name,
            dayNumber: dayDiffFromStart(joinDayStr, startDayStr),
            stopName: stop?.name ?? null,
            timestamp: member.joinedAt,
          } satisfies MembershipScenePayload,
        });
      }
    }

    const leftMs = parseTimestampMs(member.leftAt);
    if (leftMs !== null && member.leftAt) {
      const leftDayStr = toCalendarDay(member.leftAt, timeZone);
      const { stop } = findStopForTimestamp(leftMs);
      drafts.push({
        id: `scene-leave-${member.id}`,
        type: "leave",
        sortMs: leftMs,
        priority: 5,
        dayNumber: dayDiffFromStart(leftDayStr, startDayStr),
        timestamp: member.leftAt,
        durationMs: 2_500,
        camera: getStopCamera(stop, 12),
        actors: [member.id],
        payload: {
          memberId: member.id,
          memberName: member.name,
          dayNumber: dayDiffFromStart(leftDayStr, startDayStr),
          stopName: stop?.name ?? null,
          timestamp: member.leftAt,
        } satisfies MembershipScenePayload,
      });
    }
  }

  // 4. Expense Scenes (merge expenses sharing the same stop + calendar day, max 3 captions)
  interface ExpenseGroup {
    key: string;
    stop: MovieStopInput | null;
    day: string;
    dayNumber: number;
    earliestMs: number;
    expenses: MovieExpenseInput[];
  }

  const stopById = new Map(orderedStops.map((s) => [s.id, s]));
  const groupsMap = new Map<string, ExpenseGroup>();

  for (const exp of expenses) {
    const expMs = parseTimestampMs(exp.spentAt) ?? baselineStartMs;
    const dayStr = toCalendarDay(new Date(expMs).toISOString(), timeZone);
    const matchedStop =
      (exp.stopId ? stopById.get(exp.stopId) : undefined) ?? findStopForTimestamp(expMs).stop;

    const groupKey = `${matchedStop?.id ?? "trip"}::${dayStr}`;
    const existing = groupsMap.get(groupKey);
    if (existing) {
      existing.expenses.push(exp);
      existing.earliestMs = Math.min(existing.earliestMs, expMs);
    } else {
      groupsMap.set(groupKey, {
        key: groupKey,
        stop: matchedStop,
        day: dayStr,
        dayNumber: dayDiffFromStart(dayStr, startDayStr),
        earliestMs: expMs,
        expenses: [exp],
      });
    }
  }

  for (const group of Array.from(groupsMap.values())) {
    const sortedItems = [...group.expenses].sort((a, b) => {
      const ma = parseTimestampMs(a.spentAt) ?? 0;
      const mb = parseTimestampMs(b.spentAt) ?? 0;
      return ma !== mb ? ma - mb : b.amountMinor - a.amountMinor;
    });

    const mappedItems: ExpenseSceneItem[] = sortedItems.map((exp) => ({
      id: exp.id,
      title: exp.title?.trim() || exp.category,
      category: exp.category,
      sceneKind: mapExpenseCategoryToSceneKind(exp.category),
      amountMinor: exp.amountMinor,
      paidBy: exp.paidBy,
      spentAt: exp.spentAt,
      participants: [...exp.participants],
      kind: exp.kind ?? "actual",
      ...(exp.splitType ? { splitType: exp.splitType } : {}),
      ...(exp.hasForced ? { hasForced: exp.hasForced } : {}),
    }));

    // Pick headline sceneKind from largest expense in this merged scene
    const dominantExpense = [...mappedItems].sort((a, b) => b.amountMinor - a.amountMinor)[0];
    const headlineKind = dominantExpense?.sceneKind ?? "generic";

    const formatCaption = (item: ExpenseSceneItem): string => {
      const payer = memberNameById.get(item.paidBy);
      return payer
        ? `${item.title} · ${formatShortRupees(item.amountMinor)} (${payer})`
        : `${item.title} · ${formatShortRupees(item.amountMinor)}`;
    };

    let captions: string[];
    if (mappedItems.length <= 3) {
      captions = mappedItems.map(formatCaption);
    } else {
      captions = [
        formatCaption(mappedItems[0]!),
        formatCaption(mappedItems[1]!),
        `+${mappedItems.length - 2} more expenses`,
      ];
    }

    const actorsSet = new Set<string>();
    for (const item of mappedItems) {
      actorsSet.add(item.paidBy);
      for (const p of item.participants) actorsSet.add(p);
    }

    drafts.push({
      id: `scene-expense-${group.key}`,
      type: "expense",
      sortMs: group.earliestMs,
      priority: 4,
      dayNumber: group.dayNumber,
      timestamp: new Date(group.earliestMs).toISOString(),
      durationMs: Math.min(5_500, 3_400 + (mappedItems.length - 1) * 700),
      camera: getStopCamera(group.stop, 13),
      actors: Array.from(actorsSet),
      payload: {
        stopId: group.stop?.id ?? null,
        stopName: group.stop?.name ?? trip.name,
        day: group.day,
        dayNumber: group.dayNumber,
        sceneKind: headlineKind,
        captions,
        expenses: mappedItems,
      } satisfies ExpenseScenePayload,
    });
  }

  // Chronologically sort intermediate scenes by (sortMs, priority, id)
  drafts.sort((a, b) => {
    if (a.sortMs !== b.sortMs) return a.sortMs - b.sortMs;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const lastSceneMs = drafts[drafts.length - 1]?.sortMs ?? baselineEndMs;
  const endAnchorMs = Math.max(baselineEndMs, lastSceneMs + 1_000);
  const endDayNum = Math.max(1, getDayNumberForMs(endAnchorMs));

  // 5. Settle Scene (when expenses or settlements exist; amounts passed straight from engine)
  if (expenses.length > 0 || settlements.length > 0) {
    const settleActors = new Set<string>();
    for (const t of settlements) {
      settleActors.add(t.from);
      settleActors.add(t.to);
    }
    drafts.push({
      id: `scene-settle-${trip.id}`,
      type: "settle",
      sortMs: endAnchorMs + 1_000,
      priority: 6,
      dayNumber: endDayNum,
      timestamp: new Date(endAnchorMs + 1_000).toISOString(),
      durationMs: 4_500,
      camera: overviewCamera,
      actors: settleActors.size > 0 ? Array.from(settleActors) : allMemberIds,
      payload: {
        settlements: settlements.map((s) => ({ ...s })),
        transferCount: settlements.length,
      } satisfies SettleScenePayload,
    });
  }

  // 6. Outro Scene (always present, uses settlements from the engine verbatim)
  drafts.push({
    id: `scene-outro-${trip.id}`,
    type: "outro",
    sortMs: endAnchorMs + 2_000,
    priority: 7,
    dayNumber: endDayNum,
    timestamp: new Date(endAnchorMs + 2_000).toISOString(),
    durationMs: 3_800,
    camera: overviewCamera,
    actors: allMemberIds,
    payload: {
      tripName: trip.name,
      stopCount: orderedStops.length,
      memberCount: members.length,
      expenseCount: expenses.length,
      settlements: settlements.map((s) => ({ ...s })),
    } satisfies OutroScenePayload,
  });

  // Cap total length <= 72s (around 60-75s) by proportionally scaling durations when needed
  const totalRawMs = drafts.reduce((sum, s) => sum + s.durationMs, 0);
  if (totalRawMs > MAX_MOVIE_DURATION_MS) {
    const factor = MAX_MOVIE_DURATION_MS / totalRawMs;
    const minDuration =
      drafts.length * MIN_SCALED_SCENE_MS <= MAX_MOVIE_DURATION_MS
        ? MIN_SCALED_SCENE_MS
        : Math.max(500, Math.floor(MAX_MOVIE_DURATION_MS / drafts.length));

    for (const scene of drafts) {
      scene.durationMs = Math.max(minDuration, Math.round(scene.durationMs * factor));
    }

    // Re-scale cleanly if minimum clamp pushed total slightly above 75s
    const afterMinClamp = drafts.reduce((sum, s) => sum + s.durationMs, 0);
    if (afterMinClamp > 75_000) {
      const fineFactor = MAX_MOVIE_DURATION_MS / afterMinClamp;
      for (const scene of drafts) {
        scene.durationMs = Math.max(400, Math.round(scene.durationMs * fineFactor));
      }
    }
  }

  return drafts.map(({ sortMs: _sortMs, priority: _priority, ...scene }) => scene);
}
