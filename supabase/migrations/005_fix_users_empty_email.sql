-- ============================================================================
-- Migration: 005_fix_users_empty_email.sql
-- Prevents empty-string emails from anonymous sessions colliding on users_email_key.
-- ============================================================================

UPDATE public.users
SET email = NULL
WHERE email = '';

CREATE OR REPLACE FUNCTION public.normalize_user_email()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.email := NULLIF(TRIM(COALESCE(NEW.email, '')), '');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_user_email ON public.users;
CREATE TRIGGER trg_normalize_user_email
  BEFORE INSERT OR UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_user_email();

CREATE OR REPLACE FUNCTION public.handle_auth_user_upsert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_email text;
  v_is_anon boolean;
BEGIN
  v_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Traveler'
  );
  v_email := NULLIF(TRIM(COALESCE(NEW.email, '')), '');
  v_is_anon := COALESCE(NEW.is_anonymous, false);

  INSERT INTO public.users (id, email, display_name, is_anonymous)
  VALUES (NEW.id, v_email, v_name, v_is_anon)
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
