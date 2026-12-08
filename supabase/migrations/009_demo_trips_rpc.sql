-- ============================================================================
-- Migration: 009_demo_trips_rpc.sql
-- 1. Allows companion demo members without fake auth.users rows by making
--    members.user_id nullable (PostgreSQL UNIQUE preserves distinct NULLs).
-- 2. Adds trips.demo_key + per-user unique index for fast, idempotent,
--    per-visitor isolated demo trips ("Rajasthan Trip" and "Cycle Test").
-- 3. Allows controlled teardown of closed demo trips inside seed_demo_trips.
-- ============================================================================

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS demo_key text NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_creator_demo_key
  ON public.trips (created_by, demo_key)
  WHERE demo_key IS NOT NULL;

ALTER TABLE public.members
  ALTER COLUMN user_id DROP NOT NULL;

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
  IF current_setting('app.allow_demo_reset', true) = 'true' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_TABLE_NAME = 'trips' THEN
    IF OLD.status = 'closed' THEN
      RAISE EXCEPTION 'Trip % is closed and cannot be modified.', OLD.id
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN COALESCE(NEW, OLD);
  ELSIF TG_TABLE_NAME = 'settlements'
    AND TG_OP = 'UPDATE'
    AND current_setting('app.allow_settlement_mark', true) = 'true' THEN
    RETURN NEW;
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

CREATE OR REPLACE FUNCTION public.seed_demo_trips(
  p_reset boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_upi_id text;
  v_rajasthan_id uuid;
  v_cycle_id uuid;

  v_day1 date := ((now() AT TIME ZONE 'Asia/Kolkata')::date - 3);
  v_day1_ts timestamptz := (v_day1::timestamp + time '09:00') AT TIME ZONE 'Asia/Kolkata';
  v_day2_ts timestamptz := ((v_day1 + 1)::timestamp + time '20:30') AT TIME ZONE 'Asia/Kolkata';
  v_day3_lunch_ts timestamptz := ((v_day1 + 2)::timestamp + time '13:15') AT TIME ZONE 'Asia/Kolkata';
  v_day3_cab_ts timestamptz := ((v_day1 + 2)::timestamp + time '18:00') AT TIME ZONE 'Asia/Kolkata';
  v_day4_join_ts timestamptz := ((v_day1 + 3)::timestamp + time '10:00') AT TIME ZONE 'Asia/Kolkata';
  v_day4_scooter_ts timestamptz := ((v_day1 + 3)::timestamp + time '11:30') AT TIME ZONE 'Asia/Kolkata';

  -- Rajasthan members
  v_aman_id uuid;
  v_riya_id uuid;
  v_karan_id uuid;
  v_neha_id uuid;

  -- Rajasthan expenses
  v_exp_hotel_id uuid;
  v_exp_dinner_id uuid;
  v_exp_lunch_id uuid;
  v_exp_cab_id uuid;
  v_exp_scooter_id uuid;

  -- Cycle Test members & expenses
  v_cyc_a_id uuid;
  v_cyc_b_id uuid;
  v_cyc_c_id uuid;
  v_cyc_exp1_id uuid;
  v_cyc_exp2_id uuid;
  v_cyc_exp3_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to launch demo'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- Fast idempotent check when not resetting
  IF NOT COALESCE(p_reset, false) THEN
    SELECT id INTO v_rajasthan_id
    FROM public.trips
    WHERE created_by = v_user_id AND demo_key = 'rajasthan';

    SELECT id INTO v_cycle_id
    FROM public.trips
    WHERE created_by = v_user_id AND demo_key = 'cycle';

    IF v_rajasthan_id IS NOT NULL AND v_cycle_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'rajasthan_trip_id', v_rajasthan_id,
        'cycle_trip_id', v_cycle_id,
        'created', false
      );
    END IF;
  END IF;

  -- Allow reset even if the user already closed their previous demo trip
  PERFORM set_config('app.allow_demo_reset', 'true', true);

  DELETE FROM public.trips
  WHERE created_by = v_user_id
    AND demo_key IS NOT NULL;

  INSERT INTO public.users (id, display_name, avatar_color, is_anonymous)
  VALUES (v_user_id, 'Aman', '#4F46E5', true)
  ON CONFLICT (id) DO NOTHING;

  SELECT COALESCE(NULLIF(TRIM(upi_id), ''), 'aman@okhdfcbank')
  INTO v_upi_id
  FROM public.users
  WHERE id = v_user_id;

  -- ==========================================================================
  -- 1. Rajasthan Trip (Day 1-6)
  -- ==========================================================================
  INSERT INTO public.trips (
    name,
    origin,
    destination,
    start_date,
    end_date,
    currency,
    timezone,
    join_code,
    created_by,
    demo_key
  ) VALUES (
    'Rajasthan Trip',
    'Delhi',
    'Udaipur',
    v_day1,
    v_day1 + 5,
    'INR',
    'Asia/Kolkata',
    public.generate_join_code(),
    v_user_id,
    'rajasthan'
  )
  RETURNING id INTO v_rajasthan_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (v_rajasthan_id, v_user_id, 'Aman', '#4F46E5', 'admin', v_day1_ts, v_upi_id)
  RETURNING id INTO v_aman_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (v_rajasthan_id, NULL, 'Riya', '#FF6B4A', 'member', v_day1_ts, 'riya@okaxis')
  RETURNING id INTO v_riya_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (v_rajasthan_id, NULL, 'Karan', '#10B981', 'member', v_day1_ts, 'karan@okicici')
  RETURNING id INTO v_karan_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (v_rajasthan_id, NULL, 'Neha', '#F59E0B', 'member', v_day4_join_ts, 'neha@oksbi')
  RETURNING id INTO v_neha_id;

  -- Stops: Delhi -> Jaipur -> Ajmer (mid-route) -> Pushkar -> Udaipur -> Delhi (Return flight)
  INSERT INTO public.stops (
    trip_id, position, name, lat, lng, arrive_at, depart_at, stay_minutes, notes, mode_to_next
  ) VALUES
    (
      v_rajasthan_id,
      1000,
      'Delhi',
      28.6139,
      77.2090,
      v_day1_ts,
      (v_day1::timestamp + time '06:00') AT TIME ZONE 'Asia/Kolkata',
      60,
      'Morning Shatabdi Express from New Delhi Railway Station',
      'train'
    ),
    (
      v_rajasthan_id,
      2000,
      'Jaipur',
      26.9124,
      75.7873,
      (v_day1::timestamp + time '10:30') AT TIME ZONE 'Asia/Kolkata',
      ((v_day1 + 2)::timestamp + time '09:30') AT TIME ZONE 'Asia/Kolkata',
      1440,
      'Hawa Mahal, Amer Fort, and Bapu Bazaar',
      'car'
    ),
    (
      v_rajasthan_id,
      2500,
      'Ajmer',
      26.4499,
      74.6399,
      ((v_day1 + 2)::timestamp + time '12:00') AT TIME ZONE 'Asia/Kolkata',
      ((v_day1 + 2)::timestamp + time '15:00') AT TIME ZONE 'Asia/Kolkata',
      180,
      'Inserted in the middle before Pushkar for lunch and Ana Sagar Lake',
      'car'
    ),
    (
      v_rajasthan_id,
      3000,
      'Pushkar',
      26.4897,
      74.5511,
      ((v_day1 + 2)::timestamp + time '15:45') AT TIME ZONE 'Asia/Kolkata',
      ((v_day1 + 3)::timestamp + time '08:30') AT TIME ZONE 'Asia/Kolkata',
      720,
      'Pushkar Lake ghat sunset & Brahma Temple',
      'bus'
    ),
    (
      v_rajasthan_id,
      4000,
      'Udaipur',
      24.5854,
      73.7125,
      ((v_day1 + 3)::timestamp + time '14:30') AT TIME ZONE 'Asia/Kolkata',
      ((v_day1 + 5)::timestamp + time '17:00') AT TIME ZONE 'Asia/Kolkata',
      1800,
      'City Palace, Lake Pichola boat ride & return flight leg',
      'flight'
    ),
    (
      v_rajasthan_id,
      5000,
      'Delhi (Return)',
      28.5562,
      77.1000,
      ((v_day1 + 5)::timestamp + time '18:30') AT TIME ZONE 'Asia/Kolkata',
      NULL,
      0,
      'Evening flight arrival at IGI Terminal 3',
      'car'
    );

  -- Expenses (all values in paise: 100 = ₹1)
  -- 1. Jaipur hotel ₹9,000 (planned, Aman paid, 3 people)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Jaipur hotel', 900000, 'stay', v_day1_ts, v_aman_id, 'equal', 'planned', v_user_id
  ) RETURNING id INTO v_exp_hotel_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_hotel_id, v_aman_id, 300000, false),
    (v_exp_hotel_id, v_riya_id, 300000, false),
    (v_exp_hotel_id, v_karan_id, 300000, false);

  -- 2. Dinner ₹2,400 (actual, Riya paid, Day 2, 3 people)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Dinner', 240000, 'food', v_day2_ts, v_riya_id, 'equal', 'actual', v_user_id
  ) RETURNING id INTO v_exp_dinner_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_dinner_id, v_aman_id, 80000, false),
    (v_exp_dinner_id, v_riya_id, 80000, false),
    (v_exp_dinner_id, v_karan_id, 80000, false);

  -- 3. Ajmer lunch ₹1,000 (actual, Aman paid, Day 3, uneven 3-way rounding: 33333 + 33333 + 33334)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Ajmer lunch', 100000, 'food', v_day3_lunch_ts, v_aman_id, 'equal', 'actual', v_user_id
  ) RETURNING id INTO v_exp_lunch_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_lunch_id, v_aman_id, 33333, false),
    (v_exp_lunch_id, v_riya_id, 33333, false),
    (v_exp_lunch_id, v_karan_id, 33334, false);

  -- 4. Exact-split cab ₹3,500 (actual, Aman paid, Day 3, exact: 1500 + 1200 + 800)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Jaipur–Pushkar cab', 350000, 'transport', v_day3_cab_ts, v_aman_id, 'exact', 'actual', v_user_id
  ) RETURNING id INTO v_exp_cab_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_cab_id, v_aman_id, 150000, false),
    (v_exp_cab_id, v_riya_id, 120000, false),
    (v_exp_cab_id, v_karan_id, 80000, false);

  -- 5. Scooter ₹1,200 (actual, Karan paid, Day 4, 4 people incl. Neha who joined Day 4)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Scooter', 120000, 'transport', v_day4_scooter_ts, v_karan_id, 'equal', 'actual', v_user_id
  ) RETURNING id INTO v_exp_scooter_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_scooter_id, v_aman_id, 30000, false),
    (v_exp_scooter_id, v_riya_id, 30000, false),
    (v_exp_scooter_id, v_karan_id, 30000, false),
    (v_exp_scooter_id, v_neha_id, 30000, false);

  -- ==========================================================================
  -- 2. Cycle Test Trip (A -> B -> C -> A circular debt proving 0 transactions)
  -- ==========================================================================
  INSERT INTO public.trips (
    name,
    origin,
    destination,
    start_date,
    end_date,
    currency,
    timezone,
    join_code,
    created_by,
    demo_key
  ) VALUES (
    'Cycle Test',
    'Point A',
    'Point C',
    v_day1,
    v_day1 + 2,
    'INR',
    'Asia/Kolkata',
    public.generate_join_code(),
    v_user_id,
    'cycle'
  )
  RETURNING id INTO v_cycle_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (v_cycle_id, v_user_id, 'Aman (A)', '#4F46E5', 'admin', v_day1_ts, v_upi_id)
  RETURNING id INTO v_cyc_a_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (v_cycle_id, NULL, 'Bhavna (B)', '#FF6B4A', 'member', v_day1_ts, 'bhavna@okaxis')
  RETURNING id INTO v_cyc_b_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (v_cycle_id, NULL, 'Charan (C)', '#10B981', 'member', v_day1_ts, 'charan@okicici')
  RETURNING id INTO v_cyc_c_id;

  INSERT INTO public.stops (trip_id, position, name, lat, lng, notes, mode_to_next) VALUES
    (v_cycle_id, 1000, 'Cycle Start', 26.9124, 75.7873, 'Circular debt walkthrough: A→B→C→A', 'walk'),
    (v_cycle_id, 2000, 'Cycle Finish', 26.9220, 75.7920, 'Settle tab proves 0 transfers instead of 3', 'walk');

  -- Circular ₹1,000 chain: B owes A ₹1,000, C owes B ₹1,000, A owes C ₹1,000 => all net 0
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_cycle_id, 'Lunch paid by A for B', 100000, 'food', v_day1_ts, v_cyc_a_id, 'exact', 'actual', v_user_id
  ) RETURNING id INTO v_cyc_exp1_id;
  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced)
  VALUES (v_cyc_exp1_id, v_cyc_b_id, 100000, false);

  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_cycle_id, 'Auto paid by B for C', 100000, 'transport', v_day2_ts, v_cyc_b_id, 'exact', 'actual', v_user_id
  ) RETURNING id INTO v_cyc_exp2_id;
  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced)
  VALUES (v_cyc_exp2_id, v_cyc_c_id, 100000, false);

  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_cycle_id, 'Tickets paid by C for A', 100000, 'activities', v_day3_lunch_ts, v_cyc_c_id, 'exact', 'actual', v_user_id
  ) RETURNING id INTO v_cyc_exp3_id;
  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced)
  VALUES (v_cyc_exp3_id, v_cyc_a_id, 100000, false);

  RETURN jsonb_build_object(
    'rajasthan_trip_id', v_rajasthan_id,
    'cycle_trip_id', v_cycle_id,
    'created', true
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_demo_trips(boolean) TO authenticated;
