"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { motion } from "framer-motion";
import {
  CalendarClock,
  MoreVertical,
  Pencil,
  Plus,
  Receipt,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import type { ExpenseWithShares } from "@/components/expenses/expense-composer";
import { useExpenseComposer, useTripWorkspace } from "@/components/trips/trip-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  CategoryChip,
  Chip,
  EmptyState,
  ErrorState,
  Money,
  SkeletonCard,
} from "@/components/ui-kit";
import { toCalendarDay } from "@/lib/engine";
import { EXPENSE_CATEGORIES, getCategoryMeta } from "@/lib/expenses/amount";
import { ExpenseConflictError, useDeleteExpenseMutation } from "@/lib/queries/expenses";
import { useTripDetailQuery, type MemberRow } from "@/lib/queries/trips";
import type { DbExpenseCategory } from "@/lib/supabase/database.types";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")
  ).toUpperCase();
}

export default function TripExpensesPage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;

  const { openAddExpense, openEditExpense } = useExpenseComposer();
  const { showConflictToast } = useTripWorkspace();
  const tripQuery = useTripDetailQuery(tripId);
  const deleteMutation = useDeleteExpenseMutation(tripId);

  const [categoryFilter, setCategoryFilter] = React.useState<DbExpenseCategory | "all">("all");
  const [personFilter, setPersonFilter] = React.useState<string>("all");
  const [deleteTarget, setDeleteTarget] = React.useState<ExpenseWithShares | null>(null);

  const data = tripQuery.data;
  const members = React.useMemo(() => data?.members ?? [], [data?.members]);
  const expenses = React.useMemo(() => data?.expenses ?? [], [data?.expenses]);
  const timeZone = data?.trip.timezone || "Asia/Kolkata";
  const isClosed = data?.trip.status === "closed";

  const memberById = React.useMemo(() => {
    const map = new Map<string, MemberRow>();
    for (const m of members) map.set(m.id, m);
    return map;
  }, [members]);

  const filteredExpenses = React.useMemo(() => {
    return expenses.filter((exp) => {
      if (categoryFilter !== "all" && exp.category !== categoryFilter) {
        return false;
      }
      if (personFilter !== "all") {
        const isPayer = exp.paid_by === personFilter;
        const isParticipant = exp.expense_shares.some((s) => s.member_id === personFilter);
        if (!isPayer && !isParticipant) return false;
      }
      return true;
    });
  }, [expenses, categoryFilter, personFilter]);

  const plannedExpenses = React.useMemo(
    () => filteredExpenses.filter((e) => e.kind === "planned"),
    [filteredExpenses]
  );

  const actualExpenses = React.useMemo(
    () => filteredExpenses.filter((e) => e.kind === "actual"),
    [filteredExpenses]
  );

  const groupedByDay = React.useMemo(() => {
    const map = new Map<string, { day: string; totalMinor: number; items: ExpenseWithShares[] }>();
    for (const exp of actualExpenses) {
      const day = toCalendarDay(exp.spent_at, timeZone);
      const bucket = map.get(day) ?? { day, totalMinor: 0, items: [] };
      bucket.items.push(exp);
      bucket.totalMinor += exp.amount_minor;
      map.set(day, bucket);
    }
    return Array.from(map.values()).sort((a, b) => (a.day > b.day ? -1 : a.day < b.day ? 1 : 0));
  }, [actualExpenses, timeZone]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({
        id: deleteTarget.id,
        expectedVersion: deleteTarget.version,
      });
      toast.success(`Deleted "${deleteTarget.title}"`);
      setDeleteTarget(null);
    } catch (err) {
      if (err instanceof ExpenseConflictError) {
        showConflictToast(err.details, err.message);
        setDeleteTarget(null);
      } else {
        toast.error(err instanceof Error ? err.message : "Could not delete expense");
      }
    }
  };

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-3">
        <SkeletonCard variant="row" />
        <SkeletonCard variant="row" />
        <SkeletonCard variant="row" />
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load expenses"
        message={
          tripQuery.error instanceof Error ? tripQuery.error.message : "Unable to fetch expenses."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  const renderExpenseRow = (exp: ExpenseWithShares) => {
    const payer = memberById.get(exp.paid_by);
    const catMeta = getCategoryMeta(exp.category);
    const shareCount = exp.expense_shares.length;
    const hasForced = exp.expense_shares.some((s) => s.forced);

    return (
      <motion.div
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        key={exp.id}
        className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface-elevated p-3.5 shadow-soft"
      >
        <div className="flex min-w-0 items-start gap-3">
          <div className="relative mt-0.5 shrink-0">
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-xs font-bold text-white"
              style={{ backgroundColor: payer?.color ?? "#4F46E5" }}
            >
              {getInitials(payer?.name ?? "?")}
            </span>
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-pill ring-2 ring-surface-elevated"
              style={{ backgroundColor: catMeta.dotColor }}
            />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-bold text-ink">{exp.title}</p>
              {hasForced ? (
                <Badge variant="warning" className="gap-1 text-[10px]">
                  <ShieldAlert className="h-3 w-3" />
                  Admin override
                </Badge>
              ) : null}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>Paid by {payer?.name ?? "Member"}</span>
              <span>·</span>
              <span>
                split among {shareCount} {shareCount === 1 ? "person" : "people"}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <CategoryChip category={exp.category} className="px-2 py-0.5 text-[11px]" />
              <span className="text-[11px] text-muted-foreground">
                {format(new Date(exp.spent_at), "HH:mm")}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <div className="text-right">
            <Money paise={exp.amount_minor} tone="neutral" className="text-sm sm:text-base" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {exp.split_type}
            </p>
          </div>

          {!isClosed ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Actions for ${exp.title}`}
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEditExpense(exp)}>
                  <Pencil className="h-4 w-4" />
                  Edit expense
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDeleteTarget(exp)}
                  className="text-negative focus:text-negative"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete expense
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Expenses ({expenses.length})</h2>
          <p className="text-xs text-muted-foreground">
            Tap + to add an expense with paise-exact equal or exact splits.
          </p>
        </div>

        {!isClosed ? (
          <Button type="button" size="sm" onClick={openAddExpense}>
            <Plus className="h-4 w-4" />
            Add expense
          </Button>
        ) : null}
      </div>

      {/* Filters: Category chips & Person select */}
      <div className="space-y-2.5 rounded-card border border-border bg-surface-elevated p-3.5 shadow-soft">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <Chip
            interactive
            active={categoryFilter === "all"}
            onClick={() => setCategoryFilter("all")}
          >
            All
          </Chip>
          {EXPENSE_CATEGORIES.map((cat) => (
            <Chip
              key={cat.value}
              interactive
              active={categoryFilter === cat.value}
              onClick={() => setCategoryFilter(cat.value)}
            >
              {cat.label}
            </Chip>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="shrink-0 text-xs font-semibold text-muted-foreground">Person:</span>
          <Select value={personFilter} onValueChange={setPersonFilter}>
            <SelectTrigger className="max-w-xs">
              <SelectValue placeholder="All members" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All members</SelectItem>
              {members.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Planned / Fixed Costs Card at top */}
      {plannedExpenses.length > 0 ? (
        <section className="space-y-2.5 rounded-sheet border border-primary/25 bg-primary/5 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-bold text-ink">
                Fixed / Planned Costs ({plannedExpenses.length})
              </h3>
            </div>
            <Money
              paise={plannedExpenses.reduce((s, e) => s + e.amount_minor, 0)}
              tone="neutral"
              className="text-sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Budgeted hotel, cab, or ticket commitments — tracked separately from live balances.
          </p>
          <div className="space-y-2">{plannedExpenses.map(renderExpenseRow)}</div>
        </section>
      ) : null}

      {/* Grouped Actual Expenses by Day */}
      {filteredExpenses.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title={expenses.length === 0 ? "No expenses yet" : "No matching expenses"}
          description={
            expenses.length === 0
              ? "Log your first cab, meal, or stay — shares are computed deterministically in integer paise."
              : "Try clearing the category or person filter."
          }
          action={
            expenses.length === 0 && !isClosed ? (
              <Button type="button" onClick={openAddExpense}>
                <Plus className="h-4 w-4" />
                Add first expense
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCategoryFilter("all");
                  setPersonFilter("all");
                }}
              >
                Reset filters
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {groupedByDay.map((group) => (
            <section key={group.day} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {format(new Date(`${group.day}T00:00:00`), "EEE, dd MMM yyyy")}
                </h3>
                <Money paise={group.totalMinor} tone="neutral" className="text-xs" />
              </div>
              <div className="space-y-2.5">{group.items.map(renderExpenseRow)}</div>
            </section>
          ))}
        </div>
      )}

      {/* Soft Delete Confirm Sheet */}
      <Sheet open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <SheetContent side="bottom" className="mx-auto max-w-lg">
          <SheetHeader>
            <SheetTitle>Delete &ldquo;{deleteTarget?.title}&rdquo;?</SheetTitle>
            <SheetDescription>
              This soft-deletes the expense and updates everyone&apos;s balances immediately.
            </SheetDescription>
          </SheetHeader>
          <SheetFooter className="mt-5">
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
            >
              <Trash2 className="h-4 w-4" />
              {deleteMutation.isPending ? "Deleting..." : "Delete expense"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
