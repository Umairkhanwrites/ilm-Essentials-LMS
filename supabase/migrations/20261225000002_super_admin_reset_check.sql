-- Restrict Admin Portal password reset to Super Admin accounts only
CREATE OR REPLACE FUNCTION public.is_super_admin_email(p_email TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_exists BOOLEAN := FALSE;
BEGIN
  IF p_email IS NULL OR TRIM(p_email) = '' THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE LOWER(u.email) = LOWER(TRIM(p_email))
      AND u.raw_app_meta_data->>'role' = 'admin'
      AND (u.raw_app_meta_data->'allowed_tabs' IS NULL OR u.raw_app_meta_data->'allowed_tabs' = 'null'::jsonb)
  ) INTO v_exists;

  RETURN v_exists;
END;
$$;

REVOKE ALL ON FUNCTION public.is_super_admin_email(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_super_admin_email(TEXT) TO anon, authenticated;
