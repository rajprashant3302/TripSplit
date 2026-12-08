"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import confetti from "canvas-confetti";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  PartyPopper,
  QrCode,
  Scale,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";

import { SettlementGraph } from "@/components/settle/settlement-graph";
import { CloseTripSheet } from "@/components/trips/close-trip-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { EmptyState, ErrorState, formatPaiseToINR, Money, SkeletonCard } from "@/components/ui-kit";
import {
  computeBalances,
  countNaivePairwiseTransfers,
  explainSimplifyDebts,
  simplifyDebts,
  simplifyDebtsOptimal,
  type Expense as EngineExpense,
  type Member as EngineMember,
  type Transfer,
} from "@/lib/engine";
import { paiseToInputString } from "@/lib/expenses/amount";
import {
  useMarkSettlementPaidMutation,
  useTripDetailQuery,
  type MemberRow,
  type SettlementRow,
} from "@/lib/queries/trips";
import { cn } from "@/lib/utils";
import { safeExternalHref } from "@/lib/security";

function buildUpiUri(upiId: string, receiverName: string, amountMinor: number): string {
  const am = (Math.abs(Math.trunc(amountMinor)) / 100).toFixed(2);
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    receiverName
  )}&am=${am}&cu=INR&tn=TripSplit`;
}

export default function TripSettlementPage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;

  const tripQuery = useTripDetailQuery(tripId);
  const markPaidMutation = useMarkSettlementPaidMutation(tripId);

  const [useOptimal, setUseOptimal] = React.useState(true);
  const [accordionOpen, setAccordionOpen] = React.useState(false);
  const [qrModal, setQrModal] = React.useState<{
    upiUri: string;
    upiId: string;
    receiverName: string;
    amountMinor: number;
  } | null>(null);
  const confettiFiredRef = React.useRef(false);

  const data = tripQuery.data;

  const computed = React.useMemo(() => {
    if (!data) return null;
    const { trip, members, expenses } = data;
    const timeZone = trip.timezone || "Asia/Kolkata";

    const engineMembers: EngineMember[] = members.map((m) => ({
      id: m.id,
      name: m.name,
      joinedAt: m.joined_at,
      leftAt: m.left_at,
      role: m.role,
    }));

    const actualExpenses = expenses.filter((e) => e.kind === "actual" && !e.deleted_at);
    const engineExpenses: EngineExpense[] = actualExpenses.map((exp) => {
      const shares = exp.expense_shares ?? [];
      return {
        id: exp.id,
        amountMinor: exp.amount_minor,
        spentAt: exp.spent_at,
        paidBy: exp.paid_by,
        splitType: exp.split_type,
        kind: exp.kind,
        participants: shares.map((s) => s.member_id),
        exact:
          exp.split_type === "exact"
            ? shares.reduce<Record<string, number>>((acc, s) => {
                acc[s.member_id] = s.share_minor;
                return acc;
              }, {})
            : undefined,
        forced: shares.filter((s) => s.forced).map((s) => s.member_id),
        category: exp.category,
      };
    });

    const balances = computeBalances(engineExpenses, engineMembers, { timeZone });
    const netsById: Record<string, number> = {};
    for (const [id, b] of Object.entries(balances)) {
      netsById[id] = b.net;
    }

    const greedyTransfers = simplifyDebts(balances);
    const optimalTransfers = simplifyDebtsOptimal(balances);
    const naiveCount = countNaivePairwiseTransfers(engineExpenses, engineMembers, timeZone);
    const explained = explainSimplifyDebts(balances);

    return {
      balances,
      netsById,
      greedyTransfers,
      optimalTransfers,
      naiveCount,
      explained,
    };
  }, [data]);

  const dbSettlements: SettlementRow[] = React.useMemo(
    () => data?.settlements ?? [],
    [data?.settlements]
  );
  const allDbSettled = dbSettlements.length > 0 && dbSettlements.every((row) => row.is_settled);

  React.useEffect(() => {
    if (allDbSettled && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      void confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.65 },
      });
    }
  }, [allDbSettled]);

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard variant="stat" />
        <SkeletonCard variant="card" />
        <SkeletonCard variant="row" />
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load settlements"
        message={
          tripQuery.error instanceof Error ? tripQuery.error.message : "Failed to load settlements."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  if (!data || !computed) return null;

  const { trip, members, stops, expenses, currentMember, isAdmin } = data;
  const memberById = new Map<string, MemberRow>(members.map((m) => [m.id, m]));

  const activeAlgorithmTransfers: Transfer[] = useOptimal
    ? computed.optimalTransfers
    : computed.greedyTransfers;

  // Use locked DB settlement rows when trip is closed and snapshot exists
  const displayTransfers: Array<{
    key: string;
    settlementId?: string;
    from: string;
    to: string;
    amountMinor: number;
    isSettled: boolean;
  }> =
    trip.status === "closed" && dbSettlements.length > 0 && useOptimal
      ? dbSettlements.map((s) => ({
          key: s.id,
          settlementId: s.id,
          from: s.from_member_id,
          to: s.to_member_id,
          amountMinor: s.amount_minor,
          isSettled: s.is_settled,
        }))
      : activeAlgorithmTransfers.map((t, idx) => ({
          key: `${t.from}-${t.to}-${idx}`,
          from: t.from,
          to: t.to,
          amountMinor: t.amountMinor,
          isSettled: false,
        }));

  const handleCopyAmount = async (amountMinor: number) => {
    try {
      await navigator.clipboard.writeText(paiseToInputString(amountMinor));
      toast.success(`Copied ${formatPaiseToINR(amountMinor)}`);
    } catch {
      toast.error("Could not copy amount");
    }
  };

  const handleTogglePaid = async (settlementId: string, nextPaid: boolean) => {
    try {
      await markPaidMutation.mutateAsync({ settlementId, isSettled: nextPaid });
      toast.success(nextPaid ? "Marked as paid!" : "Marked as pending");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update settlement status");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-ink">Smart Settlement</h2>
          <p className="text-xs text-muted-foreground">
            {trip.status === "closed"
              ? "Trip closed — track UPI payments and mark transfers settled."
              : "Preview transfers or close the trip to lock and track settlements."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/trip/${trip.id}/wrapped`}>
              <Sparkles className="h-4 w-4 text-accent" />
              Trip Wrapped
            </Link>
          </Button>
          <CloseTripSheet
            trip={trip}
            members={members}
            stops={stops}
            expenses={expenses}
            isAdmin={isAdmin}
            triggerVariant="destructive"
          />
        </div>
      </div>

      {/* All Settled Celebration Banner */}
      {allDbSettled ? (
        <div className="bg-positive/12 flex items-center justify-between gap-3 rounded-sheet border border-positive/35 p-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-pill bg-positive text-white">
              <PartyPopper className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-extrabold text-ink">All settled!</p>
              <p className="text-xs text-muted-foreground">
                Every transfer in {trip.name} has been marked as paid.
              </p>
            </div>
          </div>
          <Button size="sm" asChild>
            <Link href={`/trip/${trip.id}/wrapped`}>Open Wrapped</Link>
          </Button>
        </div>
      ) : null}

      {/* Greedy vs Optimal Toggle + Comparison Banner */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-sheet border border-border bg-surface-elevated p-4 shadow-soft">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-primary" />
            <p className="text-sm font-bold text-ink">
              {activeAlgorithmTransfers.length}{" "}
              {activeAlgorithmTransfers.length === 1 ? "payment" : "payments"} instead of{" "}
              {Math.max(activeAlgorithmTransfers.length, computed.naiveCount)}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            {useOptimal
              ? `Optimal DP (${computed.optimalTransfers.length}) vs Greedy (${computed.greedyTransfers.length})`
              : `Greedy min-cash-flow (${computed.greedyTransfers.length} transfers)`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "text-xs font-semibold",
              !useOptimal ? "text-ink" : "text-muted-foreground"
            )}
          >
            Greedy
          </span>
          <Switch
            checked={useOptimal}
            onCheckedChange={setUseOptimal}
            aria-label="Toggle Greedy vs Optimal settlement"
          />
          <span
            className={cn(
              "text-xs font-semibold",
              useOptimal ? "text-primary" : "text-muted-foreground"
            )}
          >
            Optimal
          </span>
        </div>
      </section>

      {displayTransfers.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-positive" />}
          title="Zero transfers needed"
          description="Everyone in this trip is already balanced at ₹0."
        />
      ) : (
        <>
          {/* Transfer Cards */}
          <section className="space-y-3">
            {displayTransfers.map((item) => {
              const from = memberById.get(item.from);
              const to = memberById.get(item.to);
              const receiverUpi = to?.upi_id?.trim() || "";
              const canMarkPaid =
                Boolean(item.settlementId) &&
                Boolean(
                  isAdmin || currentMember?.id === item.from || currentMember?.id === item.to
                );

              return (
                <div
                  key={item.key}
                  className={cn(
                    "rounded-card border bg-surface-elevated p-4 shadow-soft transition-colors",
                    item.isSettled ? "border-positive/35 bg-positive/5" : "border-border"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-xs font-bold text-white"
                        style={{ backgroundColor: from?.color ?? "#EF4444" }}
                      >
                        {(from?.name ?? "?").slice(0, 2).toUpperCase()}
                      </span>
                      <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
                        <span>{from?.name ?? "Member"}</span>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                        <span
                          className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-xs font-bold text-white"
                          style={{ backgroundColor: to?.color ?? "#10B981" }}
                        >
                          {(to?.name ?? "?").slice(0, 2).toUpperCase()}
                        </span>
                        <span>{to?.name ?? "Member"}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Money paise={item.amountMinor} tone="neutral" className="text-xl" />
                      <Badge variant={item.isSettled ? "positive" : "warning"}>
                        {item.isSettled ? "Paid" : "Pending"}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                    {receiverUpi ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          setQrModal({
                            upiUri: buildUpiUri(
                              receiverUpi,
                              to?.name ?? "Traveler",
                              item.amountMinor
                            ),
                            upiId: receiverUpi,
                            receiverName: to?.name ?? "Traveler",
                            amountMinor: item.amountMinor,
                          })
                        }
                      >
                        <QrCode className="h-4 w-4" />
                        Pay via UPI
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleCopyAmount(item.amountMinor)}
                      >
                        <Copy className="h-4 w-4" />
                        Copy amount
                      </Button>
                    )}

                    {canMarkPaid && item.settlementId ? (
                      <Button
                        type="button"
                        variant={item.isSettled ? "outline" : "secondary"}
                        size="sm"
                        disabled={markPaidMutation.isPending}
                        onClick={() => void handleTogglePaid(item.settlementId!, !item.isSettled)}
                      >
                        <CheckCircle2 className="h-4 w-4 text-positive" />
                        {item.isSettled ? "Mark pending" : "Mark as paid"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Animated Settlement Graph */}
          <SettlementGraph
            members={members}
            transfers={activeAlgorithmTransfers}
            netsByMemberId={computed.netsById}
          />
        </>
      )}

      {/* 'How this was calculated' Accordion */}
      <section className="rounded-sheet border border-border bg-surface-elevated shadow-soft">
        <button
          type="button"
          onClick={() => setAccordionOpen((v) => !v)}
          aria-expanded={accordionOpen}
          className="flex min-h-[52px] w-full items-center justify-between px-5 py-3 text-left"
        >
          <span className="text-sm font-bold text-ink">How this was calculated</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted-foreground transition-transform",
              accordionOpen && "rotate-180"
            )}
          />
        </button>

        {accordionOpen ? (
          <div className="space-y-4 border-t border-border px-5 py-4 text-xs">
            <div>
              <p className="font-bold uppercase tracking-wider text-muted-foreground">
                1. Each member&apos;s derived net (Paid − Consumed)
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {members.map((m) => {
                  const bal = computed.balances[m.id];
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-card border border-border bg-surface px-3 py-2"
                    >
                      <span className="font-semibold text-ink">{m.name}</span>
                      <span className="font-mono text-muted-foreground">
                        {formatPaiseToINR(bal?.paid ?? 0)} − {formatPaiseToINR(bal?.owed ?? 0)} ={" "}
                        <Money paise={bal?.net ?? 0} showSign />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="font-bold uppercase tracking-wider text-muted-foreground">
                2. Greedy max-heap matching steps
              </p>
              <ol className="mt-2 space-y-1.5">
                {computed.explained.steps.map((s) => {
                  const fromName = memberById.get(s.from)?.name ?? s.from;
                  const toName = memberById.get(s.to)?.name ?? s.to;
                  return (
                    <li
                      key={s.step}
                      className="rounded-card border border-border bg-surface px-3 py-2 text-ink"
                    >
                      <span className="font-bold text-primary">Step {s.step}:</span> {fromName} (
                      {formatPaiseToINR(s.debtorBefore)}) pays {toName} (
                      {formatPaiseToINR(s.creditorBefore, { showSign: true })}) →{" "}
                      <span className="font-mono font-bold">{formatPaiseToINR(s.amountMinor)}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        ) : null}
      </section>

      {/* UPI QR Sheet */}
      <Sheet open={Boolean(qrModal)} onOpenChange={(open) => !open && setQrModal(null)}>
        <SheetContent side="bottom" className="mx-auto max-w-md">
          <SheetHeader>
            <SheetTitle>Pay {qrModal?.receiverName} via UPI</SheetTitle>
            <SheetDescription>
              Scan this QR code with any UPI app or tap Open UPI App on mobile.
            </SheetDescription>
          </SheetHeader>

          {qrModal ? (
            <div className="mt-5 flex flex-col items-center gap-4 text-center">
              <div className="rounded-card border border-border bg-white p-4 shadow-sm">
                <QRCodeSVG value={qrModal.upiUri} size={180} level="M" />
              </div>

              <div>
                <Money paise={qrModal.amountMinor} tone="neutral" className="text-2xl" />
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">{qrModal.upiId}</p>
              </div>

              <div className="flex w-full flex-col gap-2 sm:flex-row">
                <Button asChild className="flex-1">
                  <a href={safeExternalHref(qrModal.upiUri, ["upi:"])}>
                    <Smartphone className="h-4 w-4" />
                    Open UPI App
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={async () => {
                    await navigator.clipboard.writeText(qrModal.upiId);
                    toast.success("UPI ID copied!");
                  }}
                >
                  <Copy className="h-4 w-4" />
                  Copy UPI ID
                </Button>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
