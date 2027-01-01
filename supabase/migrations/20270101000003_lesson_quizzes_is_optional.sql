-- ============================================================================
-- Migration: 20270101000003_lesson_quizzes_is_optional.sql
-- Purpose:
--   Add per-quiz is_optional (skippable) flag so Admin/Faculty can mark
--   practice quizzes as skippable (allowing students to proceed to the next
--   lesson without completing the quiz), while keeping required quizzes and
--   exams gated by default.
-- ============================================================================

ALTER TABLE public.lesson_quizzes
  ADD COLUMN IF NOT EXISTS is_optional BOOLEAN NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';
