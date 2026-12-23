-- Migration: Automated 90-day retention cleanup helper for admin_activity_logs
-- Invoked weekly by the Contabo VPS cron job to keep audit log storage lean.

CREATE OR REPLACE FUNCTION public.cleanup_old_admin_activity_logs(retention_days INT DEFAULT 90)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.admin_activity_logs
  WHERE created_at < NOW() - make_interval(days => GREATEST(retention_days, 1));

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;
