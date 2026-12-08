-- ============================================================================
-- Migration: 006_expense_transaction_rpcs.sql
-- Atomic single-transaction RPCs for inserting, updating (with optimistic
-- version locking), and soft-deleting expenses + expense_shares.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_expense_with_shares(
  p_id uuid,
  p_trip_id uuid,
  p_title text,
  p_amount_minor bigint,
  p_category public.expense_category,
  p_spent_at timestamptz,
  p_paid_by uuid,
  p_split_type public.split_type,
  p_kind public.expense_kind,
  p_shares jsonb
)
RETURNS public.expenses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_existing public.expenses;
  v_inserted public.expenses;
  v_item jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NOT public.is_member(p_trip_id) THEN
    RAISE EXCEPTION 'Not a member of trip %', p_trip_id USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- Idempotent retry guard for client-generated UUIDs
  SELECT * INTO v_existing FROM public.expenses WHERE id = p_id;
  IF FOUND THEN
    IF v_existing.trip_id <> p_trip_id THEN
      RAISE EXCEPTION 'Expense ID belongs to a different trip' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN v_existing;
  END IF;

  INSERT INTO public.expenses (
    id,
    trip_id,
    title,
    amount_minor,
    category,
    spent_at,
    paid_by,
    split_type,
    kind,
    created_by
  ) VALUES (
    p_id,
    p_trip_id,
    TRIM(p_title),
    p_amount_minor,
    p_category,
    p_spent_at,
    p_paid_by,
    p_split_type,
    p_kind,
    v_user_id
  )
  RETURNING * INTO v_inserted;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_shares, '[]'::jsonb)) LOOP
    INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced)
    VALUES (
      p_id,
      (v_item ->> 'member_id')::uuid,
      (v_item ->> 'share_minor')::bigint,
      COALESCE((v_item ->> 'forced')::boolean, false)
    );
  END LOOP;

  RETURN v_inserted;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_expense_with_shares(
  p_id uuid,
  p_expected_version integer,
  p_title text,
  p_amount_minor bigint,
  p_category public.expense_category,
  p_spent_at timestamptz,
  p_paid_by uuid,
  p_split_type public.split_type,
  p_kind public.expense_kind,
  p_shares jsonb
)
RETURNS public.expenses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_trip_id uuid;
  v_updated public.expenses;
  v_item jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT trip_id INTO v_trip_id FROM public.expenses WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expense % not found', p_id USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT public.is_member(v_trip_id) THEN
    RAISE EXCEPTION 'Not a member of trip %', v_trip_id USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.expenses
  SET title = TRIM(p_title),
      amount_minor = p_amount_minor,
      category = p_category,
      spent_at = p_spent_at,
      paid_by = p_paid_by,
      split_type = p_split_type,
      kind = p_kind,
      version = p_expected_version + 1,
      updated_at = now()
  WHERE id = p_id
    AND version = p_expected_version
    AND deleted_at IS NULL
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'VERSION_CONFLICT: Expense % was modified elsewhere', p_id
      USING ERRCODE = 'serialization_failure';
  END IF;

  DELETE FROM public.expense_shares WHERE expense_id = p_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_shares, '[]'::jsonb)) LOOP
    INSERT INTO public.expense_shares (expense_id, member_id, share_minor, forced)
    VALUES (
      p_id,
      (v_item ->> 'member_id')::uuid,
      (v_item ->> 'share_minor')::bigint,
      COALESCE((v_item ->> 'forced')::boolean, false)
    );
  END LOOP;

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.soft_delete_expense(
  p_id uuid,
  p_expected_version integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trip_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT trip_id INTO v_trip_id FROM public.expenses WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expense % not found', p_id USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT public.is_member(v_trip_id) THEN
    RAISE EXCEPTION 'Not a member of trip %', v_trip_id USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.expenses
  SET deleted_at = now(),
      version = p_expected_version + 1,
      updated_at = now()
  WHERE id = p_id
    AND version = p_expected_version
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'VERSION_CONFLICT: Expense % was modified elsewhere', p_id
      USING ERRCODE = 'serialization_failure';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_expense_with_shares(
  uuid, uuid, text, bigint, public.expense_category, timestamptz, uuid, public.split_type, public.expense_kind, jsonb
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.update_expense_with_shares(
  uuid, integer, text, bigint, public.expense_category, timestamptz, uuid, public.split_type, public.expense_kind, jsonb
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.soft_delete_expense(uuid, integer) TO authenticated;
