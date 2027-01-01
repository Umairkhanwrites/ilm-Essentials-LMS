-- ============================================================================
-- Migration: 20270101000006_student_lesson_notes.sql
-- Purpose:
--   Private per-lesson student study notes synced across devices, with strict
--   per-student Row Level Security.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.student_lesson_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_student_lesson_notes_course
  ON public.student_lesson_notes (student_id, course_id);

ALTER TABLE public.student_lesson_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own lesson notes" ON public.student_lesson_notes;
CREATE POLICY "Students manage own lesson notes"
  ON public.student_lesson_notes
  FOR ALL
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

NOTIFY pgrst, 'reload schema';
