/** Role of a member within a trip. */
export type MemberRole = "admin" | "member";

/** A participant in a trip with membership timeline and role. */
export interface Member {
  id: string;
  name: string;
  /** ISO 8601 timestamp indicating when the member joined the trip. */
  joinedAt: string;
  /** Optional ISO 8601 timestamp indicating when the member left the trip. */
  leftAt?: string | null;
  role: MemberRole;
}

export type ExpenseSplitType = "equal" | "exact";

export type ExpenseKind = "actual" | "planned";

export type ExpenseCategory =
  "food" | "stay" | "transport" | "activities" | "shopping" | "other" | (string & {});

/** An expense entry whose monetary values are integer minor units (paise). */
export interface Expense {
  id: string;
  /** Total amount in integer minor units (paise). Never a float. */
  amountMinor: number;
  /** ISO 8601 timestamp when the expense occurred. */
  spentAt: string;
  /** Member ID of the person who paid. */
  paidBy: string;
  splitType: ExpenseSplitType;
  kind: ExpenseKind;
  /** Member IDs participating in this expense split. */
  participants: string[];
  /** Exact minor-unit shares keyed by member ID when splitType is 'exact'. */
  exact?: Record<string, number>;
  /** Optional list of member IDs force-included by an admin despite ineligibility. */
  forced?: string[];
  category: ExpenseCategory;
}

/** A single member's allocated share of an expense in integer minor units. */
export interface Share {
  memberId: string;
  amountMinor: number;
  forced: boolean;
}

/** Derived per-member balance summary in integer minor units. */
export interface MemberBalance {
  memberId: string;
  /** Total amount paid by this member across actual expenses. */
  paid: number;
  /** Total amount consumed/owed by this member across actual expenses. */
  owed: number;
  /** Net balance: paid - owed. Positive means owed money; negative means owes money. */
  net: number;
}

/** A directed settlement transfer in integer minor units. */
export interface Transfer {
  from: string;
  to: string;
  amountMinor: number;
}

export type EngineErrorCode =
  | "INVALID_AMOUNT"
  | "INVALID_DATE"
  | "NO_PARTICIPANTS"
  | "UNKNOWN_PAYER"
  | "UNKNOWN_MEMBER"
  | "INELIGIBLE_MEMBER"
  | "EXACT_SHARES_REQUIRED"
  | "NEGATIVE_SHARE"
  | "NON_INTEGER_AMOUNT"
  | "SHARES_MISMATCH"
  | "UNEXPECTED_EXACT_MEMBER";

export interface EngineError {
  code: EngineErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export type Result<T, E = EngineError> = { ok: true; value: T } | { ok: false; error: E };

/** Create a successful Result value. */
export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

/** Create a failed Result value. */
export function err<E = EngineError>(error: E): Result<never, E> {
  return { ok: false, error };
}

/** Input shape accepted by debt simplification functions. */
export type NetBalanceInput =
  Record<string, number> | ReadonlyArray<Pick<MemberBalance, "memberId" | "net">>;
