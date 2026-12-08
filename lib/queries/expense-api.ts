import { DEFAULT_TIMEZONE } from "@/lib/constants";
import {
  buildShares,
  type Expense as EngineExpense,
  type Member as EngineMember,
} from "@/lib/engine";
import { ConflictError, type ConflictDetails } from "@/lib/supabase/versioned-update";
import type { DbExpenseCategory, DbExpenseKind, DbSplitType, ExpenseRow, MemberRow } from "@/types";

export class ExpenseConflictError extends ConflictError {
  constructor(details: ConflictDetails, message?: string) {
    super(details, message ?? "This expense was updated by someone else. Loaded latest values.");
    this.name = "ExpenseConflictError";
  }
}

export interface SaveExpensePayload {
  id: string;
  title: string;
  amountMinor: number;
  category: DbExpenseCategory;
  spentAt: string;
  paidBy: string;
  splitType: DbSplitType;
  kind: DbExpenseKind;
  participants: string[];
  exact?: Record<string, number>;
  forced?: string[];
  expectedVersion?: number;
  members: MemberRow[];
  actorIsAdmin: boolean;
  actorUserId: string;
  timeZone: string;
}

export function computeClientSharesOrThrow(payload: SaveExpensePayload) {
  const engineMembers: EngineMember[] = payload.members.map((m) => ({
    id: m.id,
    name: m.name,
    joinedAt: m.joined_at,
    leftAt: m.left_at,
    role: m.role,
  }));

  const engineExpense: EngineExpense = {
    id: payload.id,
    amountMinor: payload.amountMinor,
    spentAt: payload.spentAt,
    paidBy: payload.paidBy,
    splitType: payload.splitType,
    kind: payload.kind,
    participants: payload.participants,
    exact: payload.exact,
    forced: payload.forced,
    category: payload.category,
  };

  const result = buildShares(
    engineExpense,
    engineMembers,
    payload.actorIsAdmin,
    payload.timeZone || DEFAULT_TIMEZONE
  );

  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result.value;
}

export async function upsertExpenseViaApi(
  tripId: string,
  method: "POST" | "PATCH",
  payload: SaveExpensePayload
): Promise<ExpenseRow | undefined> {
  if (method === "PATCH" && payload.expectedVersion === undefined) {
    throw new Error("Missing expense version for edit");
  }

  const shares = computeClientSharesOrThrow(payload);
  const clientShares = shares.map((s) => ({
    member_id: s.memberId,
    share_minor: s.amountMinor,
    forced: s.forced,
  }));

  const res = await fetch("/api/expenses", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: payload.id,
      trip_id: tripId,
      title: payload.title,
      amount_minor: payload.amountMinor,
      category: payload.category,
      spent_at: payload.spentAt,
      paid_by: payload.paidBy,
      split_type: payload.splitType,
      kind: payload.kind,
      participants: payload.participants,
      exact: payload.exact,
      forced: payload.forced,
      client_shares: clientShares,
      ...(method === "PATCH" ? { expected_version: payload.expectedVersion } : {}),
    }),
  });

  const json = (await res.json()) as {
    error?: string;
    expense?: ExpenseRow;
    latest?: Record<string, unknown> | null;
  };

  if (res.status === 409 && payload.expectedVersion !== undefined) {
    throw new ExpenseConflictError(
      {
        table: "expenses",
        id: payload.id,
        expectedVersion: payload.expectedVersion,
        mine: {
          title: payload.title,
          amount_minor: payload.amountMinor,
          category: payload.category,
          spent_at: payload.spentAt,
          paid_by: payload.paidBy,
          split_type: payload.splitType,
          kind: payload.kind,
        },
        theirs: json.latest ?? null,
      },
      json.error
    );
  }

  if (!res.ok) {
    throw new Error(json.error ?? `Failed to ${method === "POST" ? "create" : "update"} expense`);
  }

  return json.expense;
}
