-- Faculty Portal: Link instructors to Supabase Auth + Scoped Row-Level Security (RLS)
-- Instructors can manage Quizzes, Reading Materials, Lesson Handouts, and Course Resources
-- strictly for their own assigned courses (courses.instructor_id = instructors.id).

ALTER TABLE public.instructors
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE;

-- 1. Security-definer helper functions scoped strictly to auth.uid()
CREATE OR REPLACE FUNCTION public.is_instructor_user()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN FALSE;
  END IF;
  RETURN EXISTS (
    SELECT 1
    FROM public.instructors
    WHERE auth_user_id = auth.uid()
      AND COALESCE(status, 'active') <> 'inactive'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_course_instructor(p_course_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_course_id IS NULL THEN
    RETURN FALSE;
  END IF;
  RETURN EXISTS (
    SELECT 1
    FROM public.courses c
    JOIN public.instructors i ON i.id = c.instructor_id
    WHERE c.id = p_course_id
      AND i.auth_user_id = auth.uid()
      AND COALESCE(i.status, 'active') <> 'inactive'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_module_instructor(p_module_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_module_id IS NULL THEN
    RETURN FALSE;
  END IF;
  RETURN EXISTS (
    SELECT 1
    FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    JOIN public.instructors i ON i.id = c.instructor_id
    WHERE m.id = p_module_id
      AND i.auth_user_id = auth.uid()
      AND COALESCE(i.status, 'active') <> 'inactive'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_lesson_instructor(p_lesson_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_lesson_id IS NULL THEN
    RETURN FALSE;
  END IF;
  RETURN EXISTS (
    SELECT 1
    FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.courses c ON c.id = m.course_id
    JOIN public.instructors i ON i.id = c.instructor_id
    WHERE l.id = p_lesson_id
      AND i.auth_user_id = auth.uid()
      AND COALESCE(i.status, 'active') <> 'inactive'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_quiz_instructor(p_quiz_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_quiz_id IS NULL THEN
    RETURN FALSE;
  END IF;
  RETURN EXISTS (
    SELECT 1
    FROM public.lesson_quizzes q
    JOIN public.lessons l ON l.id = q.lesson_id
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.courses c ON c.id = m.course_id
    JOIN public.instructors i ON i.id = c.instructor_id
    WHERE q.id = p_quiz_id
      AND i.auth_user_id = auth.uid()
      AND COALESCE(i.status, 'active') <> 'inactive'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_instructor_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_course_instructor(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_module_instructor(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_lesson_instructor(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_quiz_instructor(UUID) TO authenticated;

-- 2. Scoped RLS Policies for Assigned Courses Only
DROP POLICY IF EXISTS "Instructor Read Assigned Modules" ON public.modules;
CREATE POLICY "Instructor Read Assigned Modules"
  ON public.modules FOR SELECT TO authenticated
  USING (public.is_course_instructor(course_id));

DROP POLICY IF EXISTS "Instructor Insert Assigned Modules" ON public.modules;
CREATE POLICY "Instructor Insert Assigned Modules"
  ON public.modules FOR INSERT TO authenticated
  WITH CHECK (public.is_course_instructor(course_id));

DROP POLICY IF EXISTS "Instructor Manage Assigned Lessons" ON public.lessons;
CREATE POLICY "Instructor Manage Assigned Lessons"
  ON public.lessons FOR ALL TO authenticated
  USING (public.is_module_instructor(module_id))
  WITH CHECK (public.is_module_instructor(module_id));

DROP POLICY IF EXISTS "Instructor Manage Assigned Quizzes" ON public.lesson_quizzes;
CREATE POLICY "Instructor Manage Assigned Quizzes"
  ON public.lesson_quizzes FOR ALL TO authenticated
  USING (public.is_lesson_instructor(lesson_id))
  WITH CHECK (public.is_lesson_instructor(lesson_id));

DROP POLICY IF EXISTS "Instructor Manage Assigned Quiz Questions" ON public.quiz_questions;
CREATE POLICY "Instructor Manage Assigned Quiz Questions"
  ON public.quiz_questions FOR ALL TO authenticated
  USING (public.is_quiz_instructor(quiz_id))
  WITH CHECK (public.is_quiz_instructor(quiz_id));

DROP POLICY IF EXISTS "Instructor Manage Assigned Lesson Resources" ON public.lesson_resources;
CREATE POLICY "Instructor Manage Assigned Lesson Resources"
  ON public.lesson_resources FOR ALL TO authenticated
  USING (public.is_course_instructor(course_id))
  WITH CHECK (public.is_course_instructor(course_id));

DROP POLICY IF EXISTS "Instructor Manage Assigned Course Resources" ON public.course_resources;
CREATE POLICY "Instructor Manage Assigned Course Resources"
  ON public.course_resources FOR ALL TO authenticated
  USING (public.is_course_instructor(course_id))
  WITH CHECK (public.is_course_instructor(course_id));

DROP POLICY IF EXISTS "Instructor Insert Own Activity Logs" ON public.admin_activity_logs;
CREATE POLICY "Instructor Insert Own Activity Logs"
  ON public.admin_activity_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_instructor_user());

-- 3. Storage Policies: Allow instructors to upload handouts into library_docs/handouts/*
DROP POLICY IF EXISTS "Instructor Upload Course Handouts" ON storage.objects;
CREATE POLICY "Instructor Upload Course Handouts"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'library_docs'
    AND name LIKE 'handouts/%'
    AND public.is_instructor_user()
  );

DROP POLICY IF EXISTS "Instructor Update Course Handouts" ON storage.objects;
CREATE POLICY "Instructor Update Course Handouts"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'library_docs'
    AND name LIKE 'handouts/%'
    AND public.is_instructor_user()
  );

DROP POLICY IF EXISTS "Instructor Delete Course Handouts" ON storage.objects;
CREATE POLICY "Instructor Delete Course Handouts"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'library_docs'
    AND name LIKE 'handouts/%'
    AND public.is_instructor_user()
  );
