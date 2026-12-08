import { isEligible } from "./eligibility";
import {
  err,
  ok,
  type EngineError,
  type Expense,
  type Member,
  type Result,
  type Share,
} from "./types";

/**
 * Deterministic 32-bit FNV-1a string hash used to rotate remainder paise
 * so the same member does not always absorb rounding leftovers.
 */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function uniqueSortedIds(ids: readonly string[]): string[] {
  return Array.from(new Set(ids)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Splits `totalMinor` equally across `memberIds` in integer minor units using
 * largest-remainder rounding. Leftover minor units (totalMinor % n) are distributed
 * one per member starting at a deterministic rotating offset derived from `hashSeed(seed)`.
 */
export function splitEqual(
  totalMinor: number,
  memberIds: readonly string[],
  seed: string
): Record<string, number> {
  if (!Number.isInteger(totalMinor) || totalMinor < 0) {
    throw new Error(`totalMinor must be a non-negative integer, got ${totalMinor}`);
  }

  const ordered = uniqueSortedIds(memberIds);
  const count = ordered.length;
  if (count === 0) {
    throw new Error("Cannot split equally among zero members");
  }

  const base = Math.floor(totalMinor / count);
  const remainder = totalMinor % count;
  const startOffset = hashSeed(seed) % count;

  const shares: Record<string, number> = {};
  for (const id of ordered) {
    shares[id] = base;
  }

  for (let i = 0; i < remainder; i += 1) {
    const targetId = ordered[(startOffset + i) % count];
    if (targetId !== undefined) {
      shares[targetId] = (shares[targetId] ?? 0) + 1;
    }
  }

  return shares;
}

/**
 * Validates exact integer minor-unit shares:
 * succeeds only if every share is a non-negative integer and the sum equals `totalMinor`.
 */
export function validateExact(
  totalMinor: number,
  shares: Record<string, number>
): Result<Record<string, number>, EngineError> {
  if (!Number.isInteger(totalMinor) || totalMinor < 0) {
    return err({
      code: "INVALID_AMOUNT",
      message: "Total amount must be a non-negative integer in minor units.",
      details: { totalMinor },
    });
  }

  let sum = 0;
  const validated: Record<string, number> = {};

  for (const [memberId, value] of Object.entries(shares)) {
    if (!Number.isInteger(value)) {
      return err({
        code: "NON_INTEGER_AMOUNT",
        message: `Share for "${memberId}" must be an integer in minor units.`,
        details: { memberId, value },
      });
    }
    if (value < 0) {
      return err({
        code: "NEGATIVE_SHARE",
        message: `Share for "${memberId}" cannot be negative.`,
        details: { memberId, value },
      });
    }
    validated[memberId] = value;
    sum += value;
  }

  if (sum !== totalMinor) {
    return err({
      code: "SHARES_MISMATCH",
      message: `Exact shares sum (${sum}) does not match total (${totalMinor}).`,
      details: { sum, totalMinor },
    });
  }

  return ok(validated);
}

/**
 * Computes validated expense shares for a trip expense.
 * - For `actual` expenses, checks member eligibility (`isEligible`).
 *   Non-admins including ineligible members receive an error; admins force-include them (`forced: true`).
 * - For `planned` expenses, uses the explicit `participants` list regardless of join/leave dates.
 */
export function buildShares(
  expense: Expense,
  members: readonly Member[],
  actorIsAdmin: boolean,
  timeZone = "UTC"
): Result<Share[], EngineError> {
  if (!Number.isInteger(expense.amountMinor) || expense.amountMinor < 0) {
    return err({
      code: "INVALID_AMOUNT",
      message: "Expense amountMinor must be a non-negative integer.",
      details: { amountMinor: expense.amountMinor },
    });
  }

  if (Number.isNaN(Date.parse(expense.spentAt))) {
    return err({
      code: "INVALID_DATE",
      message: `Invalid spentAt timestamp: "${expense.spentAt}".`,
      details: { spentAt: expense.spentAt },
    });
  }

  const memberMap = new Map<string, Member>();
  for (const member of members) {
    memberMap.set(member.id, member);
  }

  if (!memberMap.has(expense.paidBy)) {
    return err({
      code: "UNKNOWN_PAYER",
      message: `Payer "${expense.paidBy}" is not a member of this trip.`,
      details: { paidBy: expense.paidBy },
    });
  }

  const uniqueParticipants = Array.from(new Set(expense.participants));
  if (uniqueParticipants.length === 0) {
    return err({
      code: "NO_PARTICIPANTS",
      message: "An expense must include at least one participant.",
    });
  }

  const explicitForced = new Set(expense.forced ?? []);
  const forcedMap = new Map<string, boolean>();

  for (const participantId of uniqueParticipants) {
    const member = memberMap.get(participantId);
    if (!member) {
      return err({
        code: "UNKNOWN_MEMBER",
        message: `Participant "${participantId}" is not a member of this trip.`,
        details: { participantId },
      });
    }

    if (expense.kind === "actual") {
      const eligible = isEligible(member, expense.spentAt, timeZone);
      if (!eligible) {
        if (!actorIsAdmin) {
          return err({
            code: "INELIGIBLE_MEMBER",
            message: `Member "${member.name}" is not eligible at ${expense.spentAt}. Only an admin can force-include them.`,
            details: { memberId: member.id, spentAt: expense.spentAt },
          });
        }
        forcedMap.set(participantId, true);
      } else {
        forcedMap.set(participantId, false);
      }
    } else {
      forcedMap.set(participantId, explicitForced.has(participantId));
    }
  }

  let amountByMember: Record<string, number>;

  if (expense.splitType === "equal") {
    amountByMember = splitEqual(expense.amountMinor, uniqueParticipants, expense.id);
  } else {
    if (!expense.exact) {
      return err({
        code: "EXACT_SHARES_REQUIRED",
        message: "Exact split expenses must provide an `exact` shares map.",
      });
    }

    const participantSet = new Set(uniqueParticipants);
    for (const [memberId, val] of Object.entries(expense.exact)) {
      if (!participantSet.has(memberId) && val !== 0) {
        return err({
          code: "UNEXPECTED_EXACT_MEMBER",
          message: `Exact share provided for "${memberId}" who is not in participants.`,
          details: { memberId },
        });
      }
    }

    const exactInput: Record<string, number> = {};
    for (const participantId of uniqueParticipants) {
      exactInput[participantId] = expense.exact[participantId] ?? 0;
    }

    const validation = validateExact(expense.amountMinor, exactInput);
    if (!validation.ok) {
      return validation;
    }
    amountByMember = validation.value;
  }

  const shares: Share[] = uniqueParticipants.map((memberId) => ({
    memberId,
    amountMinor: amountByMember[memberId] ?? 0,
    forced: forcedMap.get(memberId) ?? false,
  }));

  return ok(shares);
}
