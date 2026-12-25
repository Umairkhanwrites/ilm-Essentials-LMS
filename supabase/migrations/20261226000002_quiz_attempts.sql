-- Student Quiz Attempts & Grades Persistence
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_id VARCHAR NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  quiz_id UUID REFERENCES public.lesson_quizzes(id) ON DELETE CASCADE,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  correct_count INTEGER NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 0,
  score_percentage INTEGER NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student_lesson
  ON public.quiz_attempts (student_id, lesson_id, created_at DESC);

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Quiz Attempts" ON public.quiz_attempts;
CREATE POLICY "Admin Full Access Quiz Attempts"
  ON public.quiz_attempts FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Student Manage Own Quiz Attempts" ON public.quiz_attempts;
CREATE POLICY "Student Manage Own Quiz Attempts"
  ON public.quiz_attempts FOR ALL TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Instructor Read Assigned Course Quiz Attempts" ON public.quiz_attempts;
CREATE POLICY "Instructor Read Assigned Course Quiz Attempts"
  ON public.quiz_attempts FOR SELECT TO authenticated
  USING (public.is_course_instructor(course_id));
