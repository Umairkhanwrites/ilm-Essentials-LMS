-- 1. Add per-course Live Roll-Call Attendance toggle (enabled by default)
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS track_attendance BOOLEAN NOT NULL DEFAULT true;

-- 2. Fix Student RLS on attendance_sessions so active course enrollments or recorded rows are always visible
DROP POLICY IF EXISTS "Student Read Enrolled Sessions" ON public.attendance_sessions;
CREATE POLICY "Student Read Enrolled Sessions"
  ON public.attendance_sessions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.course_id = attendance_sessions.course_id
        AND e.student_id = auth.uid()
        AND e.status = 'active'
    )
    OR EXISTS (
      SELECT 1 FROM public.attendance_records ar
      WHERE ar.session_id = attendance_sessions.id
        AND ar.student_id = auth.uid()
    )
  );

-- 3. Repair existing attendance_sessions cohort_id where it mismatched the course's active pathway batch
UPDATE public.attendance_sessions a
SET cohort_id = b.id
FROM public.courses c
JOIN public.batches b ON b.pathway_id = c.pathway_id AND b.status = 'active'
WHERE a.course_id = c.id
  AND a.cohort_id <> b.id
  AND NOT EXISTS (
    SELECT 1 FROM public.enrollments e
    WHERE e.course_id = a.course_id
      AND e.cohort_id = a.cohort_id
      AND e.status = 'active'
  );

-- 4. Composite index for fast Admin Sessions Log & Student Roll-Call History
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_course_date
  ON public.attendance_sessions (course_id, session_date DESC);

-- 5. Live PostgreSQL Attendance Review Requests table & strict RLS
CREATE TABLE IF NOT EXISTS public.attendance_review_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  course_id VARCHAR(64) NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  current_status VARCHAR(15) NOT NULL CHECK (current_status IN ('present', 'late', 'absent')),
  requested_status VARCHAR(15) NOT NULL DEFAULT 'present' CHECK (requested_status IN ('present', 'late', 'absent')),
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note TEXT,
  resolved_by VARCHAR(120),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_attendance_review_session_student UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_attendance_reviews_status
  ON public.attendance_review_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_reviews_student
  ON public.attendance_review_requests (student_id, course_id);

ALTER TABLE public.attendance_review_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Attendance Reviews" ON public.attendance_review_requests;
CREATE POLICY "Admin Full Access Attendance Reviews"
  ON public.attendance_review_requests
  FOR ALL
  USING (public.is_admin());

DROP POLICY IF EXISTS "Student Read Own Attendance Reviews" ON public.attendance_review_requests;
CREATE POLICY "Student Read Own Attendance Reviews"
  ON public.attendance_review_requests
  FOR SELECT
  USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Student Create Own Attendance Reviews" ON public.attendance_review_requests;
CREATE POLICY "Student Create Own Attendance Reviews"
  ON public.attendance_review_requests
  FOR INSERT
  WITH CHECK (
    auth.uid() = student_id
    AND status = 'pending'
  );
