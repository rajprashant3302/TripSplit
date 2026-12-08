"use client";

import * as React from "react";
import { format } from "date-fns";
import { AlertTriangle, Calendar as CalendarIcon } from "lucide-react";
import { toast } from "sonner";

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
import { CategoryChip, formatPaiseToINR } from "@/components/ui-kit";
import { AmountNumpadSection } from "@/components/expenses/AmountNumpadSection";
import { NlpQuickAddBar } from "@/components/expenses/nlp-quick-add-bar";
import { ParticipantsSplitSection } from "@/components/expenses/ParticipantsSplitSection";
import { useTripWorkspace } from "@/components/trips/trip-shell";
import { useIsDesktop } from "@/hooks";
import type { ParsedNaturalExpense } from "@/lib/ai/nlp-expense-parser";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { combineDateAndTime } from "@/lib/date";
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
import { cn } from "@/lib/utils";
import type {
  DbExpenseCategory,
  DbExpenseKind,
  DbSplitType,
  ExpenseWithShares,
  MemberRow,
  TripRow,
} from "@/types";

export type { ExpenseWithShares };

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

/**
 * Sheet/modal composer for creating or editing trip expenses with live deterministic
 * paise previews, optimistic concurrency guards, and guest-eligibility enforcement.
 */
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
  const [draftId, setDraftId] = React.useState<string>("");
  const isSubmittingRef = React.useRef(false);

  const timeZone = trip.timezone || DEFAULT_TIMEZONE;

  const engineMembers = React.useMemo<EngineMember[]>(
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
        .filter((m) => isEligible(m, nowIso, timeZone))
        .map((m) => m.id);
      setSelectedIds(eligibleIds.length > 0 ? eligibleIds : members.map((m) => m.id));
      setForcedIds([]);
      setExactStrings({});
    }
  }, [open, editingExpense, currentMember?.id, members, engineMembers, timeZone]);

  React.useEffect(() => {
    if (open && editingExpense) {
      setEditingPresence({ type: "expense", id: editingExpense.id, title: editingExpense.title });
    } else if (!open) {
      setEditingPresence(null);
    }
  }, [open, editingExpense, setEditingPresence]);

  const spentAtIso = React.useMemo(
    () => combineDateAndTime(spentDate, spentTime, 12, 0) ?? new Date().toISOString(),
    [spentDate, spentTime]
  );

  const handleDateOrTimeChange = (nextDate: Date, nextTime: string) => {
    setSpentDate(nextDate);
    setSpentTime(nextTime);
    if (!editingExpense && kind === "actual") {
      const iso = combineDateAndTime(nextDate, nextTime, 12, 0) ?? new Date().toISOString();
      const eligibleIds = engineMembers
        .filter((m) => isEligible(m, iso, timeZone))
        .map((m) => m.id);
      setSelectedIds(eligibleIds);
      setForcedIds([]);
    }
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
      map[id] = parseRupeesToPaise(exactStrings[id] ?? "0") ?? 0;
    }
    return map;
  }, [selectedIds, exactStrings]);

  const exactRemainingMinor =
    amountMinor - Object.values(exactMinorMap).reduce((sum, v) => sum + v, 0);

  const enginePreview = React.useMemo(() => {
    if (amountMinor <= 0 || selectedIds.length === 0 || !paidBy) return null;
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
      timeZone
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
    timeZone,
  ]);

  const liveCaption = React.useMemo(() => {
    if (amountMinor <= 0) return "Enter an amount to preview the split";
    if (selectedIds.length === 0) return "Select at least one person to split with";
    if (splitType === "exact") {
      if (exactRemainingMinor === 0) {
        return `Exact split balanced · ${formatPaiseToINR(amountMinor)}`;
      }
      return exactRemainingMinor > 0
        ? `Assign ${formatPaiseToINR(exactRemainingMinor)} more to save`
        : `Over-allocated by ${formatPaiseToINR(Math.abs(exactRemainingMinor))}`;
    }
    if (!enginePreview) return "";
    if (!enginePreview.ok) return enginePreview.error.message;
    const shares = enginePreview.value;
    if (shares.length === 0) return "";
    const minShare = Math.min(...shares.map((s) => s.amountMinor));
    const maxShare = Math.max(...shares.map((s) => s.amountMinor));
    if (minShare === maxShare) return `${formatPaiseToINR(minShare)} each`;
    const extraNames = shares
      .filter((s) => s.amountMinor > minShare)
      .map((s) => members.find((m) => m.id === s.memberId)?.name ?? "member");
    const label =
      extraNames.length === 1 ? "1 paisa extra" : `1 paisa extra (${extraNames.length} people)`;
    return `${formatPaiseToINR(minShare)} each · ${label} to ${extraNames.join(", ")}`;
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
    if (!canSave || isSubmittingRef.current) return;
    isSubmittingRef.current = true;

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
      actorUserId: currentUserId ?? currentMember?.user_id ?? "",
      timeZone,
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
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const eligibleIdsForDate = React.useMemo(
    () => engineMembers.filter((m) => isEligible(m, spentAtIso, timeZone)).map((m) => m.id),
    [engineMembers, spentAtIso, timeZone]
  );

  const handleApplyParsedExpense = (parsed: ParsedNaturalExpense) => {
    if (parsed.amountMinor !== null && parsed.amountMinor > 0) {
      setAmountStr(paiseToInputString(parsed.amountMinor));
    }
    if (parsed.category) setCategory(parsed.category);
    if (parsed.title) {
      setTitle(parsed.title);
      setTitleTouched(true);
    }
    if (parsed.paidByMemberId) setPaidBy(parsed.paidByMemberId);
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

      <AmountNumpadSection
        currency={trip.currency}
        amountStr={amountStr}
        onChangeAmountStr={setAmountStr}
      />

      <div className="space-y-1.5">
        <Label>Category</Label>
        <div className="flex flex-wrap gap-1.5">
          {EXPENSE_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => {
                setCategory(cat.value);
                if (!titleTouched || !title.trim())
                  setTitle(getCategoryMeta(cat.value).defaultTitle);
              }}
              className={cn(
                "min-h-[44px] rounded-pill p-0.5 transition-all",
                category === cat.value
                  ? "ring-2 ring-primary ring-offset-1 ring-offset-surface-elevated"
                  : "opacity-75 hover:opacity-100"
              )}
            >
              <CategoryChip category={cat.value} className="h-10 px-3 text-xs" />
            </button>
          ))}
        </div>
      </div>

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

      <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface px-3.5 py-2.5">
        <div>
          <p className="text-sm font-semibold text-ink">Planned / fixed cost</p>
          <p className="text-[11px] text-muted-foreground">
            Hotel, cab, or tickets — pick who must pay regardless of join dates.
          </p>
        </div>
        <Switch
          checked={kind === "planned"}
          onCheckedChange={(checked) => {
            const nextKind: DbExpenseKind = checked ? "planned" : "actual";
            setKind(nextKind);
            if (nextKind === "actual") {
              const ineligibleSelected = selectedIds.filter((id) => {
                const m = engineMembers.find((member) => member.id === id);
                return m ? !isEligible(m, spentAtIso, timeZone) : false;
              });
              if (isAdmin) {
                setForcedIds(ineligibleSelected);
              } else {
                const ineligibleSet = new Set(ineligibleSelected);
                setSelectedIds((prev) => prev.filter((id) => !ineligibleSet.has(id)));
                setForcedIds([]);
              }
            } else {
              setForcedIds([]);
            }
          }}
          aria-label="Planned or fixed cost"
        />
      </div>

      <ParticipantsSplitSection
        trip={trip}
        members={members}
        paidBy={paidBy}
        onSelectPaidBy={setPaidBy}
        selectedIds={selectedIds}
        forcedIds={forcedIds}
        kind={kind}
        splitType={splitType}
        onSplitTypeChange={setSplitType}
        spentAtIso={spentAtIso}
        isAdmin={isAdmin}
        onToggleParticipant={toggleParticipant}
        exactStrings={exactStrings}
        onExactStringChange={(id, v) => setExactStrings((prev) => ({ ...prev, [id]: v }))}
        exactRemainingMinor={exactRemainingMinor}
        equalShareCount={enginePreview?.ok ? enginePreview.value.length : null}
      />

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
