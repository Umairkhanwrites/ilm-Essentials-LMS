-- ============================================================================
-- Migration: 20270101000001_courses_meet_visibility.sql
-- Purpose:
--   Add per-course Google Meet link visibility control ('online_only' vs
--   'all_students') so Admins can choose whether on-site students see live
--   Google Meet links or only online students do (default: 'online_only').
-- ============================================================================

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS meet_visibility VARCHAR(20) NOT NULL DEFAULT 'online_only'
  CHECK (meet_visibility IN ('online_only', 'all_students'));

NOTIFY pgrst, 'reload schema';
