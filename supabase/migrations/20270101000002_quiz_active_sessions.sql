-- ============================================================================
-- Migration: 20270101000002_quiz_active_sessions.sql
-- Purpose:
--   Persist in-progress timed quiz / Midterm / Final Exam sessions so that
--   leaving the page, refreshing, or switching browsers cannot reset the
--   countdown timer — returning resumes the remaining time and saved answers,
--   or auto-submits immediately if the deadline has passed.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.quiz_active_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ NOT NULL,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, lesson_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_quiz_active_sessions_lookup
  ON public.quiz_active_sessions (student_id, lesson_id, attempt_number);

ALTER TABLE public.quiz_active_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own active quiz sessions" ON public.quiz_active_sessions;
CREATE POLICY "Students manage own active quiz sessions"
  ON public.quiz_active_sessions
  FOR ALL
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Admins manage all active quiz sessions" ON public.quiz_active_sessions;
CREATE POLICY "Admins manage all active quiz sessions"
  ON public.quiz_active_sessions
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

NOTIFY pgrst, 'reload schema';
