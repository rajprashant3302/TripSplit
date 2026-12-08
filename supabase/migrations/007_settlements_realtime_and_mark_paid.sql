-- ============================================================================
-- Migration: 007_settlements_realtime_and_mark_paid.sql
-- 1. Adds `settlements` to `supabase_realtime` publication.
-- 2. Allows `mark_settlement_paid` RPC (by payer, receiver, or admin) to update
--    `is_settled` / `settled_at` even when the trip is closed, while keeping all
--    other closed-trip writes blocked.
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'settlements'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.settlements;
  END IF;
END $$;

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

CREATE OR REPLACE FUNCTION public.mark_settlement_paid(
  p_settlement_id uuid,
  p_is_settled boolean DEFAULT true
)
RETURNS public.settlements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_row public.settlements;
  v_is_party boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT * INTO v_row FROM public.settlements WHERE id = p_settlement_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Settlement % not found', p_settlement_id USING ERRCODE = 'no_data_found';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.members m
    WHERE m.trip_id = v_row.trip_id
      AND m.user_id = v_user_id
      AND (m.id = v_row.from_member_id OR m.id = v_row.to_member_id OR m.role = 'admin')
  ) INTO v_is_party;

  IF NOT v_is_party THEN
    RAISE EXCEPTION 'Only the payer, receiver, or a trip admin can update settlement status'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  PERFORM set_config('app.allow_settlement_mark', 'true', true);

  UPDATE public.settlements
  SET is_settled = p_is_settled,
      settled_at = CASE WHEN p_is_settled THEN now() ELSE NULL END
  WHERE id = p_settlement_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_settlement_paid(uuid, boolean) TO authenticated;
