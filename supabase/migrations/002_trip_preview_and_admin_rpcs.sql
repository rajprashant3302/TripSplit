-- ============================================================================
-- Migration: 002_trip_preview_and_admin_rpcs.sql
-- Adds SECURITY DEFINER preview RPC for /join/[code] and admin member RPCs.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_trip_preview_by_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trip record;
  v_members jsonb;
  v_is_member boolean := false;
BEGIN
  SELECT
    id,
    name,
    origin,
    destination,
    start_date,
    end_date,
    currency,
    join_code,
    status
  INTO v_trip
  FROM public.trips
  WHERE join_code = UPPER(TRIM(p_code));

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.members
      WHERE trip_id = v_trip.id AND user_id = auth.uid()
    ) INTO v_is_member;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', m.id,
        'name', m.name,
        'color', m.color,
        'role', m.role,
        'left_at', m.left_at
      )
      ORDER BY m.joined_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_members
  FROM public.members m
  WHERE m.trip_id = v_trip.id;

  RETURN jsonb_build_object(
    'id', v_trip.id,
    'name', v_trip.name,
    'origin', v_trip.origin,
    'destination', v_trip.destination,
    'start_date', v_trip.start_date,
    'end_date', v_trip.end_date,
    'currency', v_trip.currency,
    'join_code', v_trip.join_code,
    'status', v_trip.status,
    'is_already_member', v_is_member,
    'members', v_members
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reinstate_member(p_member_id uuid)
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
    RAISE EXCEPTION 'Only trip admins can reinstate a member'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.members
  SET left_at = NULL
  WHERE id = p_member_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_member_role(
  p_member_id uuid,
  p_role public.member_role
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member record;
  v_admin_count integer;
BEGIN
  SELECT id, trip_id, role INTO v_member FROM public.members WHERE id = p_member_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member % not found', p_member_id USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT public.is_admin(v_member.trip_id) THEN
    RAISE EXCEPTION 'Only trip admins can change member roles'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF v_member.role = 'admin' AND p_role = 'member' THEN
    SELECT COUNT(*) INTO v_admin_count
    FROM public.members
    WHERE trip_id = v_member.trip_id AND role = 'admin' AND left_at IS NULL;
    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the last active admin of the trip'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  UPDATE public.members
  SET role = p_role
  WHERE id = p_member_id;
END;
$$;
