-- Enforce single active session per student account (account-sharing protection)
-- Adds active_session_id to public.students + two SECURITY DEFINER RPCs scoped strictly to auth.uid()

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS active_session_id TEXT;

CREATE OR REPLACE FUNCTION public.set_my_active_session(p_session_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.students
  SET active_session_id = p_session_id
  WHERE id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_active_session()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session_id TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT active_session_id INTO v_session_id
  FROM public.students
  WHERE id = auth.uid();

  RETURN v_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_my_active_session(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_active_session() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_my_active_session(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_active_session() TO authenticated;
