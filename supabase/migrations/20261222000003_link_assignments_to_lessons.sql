-- ============================================================================
-- Link Course Curriculum Lesson Assignments to public.assignments
-- ============================================================================

ALTER TABLE public.assignments
  ADD COLUMN IF NOT EXISTS lesson_id UUID UNIQUE REFERENCES public.lessons(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_assignments_lesson ON public.assignments(lesson_id);
