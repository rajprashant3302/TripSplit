import type { ExpenseSceneItem } from "@/lib/movie/buildTimeline";

export interface AvatarLookupEntry {
  uri: string;
  color: string;
  name: string;
}

export interface CategorySummaryItem {
  category: string;
  label: string;
  amountMinor: number;
  color: string;
}

export interface MemberBalanceSummaryItem {
  memberId: string;
  paid: number;
  owed: number;
  net: number;
}

export const MOVIE_CONFETTI_POINTS = [
  { x: 120, y: 80, color: "#4F46E5", delay: 0 },
  { x: 260, y: 110, color: "#FF6B4A", delay: 0.1 },
  { x: 430, y: 60, color: "#10B981", delay: 0.2 },
  { x: 640, y: 90, color: "#F59E0B", delay: 0.08 },
  { x: 890, y: 70, color: "#EC4899", delay: 0.18 },
  { x: 1140, y: 100, color: "#6366F1", delay: 0.14 },
  { x: 1320, y: 65, color: "#10B981", delay: 0.22 },
  { x: 1460, y: 95, color: "#FF6B4A", delay: 0.05 },
] as const;

export function formatMovieSplitDetail(
  item: Pick<ExpenseSceneItem, "participants" | "kind" | "splitType" | "hasForced">,
  payerName: string
): string {
  const parts = [`Paid by ${payerName}`];
  if (item.kind === "planned") {
    parts.push("Planned budget");
  } else if (item.splitType === "exact") {
    parts.push(`Exact split · ${item.participants.length} people`);
  } else {
    parts.push(`Equal · ${item.participants.length} people`);
  }
  if (item.hasForced) {
    parts.push("Admin override");
  }
  return parts.join(" · ");
}
