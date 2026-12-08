/**
 * @module lib/queries/expenses
 *
 * Architecture: Expense mutations go through `/api/expenses` (never direct client SQL) so the
 * deterministic `/lib/engine` computes & cross-verifies shares server-side before invoking
 * Postgres transactional RPCs with optimistic version locks.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ExpenseShareRow, TripDetailData } from "@/types";
import {
  computeClientSharesOrThrow,
  ExpenseConflictError,
  upsertExpenseViaApi,
  type SaveExpensePayload,
} from "./expense-api";
import { tripKeys } from "./keys";

export { ExpenseConflictError, type SaveExpensePayload };

/** Creates an expense optimistically via `/api/expenses` with client share verification. */
export function useCreateExpenseMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SaveExpensePayload) => upsertExpenseViaApi(tripId, "POST", payload),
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
        const optimisticExpense = {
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

/** Updates an existing expense using compare-and-swap version checking (`409` on concurrent edits). */
export function useUpdateExpenseMutation(tripId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SaveExpensePayload) => upsertExpenseViaApi(tripId, "PATCH", payload),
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

/** Soft-deletes an expense using compare-and-swap version locking so edits by peers aren't wiped silently. */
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
