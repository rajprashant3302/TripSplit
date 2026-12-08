import type { Member } from "./types";

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getDayFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/**
 * Converts an ISO 8601 date or timestamp into a YYYY-MM-DD calendar day string
 * in the specified IANA timezone (defaulting to UTC).
 * Date-only strings like "2026-12-04" are preserved as that calendar day in UTC.
 */
export function toCalendarDay(isoDate: string, timeZone = "UTC"): string {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) {
    throw new Error(`Invalid ISO timestamp: "${isoDate}"`);
  }
  return getDayFormatter(timeZone).format(new Date(timestamp));
}

/**
 * Checks whether a member is eligible for an actual expense at `spentAt`:
 * - Member joined on or before the expense's calendar day (in `timeZone`, default UTC).
 * - Member has not left yet, or `spentAt < leftAt` strictly by timestamp.
 */
export function isEligible(
  member: Pick<Member, "joinedAt" | "leftAt">,
  spentAt: string,
  timeZone = "UTC"
): boolean {
  const spentMs = Date.parse(spentAt);
  const joinedMs = Date.parse(member.joinedAt);
  if (Number.isNaN(spentMs) || Number.isNaN(joinedMs)) {
    return false;
  }

  const expenseDay = toCalendarDay(spentAt, timeZone);
  const joinedDay = toCalendarDay(member.joinedAt, timeZone);
  if (joinedDay > expenseDay) {
    return false;
  }

  if (member.leftAt !== undefined && member.leftAt !== null) {
    const leftMs = Date.parse(member.leftAt);
    if (Number.isNaN(leftMs)) {
      return false;
    }
    if (spentMs >= leftMs) {
      return false;
    }
  }

  return true;
}
