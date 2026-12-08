"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Award,
  Calendar,
  Download,
  Film,
  Flame,
  HeartHandshake,
  MapPin,
  PieChart as PieChartIcon,
  Printer,
  Receipt,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { CloseTripSheet } from "@/components/trips/close-trip-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  formatPaiseToINR,
  Money,
  SkeletonCard,
  StatCard,
} from "@/components/ui-kit";
import { buildTripReport, buildTripReportCsv } from "@/lib/queries/report";
import { useTripDetailQuery } from "@/lib/queries/trips";

const CategoryDonutChart = dynamic(
  () => import("@/components/report/report-charts").then((m) => m.CategoryDonutChart),
  { ssr: false, loading: () => <SkeletonCard variant="card" className="h-64" /> }
);

const DailySpendAreaChart = dynamic(
  () => import("@/components/report/report-charts").then((m) => m.DailySpendAreaChart),
  { ssr: false, loading: () => <SkeletonCard variant="card" className="h-64" /> }
);

const PaidVsConsumedBarChart = dynamic(
  () => import("@/components/report/report-charts").then((m) => m.PaidVsConsumedBarChart),
  { ssr: false, loading: () => <SkeletonCard variant="card" className="h-64" /> }
);

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length === 0) {
    return <span className="text-[11px] text-muted-foreground">—</span>;
  }
  const max = Math.max(1, ...values);
  const w = 68;
  const h = 22;
  const pts =
    values.length === 1
      ? `0,${h / 2} ${w},${h / 2}`
      : values
          .map((v, idx) => {
            const x = (idx / (values.length - 1)) * w;
            const y = h - 3 - (v / max) * (h - 6);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ");

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export default function TripReportPage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;
  const tripQuery = useTripDetailQuery(tripId);

  const report = React.useMemo(() => {
    const data = tripQuery.data;
    if (!data) return null;
    return buildTripReport(data.trip, data.members, data.stops, data.expenses);
  }, [tripQuery.data]);

  if (tripQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <SkeletonCard variant="stat" />
          <SkeletonCard variant="stat" />
          <SkeletonCard variant="stat" />
          <SkeletonCard variant="stat" />
          <SkeletonCard variant="stat" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <SkeletonCard variant="card" />
          <SkeletonCard variant="card" />
        </div>
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <ErrorState
        title="Could not load report"
        message={
          tripQuery.error instanceof Error ? tripQuery.error.message : "Unable to build report."
        }
        onRetry={() => void tripQuery.refetch()}
      />
    );
  }

  const data = tripQuery.data;
  if (!data || !report) return null;

  const { trip, members, stops, expenses, isAdmin } = data;
  const memberById = new Map(members.map((m) => [m.id, m]));

  const handleExportCsv = () => {
    try {
      const csv = buildTripReportCsv(trip, members, expenses, report);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tripsplit-${trip.join_code.toLowerCase()}-report.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Exported CSV report!");
    } catch {
      toast.error("Could not export CSV");
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  if (report.kpis.expenseCount === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">Trip Analysis Report</h2>
          <CloseTripSheet
            trip={trip}
            members={members}
            stops={stops}
            expenses={expenses}
            isAdmin={isAdmin}
          />
        </div>
        <EmptyState
          icon={<PieChartIcon className="h-6 w-6" />}
          title="No expenses to analyze yet"
          description="Add actual expenses to unlock category breakdowns, daily spending trends, and settlement insights."
          action={
            <Button asChild>
              <Link href={`/trip/${trip.id}/expenses`}>Go to Expenses</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const paidVsConsumedChartData = report.people.map((p) => ({
    name: p.member.name,
    paidRupees: Math.round(p.paidMinor / 100),
    consumedRupees: Math.round(p.consumedMinor / 100),
    paidMinor: p.paidMinor,
    consumedMinor: p.consumedMinor,
  }));

  const dailyChartData = report.dailyTrend.map((d) => ({
    ...d,
    amountRupees: Math.round(d.amountMinor / 100),
  }));

  return (
    <div className="space-y-6">
      {/* Header & Export / Close Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-extrabold text-ink">{trip.name} — Analysis Report</h2>
            <Badge variant={trip.status === "closed" ? "secondary" : "positive"}>
              {trip.status === "closed" ? "Final" : "Live"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {trip.origin || "Start"} → {trip.destination || "End"} · Derived deterministically from{" "}
            {report.kpis.expenseCount} actual expenses
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/trip/${trip.id}/settle`}>Settle &amp; UPI</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/trip/${trip.id}/wrapped`}>
              <Sparkles className="h-4 w-4 text-accent" />
              Wrapped
            </Link>
          </Button>
          <Button variant={trip.status === "closed" ? "default" : "outline"} size="sm" asChild>
            <Link href={`/trip/${trip.id}/movie`}>
              <Film className="h-4 w-4" />
              Watch Trip Movie
            </Link>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handlePrintPdf}>
            <Printer className="h-4 w-4" />
            Print / Save as PDF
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

      {/* a) KPI Row */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Total trip cost"
          value={<Money paise={report.kpis.totalTripCostMinor} tone="neutral" />}
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label="Per-person avg"
          value={<Money paise={report.kpis.perPersonAverageMinor} tone="neutral" />}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Expenses"
          value={report.kpis.expenseCount}
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label="Days"
          value={report.kpis.daysCount}
          icon={<Calendar className="h-4 w-4" />}
        />
        <StatCard
          label="Stops"
          value={report.kpis.stopsCount}
          icon={<MapPin className="h-4 w-4" />}
          className="col-span-2 lg:col-span-1"
        />
      </section>

      {/* f) Deterministic Insights Cards */}
      <section className="space-y-3">
        <h3 className="text-base font-bold text-ink">Trip Insights</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {report.insights.biggestExpense ? (
            <div className="rounded-card border border-border bg-surface-elevated p-4 shadow-soft">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                <Flame className="h-4 w-4" />
                Biggest expense
              </div>
              <p className="mt-2 truncate text-sm font-bold text-ink">
                {report.insights.biggestExpense.title}
              </p>
              <Money
                paise={report.insights.biggestExpense.amountMinor}
                tone="neutral"
                className="text-base"
              />
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Paid by {report.insights.biggestExpense.payerName}
              </p>
            </div>
          ) : null}

          {report.insights.topSpender ? (
            <div className="rounded-card border border-border bg-surface-elevated p-4 shadow-soft">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Award className="h-4 w-4" />
                Top spender
              </div>
              <p className="mt-2 truncate text-sm font-bold text-ink">
                {report.insights.topSpender.memberName}
              </p>
              <Money
                paise={report.insights.topSpender.consumedMinor}
                tone="neutral"
                className="text-base"
              />
              <p className="mt-0.5 text-[11px] text-muted-foreground">Personal consumption</p>
            </div>
          ) : null}

          {report.insights.costliestDay ? (
            <div className="rounded-card border border-border bg-surface-elevated p-4 shadow-soft">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-warning">
                <TrendingUp className="h-4 w-4" />
                Costliest day
              </div>
              <p className="mt-2 text-sm font-bold text-ink">
                {report.insights.costliestDay.label}
              </p>
              <Money
                paise={report.insights.costliestDay.amountMinor}
                tone="neutral"
                className="text-base"
              />
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {report.insights.costliestDay.day}
              </p>
            </div>
          ) : null}

          {report.insights.topCategory ? (
            <div className="rounded-card border border-border bg-surface-elevated p-4 shadow-soft">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <PieChartIcon className="h-4 w-4" />
                Highest category
              </div>
              <p className="mt-2 text-sm font-bold text-ink">{report.insights.topCategory.label}</p>
              <Money
                paise={report.insights.topCategory.amountMinor}
                tone="neutral"
                className="text-base"
              />
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {report.insights.topCategory.percentage}% of total spend
              </p>
            </div>
          ) : null}

          {report.insights.mostGenerousPayer ? (
            <div className="rounded-card border border-border bg-surface-elevated p-4 shadow-soft">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-positive">
                <HeartHandshake className="h-4 w-4" />
                Most generous payer
              </div>
              <p className="mt-2 truncate text-sm font-bold text-ink">
                {report.insights.mostGenerousPayer.memberName}
              </p>
              <Money
                paise={report.insights.mostGenerousPayer.paidMinor}
                tone="neutral"
                className="text-base"
              />
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Net{" "}
                <Money
                  paise={report.insights.mostGenerousPayer.netMinor}
                  showSign
                  className="text-[11px]"
                />
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {/* b) Per-person Spend Table with Sparkline */}
      <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
        <h3 className="text-base font-bold text-ink">Per-person Spend Summary</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <caption className="sr-only">Per-person paid, consumed, net, and daily trend</caption>
            <thead>
              <tr className="border-b border-border text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="py-2.5 pr-3">Member</th>
                <th className="px-3 py-2.5 text-right">Paid</th>
                <th className="px-3 py-2.5 text-right">Consumed</th>
                <th className="px-3 py-2.5 text-right">Net</th>
                <th className="py-2.5 pl-3 text-right">Daily trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.people.map((row) => (
                <tr key={row.member.id}>
                  <td className="py-3 pr-3 font-semibold text-ink">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold text-white"
                        style={{ backgroundColor: row.member.color }}
                      >
                        {row.member.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span>{row.member.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Money paise={row.paidMinor} tone="neutral" />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Money paise={row.consumedMinor} tone="neutral" />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Money paise={row.netMinor} showSign />
                  </td>
                  <td className="py-3 pl-3">
                    <div className="flex justify-end">
                      <MiniSparkline values={row.dailySparkline} color={row.member.color} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* c) Category Breakdown & d) Day-wise Spending Trend (2-col desktop, 1-col mobile) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Category Donut */}
        <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <h3 className="text-base font-bold text-ink">Category Breakdown</h3>
          <div className="mt-3 h-64 w-full min-w-0">
            <CategoryDonutChart categories={report.categories} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {report.categories.map((cat) => (
              <span
                key={cat.category}
                className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-2.5 py-1 text-xs font-semibold"
              >
                <span className="h-2.5 w-2.5 rounded-pill" style={{ backgroundColor: cat.color }} />
                <span>{cat.label}</span>
                <span className="font-mono text-muted-foreground">{cat.percentage}%</span>
              </span>
            ))}
          </div>

          {/* Accessible table fallback */}
          <table className="mt-4 w-full text-left text-xs">
            <caption className="sr-only">Category spend breakdown</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-1.5">Category</th>
                <th className="py-1.5 text-right">Share</th>
                <th className="py-1.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.categories.map((cat) => (
                <tr key={cat.category}>
                  <td className="py-1.5 font-medium text-ink">{cat.label}</td>
                  <td className="py-1.5 text-right font-mono">{cat.percentage}%</td>
                  <td className="py-1.5 text-right">
                    <Money paise={cat.amountMinor} tone="neutral" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Day-wise Spending Trend */}
        <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <h3 className="text-base font-bold text-ink">Day-wise Spending Trend</h3>
          <div className="mt-3 h-64 w-full min-w-0">
            <DailySpendAreaChart data={dailyChartData} />
          </div>

          {/* Accessible table fallback */}
          <table className="mt-4 w-full text-left text-xs">
            <caption className="sr-only">Daily spending trend and top expense per day</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-1.5">Day</th>
                <th className="py-1.5">Top expense</th>
                <th className="py-1.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.dailyTrend.map((d) => (
                <tr key={d.day}>
                  <td className="py-1.5 font-medium text-ink">{d.label}</td>
                  <td className="py-1.5 text-muted-foreground">
                    {d.topExpenseTitle
                      ? `${d.topExpenseTitle} (${formatPaiseToINR(d.topExpenseMinor)})`
                      : "—"}
                  </td>
                  <td className="py-1.5 text-right">
                    <Money paise={d.amountMinor} tone="neutral" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {/* e) Paid vs Consumed Grouped Horizontal Bars + Final Settlements */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <h3 className="text-base font-bold text-ink">Paid vs Consumed</h3>
          <div className="mt-3 h-64 w-full min-w-0">
            <PaidVsConsumedBarChart data={paidVsConsumedChartData} />
          </div>

          <table className="mt-4 w-full text-left text-xs">
            <caption className="sr-only">Paid versus consumed per member</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-1.5">Member</th>
                <th className="py-1.5 text-right">Paid</th>
                <th className="py-1.5 text-right">Consumed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.people.map((p) => (
                <tr key={p.member.id}>
                  <td className="py-1.5 font-medium text-ink">{p.member.name}</td>
                  <td className="py-1.5 text-right">
                    <Money paise={p.paidMinor} tone="neutral" />
                  </td>
                  <td className="py-1.5 text-right">
                    <Money paise={p.consumedMinor} tone="neutral" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Optimal Settlement Snapshot */}
        <section className="rounded-sheet border border-border bg-surface-elevated p-5 shadow-soft">
          <h3 className="text-base font-bold text-ink">
            {trip.status === "closed" ? "Final Locked Settlements" : "Optimal Settlement Plan"}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Minimized transfers computed by `simplifyDebtsOptimal`.
          </p>

          {report.settlements.length === 0 ? (
            <p className="mt-4 rounded-card border border-dashed border-border p-4 text-center text-sm text-positive">
              Everyone is settled — 0 transfers needed.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {report.settlements.map((t, i) => {
                const from = memberById.get(t.from);
                const to = memberById.get(t.to);
                return (
                  <div
                    key={`${t.from}-${t.to}-${i}`}
                    className="flex items-center justify-between gap-2 rounded-card border border-border bg-surface px-3.5 py-3 text-sm"
                  >
                    <span className="font-semibold text-ink">
                      {from?.name ?? "Member"} → {to?.name ?? "Member"}
                    </span>
                    <Money paise={t.amountMinor} tone="neutral" />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
