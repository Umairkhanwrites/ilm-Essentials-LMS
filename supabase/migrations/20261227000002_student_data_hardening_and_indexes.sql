-- Student Data Security Hardening & Performance Indexes
-- 1. Lock public.quiz_attempts so students can ONLY SELECT and INSERT (never UPDATE or DELETE scores)
-- 2. Enforce lesson_quizzes.max_attempts directly inside PostgreSQL via BEFORE INSERT trigger
-- 3. Add missing performance indexes for 1,000+ student scale

DROP POLICY IF EXISTS "Student Manage Own Quiz Attempts" ON public.quiz_attempts;

DROP POLICY IF EXISTS "Student Read Own Quiz Attempts" ON public.quiz_attempts;
CREATE POLICY "Student Read Own Quiz Attempts"
  ON public.quiz_attempts FOR SELECT TO authenticated
  USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Student Insert Own Quiz Attempts" ON public.quiz_attempts;
CREATE POLICY "Student Insert Own Quiz Attempts"
  ON public.quiz_attempts FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE OR REPLACE FUNCTION public.enforce_quiz_max_attempts()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max_attempts INTEGER;
  v_existing_count INTEGER;
BEGIN
  -- Lookup max_attempts from lesson_quizzes by quiz_id or lesson_id
  IF NEW.quiz_id IS NOT NULL THEN
    SELECT max_attempts INTO v_max_attempts
    FROM public.lesson_quizzes
    WHERE id = NEW.quiz_id;
  ELSE
    SELECT max_attempts INTO v_max_attempts
    FROM public.lesson_quizzes
    WHERE lesson_id = NEW.lesson_id
    LIMIT 1;
  END IF;

  IF v_max_attempts IS NOT NULL AND v_max_attempts > 0 THEN
    SELECT COUNT(*) INTO v_existing_count
    FROM public.quiz_attempts
    WHERE student_id = NEW.student_id
      AND lesson_id = NEW.lesson_id;

    IF v_existing_count >= v_max_attempts THEN
      RAISE EXCEPTION 'Maximum allowed attempts (%) reached for this assessment.', v_max_attempts;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_quiz_max_attempts ON public.quiz_attempts;
CREATE TRIGGER trg_enforce_quiz_max_attempts
  BEFORE INSERT ON public.quiz_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_quiz_max_attempts();

-- Missing high-impact indexes for student data queries
CREATE INDEX IF NOT EXISTS idx_attendance_records_student
  ON public.attendance_records (student_id);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_course_lesson
  ON public.attendance_sessions (course_id, lesson_id);

CREATE INDEX IF NOT EXISTS idx_invoices_student
  ON public.invoices (student_id);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_course_created
  ON public.quiz_attempts (course_id, created_at DESC);
