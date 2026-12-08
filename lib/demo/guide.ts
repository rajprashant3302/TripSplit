import type { ExpenseRow, MemberRow, StopRow, TripRow } from "@/lib/queries/trips";

export type DemoActionKey = "reorderedStop" | "changedMode" | "secondDeviceSeen" | "watchedMovie";

export interface DemoLocalProgress {
  reorderedStop?: boolean;
  changedMode?: boolean;
  secondDeviceSeen?: boolean;
  watchedMovie?: boolean;
}

export interface DemoGuideStepStatus {
  id:
    "add_expense" | "reorder_stop" | "change_mode" | "second_device" | "close_trip" | "watch_movie";
  number: number;
  label: string;
  hint: string;
  completed: boolean;
  hrefSuffix: string;
}

const RAJASTHAN_DEFAULT_ORDER = [
  "Delhi",
  "Jaipur",
  "Ajmer",
  "Pushkar",
  "Udaipur",
  "Kumbhalgarh",
  "Ranakpur",
  "Delhi (Return)",
] as const;

const RAJASTHAN_DEFAULT_MODES: Record<string, string> = {
  Delhi: "train",
  Jaipur: "car",
  Ajmer: "car",
  Pushkar: "bus",
  Udaipur: "bike",
  Kumbhalgarh: "walk",
  Ranakpur: "flight",
  "Delhi (Return)": "car",
};

const STORAGE_PREFIX = "tripsplit_demo_progress_";
export const DEMO_PROGRESS_EVENT = "tripsplit:demo-progress";

export function readDemoProgress(tripId: string): DemoLocalProgress {
  if (typeof window === "undefined" || !tripId) return {};
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${tripId}`);
    if (!raw) return {};
    return JSON.parse(raw) as DemoLocalProgress;
  } catch {
    return {};
  }
}

export function markDemoAction(tripId: string, key: DemoActionKey): void {
  if (typeof window === "undefined" || !tripId) return;
  try {
    const prev = readDemoProgress(tripId);
    if (prev[key]) return;
    const next: DemoLocalProgress = { ...prev, [key]: true };
    window.localStorage.setItem(`${STORAGE_PREFIX}${tripId}`, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(DEMO_PROGRESS_EVENT, { detail: { tripId } }));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearDemoProgress(tripId: string): void {
  if (typeof window === "undefined" || !tripId) return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${tripId}`);
    window.dispatchEvent(new CustomEvent(DEMO_PROGRESS_EVENT, { detail: { tripId } }));
  } catch {
    // Ignore storage errors
  }
}

export interface EvaluateDemoGuideInput {
  trip: Pick<TripRow, "id" | "status" | "created_at" | "demo_key">;
  stops: Array<Pick<StopRow, "name" | "mode_to_next" | "position" | "version" | "updated_at">>;
  expenses: Array<Pick<ExpenseRow, "id" | "created_at">>;
  members: Array<Pick<MemberRow, "id">>;
  onlineCount?: number;
  connectionCount?: number;
  localProgress?: DemoLocalProgress;
}

/**
 * Evaluates completion of the 5 interactive Demo Guide steps from live trip data
 * plus client-side interaction flags (stop reorder / mode edit / 2nd device heartbeat).
 */
export function evaluateDemoGuideSteps({
  trip,
  stops,
  expenses,
  members,
  onlineCount = 1,
  connectionCount = 1,
  localProgress = {},
}: EvaluateDemoGuideInput): DemoGuideStepStatus[] {
  const tripCreatedMs = Date.parse(trip.created_at);
  const baselineExpenseCount = trip.demo_key === "cycle" ? 3 : 9;
  const baselineMemberCount = trip.demo_key === "cycle" ? 3 : 4;

  const hasNewExpenseAfterSeed = expenses.some((e) => {
    const expMs = Date.parse(e.created_at);
    return !Number.isNaN(expMs) && !Number.isNaN(tripCreatedMs) && expMs - tripCreatedMs > 1500;
  });
  const addExpenseDone = expenses.length > baselineExpenseCount || hasNewExpenseAfterSeed;

  const sortedStopNames = [...stops].sort((a, b) => a.position - b.position).map((s) => s.name);

  const orderChangedFromDefault =
    trip.demo_key === "rajasthan" &&
    sortedStopNames.length === RAJASTHAN_DEFAULT_ORDER.length &&
    sortedStopNames.some((name, idx) => name !== RAJASTHAN_DEFAULT_ORDER[idx]);

  const reorderDone = Boolean(localProgress.reorderedStop) || orderChangedFromDefault;

  const modeChangedFromDefault =
    trip.demo_key === "rajasthan" &&
    stops.some((stop) => {
      const expected = RAJASTHAN_DEFAULT_MODES[stop.name];
      return expected !== undefined && stop.mode_to_next !== expected;
    });

  const changeModeDone = Boolean(localProgress.changedMode) || modeChangedFromDefault;

  const secondDeviceDone =
    Boolean(localProgress.secondDeviceSeen) ||
    connectionCount >= 2 ||
    onlineCount >= 2 ||
    members.length > baselineMemberCount;

  const closeTripDone = trip.status === "closed";

  return [
    {
      id: "add_expense",
      number: 1,
      label: "Add an expense",
      hint: "Tap + to split a new bill with the engine",
      completed: addExpenseDone,
      hrefSuffix: "/expenses",
    },
    {
      id: "reorder_stop",
      number: 2,
      label: "Reorder a stop",
      hint: "Drag a stop card on the Route timeline",
      completed: reorderDone,
      hrefSuffix: "/route",
    },
    {
      id: "change_mode",
      number: 3,
      label: "Change a travel mode",
      hint: "Tap a leg badge (Train/Cab/Bus/Bike/Walk/Flight)",
      completed: changeModeDone,
      hrefSuffix: "/route",
    },
    {
      id: "second_device",
      number: 4,
      label: "Open on a second device",
      hint: "Open Invite link/tab to see live sync",
      completed: secondDeviceDone,
      hrefSuffix: "",
    },
    {
      id: "close_trip",
      number: 5,
      label: "Close the trip",
      hint: "Run Close trip to generate final settlements",
      completed: closeTripDone,
      hrefSuffix: "",
    },
    {
      id: "watch_movie",
      number: 6,
      label: "Watch Trip Movie",
      hint: "Play animated route, avatars & WebM recap",
      completed: Boolean(localProgress.watchedMovie),
      hrefSuffix: "/movie",
    },
  ];
}
