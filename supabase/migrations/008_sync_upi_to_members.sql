-- ============================================================================
-- Migration: 008_sync_upi_to_members.sql
-- Backfills members.upi_id from public.users.upi_id, syncs on profile updates
-- for open trips, and copies users.upi_id on create_trip / join_trip.
-- ============================================================================

-- Backfill existing open-trip members who have a UPI ID in public.users
UPDATE public.members m
SET upi_id = u.upi_id
FROM public.users u, public.trips t
WHERE t.id = m.trip_id
  AND m.user_id = u.id
  AND t.status = 'open'
  AND (m.upi_id IS NULL OR m.upi_id = '')
  AND u.upi_id IS NOT NULL
  AND u.upi_id <> '';

CREATE OR REPLACE FUNCTION public.sync_user_upi_to_members()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.upi_id IS DISTINCT FROM OLD.upi_id THEN
    UPDATE public.members m
    SET upi_id = NEW.upi_id
    FROM public.trips t
    WHERE m.trip_id = t.id
      AND m.user_id = NEW.id
      AND t.status = 'open';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_user_upi_to_members ON public.users;
CREATE TRIGGER trg_sync_user_upi_to_members
  AFTER UPDATE OF upi_id ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_upi_to_members();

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
  v_upi_id text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create a trip'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO public.users (id, display_name)
  VALUES (v_user_id, COALESCE(NULLIF(TRIM(p_creator_name), ''), 'Organizer'))
  ON CONFLICT (id) DO NOTHING;

  SELECT upi_id INTO v_upi_id FROM public.users WHERE id = v_user_id;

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

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (
    v_trip_id,
    v_user_id,
    COALESCE(NULLIF(TRIM(p_creator_name), ''), 'Organizer'),
    COALESCE(NULLIF(TRIM(p_creator_color), ''), '#4F46E5'),
    'admin',
    now(),
    v_upi_id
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
  v_upi_id text;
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

  SELECT upi_id INTO v_upi_id FROM public.users WHERE id = v_user_id;

  INSERT INTO public.members (trip_id, user_id, name, color, role, joined_at, upi_id)
  VALUES (
    v_trip.id,
    v_user_id,
    COALESCE(NULLIF(TRIM(p_name), ''), 'Traveler'),
    COALESCE(NULLIF(TRIM(p_color), ''), '#10B981'),
    'member',
    now(),
    v_upi_id
  )
  ON CONFLICT (trip_id, user_id) DO NOTHING;

  RETURN v_trip.id;
END;
$$;
