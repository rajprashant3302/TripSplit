import { differenceInCalendarDays, format } from "date-fns";

const DEFAULT_CLOCK_TIME = "10:00";

/**
 * Combines a calendar `Date` with an `HH:mm` clock string into an ISO-8601 timestamp.
 * Centralized so Stop editors and Expense forms interpret local clock inputs identically.
 */
export function combineDateAndTime(
  date: Date | undefined,
  time: string,
  fallbackHour = 10,
  fallbackMinute = 0
): string | null {
  if (!date) return null;
  const [hhStr, mmStr] = time.split(":");
  const hh = Number(hhStr ?? String(fallbackHour));
  const mm = Number(mmStr ?? String(fallbackMinute));
  const combined = new Date(date);
  combined.setHours(
    Number.isFinite(hh) ? hh : fallbackHour,
    Number.isFinite(mm) ? mm : fallbackMinute,
    0,
    0
  );
  return combined.toISOString();
}

/**
 * Splits a nullable ISO timestamp back into `{ date, time }` form inputs without
 * throwing on malformed strings.
 */
export function splitIsoToDateAndTime(
  iso: string | null | undefined,
  defaultTime = DEFAULT_CLOCK_TIME
): { date: Date | undefined; time: string } {
  if (!iso) return { date: undefined, time: defaultTime };
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { date: undefined, time: defaultTime };
  }
  return {
    date: parsed,
    time: format(parsed, "HH:mm"),
  };
}

/**
 * Computes a 1-indexed human trip day number anchored to `tripStartDate` (or `tripCreatedAt`
 * when dates are unset) so late joiners and exit stamps display consistent "Day N" pills.
 */
export function computeTripDay(
  targetIso: string,
  tripStartDate: string | null,
  tripCreatedAt: string
): number {
  const anchor = tripStartDate ? new Date(`${tripStartDate}T00:00:00`) : new Date(tripCreatedAt);
  const target = new Date(targetIso);
  const diff = differenceInCalendarDays(target, anchor) + 1;
  return Math.max(1, diff);
}

/**
 * Formats an optional trip `[start, end]` date pair into a compact readable span
 * (e.g. `"04 Jan – 08 Jan"`), returning `null` if timestamps are invalid.
 */
export function formatDateRange(start?: string | null, end?: string | null): string | null {
  if (!start) return null;
  const s = new Date(start);
  if (Number.isNaN(s.getTime())) return null;
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" });
  if (!end) return fmt.format(s);
  const e = new Date(end);
  if (Number.isNaN(e.getTime())) return fmt.format(s);
  return `${fmt.format(s)} – ${fmt.format(e)}`;
}

/**
 * Formats an elapsed millisecond count as `M:SS` for timeline and audio scrubbers.
 */
export function formatClockMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
