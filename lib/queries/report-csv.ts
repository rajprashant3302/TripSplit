import type { MemberRow, TripRow } from "@/types";
import type { TripReportData } from "./report-helpers";
import type { ExpenseWithShares } from "./selectors";

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function minorToDecimalRupees(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(minor));
  const r = Math.floor(abs / 100);
  const p = abs % 100;
  return `${sign}${r}.${String(p).padStart(2, "0")}`;
}

/**
 * Generates a multi-section CSV export formatted from integer minor units without floating-point drift.
 */
export function buildTripReportCsv(
  trip: TripRow,
  members: readonly MemberRow[],
  expenses: readonly ExpenseWithShares[],
  report: TripReportData
): string {
  const memberById = new Map(members.map((m) => [m.id, m.name]));
  const lines: string[] = [];

  lines.push(
    ["Trip", trip.name, "Code", trip.join_code, "Status", trip.status].map(escapeCsvCell).join(",")
  );
  lines.push(
    [
      "Total Spent (INR)",
      minorToDecimalRupees(report.kpis.totalTripCostMinor),
      "Per-Person Avg (INR)",
      minorToDecimalRupees(report.kpis.perPersonAverageMinor),
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push("");

  lines.push("Per-Person Summary");
  lines.push("Member,Paid (INR),Consumed (INR),Net (INR)");
  for (const row of report.people) {
    lines.push(
      [
        row.member.name,
        minorToDecimalRupees(row.paidMinor),
        minorToDecimalRupees(row.consumedMinor),
        minorToDecimalRupees(row.netMinor),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  lines.push("");

  lines.push("Recommended Settlements");
  lines.push("From,To,Amount (INR)");
  for (const t of report.settlements) {
    lines.push(
      [
        memberById.get(t.from) ?? t.from,
        memberById.get(t.to) ?? t.to,
        minorToDecimalRupees(t.amountMinor),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  lines.push("");

  lines.push("Expenses");
  lines.push("Date,Title,Category,Kind,Paid By,Amount (INR),Split Type");
  for (const exp of expenses.filter((e) => !e.deleted_at)) {
    lines.push(
      [
        exp.spent_at,
        exp.title,
        exp.category,
        exp.kind,
        memberById.get(exp.paid_by) ?? exp.paid_by,
        minorToDecimalRupees(exp.amount_minor),
        exp.split_type,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return lines.join("\n");
}
