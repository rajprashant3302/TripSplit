-- ============================================================================
-- Migration: 010_demo_all_possibilities.sql
-- Upgrades public.seed_demo_trips so the Rajasthan Trip (Day 1-6) demo covers
-- every travel mode, expense category, split strategy, kind, and membership
-- rule in TripSplit:
--   - Travel modes (all 6): train -> car -> car -> bus -> bike -> walk -> flight
--   - Expense categories (all 6): stay, food, transport, activities, shopping, other
--   - Expense kinds (both): planned & actual
--   - Split modes (all): equal (even), equal (uneven 3-way paisa rounding), exact
--   - Membership possibilities: admin (Aman), member (Riya), late joiner
--     (Neha joined Day 4), early leaver (Karan left Day 5), post-leave exclusion,
--     and admin force-include override (forced = true)
--   - Plus Cycle Test proving A -> B -> C -> A simplifies to 0 transfers
-- ============================================================================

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
  v_day1_ts timestamptz := (v_day1::timestamp + time '05:30') AT TIME ZONE 'Asia/Kolkata';
  v_day1_hotel_ts timestamptz := (v_day1::timestamp + time '12:00') AT TIME ZONE 'Asia/Kolkata';
  v_day2_ts timestamptz := ((v_day1 + 1)::timestamp + time '20:30') AT TIME ZONE 'Asia/Kolkata';
  v_day3_lunch_ts timestamptz := ((v_day1 + 2)::timestamp + time '13:15') AT TIME ZONE 'Asia/Kolkata';
  v_day3_cab_ts timestamptz := ((v_day1 + 2)::timestamp + time '18:00') AT TIME ZONE 'Asia/Kolkata';
  v_day4_join_ts timestamptz := ((v_day1 + 3)::timestamp + time '10:00') AT TIME ZONE 'Asia/Kolkata';
  v_day4_scooter_ts timestamptz := ((v_day1 + 3)::timestamp + time '11:30') AT TIME ZONE 'Asia/Kolkata';
  v_day4_boat_ts timestamptz := ((v_day1 + 3)::timestamp + time '19:00') AT TIME ZONE 'Asia/Kolkata';
  v_day5_shop_ts timestamptz := ((v_day1 + 4)::timestamp + time '16:30') AT TIME ZONE 'Asia/Kolkata';
  v_day5_leave_ts timestamptz := ((v_day1 + 4)::timestamp + time '18:30') AT TIME ZONE 'Asia/Kolkata';
  v_day6_misc_ts timestamptz := ((v_day1 + 5)::timestamp + time '10:30') AT TIME ZONE 'Asia/Kolkata';
  v_day6_album_ts timestamptz := ((v_day1 + 5)::timestamp + time '19:00') AT TIME ZONE 'Asia/Kolkata';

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
  v_exp_boat_id uuid;
  v_exp_shop_id uuid;
  v_exp_misc_id uuid;
  v_exp_album_id uuid;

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
  -- 1. Rajasthan Trip (Day 1-6): Full-Coverage Showcase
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
    'Delhi (Return)',
    v_day1,
    v_day1 + 5,
    'INR',
    'Asia/Kolkata',
    public.generate_join_code(),
    v_user_id,
    'rajasthan'
  )
  RETURNING id INTO v_rajasthan_id;

  -- Members covering Admin, Core Member, Early Leaver (Day 5), Late Joiner (Day 4)
  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, left_at, upi_id)
  VALUES (v_rajasthan_id, v_user_id, 'Aman', '#4F46E5', 'admin', v_day1_ts, NULL, v_upi_id)
  RETURNING id INTO v_aman_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, left_at, upi_id)
  VALUES (v_rajasthan_id, NULL, 'Riya', '#FF6B4A', 'member', v_day1_ts, NULL, 'riya@okaxis')
  RETURNING id INTO v_riya_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, left_at, upi_id)
  VALUES (v_rajasthan_id, NULL, 'Karan', '#10B981', 'member', v_day1_ts, v_day5_leave_ts, 'karan@okicici')
  RETURNING id INTO v_karan_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, left_at, upi_id)
  VALUES (v_rajasthan_id, NULL, 'Neha', '#F59E0B', 'member', v_day4_join_ts, NULL, 'neha@oksbi')
  RETURNING id INTO v_neha_id;

  -- Stops covering all 6 transport modes in order:
  -- Delhi -(train)-> Jaipur -(car)-> Ajmer -(car)-> Pushkar -(bus)-> Udaipur -(bike)-> Kumbhalgarh -(walk)-> Ranakpur -(flight)-> Delhi (Return)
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
      'Hawa Mahal, Amer Fort, and Chokhi Dhani dinner',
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
      'Inserted mid-route for thali lunch and Ana Sagar Lake',
      'car'
    ),
    (
      v_rajasthan_id,
      3000,
      'Pushkar',
      26.4897,
      74.5511,
      ((v_day1 + 2)::timestamp + time '15:45') AT TIME ZONE 'Asia/Kolkata',
      ((v_day1 + 3)::timestamp + time '12:30') AT TIME ZONE 'Asia/Kolkata',
      720,
      'Pushkar Lake ghats, Neha joins Day 4 morning & scooter rental',
      'bus'
    ),
    (
      v_rajasthan_id,
      4000,
      'Udaipur',
      24.5854,
      73.7125,
      ((v_day1 + 3)::timestamp + time '17:30') AT TIME ZONE 'Asia/Kolkata',
      ((v_day1 + 4)::timestamp + time '08:30') AT TIME ZONE 'Asia/Kolkata',
      900,
      'Lake Pichola boat ride & City Palace tickets, then Aravalli bike ride',
      'bike'
    ),
    (
      v_rajasthan_id,
      5000,
      'Kumbhalgarh',
      25.1528,
      73.5870,
      ((v_day1 + 4)::timestamp + time '11:00') AT TIME ZONE 'Asia/Kolkata',
      ((v_day1 + 4)::timestamp + time '13:30') AT TIME ZONE 'Asia/Kolkata',
      150,
      'Kumbhalgarh Fort walls before the Aravalli forest trail walk to Ranakpur',
      'walk'
    ),
    (
      v_rajasthan_id,
      5500,
      'Ranakpur',
      25.1157,
      73.4728,
      ((v_day1 + 4)::timestamp + time '16:00') AT TIME ZONE 'Asia/Kolkata',
      ((v_day1 + 5)::timestamp + time '15:30') AT TIME ZONE 'Asia/Kolkata',
      1080,
      'Handicraft market, Karan early departure Day 5 & return flight leg via Udaipur Airport',
      'flight'
    ),
    (
      v_rajasthan_id,
      6000,
      'Delhi (Return)',
      28.5562,
      77.1000,
      ((v_day1 + 5)::timestamp + time '18:30') AT TIME ZONE 'Asia/Kolkata',
      NULL,
      0,
      'Evening flight arrival at IGI Terminal 3 & farewell keepsakes',
      'car'
    );

  -- Expenses (all 6 categories, actual + planned, equal even/uneven rounding + exact, forced override)
  -- 1. [stay | planned | equal] Jaipur hotel ₹9,000 (Aman paid, 3 people)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Jaipur hotel', 900000, 'stay', v_day1_hotel_ts, v_aman_id, 'equal', 'planned', v_user_id
  ) RETURNING id INTO v_exp_hotel_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_hotel_id, v_aman_id, 300000, false),
    (v_exp_hotel_id, v_riya_id, 300000, false),
    (v_exp_hotel_id, v_karan_id, 300000, false);

  -- 2. [food | actual | equal] Dinner ₹2,400 (Riya paid, Day 2, 3 people)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Dinner', 240000, 'food', v_day2_ts, v_riya_id, 'equal', 'actual', v_user_id
  ) RETURNING id INTO v_exp_dinner_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_dinner_id, v_aman_id, 80000, false),
    (v_exp_dinner_id, v_riya_id, 80000, false),
    (v_exp_dinner_id, v_karan_id, 80000, false);

  -- 3. [food | actual | equal uneven rounding] Ajmer lunch ₹1,000 (333.33 + 333.33 + 333.34)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Ajmer lunch', 100000, 'food', v_day3_lunch_ts, v_aman_id, 'equal', 'actual', v_user_id
  ) RETURNING id INTO v_exp_lunch_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_lunch_id, v_aman_id, 33333, false),
    (v_exp_lunch_id, v_riya_id, 33333, false),
    (v_exp_lunch_id, v_karan_id, 33334, false);

  -- 4. [transport | actual | exact] Jaipur-Pushkar cab ₹3,500 (Aman paid, 1500 + 1200 + 800)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Jaipur–Pushkar cab', 350000, 'transport', v_day3_cab_ts, v_aman_id, 'exact', 'actual', v_user_id
  ) RETURNING id INTO v_exp_cab_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_cab_id, v_aman_id, 150000, false),
    (v_exp_cab_id, v_riya_id, 120000, false),
    (v_exp_cab_id, v_karan_id, 80000, false);

  -- 5. [transport | actual | equal] Scooter ₹1,200 (Karan paid, Day 4, 4 people incl. Neha)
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

  -- 6. [activities | actual | equal] Lake Pichola boat & fort tickets ₹2,800 (Neha paid, 4 people)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Lake Pichola boat & fort tickets', 280000, 'activities', v_day4_boat_ts, v_neha_id, 'equal', 'actual', v_user_id
  ) RETURNING id INTO v_exp_boat_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_boat_id, v_aman_id, 70000, false),
    (v_exp_boat_id, v_riya_id, 70000, false),
    (v_exp_boat_id, v_karan_id, 70000, false),
    (v_exp_boat_id, v_neha_id, 70000, false);

  -- 7. [shopping | actual | exact] Rajasthani handicrafts & silver ₹2,600 (Riya paid, custom 4-way shares)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Rajasthani handicrafts & silver', 260000, 'shopping', v_day5_shop_ts, v_riya_id, 'exact', 'actual', v_user_id
  ) RETURNING id INTO v_exp_shop_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_shop_id, v_aman_id, 60000, false),
    (v_exp_shop_id, v_riya_id, 110000, false),
    (v_exp_shop_id, v_karan_id, 40000, false),
    (v_exp_shop_id, v_neha_id, 50000, false);

  -- 8. [other | actual | equal] Medical kit, water & tips ₹900 (Neha paid, Day 6, Karan left Day 5 -> 3 active people)
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Medical kit, water & tips', 90000, 'other', v_day6_misc_ts, v_neha_id, 'equal', 'actual', v_user_id
  ) RETURNING id INTO v_exp_misc_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_misc_id, v_aman_id, 30000, false),
    (v_exp_misc_id, v_riya_id, 30000, false),
    (v_exp_misc_id, v_neha_id, 30000, false);

  -- 9. [other | actual | equal with forced=true] Group photo prints & keepsake box ₹1,200
  -- Aman (Admin) force-includes Karan even though Karan left on Day 5
  INSERT INTO public.expenses (
    trip_id, title, amount_minor, category, spent_at, paid_by, split_type, kind, created_by
  ) VALUES (
    v_rajasthan_id, 'Group photo prints & keepsake box', 120000, 'other', v_day6_album_ts, v_aman_id, 'equal', 'actual', v_user_id
  ) RETURNING id INTO v_exp_album_id;

  INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced) VALUES
    (v_exp_album_id, v_aman_id, 30000, false),
    (v_exp_album_id, v_riya_id, 30000, false),
    (v_exp_album_id, v_karan_id, 30000, true),
    (v_exp_album_id, v_neha_id, 30000, false);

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

  -- Circular ₹1,000 chain (payer paying 100% for another member):
  -- B owes A ₹1,000, C owes B ₹1,000, A owes C ₹1,000 => all net 0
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
