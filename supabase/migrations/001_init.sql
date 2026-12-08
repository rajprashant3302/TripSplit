-- ============================================================================
-- TripSplit Initial Schema, RLS, Deferred Integrity Triggers, RPCs & Realtime
-- Migration: 001_init.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.trip_status AS ENUM ('open', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.member_role AS ENUM ('admin', 'member');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.travel_mode AS ENUM ('car', 'bus', 'train', 'flight', 'bike', 'walk');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.expense_category AS ENUM (
    'stay',
    'food',
    'transport',
    'activities',
    'shopping',
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.split_type AS ENUM ('equal', 'exact');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.expense_kind AS ENUM ('actual', 'planned');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- Users Profile Table (synced with auth.users for signup + anonymous auth)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE,
  display_name text NOT NULL DEFAULT '',
  avatar_color text NOT NULL DEFAULT '#4F46E5',
  upi_id text,
  is_anonymous boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.handle_auth_user_upsert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_is_anon boolean;
BEGIN
  v_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Traveler'
  );
  v_is_anon := COALESCE(NEW.is_anonymous, false);

  INSERT INTO public.users (id, email, display_name, is_anonymous)
  VALUES (NEW.id, NEW.email, v_name, v_is_anon)
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(EXCLUDED.email, public.users.email),
        display_name = CASE
          WHEN public.users.display_name = '' OR public.users.display_name = 'Traveler'
            THEN EXCLUDED.display_name
          ELSE public.users.display_name
        END,
        is_anonymous = EXCLUDED.is_anonymous,
        updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE OF email, raw_user_meta_data, is_anonymous ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_upsert();

-- ----------------------------------------------------------------------------
-- Core Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  origin text NOT NULL DEFAULT '',
  destination text NOT NULL DEFAULT '',
  start_date date,
  end_date date,
  currency text NOT NULL DEFAULT 'INR',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  join_code text NOT NULL UNIQUE CHECK (
    char_length(join_code) = 6
    AND join_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$'
  ),
  status public.trip_status NOT NULL DEFAULT 'open',
  closed_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  color text NOT NULL DEFAULT '#4F46E5',
  role public.member_role NOT NULL DEFAULT 'member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz NULL,
  upi_id text NULL,
  UNIQUE (trip_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  position numeric NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  lat double precision,
  lng double precision,
  arrive_at timestamptz,
  depart_at timestamptz,
  stay_minutes integer CHECK (stay_minutes IS NULL OR stay_minutes >= 0),
  notes text NOT NULL DEFAULT '',
  mode_to_next public.travel_mode NOT NULL DEFAULT 'car',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  category public.expense_category NOT NULL DEFAULT 'other',
  spent_at timestamptz NOT NULL DEFAULT now(),
  paid_by uuid NOT NULL REFERENCES public.members(id),
  split_type public.split_type NOT NULL DEFAULT 'equal',
  kind public.expense_kind NOT NULL DEFAULT 'actual',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  version integer NOT NULL DEFAULT 1,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.expense_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  share_minor bigint NOT NULL CHECK (share_minor >= 0),
  forced boolean NOT NULL DEFAULT false,
  UNIQUE (expense_id, member_id)
);

CREATE TABLE IF NOT EXISTS public.settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  from_member_id uuid NOT NULL REFERENCES public.members(id),
  to_member_id uuid NOT NULL REFERENCES public.members(id),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  is_settled boolean NOT NULL DEFAULT false,
  settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (from_member_id <> to_member_id)
);

CREATE TABLE IF NOT EXISTS public.activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id),
  entity_type text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  summary text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_members_trip_id ON public.members (trip_id);
CREATE INDEX IF NOT EXISTS idx_members_user_id ON public.members (user_id);
CREATE INDEX IF NOT EXISTS idx_stops_trip_id ON public.stops (trip_id);
CREATE INDEX IF NOT EXISTS idx_stops_trip_position ON public.stops (trip_id, position);
CREATE INDEX IF NOT EXISTS idx_expenses_trip_id ON public.expenses (trip_id);
CREATE INDEX IF NOT EXISTS idx_expenses_trip_spent_at ON public.expenses (trip_id, spent_at DESC);
CREATE INDEX IF NOT EXISTS idx_expense_shares_expense_id ON public.expense_shares (expense_id);
CREATE INDEX IF NOT EXISTS idx_expense_shares_member_id ON public.expense_shares (member_id);
CREATE INDEX IF NOT EXISTS idx_settlements_trip_id ON public.settlements (trip_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_trip_id ON public.activity_log (trip_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- RLS Helper Functions (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_member(p_trip_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.trip_id = p_trip_id
      AND m.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin(p_trip_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.trip_id = p_trip_id
      AND m.user_id = auth.uid()
      AND m.role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- Integrity & Closed-Trip Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assert_expense_shares_sum()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expense_id uuid;
  v_expense record;
  v_shares_sum bigint;
BEGIN
  IF TG_TABLE_NAME = 'expenses' THEN
    v_expense_id := COALESCE(NEW.id, OLD.id);
  ELSE
    v_expense_id := COALESCE(NEW.expense_id, OLD.expense_id);
  END IF;

  SELECT id, amount_minor, deleted_at
  INTO v_expense
  FROM public.expenses
  WHERE id = v_expense_id;

  -- Parent row deleted (e.g., cascade) or soft-deleted: nothing to validate.
  IF NOT FOUND OR v_expense.deleted_at IS NOT NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(SUM(share_minor), 0)
  INTO v_shares_sum
  FROM public.expense_shares
  WHERE expense_id = v_expense_id;

  IF v_shares_sum <> v_expense.amount_minor THEN
    RAISE EXCEPTION
      'Sum of expense_shares (%) must equal expenses.amount_minor (%) for expense %',
      v_shares_sum, v_expense.amount_minor, v_expense_id
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_expense_shares_sum_on_shares ON public.expense_shares;
CREATE CONSTRAINT TRIGGER trg_expense_shares_sum_on_shares
  AFTER INSERT OR UPDATE OR DELETE ON public.expense_shares
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_expense_shares_sum();

DROP TRIGGER IF EXISTS trg_expense_shares_sum_on_expenses ON public.expenses;
CREATE CONSTRAINT TRIGGER trg_expense_shares_sum_on_expenses
  AFTER INSERT OR UPDATE OF amount_minor, deleted_at ON public.expenses
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_expense_shares_sum();

-- Block all writes once a trip is closed
CREATE OR REPLACE FUNCTION public.prevent_closed_trip_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trip_id uuid;
  v_status public.trip_status;
BEGIN
  IF TG_TABLE_NAME = 'trips' THEN
    IF OLD.status = 'closed' THEN
      RAISE EXCEPTION 'Trip % is closed and cannot be modified.', OLD.id
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN COALESCE(NEW, OLD);
  ELSIF TG_TABLE_NAME = 'expense_shares' THEN
    SELECT e.trip_id
    INTO v_trip_id
    FROM public.expenses e
    WHERE e.id = COALESCE(NEW.expense_id, OLD.expense_id);
  ELSE
    v_trip_id := COALESCE(NEW.trip_id, OLD.trip_id);
  END IF;

  IF v_trip_id IS NOT NULL THEN
    SELECT t.status INTO v_status FROM public.trips t WHERE t.id = v_trip_id;
    IF v_status = 'closed' THEN
      RAISE EXCEPTION 'Writes are blocked on closed trip %.', v_trip_id
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_closed_trip_trips ON public.trips;
CREATE TRIGGER trg_closed_trip_trips
  BEFORE UPDATE OR DELETE ON public.trips
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_closed_trip_writes();

DROP TRIGGER IF EXISTS trg_closed_trip_members ON public.members;
CREATE TRIGGER trg_closed_trip_members
  BEFORE INSERT OR UPDATE OR DELETE ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_closed_trip_writes();

DROP TRIGGER IF EXISTS trg_closed_trip_stops ON public.stops;
CREATE TRIGGER trg_closed_trip_stops
  BEFORE INSERT OR UPDATE OR DELETE ON public.stops
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_closed_trip_writes();

DROP TRIGGER IF EXISTS trg_closed_trip_expenses ON public.expenses;
CREATE TRIGGER trg_closed_trip_expenses
  BEFORE INSERT OR UPDATE OR DELETE ON public.expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_closed_trip_writes();

DROP TRIGGER IF EXISTS trg_closed_trip_expense_shares ON public.expense_shares;
CREATE TRIGGER trg_closed_trip_expense_shares
  BEFORE INSERT OR UPDATE OR DELETE ON public.expense_shares
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_closed_trip_writes();

DROP TRIGGER IF EXISTS trg_closed_trip_settlements ON public.settlements;
CREATE TRIGGER trg_closed_trip_settlements
  BEFORE INSERT OR UPDATE OR DELETE ON public.settlements
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_closed_trip_writes();

-- Enforce admin-only mutations on sensitive member fields
CREATE OR REPLACE FUNCTION public.guard_member_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.left_at IS DISTINCT FROM OLD.left_at)
     AND NOT public.is_admin(OLD.trip_id) THEN
    RAISE EXCEPTION 'Only trip admins may change member roles or set left_at.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_member_update ON public.members;
CREATE TRIGGER trg_guard_member_update
  BEFORE UPDATE ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_member_update();

-- ----------------------------------------------------------------------------
-- Activity Log Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.write_activity_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trip_id uuid;
  v_entity_id uuid;
  v_action text;
  v_summary text;
  v_meta jsonb := '{}'::jsonb;
BEGIN
  v_action := LOWER(TG_OP);

  IF TG_TABLE_NAME = 'trips' THEN
    v_trip_id := COALESCE(NEW.id, OLD.id);
    v_entity_id := v_trip_id;
    IF TG_OP = 'INSERT' THEN
      v_summary := format('Trip "%s" created', NEW.name);
    ELSIF TG_OP = 'UPDATE' AND NEW.status = 'closed' AND OLD.status = 'open' THEN
      v_action := 'closed';
      v_summary := format('Trip "%s" closed', NEW.name);
    ELSE
      v_summary := format('Trip "%s" updated', COALESCE(NEW.name, OLD.name));
    END IF;
  ELSIF TG_TABLE_NAME = 'members' THEN
    v_trip_id := COALESCE(NEW.trip_id, OLD.trip_id);
    v_entity_id := COALESCE(NEW.id, OLD.id);
    IF TG_OP = 'INSERT' THEN
      v_action := 'joined';
      v_summary := format('%s joined the trip', NEW.name);
    ELSIF TG_OP = 'UPDATE' AND NEW.left_at IS NOT NULL AND OLD.left_at IS NULL THEN
      v_action := 'left';
      v_summary := format('%s left the trip', NEW.name);
    ELSIF TG_OP = 'UPDATE' THEN
      v_summary := format('%s updated (%s)', NEW.name, NEW.role);
    ELSE
      v_summary := format('%s removed from trip', OLD.name);
    END IF;
  ELSIF TG_TABLE_NAME = 'stops' THEN
    v_trip_id := COALESCE(NEW.trip_id, OLD.trip_id);
    v_entity_id := COALESCE(NEW.id, OLD.id);
    v_summary := format('Stop "%s" %s', COALESCE(NEW.name, OLD.name), v_action);
  ELSIF TG_TABLE_NAME = 'expenses' THEN
    v_trip_id := COALESCE(NEW.trip_id, OLD.trip_id);
    v_entity_id := COALESCE(NEW.id, OLD.id);
    IF TG_OP = 'UPDATE' AND NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
      v_action := 'deleted';
    END IF;
    v_summary := format('Expense "%s" %s', COALESCE(NEW.title, OLD.title), v_action);
    v_meta := jsonb_build_object('amount_minor', COALESCE(NEW.amount_minor, OLD.amount_minor));
  END IF;

  -- Skip logging if the parent trip no longer exists (e.g. cascade delete)
  IF v_trip_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.trips WHERE id = v_trip_id) THEN
    INSERT INTO public.activity_log (
      trip_id,
      actor_user_id,
      entity_type,
      entity_id,
      action,
      summary,
      metadata
    ) VALUES (
      v_trip_id,
      auth.uid(),
      TG_TABLE_NAME,
      v_entity_id,
      v_action,
      v_summary,
      v_meta
    );
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_activity_trips ON public.trips;
CREATE TRIGGER trg_activity_trips
  AFTER INSERT OR UPDATE ON public.trips
  FOR EACH ROW
  EXECUTE FUNCTION public.write_activity_log();

DROP TRIGGER IF EXISTS trg_activity_members ON public.members;
CREATE TRIGGER trg_activity_members
  AFTER INSERT OR UPDATE OR DELETE ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION public.write_activity_log();

DROP TRIGGER IF EXISTS trg_activity_stops ON public.stops;
CREATE TRIGGER trg_activity_stops
  AFTER INSERT OR UPDATE OR DELETE ON public.stops
  FOR EACH ROW
  EXECUTE FUNCTION public.write_activity_log();

DROP TRIGGER IF EXISTS trg_activity_expenses ON public.expenses;
CREATE TRIGGER trg_activity_expenses
  AFTER INSERT OR UPDATE OR DELETE ON public.expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.write_activity_log();

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- users policies
CREATE POLICY users_select_self_or_comember ON public.users
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.members m1
      JOIN public.members m2 ON m1.trip_id = m2.trip_id
      WHERE m1.user_id = auth.uid()
        AND m2.user_id = public.users.id
    )
  );

CREATE POLICY users_insert_self ON public.users
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY users_update_self ON public.users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- trips policies
CREATE POLICY trips_select_member ON public.trips
  FOR SELECT TO authenticated
  USING (public.is_member(id) OR created_by = auth.uid());

CREATE POLICY trips_insert_authenticated ON public.trips
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY trips_update_admin ON public.trips
  FOR UPDATE TO authenticated
  USING (public.is_admin(id))
  WITH CHECK (public.is_admin(id));

CREATE POLICY trips_delete_admin ON public.trips
  FOR DELETE TO authenticated
  USING (public.is_admin(id));

-- members policies
CREATE POLICY members_select_member ON public.members
  FOR SELECT TO authenticated
  USING (public.is_member(trip_id));

CREATE POLICY members_insert_admin ON public.members
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(trip_id));

CREATE POLICY members_update_admin_or_self ON public.members
  FOR UPDATE TO authenticated
  USING (public.is_admin(trip_id) OR user_id = auth.uid())
  WITH CHECK (public.is_admin(trip_id) OR user_id = auth.uid());

CREATE POLICY members_delete_admin ON public.members
  FOR DELETE TO authenticated
  USING (public.is_admin(trip_id));

-- stops policies
CREATE POLICY stops_all_member ON public.stops
  FOR ALL TO authenticated
  USING (public.is_member(trip_id))
  WITH CHECK (public.is_member(trip_id));

-- expenses policies
CREATE POLICY expenses_all_member ON public.expenses
  FOR ALL TO authenticated
  USING (public.is_member(trip_id))
  WITH CHECK (public.is_member(trip_id));

-- expense_shares policies
CREATE POLICY expense_shares_all_member ON public.expense_shares
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND public.is_member(e.trip_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND public.is_member(e.trip_id)
    )
  );

-- settlements policies
CREATE POLICY settlements_select_member ON public.settlements
  FOR SELECT TO authenticated
  USING (public.is_member(trip_id));

CREATE POLICY settlements_insert_admin ON public.settlements
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(trip_id));

CREATE POLICY settlements_update_member ON public.settlements
  FOR UPDATE TO authenticated
  USING (public.is_member(trip_id))
  WITH CHECK (public.is_member(trip_id));

-- activity_log policies
CREATE POLICY activity_log_select_member ON public.activity_log
  FOR SELECT TO authenticated
  USING (public.is_member(trip_id));

-- ----------------------------------------------------------------------------
-- RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_join_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_bytes bytea;
  i integer;
BEGIN
  LOOP
    v_bytes := gen_random_bytes(6);
    v_code := '';
    FOR i IN 0..5 LOOP
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.trips WHERE join_code = v_code);
  END LOOP;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_trip(
  p_name text,
  p_origin text DEFAULT '',
  p_destination text DEFAULT '',
  p_start_date date DEFAULT NULL,
  p_end_date date DEFAULT NULL,
  p_currency text DEFAULT 'INR',
  p_creator_name text DEFAULT 'Organizer',
  p_creator_color text DEFAULT '#4F46E5'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_trip_id uuid;
  v_join_code text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create a trip'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO public.users (id, display_name)
  VALUES (v_user_id, COALESCE(NULLIF(TRIM(p_creator_name), ''), 'Organizer'))
  ON CONFLICT (id) DO NOTHING;

  v_join_code := public.generate_join_code();

  INSERT INTO public.trips (
    name,
    origin,
    destination,
    start_date,
    end_date,
    currency,
    join_code,
    created_by
  ) VALUES (
    TRIM(p_name),
    COALESCE(p_origin, ''),
    COALESCE(p_destination, ''),
    p_start_date,
    p_end_date,
    COALESCE(NULLIF(TRIM(p_currency), ''), 'INR'),
    v_join_code,
    v_user_id
  )
  RETURNING id INTO v_trip_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at)
  VALUES (
    v_trip_id,
    v_user_id,
    COALESCE(NULLIF(TRIM(p_creator_name), ''), 'Organizer'),
    COALESCE(NULLIF(TRIM(p_creator_color), ''), '#4F46E5'),
    'admin',
    now()
  );

  RETURN v_trip_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_trip(
  p_code text,
  p_name text,
  p_color text DEFAULT '#10B981'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_trip record;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to join a trip'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT id, status
  INTO v_trip
  FROM public.trips
  WHERE join_code = UPPER(TRIM(p_code));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No trip found for join code "%"', p_code
      USING ERRCODE = 'no_data_found';
  END IF;

  -- Idempotent return if user is already a member
  IF EXISTS (
    SELECT 1 FROM public.members
    WHERE trip_id = v_trip.id AND user_id = v_user_id
  ) THEN
    RETURN v_trip.id;
  END IF;

  IF v_trip.status = 'closed' THEN
    RAISE EXCEPTION 'Cannot join closed trip %', v_trip.id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO public.users (id, display_name)
  VALUES (v_user_id, COALESCE(NULLIF(TRIM(p_name), ''), 'Traveler'))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at)
  VALUES (
    v_trip.id,
    v_user_id,
    COALESCE(NULLIF(TRIM(p_name), ''), 'Traveler'),
    COALESCE(NULLIF(TRIM(p_color), ''), '#10B981'),
    'member',
    now()
  )
  ON CONFLICT (trip_id, user_id) DO NOTHING;

  RETURN v_trip.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.leave_member(
  p_member_id uuid,
  p_at timestamptz DEFAULT now()
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trip_id uuid;
BEGIN
  SELECT trip_id INTO v_trip_id FROM public.members WHERE id = p_member_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member % not found', p_member_id USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT public.is_admin(v_trip_id) THEN
    RAISE EXCEPTION 'Only trip admins can mark a member as left'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.members
  SET left_at = COALESCE(p_at, now())
  WHERE id = p_member_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.close_trip(
  p_trip_id uuid,
  p_settlements jsonb DEFAULT '[]'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.trip_status;
  v_item jsonb;
BEGIN
  IF NOT public.is_admin(p_trip_id) THEN
    RAISE EXCEPTION 'Only trip admins can close a trip'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT status INTO v_status FROM public.trips WHERE id = p_trip_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip % not found', p_trip_id USING ERRCODE = 'no_data_found';
  END IF;

  IF v_status = 'closed' THEN
    RETURN;
  END IF;

  -- Snapshot settlements before closing the trip (writes are blocked once status = 'closed')
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_settlements, '[]'::jsonb)) LOOP
    INSERT INTO public.settlements (trip_id, from_member_id, to_member_id, amount_minor)
    VALUES (
      p_trip_id,
      (v_item ->> 'from_member_id')::uuid,
      (v_item ->> 'to_member_id')::uuid,
      (v_item ->> 'amount_minor')::bigint
    );
  END LOOP;

  UPDATE public.trips
  SET status = 'closed',
      closed_at = now()
  WHERE id = p_trip_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- Realtime Publication
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_table text;
BEGIN
  FOR v_table IN
    SELECT unnest(ARRAY['stops', 'expenses', 'expense_shares', 'members', 'trips', 'activity_log'])
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END $$;
