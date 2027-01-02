-- ============================================================================
-- Migration: 20270102000001_courses_allow_manual_completion.sql
-- Purpose:
--   Add per-course allow_manual_completion toggle (default false = strict mode)
--   so Admins can allow students to click "Mark as Completed" on Videos,
--   Readings, and Quizzes in a course when desired.
-- ============================================================================

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS allow_manual_completion BOOLEAN NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';
