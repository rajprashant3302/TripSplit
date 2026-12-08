import type {
  DbExpenseCategory,
  DbExpenseKind,
  DbMemberRole,
  DbSplitType,
  DbTravelMode,
  Tables,
  TripStatus,
} from "@/lib/supabase/database.types";

export type TripRow = Tables<"trips">;
export type MemberRow = Tables<"members">;
export type StopRow = Tables<"stops">;
export type ExpenseRow = Tables<"expenses">;
export type ExpenseShareRow = Tables<"expense_shares">;
export type SettlementRow = Tables<"settlements">;
export type ActivityLogRow = Tables<"activity_log">;
export type UserProfile = Tables<"users">;

export type ExpenseWithShares = ExpenseRow & { expense_shares: ExpenseShareRow[] };

export interface TripSummary {
  trip: TripRow;
  membership: MemberRow;
  members: Array<Pick<MemberRow, "id" | "name" | "color" | "role" | "left_at">>;
}

export interface TripPreview {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  currency: string;
  join_code: string;
  status: TripStatus;
  is_already_member: boolean;
  members: Array<{
    id: string;
    name: string;
    color: string;
    role: DbMemberRole;
    left_at: string | null;
  }>;
}

export interface TripDetailData {
  trip: TripRow;
  members: MemberRow[];
  stops: StopRow[];
  expenses: ExpenseWithShares[];
  settlements: SettlementRow[];
  currentUserId: string | null;
  currentMember: MemberRow | null;
  isAdmin: boolean;
}

export type {
  DbExpenseCategory,
  DbExpenseKind,
  DbMemberRole,
  DbSplitType,
  DbTravelMode,
  TripStatus,
};
