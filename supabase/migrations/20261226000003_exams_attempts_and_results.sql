-- Assessments upgrade: Quiz / Midterm Exam / Final Exam, max_attempts, time_limit_minutes, exam_date
-- Plus scoped RPC so Faculty can view student results strictly for their own assigned courses.

ALTER TABLE public.lesson_quizzes
  ADD COLUMN IF NOT EXISTS assessment_type VARCHAR NOT NULL DEFAULT 'quiz',
  ADD COLUMN IF NOT EXISTS max_attempts INTEGER,
  ADD COLUMN IF NOT EXISTS time_limit_minutes INTEGER,
  ADD COLUMN IF NOT EXISTS exam_date DATE;

-- Scoped SECURITY DEFINER RPC: returns quiz/exam results for a course
-- Accessible to Admins (all courses) and the assigned Course Instructor (their own courses only).
CREATE OR REPLACE FUNCTION public.get_course_exam_results(p_course_id TEXT)
RETURNS TABLE (
  attempt_id UUID,
  student_id UUID,
  student_name TEXT,
  student_email TEXT,
  roll_number TEXT,
  lesson_id UUID,
  lesson_title TEXT,
  quiz_id UUID,
  assessment_type TEXT,
  passing_score_percentage INTEGER,
  max_attempts INTEGER,
  time_limit_minutes INTEGER,
  exam_date DATE,
  correct_count INTEGER,
  total_questions INTEGER,
  score_percentage INTEGER,
  passed BOOLEAN,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  IF NOT (public.is_admin() OR public.is_course_instructor(p_course_id)) THEN
    RAISE EXCEPTION 'Forbidden: You do not have permission to view results for this course.';
  END IF;

  RETURN QUERY
  SELECT
    qa.id AS attempt_id,
    qa.student_id,
    COALESCE(s.name, 'Student')::TEXT AS student_name,
    COALESCE(s.email, '')::TEXT AS student_email,
    COALESCE(s.roll_number, '')::TEXT AS roll_number,
    qa.lesson_id,
    COALESCE(l.title, 'Assessment')::TEXT AS lesson_title,
    qa.quiz_id,
    COALESCE(lq.assessment_type, 'quiz')::TEXT AS assessment_type,
    COALESCE(lq.passing_score_percentage, 70)::INTEGER AS passing_score_percentage,
    lq.max_attempts,
    lq.time_limit_minutes,
    lq.exam_date,
    qa.correct_count,
    qa.total_questions,
    qa.score_percentage,
    qa.passed,
    qa.created_at
  FROM public.quiz_attempts qa
  JOIN public.students s ON s.id = qa.student_id
  LEFT JOIN public.lessons l ON l.id = qa.lesson_id
  LEFT JOIN public.lesson_quizzes lq ON lq.id = qa.quiz_id
  WHERE qa.course_id = p_course_id
  ORDER BY qa.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_course_exam_results(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_course_exam_results(TEXT) TO authenticated;
