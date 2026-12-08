"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  buildShares,
  type Expense as EngineExpense,
  type Member as EngineMember,
} from "@/lib/engine";
import type { DbExpenseCategory, DbExpenseKind, DbSplitType } from "@/lib/supabase/database.types";
import { ConflictError, type ConflictDetails } from "@/lib/supabase/versioned-update";
import {
  tripKeys,
  type ExpenseRow,
  type ExpenseShareRow,
  type MemberRow,
  type TripDetailData,
} from "./trips";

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

function computeClientSharesOrThrow(payload: SaveExpensePayload) {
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
    payload.timeZone || "Asia/Kolkata"
  );

  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result.value;
}

export function useCreateExpenseMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveExpensePayload) => {
      const shares = computeClientSharesOrThrow(payload);
      const clientShares = shares.map((s) => ({
        member_id: s.memberId,
        share_minor: s.amountMinor,
        forced: s.forced,
      }));

      const res = await fetch("/api/expenses", {
        method: "POST",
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
        }),
      });

      const json = (await res.json()) as { error?: string; expense?: ExpenseRow };
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to create expense");
      }
      return json.expense;
    },
    onMutate: async (payload) => {
      const shares = computeClientSharesOrThrow(payload);
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));

      if (prev) {
        const now = new Date().toISOString();
        const optimisticShares: ExpenseShareRow[] = shares.map((s, idx) => ({
          id: `opt-share-${payload.id}-${idx}`,
          expense_id: payload.id,
          member_id: s.memberId,
          share_minor: s.amountMinor,
          forced: s.forced,
        }));
        const optimisticExpense: ExpenseRow & { expense_shares: ExpenseShareRow[] } = {
          id: payload.id,
          trip_id: tripId,
          title: payload.title,
          amount_minor: payload.amountMinor,
          category: payload.category,
          spent_at: payload.spentAt,
          paid_by: payload.paidBy,
          split_type: payload.splitType,
          kind: payload.kind,
          created_by: payload.actorUserId,
          version: 1,
          deleted_at: null,
          created_at: now,
          updated_at: now,
          expense_shares: optimisticShares,
        };

        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          expenses: [optimisticExpense, ...prev.expenses].sort(
            (a, b) => Date.parse(b.spent_at) - Date.parse(a.spent_at)
          ),
        });
      }

      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

export function useUpdateExpenseMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveExpensePayload) => {
      if (payload.expectedVersion === undefined) {
        throw new Error("Missing expense version for edit");
      }
      const shares = computeClientSharesOrThrow(payload);
      const clientShares = shares.map((s) => ({
        member_id: s.memberId,
        share_minor: s.amountMinor,
        forced: s.forced,
      }));

      const res = await fetch("/api/expenses", {
        method: "PATCH",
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
          expected_version: payload.expectedVersion,
        }),
      });

      const json = (await res.json()) as {
        error?: string;
        expense?: ExpenseRow;
        latest?: Record<string, unknown> | null;
      };
      if (res.status === 409) {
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
        throw new Error(json.error ?? "Failed to update expense");
      }
      return json.expense;
    },
    onMutate: async (payload) => {
      const shares = computeClientSharesOrThrow(payload);
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));

      if (prev) {
        const optimisticShares: ExpenseShareRow[] = shares.map((s, idx) => ({
          id: `opt-share-${payload.id}-${idx}`,
          expense_id: payload.id,
          member_id: s.memberId,
          share_minor: s.amountMinor,
          forced: s.forced,
        }));
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          expenses: prev.expenses
            .map((e) =>
              e.id === payload.id
                ? {
                    ...e,
                    title: payload.title,
                    amount_minor: payload.amountMinor,
                    category: payload.category,
                    spent_at: payload.spentAt,
                    paid_by: payload.paidBy,
                    split_type: payload.splitType,
                    kind: payload.kind,
                    version: (payload.expectedVersion ?? e.version) + 1,
                    expense_shares: optimisticShares,
                  }
                : e
            )
            .sort((a, b) => Date.parse(b.spent_at) - Date.parse(a.spent_at)),
        });
      }
      return { prev };
    },
    onError: async (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

export function useDeleteExpenseMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { id: string; expectedVersion: number }) => {
      const res = await fetch("/api/expenses", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: payload.id,
          expected_version: payload.expectedVersion,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        latest?: Record<string, unknown> | null;
      };
      if (res.status === 409) {
        throw new ExpenseConflictError(
          {
            table: "expenses",
            id: payload.id,
            expectedVersion: payload.expectedVersion,
            mine: { deleted_at: new Date().toISOString() },
            theirs: json.latest ?? null,
          },
          json.error
        );
      }
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to delete expense");
      }
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: tripKeys.detail(tripId) });
      const prev = queryClient.getQueryData<TripDetailData>(tripKeys.detail(tripId));
      if (prev) {
        queryClient.setQueryData<TripDetailData>(tripKeys.detail(tripId), {
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== payload.id),
        });
      }
      return { prev };
    },
    onError: async (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(tripKeys.detail(tripId), ctx.prev);
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}
