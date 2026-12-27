-- 1. Tighten Storage RLS on library_docs so instructors can only modify handouts inside their own course folder
DROP POLICY IF EXISTS "Instructor Upload Course Handouts" ON storage.objects;
CREATE POLICY "Instructor Upload Course Handouts"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'library_docs'
    AND name LIKE 'handouts/%'
    AND public.is_course_instructor(split_part(name, '/', 2))
  );

DROP POLICY IF EXISTS "Instructor Update Course Handouts" ON storage.objects;
CREATE POLICY "Instructor Update Course Handouts"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'library_docs'
    AND name LIKE 'handouts/%'
    AND public.is_course_instructor(split_part(name, '/', 2))
  );

DROP POLICY IF EXISTS "Instructor Delete Course Handouts" ON storage.objects;
CREATE POLICY "Instructor Delete Course Handouts"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'library_docs'
    AND name LIKE 'handouts/%'
    AND public.is_course_instructor(split_part(name, '/', 2))
  );

-- 2. Allow instructors to read schedule slots for their own assigned courses
DROP POLICY IF EXISTS "Instructor Read Assigned Schedule Slots" ON public.schedule_slots;
CREATE POLICY "Instructor Read Assigned Schedule Slots"
  ON public.schedule_slots
  FOR SELECT
  USING (public.is_course_instructor(course_id));

-- 3. Secure RPC: Notify enrolled students of an instructor's course (respects message_templates.is_enabled)
CREATE OR REPLACE FUNCTION public.notify_assigned_course_students(
  p_course_id VARCHAR,
  p_template_key TEXT DEFAULT NULL,
  p_type VARCHAR DEFAULT 'announcement',
  p_title TEXT DEFAULT '',
  p_message TEXT DEFAULT '',
  p_link TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enabled BOOLEAN := true;
  v_inserted INTEGER := 0;
BEGIN
  IF NOT (public.is_course_instructor(p_course_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'Forbidden: not assigned to this course';
  END IF;

  IF p_template_key IS NOT NULL AND p_template_key <> '' THEN
    SELECT is_enabled INTO v_enabled
    FROM public.message_templates
    WHERE key = p_template_key;
    IF v_enabled IS FALSE THEN
      RETURN 0;
    END IF;
  END IF;

  INSERT INTO public.notifications (student_id, course_id, type, title, message, link, is_read)
  SELECT DISTINCT
    e.student_id,
    p_course_id,
    COALESCE(NULLIF(p_type, ''), 'announcement'),
    NULLIF(p_title, ''),
    p_message,
    p_link,
    false
  FROM public.enrollments e
  WHERE e.course_id = p_course_id
    AND e.status IN ('active', 'completed');

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

-- 4. Secure RPC: Read-only enrolled students roster + lesson progress for an instructor's course
CREATE OR REPLACE FUNCTION public.get_faculty_course_roster(p_course_id VARCHAR)
RETURNS TABLE (
  student_id UUID,
  name VARCHAR,
  email VARCHAR,
  roll_number VARCHAR,
  delivery_mode VARCHAR,
  enrolled_at TIMESTAMPTZ,
  completed_lessons BIGINT,
  total_lessons BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total BIGINT := 0;
BEGIN
  IF NOT (public.is_course_instructor(p_course_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'Forbidden: not assigned to this course';
  END IF;

  SELECT COUNT(*) INTO v_total
  FROM public.lessons l
  JOIN public.modules m ON m.id = l.module_id
  WHERE m.course_id = p_course_id;

  RETURN QUERY
  SELECT
    s.id AS student_id,
    s.name,
    s.email,
    s.roll_number,
    COALESCE(e.delivery_mode, 'online')::VARCHAR AS delivery_mode,
    e.enrolled_at,
    COALESCE((
      SELECT COUNT(*)
      FROM public.lesson_progress lp
      WHERE lp.student_id = s.id
        AND lp.course_id = p_course_id
        AND lp.completed = true
    ), 0) AS completed_lessons,
    v_total AS total_lessons
  FROM public.enrollments e
  JOIN public.students s ON s.id = e.student_id
  WHERE e.course_id = p_course_id
    AND e.status IN ('active', 'completed')
  ORDER BY s.name ASC;
END;
$$;

-- 5. Secure RPC: List student assignment submissions for an instructor's course
CREATE OR REPLACE FUNCTION public.get_faculty_course_submissions(p_course_id VARCHAR)
RETURNS TABLE (
  submission_id UUID,
  assignment_id UUID,
  assignment_title VARCHAR,
  max_score INTEGER,
  student_id UUID,
  student_name VARCHAR,
  student_email VARCHAR,
  roll_number VARCHAR,
  submission_text TEXT,
  attachment_url TEXT,
  status VARCHAR,
  score NUMERIC,
  feedback TEXT,
  submitted_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_course_instructor(p_course_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'Forbidden: not assigned to this course';
  END IF;

  RETURN QUERY
  SELECT
    sub.id AS submission_id,
    sub.assignment_id,
    a.title AS assignment_title,
    COALESCE(a.max_score, 100) AS max_score,
    sub.student_id,
    s.name AS student_name,
    s.email AS student_email,
    s.roll_number,
    sub.submission_text,
    sub.attachment_url,
    sub.status,
    sub.score,
    sub.feedback,
    sub.submitted_at
  FROM public.assignment_submissions sub
  JOIN public.assignments a ON a.id = sub.assignment_id
  JOIN public.students s ON s.id = sub.student_id
  WHERE a.course_id = p_course_id
  ORDER BY sub.submitted_at DESC;
END;
$$;

-- 6. Secure RPC: Grade a student assignment submission for an instructor's course
CREATE OR REPLACE FUNCTION public.grade_faculty_submission(
  p_submission_id UUID,
  p_score NUMERIC,
  p_feedback TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course_id VARCHAR;
  v_student_id UUID;
  v_assignment_title VARCHAR;
BEGIN
  SELECT a.course_id, sub.student_id, a.title
  INTO v_course_id, v_student_id, v_assignment_title
  FROM public.assignment_submissions sub
  JOIN public.assignments a ON a.id = sub.assignment_id
  WHERE sub.id = p_submission_id;

  IF v_course_id IS NULL THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;

  IF NOT (public.is_course_instructor(v_course_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'Forbidden: not assigned to this course';
  END IF;

  UPDATE public.assignment_submissions
  SET
    score = p_score,
    feedback = NULLIF(TRIM(COALESCE(p_feedback, '')), ''),
    status = 'graded',
    graded_at = CURRENT_TIMESTAMP
  WHERE id = p_submission_id;

  INSERT INTO public.notifications (student_id, course_id, type, title, message, link, is_read)
  VALUES (
    v_student_id,
    v_course_id,
    'grade_posted',
    'Assignment Graded: ' || COALESCE(v_assignment_title, 'Assignment'),
    'Your instructor has graded "' || COALESCE(v_assignment_title, 'your assignment') || '" (Score: ' || COALESCE(p_score::TEXT, '—') || ').',
    '/course/' || v_course_id,
    false
  );

  RETURN true;
END;
$$;
