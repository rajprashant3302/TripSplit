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
 * Converts timestamps to a trip-local `YYYY-MM-DD` calendar day so travelers across timezones
 * never get charged for the wrong calendar day due to UTC rollover.
 */
export function toCalendarDay(isoDate: string, timeZone = "UTC"): string {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) {
    throw new Error(`Invalid ISO timestamp: "${isoDate}"`);
  }
  return getDayFormatter(timeZone).format(new Date(timestamp));
}

/**
 * Enforces TripSplit's asymmetric mid-trip join & exit fairness policy:
 * joining grants calendar-day inclusion (`joinedDay <= expenseDay`) whereas leaving
 * freezes future charges at the exact departure timestamp (`spentMs < leftMs`).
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
