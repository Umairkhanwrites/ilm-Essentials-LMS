-- ============================================================================
-- Persist Course Learning Objectives in public.courses
-- ============================================================================

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS learning_objectives JSONB NOT NULL DEFAULT '[]'::jsonb;
