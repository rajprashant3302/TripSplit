"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatPaiseToINR } from "@/components/ui-kit";
import type { CategorySlice, DailySpendPoint } from "@/lib/queries/report";

const TOOLTIP_CONTENT_STYLE: React.CSSProperties = {
  backgroundColor: "hsl(var(--card))",
  borderColor: "hsl(var(--border))",
  borderRadius: "12px",
  color: "hsl(var(--foreground))",
  fontSize: "12px",
};

const AXIS_TICK = {
  fontSize: 11,
  fill: "hsl(var(--muted-foreground))",
};

export function CategoryDonutChart({ categories }: { categories: CategorySlice[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={categories}
          dataKey="amountMinor"
          nameKey="label"
          innerRadius={56}
          outerRadius={88}
          paddingAngle={3}
        >
          {categories.map((entry) => (
            <Cell key={entry.category} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={TOOLTIP_CONTENT_STYLE}
          itemStyle={{ color: "hsl(var(--foreground))" }}
          labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 700 }}
          formatter={(val) => formatPaiseToINR(Number(val ?? 0))}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export type DailyChartPoint = DailySpendPoint & { amountRupees: number };

export function DailySpendAreaChart({ data }: { data: DailyChartPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="dailySpendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
            <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="label" tick={AXIS_TICK} stroke="hsl(var(--border))" />
        <YAxis tick={AXIS_TICK} stroke="hsl(var(--border))" tickFormatter={(v) => `₹${v}`} />
        <Tooltip
          content={({ active, payload }) => {
            const pt = payload?.[0]?.payload as DailyChartPoint | undefined;
            if (!active || !pt) return null;
            return (
              <div className="rounded-card border border-border bg-surface-elevated p-2.5 text-xs shadow-soft">
                <p className="font-bold text-ink">{pt.label}</p>
                <p className="font-mono text-primary">Total: {formatPaiseToINR(pt.amountMinor)}</p>
                {pt.topExpenseTitle ? (
                  <p className="mt-0.5 text-muted-foreground">
                    Top: {pt.topExpenseTitle} ({formatPaiseToINR(pt.topExpenseMinor)})
                  </p>
                ) : null}
              </div>
            );
          }}
        />
        <Area
          type="monotone"
          dataKey="amountRupees"
          stroke="#6366F1"
          strokeWidth={2.5}
          fill="url(#dailySpendFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export interface PaidVsConsumedPoint {
  name: string;
  paidRupees: number;
  consumedRupees: number;
  paidMinor: number;
  consumedMinor: number;
}

export function PaidVsConsumedBarChart({ data }: { data: PaidVsConsumedPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 5, right: 16, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis
          type="number"
          tick={AXIS_TICK}
          stroke="hsl(var(--border))"
          tickFormatter={(v) => `₹${v}`}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={76}
          tick={AXIS_TICK}
          stroke="hsl(var(--border))"
        />
        <Tooltip
          contentStyle={TOOLTIP_CONTENT_STYLE}
          itemStyle={{ color: "hsl(var(--foreground))" }}
          labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 700 }}
          formatter={(val, name) => [
            `₹${Number(val ?? 0).toLocaleString("en-IN")}`,
            name === "paidRupees" ? "Paid" : "Consumed",
          ]}
        />
        <Bar dataKey="paidRupees" name="paidRupees" fill="#6366F1" radius={[0, 6, 6, 0]} />
        <Bar dataKey="consumedRupees" name="consumedRupees" fill="#FF6B4A" radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
