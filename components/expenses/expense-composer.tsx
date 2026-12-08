"use client";

import * as React from "react";
import { differenceInCalendarDays, format } from "date-fns";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Check,
  Delete,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CategoryChip, formatPaiseToINR } from "@/components/ui-kit";
import { NlpQuickAddBar } from "@/components/expenses/nlp-quick-add-bar";
import { useTripWorkspace } from "@/components/trips/trip-shell";
import type { ParsedNaturalExpense } from "@/lib/ai/nlp-expense-parser";
import { buildShares, isEligible, type Member as EngineMember } from "@/lib/engine";
import {
  EXPENSE_CATEGORIES,
  getCategoryMeta,
  paiseToInputString,
  parseRupeesToPaise,
} from "@/lib/expenses/amount";
import {
  ExpenseConflictError,
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
} from "@/lib/queries/expenses";
import type { ExpenseRow, ExpenseShareRow, MemberRow, TripRow } from "@/lib/queries/trips";
import type { DbExpenseCategory, DbExpenseKind, DbSplitType } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

export type ExpenseWithShares = ExpenseRow & { expense_shares: ExpenseShareRow[] };

export interface ExpenseComposerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trip: TripRow;
  members: MemberRow[];
  currentMember: MemberRow | null;
  currentUserId: string | null;
  isAdmin: boolean;
  editingExpense?: ExpenseWithShares | null;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return isDesktop;
}

function getTripDayNumber(iso: string, trip: TripRow): number {
  const anchor = trip.start_date
    ? new Date(`${trip.start_date}T00:00:00`)
    : new Date(trip.created_at);
  return Math.max(1, differenceInCalendarDays(new Date(iso), anchor) + 1);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")
  ).toUpperCase();
}

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "BACK"] as const;

export function ExpenseComposer({
  open,
  onOpenChange,
  trip,
  members,
  currentMember,
  currentUserId,
  isAdmin,
  editingExpense,
}: ExpenseComposerProps) {
  const isDesktop = useIsDesktop();
  const { setEditingPresence, showConflictToast, activeEditors } = useTripWorkspace();
  const createMutation = useCreateExpenseMutation(trip.id);
  const updateMutation = useUpdateExpenseMutation(trip.id);

  const [amountStr, setAmountStr] = React.useState("");
  const [category, setCategory] = React.useState<DbExpenseCategory>("food");
  const [title, setTitle] = React.useState(getCategoryMeta("food").defaultTitle);
  const [titleTouched, setTitleTouched] = React.useState(false);
  const [spentDate, setSpentDate] = React.useState<Date>(new Date());
  const [spentTime, setSpentTime] = React.useState(format(new Date(), "HH:mm"));
  const [paidBy, setPaidBy] = React.useState<string>("");
  const [kind, setKind] = React.useState<DbExpenseKind>("actual");
  const [splitType, setSplitType] = React.useState<DbSplitType>("equal");
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [forcedIds, setForcedIds] = React.useState<string[]>([]);
  const [exactStrings, setExactStrings] = React.useState<Record<string, string>>({});

  // Draft UUID preserved across retries for idempotency
  const [draftId, setDraftId] = React.useState<string>("");

  const spentAtIso = React.useMemo(() => {
    const [hhStr, mmStr] = spentTime.split(":");
    const d = new Date(spentDate);
    d.setHours(Number(hhStr ?? "12"), Number(mmStr ?? "0"), 0, 0);
    return d.toISOString();
  }, [spentDate, spentTime]);

  const engineMembers: EngineMember[] = React.useMemo(
    () =>
      members.map((m) => ({
        id: m.id,
        name: m.name,
        joinedAt: m.joined_at,
        leftAt: m.left_at,
        role: m.role,
      })),
    [members]
  );

  // Initialize form whenever modal opens
  React.useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      setDraftId(editingExpense.id);
      setAmountStr(paiseToInputString(editingExpense.amount_minor));
      setCategory(editingExpense.category);
      setTitle(editingExpense.title);
      setTitleTouched(true);
      const dt = new Date(editingExpense.spent_at);
      setSpentDate(dt);
      setSpentTime(format(dt, "HH:mm"));
      setPaidBy(editingExpense.paid_by);
      setKind(editingExpense.kind);
      setSplitType(editingExpense.split_type);

      const shares = editingExpense.expense_shares ?? [];
      setSelectedIds(shares.map((s) => s.member_id));
      setForcedIds(shares.filter((s) => s.forced).map((s) => s.member_id));

      const exactMap: Record<string, string> = {};
      for (const s of shares) {
        exactMap[s.member_id] = paiseToInputString(s.share_minor);
      }
      setExactStrings(exactMap);
    } else {
      const now = new Date();
      setDraftId(crypto.randomUUID());
      setAmountStr("");
      setCategory("food");
      setTitle(getCategoryMeta("food").defaultTitle);
      setTitleTouched(false);
      setSpentDate(now);
      setSpentTime(format(now, "HH:mm"));
      setPaidBy(currentMember?.id ?? members[0]?.id ?? "");
      setKind("actual");
      setSplitType("equal");

      const nowIso = now.toISOString();
      const eligibleIds = engineMembers
        .filter((m) => isEligible(m, nowIso, trip.timezone || "Asia/Kolkata"))
        .map((m) => m.id);
      setSelectedIds(eligibleIds.length > 0 ? eligibleIds : members.map((m) => m.id));
      setForcedIds([]);
      setExactStrings({});
    }
  }, [open, editingExpense, currentMember?.id, members, engineMembers, trip.timezone]);

  // Broadcast editing presence when modifying an existing expense
  React.useEffect(() => {
    if (open && editingExpense) {
      setEditingPresence({
        type: "expense",
        id: editingExpense.id,
        title: editingExpense.title,
      });
    } else if (!open) {
      setEditingPresence(null);
    }
  }, [open, editingExpense, setEditingPresence]);

  // Keep default eligible selection in sync when spentAt changes on a new actual expense
  const handleDateOrTimeChange = (nextDate: Date, nextTime: string) => {
    setSpentDate(nextDate);
    setSpentTime(nextTime);
    if (!editingExpense && kind === "actual") {
      const [hhStr, mmStr] = nextTime.split(":");
      const d = new Date(nextDate);
      d.setHours(Number(hhStr ?? "12"), Number(mmStr ?? "0"), 0, 0);
      const iso = d.toISOString();
      const eligibleIds = engineMembers
        .filter((m) => isEligible(m, iso, trip.timezone || "Asia/Kolkata"))
        .map((m) => m.id);
      setSelectedIds(eligibleIds);
      setForcedIds([]);
    }
  };

  const handleCategoryPick = (nextCat: DbExpenseCategory) => {
    setCategory(nextCat);
    if (!titleTouched || !title.trim()) {
      setTitle(getCategoryMeta(nextCat).defaultTitle);
    }
  };

  const handleKeypadPress = (key: (typeof KEYPAD_KEYS)[number]) => {
    setAmountStr((prev) => {
      if (key === "BACK") return prev.slice(0, -1);
      if (key === ".") {
        if (prev.includes(".")) return prev;
        return prev === "" ? "0." : `${prev}.`;
      }
      const dotIdx = prev.indexOf(".");
      if (dotIdx !== -1 && prev.length - dotIdx > 2) return prev;
      if (prev === "0") return key;
      if (prev.length >= 9) return prev;
      return `${prev}${key}`;
    });
  };

  const toggleParticipant = (member: MemberRow, eligible: boolean) => {
    if (kind === "actual" && !eligible && !isAdmin) {
      toast.error("Only trip admins can force-include ineligible members.");
      return;
    }

    const isSelected = selectedIds.includes(member.id);
    if (isSelected) {
      setSelectedIds((prev) => prev.filter((id) => id !== member.id));
      setForcedIds((prev) => prev.filter((id) => id !== member.id));
    } else {
      setSelectedIds((prev) => [...prev, member.id]);
      if (kind === "actual" && !eligible && isAdmin) {
        setForcedIds((prev) => Array.from(new Set([...prev, member.id])));
      }
    }
  };

  const amountMinor = parseRupeesToPaise(amountStr) ?? 0;

  const exactMinorMap = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const id of selectedIds) {
      const parsed = parseRupeesToPaise(exactStrings[id] ?? "0");
      map[id] = parsed ?? 0;
    }
    return map;
  }, [selectedIds, exactStrings]);

  const exactSumMinor = React.useMemo(
    () => Object.values(exactMinorMap).reduce((sum, v) => sum + v, 0),
    [exactMinorMap]
  );

  const exactRemainingMinor = amountMinor - exactSumMinor;

  // Live /lib/engine calculation for preview caption and validation
  const enginePreview = React.useMemo(() => {
    if (amountMinor <= 0 || selectedIds.length === 0 || !paidBy) {
      return null;
    }
    return buildShares(
      {
        id: draftId || "preview",
        amountMinor,
        spentAt: spentAtIso,
        paidBy,
        splitType,
        kind,
        participants: selectedIds,
        exact: splitType === "exact" ? exactMinorMap : undefined,
        forced: forcedIds,
        category,
      },
      engineMembers,
      isAdmin,
      trip.timezone || "Asia/Kolkata"
    );
  }, [
    amountMinor,
    selectedIds,
    paidBy,
    draftId,
    spentAtIso,
    splitType,
    kind,
    exactMinorMap,
    forcedIds,
    category,
    engineMembers,
    isAdmin,
    trip.timezone,
  ]);

  // Live caption under Save button ("₹800 each" or "1 paisa extra to Karan")
  const liveCaption = React.useMemo(() => {
    if (amountMinor <= 0) return "Enter an amount to preview the split";
    if (selectedIds.length === 0) return "Select at least one person to split with";

    if (splitType === "exact") {
      if (exactRemainingMinor === 0) {
        return `Exact split balanced · ${formatPaiseToINR(amountMinor)}`;
      }
      if (exactRemainingMinor > 0) {
        return `Assign ${formatPaiseToINR(exactRemainingMinor)} more to save`;
      }
      return `Over-allocated by ${formatPaiseToINR(Math.abs(exactRemainingMinor))}`;
    }

    if (!enginePreview) return "";
    if (!enginePreview.ok) return enginePreview.error.message;

    const shares = enginePreview.value;
    if (shares.length === 0) return "";
    const minShare = Math.min(...shares.map((s) => s.amountMinor));
    const maxShare = Math.max(...shares.map((s) => s.amountMinor));

    if (minShare === maxShare) {
      return `${formatPaiseToINR(minShare)} each`;
    }

    const extraPeople = shares
      .filter((s) => s.amountMinor > minShare)
      .map((s) => members.find((m) => m.id === s.memberId)?.name ?? "member");

    const extraCount = extraPeople.length;
    const label = extraCount === 1 ? "1 paisa extra" : `1 paisa extra (${extraCount} people)`;
    return `${formatPaiseToINR(minShare)} each · ${label} to ${extraPeople.join(", ")}`;
  }, [amountMinor, selectedIds.length, splitType, exactRemainingMinor, enginePreview, members]);

  const canSave =
    amountMinor > 0 &&
    title.trim().length > 0 &&
    Boolean(paidBy) &&
    selectedIds.length > 0 &&
    (splitType === "equal" || exactRemainingMinor === 0) &&
    Boolean(enginePreview?.ok) &&
    !createMutation.isPending &&
    !updateMutation.isPending;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    const actorUserId = currentUserId ?? currentMember?.user_id ?? "";
    const commonPayload = {
      id: draftId,
      title: title.trim(),
      amountMinor,
      category,
      spentAt: spentAtIso,
      paidBy,
      splitType,
      kind,
      participants: selectedIds,
      exact: splitType === "exact" ? exactMinorMap : undefined,
      forced: forcedIds,
      members,
      actorIsAdmin: isAdmin,
      actorUserId,
      timeZone: trip.timezone || "Asia/Kolkata",
    };

    try {
      if (editingExpense) {
        await updateMutation.mutateAsync({
          ...commonPayload,
          expectedVersion: editingExpense.version,
        });
        toast.success(`Updated "${title.trim()}"`);
      } else {
        await createMutation.mutateAsync(commonPayload);
        toast.success(`Saved "${title.trim()}" (${formatPaiseToINR(amountMinor)})`);
      }
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ExpenseConflictError) {
        showConflictToast(err.details, err.message);
        onOpenChange(false);
      } else {
        toast.error(err instanceof Error ? err.message : "Could not save expense");
      }
    }
  };

  const eligibleIdsForDate = React.useMemo(
    () =>
      engineMembers
        .filter((m) => isEligible(m, spentAtIso, trip.timezone || "Asia/Kolkata"))
        .map((m) => m.id),
    [engineMembers, spentAtIso, trip.timezone]
  );

  const handleApplyParsedExpense = (parsed: ParsedNaturalExpense) => {
    if (parsed.amountMinor !== null && parsed.amountMinor > 0) {
      setAmountStr(paiseToInputString(parsed.amountMinor));
    }
    if (parsed.category) {
      setCategory(parsed.category);
    }
    if (parsed.title) {
      setTitle(parsed.title);
      setTitleTouched(true);
    }
    if (parsed.paidByMemberId) {
      setPaidBy(parsed.paidByMemberId);
    }
    if (parsed.participantIds && parsed.participantIds.length > 0) {
      const eligibleSet = new Set(eligibleIdsForDate);
      if (kind === "actual" && !isAdmin) {
        const filtered = parsed.participantIds.filter((id) => eligibleSet.has(id));
        if (filtered.length > 0) {
          setSelectedIds(filtered);
          setForcedIds([]);
        }
      } else {
        setSelectedIds(parsed.participantIds);
        setForcedIds(
          kind === "actual" ? parsed.participantIds.filter((id) => !eligibleSet.has(id)) : []
        );
      }
      setSplitType("equal");
    }
  };

  const otherEditorForThis = editingExpense
    ? activeEditors.find((e) => e.editing.type === "expense" && e.editing.id === editingExpense.id)
    : undefined;

  const formBody = (
    <form onSubmit={handleSave} className="space-y-4">
      {otherEditorForThis ? (
        <div className="rounded-card border border-warning/30 bg-warning/10 px-3 py-2 text-xs font-semibold text-warning">
          {otherEditorForThis.name} is also editing this expense right now.
        </div>
      ) : null}
      {!editingExpense ? (
        <NlpQuickAddBar
          members={members.map((m) => ({ id: m.id, name: m.name }))}
          eligibleIds={eligibleIdsForDate}
          onApplyParsed={handleApplyParsedExpense}
        />
      ) : null}
      {/* 1. Big numeric amount + Mobile custom keypad */}
      <div className="rounded-card border border-border bg-surface p-3.5 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Amount ({trip.currency})
        </p>

        {/* Desktop editable input */}
        <div className="mt-1 hidden items-center justify-center gap-1 md:flex">
          <span className="font-mono text-3xl font-extrabold text-muted-foreground">₹</span>
          <input
            type="text"
            inputMode="decimal"
            aria-label="Expense amount in rupees"
            placeholder="0"
            value={amountStr}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) {
                setAmountStr(v);
              }
            }}
            className="w-44 bg-transparent text-center font-mono text-4xl font-extrabold tabular-nums text-ink outline-none placeholder:text-muted-foreground/40"
          />
        </div>

        {/* Mobile big display + custom numeric keypad */}
        <div className="md:hidden">
          <div className="mt-1 flex items-center justify-center gap-1">
            <span className="font-mono text-3xl font-extrabold text-muted-foreground">₹</span>
            <span className="font-mono text-4xl font-extrabold tabular-nums text-ink">
              {amountStr || "0"}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {KEYPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleKeypadPress(key)}
                className="flex min-h-[44px] items-center justify-center rounded-md border border-border bg-surface-elevated font-mono text-lg font-bold text-ink active:scale-95 active:bg-secondary"
                aria-label={key === "BACK" ? "Backspace" : `Digit ${key}`}
              >
                {key === "BACK" ? <Delete className="h-5 w-5" /> : key}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Category chips */}
      <div className="space-y-1.5">
        <Label>Category</Label>
        <div className="flex flex-wrap gap-1.5">
          {EXPENSE_CATEGORIES.map((cat) => {
            const active = category === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => handleCategoryPick(cat.value)}
                className={cn(
                  "min-h-[44px] rounded-pill p-0.5 transition-all",
                  active
                    ? "ring-2 ring-primary ring-offset-2 ring-offset-surface-elevated"
                    : "opacity-80 hover:opacity-100"
                )}
              >
                <CategoryChip category={cat.value} className="h-10 px-3 text-xs" />
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Title (auto-suggested from category) */}
      <div className="space-y-1.5">
        <Label htmlFor="expense-title">Title</Label>
        <Input
          id="expense-title"
          placeholder={getCategoryMeta(category).defaultTitle}
          value={title}
          onChange={(e) => {
            setTitleTouched(true);
            setTitle(e.target.value);
          }}
          required
        />
      </div>

      {/* 4. Date-time (default now) */}
      <div className="space-y-1.5">
        <Label>Date &amp; time</Label>
        <div className="grid grid-cols-2 gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" className="justify-start font-normal">
                <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                {format(spentDate, "dd MMM yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={spentDate}
                onSelect={(d) => d && handleDateOrTimeChange(d, spentTime)}
              />
            </PopoverContent>
          </Popover>

          <Input
            type="time"
            aria-label="Expense time"
            value={spentTime}
            onChange={(e) => handleDateOrTimeChange(spentDate, e.target.value)}
          />
        </div>
      </div>

      {/* Planned / fixed cost toggle */}
      <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface px-3.5 py-2.5">
        <div>
          <p className="text-sm font-semibold text-ink">Planned / fixed cost</p>
          <p className="text-[11px] text-muted-foreground">
            Hotel, cab, or tickets — pick who must pay regardless of join dates.
          </p>
        </div>
        <Switch
          checked={kind === "planned"}
          onCheckedChange={(checked) => setKind(checked ? "planned" : "actual")}
          aria-label="Planned or fixed cost"
        />
      </div>

      {/* 5. Paid by (single avatar picker, default me) */}
      <div className="space-y-1.5">
        <Label>Paid by</Label>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => {
            const active = paidBy === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaidBy(m.id)}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-2 rounded-pill border px-3 text-xs font-semibold transition-all",
                  active
                    ? "bg-primary/12 border-primary text-primary ring-1 ring-primary"
                    : "border-border bg-surface text-ink hover:bg-secondary"
                )}
              >
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-pill text-[10px] font-bold text-white"
                  style={{ backgroundColor: m.color }}
                >
                  {getInitials(m.name)}
                </span>
                <span>{m.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Split among (avatar toggles + eligibility badges + admin override) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label>Split among ({selectedIds.length})</Label>
          {forcedIds.length > 0 ? (
            <Badge variant="warning" className="gap-1">
              <ShieldAlert className="h-3 w-3" />
              Admin override
            </Badge>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {members.map((m) => {
            const eligible = isEligible(
              { joinedAt: m.joined_at, leftAt: m.left_at },
              spentAtIso,
              trip.timezone || "Asia/Kolkata"
            );
            const isSelected = selectedIds.includes(m.id);
            const isForced = forcedIds.includes(m.id);
            const lockedForNonAdmin = kind === "actual" && !eligible && !isAdmin;

            const eligibilityReason = !eligible
              ? m.left_at && Date.parse(spentAtIso) >= Date.parse(m.left_at)
                ? `Left Day ${getTripDayNumber(m.left_at, trip)}`
                : `Joined Day ${getTripDayNumber(m.joined_at, trip)}`
              : null;

            return (
              <button
                key={m.id}
                type="button"
                disabled={lockedForNonAdmin}
                onClick={() => toggleParticipant(m, eligible)}
                className={cn(
                  "flex min-h-[44px] items-center justify-between gap-2 rounded-card border px-3 py-2 text-left text-xs transition-all",
                  isSelected
                    ? "border-primary bg-primary/10 text-ink"
                    : "border-border bg-surface text-muted-foreground",
                  kind === "actual" && !eligible && !isSelected && "opacity-55",
                  lockedForNonAdmin && "cursor-not-allowed opacity-45"
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold text-white"
                    style={{ backgroundColor: m.color }}
                  >
                    {getInitials(m.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{m.name}</p>
                    {eligibilityReason && kind === "actual" ? (
                      <p className="text-[10px] font-medium text-warning">
                        {eligibilityReason}
                        {isForced ? " · Admin override" : isAdmin ? " · Tap to override" : ""}
                      </p>
                    ) : null}
                  </div>
                </div>

                {lockedForNonAdmin ? (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : isSelected ? (
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-primary text-white">
                    <Check className="h-3 w-3" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* 7. Tabs: Equal & Exact */}
      <Tabs value={splitType} onValueChange={(v) => setSplitType(v as DbSplitType)}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="equal">Equal</TabsTrigger>
          <TabsTrigger value="exact">Exact</TabsTrigger>
        </TabsList>

        <TabsContent value="equal" className="pt-1">
          {enginePreview?.ok ? (
            <div className="rounded-card border border-border bg-surface p-3 text-xs text-muted-foreground">
              Split deterministically across {enginePreview.value.length}{" "}
              {enginePreview.value.length === 1 ? "person" : "people"} in integer paise.
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="exact" className="space-y-2.5 pt-2">
          <div
            className={cn(
              "flex items-center justify-between rounded-card border px-3 py-2 text-xs font-semibold",
              exactRemainingMinor === 0
                ? "border-positive/30 bg-positive/10 text-positive"
                : "border-warning/30 bg-warning/10 text-warning"
            )}
          >
            <span>Remaining</span>
            <span className="font-mono tabular-nums">{formatPaiseToINR(exactRemainingMinor)}</span>
          </div>

          {selectedIds.length === 0 ? (
            <p className="text-xs text-muted-foreground">Select participants above first.</p>
          ) : (
            <div className="space-y-2">
              {selectedIds.map((id) => {
                const member = members.find((m) => m.id === id);
                if (!member) return null;
                return (
                  <div key={id} className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium text-ink">{member.name}</span>
                    <div className="relative w-32">
                      <span className="pointer-events-none absolute left-3 top-3 font-mono text-xs text-muted-foreground">
                        ₹
                      </span>
                      <Input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Exact share for ${member.name}`}
                        placeholder="0"
                        className="pl-7 text-right font-mono tabular-nums"
                        value={exactStrings[id] ?? ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) {
                            setExactStrings((prev) => ({ ...prev, [id]: v }));
                          }
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Save Button + Live Caption */}
      <div className="space-y-1.5 pt-1">
        <Button type="submit" size="lg" className="w-full shadow-float" disabled={!canSave}>
          {createMutation.isPending || updateMutation.isPending
            ? "Saving..."
            : editingExpense
              ? "Save changes"
              : "Save expense"}
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-center text-xs font-medium text-muted-foreground">
          {enginePreview && !enginePreview.ok ? (
            <AlertTriangle className="h-3.5 w-3.5 text-warning" />
          ) : null}
          <span>{liveCaption}</span>
        </p>
      </div>
    </form>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingExpense ? "Edit expense" : "Quick add expense"}</DialogTitle>
            <DialogDescription>
              Paise-exact split computed by the TripSplit engine.
            </DialogDescription>
          </DialogHeader>
          {formBody}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[92vh]">
        <DrawerHeader className="pb-2">
          <DrawerTitle>{editingExpense ? "Edit expense" : "Quick add expense"}</DrawerTitle>
          <DrawerDescription>Paise-exact split computed by the TripSplit engine.</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pb-6">{formBody}</div>
      </DrawerContent>
    </Drawer>
  );
}
