"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { toPng } from "html-to-image";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Flame,
  HeartHandshake,
  MapPin,
  PieChart,
  Scale,
  Share2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  formatPaiseToINR,
  ModeChip,
  Money,
  SkeletonCard,
  type TravelMode,
} from "@/components/ui-kit";
import {
  computeFairnessScore,
  perPersonConsumption,
  type Expense as EngineExpense,
  type Member as EngineMember,
} from "@/lib/engine";
import { buildTripReport } from "@/lib/queries/report";
import { useTripDetailQuery } from "@/lib/queries/trips";
import { formatDistanceKm, haversineKm } from "@/lib/route/geo";
import { cn } from "@/lib/utils";

interface StoryCardDef {
  id: string;
  badge: string;
  gradient: string;
  render: () => React.ReactNode;
}

export default function TripWrappedPage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;
  const tripQuery = useTripDetailQuery(tripId);

  const [index, setIndex] = React.useState(0);
  const [direction, setDirection] = React.useState(1);
  const [exporting, setExporting] = React.useState(false);
  const cardRef = React.useRef<HTMLDivElement | null>(null);

  const wrapped = React.useMemo(() => {
    const data = tripQuery.data;
    if (!data) return null;

    const { trip, members, stops, expenses } = data;
    const timeZone = trip.timezone || "Asia/Kolkata";
    const report = buildTripReport(trip, members, stops, expenses);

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

    const consumption = perPersonConsumption(engineExpenses, engineMembers, { timeZone });
    const fairness = computeFairnessScore(consumption);

    const sortedStops = [...stops].sort((a, b) => a.position - b.position);
    let totalDistanceKm = 0;
    const modesUsedSet = new Set<TravelMode>();
    for (let i = 0; i < sortedStops.length - 1; i += 1) {
      const a = sortedStops[i];
      const b = sortedStops[i + 1];
      if (!a || !b) continue;
      modesUsedSet.add(a.mode_to_next === "bike" ? "bike" : (a.mode_to_next as TravelMode));
      if (a.lat !== null && a.lng !== null && b.lat !== null && b.lng !== null) {
        totalDistanceKm += haversineKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng });
      }
    }

    const biggestPayer = report.people.reduce(
      (best, cur) => (!best || cur.paidMinor > best.paidMinor ? cur : best),
      report.people[0] ?? null
    );

    const memberById = new Map(members.map((m) => [m.id, m]));

    return {
      trip,
      report,
      fairness,
      totalDistanceKm,
      modesUsed: Array.from(modesUsedSet),
      biggestPayer,
      memberById,
    };
  }, [tripQuery.data]);

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard variant="card" />
        <SkeletonCard variant="card" />
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load Trip Wrapped"
        message={
          tripQuery.error instanceof Error ? tripQuery.error.message : "Unable to load story."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  if (!wrapped) return null;

  const { trip, report, fairness, totalDistanceKm, modesUsed, biggestPayer, memberById } = wrapped;

  if (report.kpis.expenseCount === 0) {
    return (
      <EmptyState
        icon={<Sparkles className="h-6 w-6" />}
        title="Your Trip Wrapped needs expenses"
        description="Log at least one actual expense to unlock your swipeable trip story."
        action={
          <Button asChild>
            <Link href={`/trip/${trip.id}/expenses`}>Add expenses</Link>
          </Button>
        }
      />
    );
  }

  const cards: StoryCardDef[] = [
    {
      id: "total",
      badge: "01 · Total Spent",
      gradient: "from-primary via-primary-deep to-indigo-950",
      render: () => (
        <div className="space-y-4">
          <Sparkles className="h-9 w-9 text-white/90" />
          <p className="text-sm font-semibold uppercase tracking-widest text-white/75">
            {trip.name}
          </p>
          <p className="text-3xl font-extrabold sm:text-4xl">Together, your crew spent</p>
          <Money
            paise={report.kpis.totalTripCostMinor}
            tone="neutral"
            className="block text-4xl font-extrabold text-white sm:text-5xl"
          />
          <p className="text-sm text-white/80">
            Averaging {formatPaiseToINR(report.kpis.perPersonAverageMinor)} per person across{" "}
            {report.kpis.expenseCount} expenses and {report.kpis.stopsCount} stops.
          </p>
        </div>
      ),
    },
    {
      id: "category",
      badge: "02 · Top Category",
      gradient: "from-accent via-orange-600 to-rose-900",
      render: () => (
        <div className="space-y-4">
          <PieChart className="h-9 w-9 text-white/90" />
          <p className="text-sm font-semibold uppercase tracking-widest text-white/75">
            Where the money went
          </p>
          <p className="text-3xl font-extrabold sm:text-4xl">
            {report.insights.topCategory?.label ?? "Shared Costs"} took the crown
          </p>
          <Money
            paise={report.insights.topCategory?.amountMinor ?? 0}
            tone="neutral"
            className="block text-4xl font-extrabold text-white sm:text-5xl"
          />
          <p className="text-sm text-white/85">
            Making up {report.insights.topCategory?.percentage ?? 0}% of your total trip spend.
          </p>
        </div>
      ),
    },
    {
      id: "day",
      badge: "03 · Costliest Day",
      gradient: "from-amber-500 via-orange-600 to-amber-900",
      render: () => (
        <div className="space-y-4">
          <TrendingUp className="h-9 w-9 text-white/90" />
          <p className="text-sm font-semibold uppercase tracking-widest text-white/75">
            Peak spending day
          </p>
          <p className="text-3xl font-extrabold sm:text-4xl">
            {report.insights.costliestDay?.label ?? "Day 1"}
          </p>
          <Money
            paise={report.insights.costliestDay?.amountMinor ?? 0}
            tone="neutral"
            className="block text-4xl font-extrabold text-white sm:text-5xl"
          />
          {report.insights.biggestExpense ? (
            <p className="text-sm text-white/85">
              Biggest single hit: {report.insights.biggestExpense.title} (
              {formatPaiseToINR(report.insights.biggestExpense.amountMinor)})
            </p>
          ) : null}
        </div>
      ),
    },
    {
      id: "payer",
      badge: "04 · Biggest Payer",
      gradient: "from-emerald-500 via-teal-600 to-emerald-950",
      render: () => (
        <div className="space-y-4">
          <HeartHandshake className="h-9 w-9 text-white/90" />
          <p className="text-sm font-semibold uppercase tracking-widest text-white/75">
            Trip MVP at checkout
          </p>
          <p className="text-3xl font-extrabold sm:text-4xl">
            {biggestPayer?.member.name ?? "Organizer"} fronted the most
          </p>
          <Money
            paise={biggestPayer?.paidMinor ?? 0}
            tone="neutral"
            className="block text-4xl font-extrabold text-white sm:text-5xl"
          />
          <p className="text-sm text-white/85">
            Net balance: {formatPaiseToINR(biggestPayer?.netMinor ?? 0, { showSign: true })}
          </p>
        </div>
      ),
    },
    {
      id: "distance",
      badge: "05 · Distance & Modes",
      gradient: "from-sky-500 via-indigo-600 to-slate-900",
      render: () => (
        <div className="space-y-4">
          <MapPin className="h-9 w-9 text-white/90" />
          <p className="text-sm font-semibold uppercase tracking-widest text-white/75">
            Miles covered
          </p>
          <p className="text-4xl font-extrabold sm:text-5xl">
            {totalDistanceKm > 0
              ? `~${formatDistanceKm(totalDistanceKm)}`
              : `${report.kpis.stopsCount} stops`}
          </p>
          <p className="text-sm text-white/80">
            {trip.origin || "Origin"} → {trip.destination || "Destination"}
          </p>
          {modesUsed.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {modesUsed.map((mode) => (
                <ModeChip
                  key={mode}
                  mode={mode}
                  className="border-white/25 bg-white/15 text-white"
                />
              ))}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      id: "fairness",
      badge: "06 · Fairness Score",
      gradient: "from-violet-600 via-purple-700 to-indigo-950",
      render: () => (
        <div className="space-y-4">
          <Flame className="h-9 w-9 text-white/90" />
          <p className="text-sm font-semibold uppercase tracking-widest text-white/75">
            How equal was the split?
          </p>
          <p className="font-mono text-5xl font-extrabold sm:text-6xl">{fairness.score}/100</p>
          <p className="text-sm leading-relaxed text-white/85">{fairness.explanation}</p>
          <p className="text-xs text-white/70">
            Mean share: {formatPaiseToINR(fairness.meanMinor)} · Max deviation:{" "}
            {formatPaiseToINR(fairness.maxDeviationMinor)}
          </p>
        </div>
      ),
    },
    {
      id: "final",
      badge: "07 · Final Payments",
      gradient: "from-slate-800 via-primary-deep to-slate-950",
      render: () => (
        <div className="space-y-4">
          <Scale className="h-9 w-9 text-white/90" />
          <p className="text-sm font-semibold uppercase tracking-widest text-white/75">
            Time to square up
          </p>
          <p className="text-2xl font-extrabold sm:text-3xl">
            {report.settlements.length === 0
              ? "Everyone is completely even!"
              : `${report.settlements.length} smart ${
                  report.settlements.length === 1 ? "transfer" : "transfers"
                } to settle`}
          </p>
          <div className="space-y-2 pt-1">
            {report.settlements.slice(0, 4).map((t, i) => (
              <div
                key={`${t.from}-${t.to}-${i}`}
                className="bg-white/12 flex items-center justify-between rounded-card px-3 py-2 text-sm font-semibold"
              >
                <span>
                  {memberById.get(t.from)?.name ?? "Member"} →{" "}
                  {memberById.get(t.to)?.name ?? "Member"}
                </span>
                <Money paise={t.amountMinor} tone="neutral" className="text-white" />
              </div>
            ))}
          </div>
        </div>
      ),
    },
  ];

  const activeCard = cards[index] ?? cards[0]!;

  const goTo = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(cards.length - 1, nextIdx));
    if (clamped === index) return;
    setDirection(clamped > index ? 1 : -1);
    setIndex(clamped);
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -50 && index < cards.length - 1) {
      goTo(index + 1);
    } else if (info.offset.x > 50 && index > 0) {
      goTo(index - 1);
    }
  };

  const handleShareCardImage = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const fileName = `tripsplit-${trip.join_code.toLowerCase()}-wrapped-${index + 1}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${trip.name} — TripSplit Wrapped`,
          text: `${trip.name} summary on TripSplit`,
        });
        toast.success("Shared story card!");
      } else {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success("Downloaded story card PNG!");
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        toast.error("Could not export story card image");
      }
    } finally {
      setExporting(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    const paymentLines =
      report.settlements.length === 0
        ? "• Everyone is settled!"
        : report.settlements
            .map(
              (t) =>
                `• ${memberById.get(t.from)?.name ?? "Member"} → ${
                  memberById.get(t.to)?.name ?? "Member"
                }: ${formatPaiseToINR(t.amountMinor)}`
            )
            .join("\n");

    const text = [
      `*TripSplit Wrapped — ${trip.name}* (${trip.join_code})`,
      `Total Spent: ${formatPaiseToINR(report.kpis.totalTripCostMinor)} (${formatPaiseToINR(
        report.kpis.perPersonAverageMinor
      )}/person)`,
      report.insights.topCategory
        ? `Top Category: ${report.insights.topCategory.label} (${report.insights.topCategory.percentage}%)`
        : null,
      report.insights.costliestDay
        ? `Costliest Day: ${report.insights.costliestDay.label} (${formatPaiseToINR(
            report.insights.costliestDay.amountMinor
          )})`
        : null,
      totalDistanceKm > 0 ? `Distance: ~${formatDistanceKm(totalDistanceKm)}` : null,
      `Fairness Score: ${fairness.score}/100`,
      "",
      "*Final Transfers:*",
      paymentLines,
    ]
      .filter((line) => line !== null)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      toast.success("WhatsApp summary copied!");
    } catch {
      toast.error("Could not copy WhatsApp summary");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/trip/${trip.id}/settle`}>
            <ArrowLeft className="h-4 w-4" />
            Back to Settle
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleCopyWhatsApp}>
            <Copy className="h-4 w-4" />
            Copy WhatsApp summary
          </Button>
          <Button type="button" size="sm" onClick={handleShareCardImage} disabled={exporting}>
            {typeof navigator !== "undefined" && "share" in navigator ? (
              <Share2 className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exporting ? "Exporting..." : "Share card"}
          </Button>
        </div>
      </div>

      {/* Full-height swipeable story viewport */}
      <div className="mx-auto max-w-md space-y-3">
        {/* Progress bars */}
        <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="Wrapped slides">
          {cards.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => goTo(idx)}
              aria-label={`Slide ${idx + 1}: ${c.badge}`}
              className="flex min-h-[24px] items-center"
            >
              <span
                className={cn(
                  "h-1.5 w-full rounded-pill transition-colors",
                  idx <= index ? "bg-primary" : "bg-border"
                )}
              />
            </button>
          ))}
        </div>

        {/* Swipeable Card */}
        <div
          ref={cardRef}
          className="relative min-h-[460px] overflow-hidden rounded-sheet shadow-float"
        >
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={activeCard.id}
              custom={direction}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.25}
              onDragEnd={handleDragEnd}
              initial={{ opacity: 0, x: direction > 0 ? 48 : -48 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction > 0 ? -48 : 48 }}
              transition={{ duration: 0.24, ease: "easeOut" }}
              className={cn(
                "flex min-h-[460px] cursor-grab flex-col justify-between bg-gradient-to-br p-6 text-white active:cursor-grabbing sm:p-8",
                activeCard.gradient
              )}
            >
              <div className="flex items-center justify-between">
                <span className="rounded-pill bg-white/15 px-3 py-1 text-xs font-bold">
                  {activeCard.badge}
                </span>
                <span className="font-mono text-xs text-white/75">
                  {index + 1}/{cards.length}
                </span>
              </div>

              <div className="my-auto py-6">{activeCard.render()}</div>

              <div className="flex items-center justify-between border-t border-white/15 pt-4 text-[11px] font-semibold text-white/75">
                <span>TripSplit Wrapped</span>
                <span className="font-mono">{trip.join_code}</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Prev / Next Controls (44px+ targets) */}
        <div className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={index === 0}
            onClick={() => goTo(index - 1)}
            className="flex-1"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <Button
            type="button"
            disabled={index === cards.length - 1}
            onClick={() => goTo(index + 1)}
            className="flex-1"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
