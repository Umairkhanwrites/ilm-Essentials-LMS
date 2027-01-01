-- ============================================================================
-- Migration: 20270101000004_lessons_is_optional.sql
-- Purpose:
--   Add per-lesson is_optional (skippable) flag on public.lessons so
--   Admins/Instructors can allow specific Video lectures to be skipped,
--   while required Video lectures enforce 90% real watch-progress completion.
-- ============================================================================

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS is_optional BOOLEAN NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';
