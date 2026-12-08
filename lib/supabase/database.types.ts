export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type TripStatus = "open" | "closed";
export type DbMemberRole = "admin" | "member";
export type DbTravelMode = "car" | "bus" | "train" | "flight" | "bike" | "walk";
export type DbExpenseCategory = "stay" | "food" | "transport" | "activities" | "shopping" | "other";
export type DbSplitType = "equal" | "exact";
export type DbExpenseKind = "actual" | "planned";

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string | null;
          display_name: string;
          avatar_color: string;
          upi_id: string | null;
          is_anonymous: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          display_name?: string;
          avatar_color?: string;
          upi_id?: string | null;
          is_anonymous?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          display_name?: string;
          avatar_color?: string;
          upi_id?: string | null;
          is_anonymous?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      trips: {
        Row: {
          id: string;
          name: string;
          origin: string;
          destination: string;
          start_date: string | null;
          end_date: string | null;
          currency: string;
          timezone: string;
          join_code: string;
          status: TripStatus;
          closed_at: string | null;
          demo_key: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          origin?: string;
          destination?: string;
          start_date?: string | null;
          end_date?: string | null;
          currency?: string;
          timezone?: string;
          join_code: string;
          status?: TripStatus;
          closed_at?: string | null;
          demo_key?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          origin?: string;
          destination?: string;
          start_date?: string | null;
          end_date?: string | null;
          currency?: string;
          timezone?: string;
          join_code?: string;
          status?: TripStatus;
          closed_at?: string | null;
          demo_key?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      members: {
        Row: {
          id: string;
          trip_id: string;
          user_id: string | null;
          name: string;
          color: string;
          role: DbMemberRole;
          joined_at: string;
          left_at: string | null;
          upi_id: string | null;
        };
        Insert: {
          id?: string;
          trip_id: string;
          user_id?: string | null;
          name: string;
          color?: string;
          role?: DbMemberRole;
          joined_at?: string;
          left_at?: string | null;
          upi_id?: string | null;
        };
        Update: {
          id?: string;
          trip_id?: string;
          user_id?: string | null;
          name?: string;
          color?: string;
          role?: DbMemberRole;
          joined_at?: string;
          left_at?: string | null;
          upi_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "members_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      stops: {
        Row: {
          id: string;
          trip_id: string;
          position: number;
          name: string;
          lat: number | null;
          lng: number | null;
          arrive_at: string | null;
          depart_at: string | null;
          stay_minutes: number | null;
          notes: string;
          mode_to_next: DbTravelMode;
          version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          position: number;
          name: string;
          lat?: number | null;
          lng?: number | null;
          arrive_at?: string | null;
          depart_at?: string | null;
          stay_minutes?: number | null;
          notes?: string;
          mode_to_next?: DbTravelMode;
          version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          position?: number;
          name?: string;
          lat?: number | null;
          lng?: number | null;
          arrive_at?: string | null;
          depart_at?: string | null;
          stay_minutes?: number | null;
          notes?: string;
          mode_to_next?: DbTravelMode;
          version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stops_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          id: string;
          trip_id: string;
          title: string;
          amount_minor: number;
          category: DbExpenseCategory;
          spent_at: string;
          paid_by: string;
          split_type: DbSplitType;
          kind: DbExpenseKind;
          created_by: string;
          version: number;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          title: string;
          amount_minor: number;
          category?: DbExpenseCategory;
          spent_at?: string;
          paid_by: string;
          split_type?: DbSplitType;
          kind?: DbExpenseKind;
          created_by: string;
          version?: number;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          title?: string;
          amount_minor?: number;
          category?: DbExpenseCategory;
          spent_at?: string;
          paid_by?: string;
          split_type?: DbSplitType;
          kind?: DbExpenseKind;
          created_by?: string;
          version?: number;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_paid_by_fkey";
            columns: ["paid_by"];
            isOneToOne: false;
            referencedRelation: "members";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_shares: {
        Row: {
          id: string;
          expense_id: string;
          member_id: string;
          share_minor: number;
          forced: boolean;
        };
        Insert: {
          id?: string;
          expense_id: string;
          member_id: string;
          share_minor: number;
          forced?: boolean;
        };
        Update: {
          id?: string;
          expense_id?: string;
          member_id?: string;
          share_minor?: number;
          forced?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "expense_shares_expense_id_fkey";
            columns: ["expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expense_shares_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "members";
            referencedColumns: ["id"];
          },
        ];
      };
      settlements: {
        Row: {
          id: string;
          trip_id: string;
          from_member_id: string;
          to_member_id: string;
          amount_minor: number;
          is_settled: boolean;
          settled_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          from_member_id: string;
          to_member_id: string;
          amount_minor: number;
          is_settled?: boolean;
          settled_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          from_member_id?: string;
          to_member_id?: string;
          amount_minor?: number;
          is_settled?: boolean;
          settled_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "settlements_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_log: {
        Row: {
          id: string;
          trip_id: string;
          actor_user_id: string | null;
          entity_type: string;
          entity_id: string | null;
          action: string;
          summary: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          actor_user_id?: string | null;
          entity_type: string;
          entity_id?: string | null;
          action: string;
          summary: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          actor_user_id?: string | null;
          entity_type?: string;
          entity_id?: string | null;
          action?: string;
          summary?: string;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_log_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_member: {
        Args: { p_trip_id: string };
        Returns: boolean;
      };
      is_admin: {
        Args: { p_trip_id: string };
        Returns: boolean;
      };
      generate_join_code: {
        Args: Record<string, never>;
        Returns: string;
      };
      create_trip: {
        Args: {
          p_name: string;
          p_origin?: string;
          p_destination?: string;
          p_start_date?: string | null;
          p_end_date?: string | null;
          p_currency?: string;
          p_creator_name?: string;
          p_creator_color?: string;
        };
        Returns: string;
      };
      join_trip: {
        Args: {
          p_code: string;
          p_name: string;
          p_color?: string;
        };
        Returns: string;
      };
      leave_member: {
        Args: {
          p_member_id: string;
          p_at?: string;
        };
        Returns: undefined;
      };
      close_trip: {
        Args: {
          p_trip_id: string;
          p_settlements?: Json;
        };
        Returns: undefined;
      };
      get_trip_preview_by_code: {
        Args: {
          p_code: string;
        };
        Returns: Json | null;
      };
      reinstate_member: {
        Args: {
          p_member_id: string;
        };
        Returns: undefined;
      };
      set_member_role: {
        Args: {
          p_member_id: string;
          p_role: DbMemberRole;
        };
        Returns: undefined;
      };
      create_expense_with_shares: {
        Args: {
          p_id: string;
          p_trip_id: string;
          p_title: string;
          p_amount_minor: number;
          p_category: DbExpenseCategory;
          p_spent_at: string;
          p_paid_by: string;
          p_split_type: DbSplitType;
          p_kind: DbExpenseKind;
          p_shares: Json;
        };
        Returns: Database["public"]["Tables"]["expenses"]["Row"];
      };
      update_expense_with_shares: {
        Args: {
          p_id: string;
          p_expected_version: number;
          p_title: string;
          p_amount_minor: number;
          p_category: DbExpenseCategory;
          p_spent_at: string;
          p_paid_by: string;
          p_split_type: DbSplitType;
          p_kind: DbExpenseKind;
          p_shares: Json;
        };
        Returns: Database["public"]["Tables"]["expenses"]["Row"];
      };
      soft_delete_expense: {
        Args: {
          p_id: string;
          p_expected_version: number;
        };
        Returns: undefined;
      };
      mark_settlement_paid: {
        Args: {
          p_settlement_id: string;
          p_is_settled?: boolean;
        };
        Returns: Database["public"]["Tables"]["settlements"]["Row"];
      };
      seed_demo_trips: {
        Args: {
          p_reset?: boolean;
        };
        Returns: Json;
      };
    };
    Enums: {
      trip_status: TripStatus;
      member_role: DbMemberRole;
      travel_mode: DbTravelMode;
      expense_category: DbExpenseCategory;
      split_type: DbSplitType;
      expense_kind: DbExpenseKind;
    };
    CompositeTypes: Record<string, never>;
  };
}

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];
