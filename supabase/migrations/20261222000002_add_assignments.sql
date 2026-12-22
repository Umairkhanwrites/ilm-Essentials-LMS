-- ============================================================================
-- Course Assignments & Student Submissions (with RLS & Storage Bucket)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id VARCHAR(64) NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    instructions TEXT,
    due_date TIMESTAMP WITH TIME ZONE,
    max_points INTEGER DEFAULT 100 CHECK (max_points >= 0),
    status VARCHAR(20) DEFAULT 'published' CHECK (status IN ('published', 'draft', 'archived')),
    created_by VARCHAR(150) DEFAULT 'Faculty Administrator',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.assignment_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    submission_text TEXT,
    attachment_url TEXT,
    attachment_name VARCHAR(255),
    status VARCHAR(20) DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded', 'returned')),
    grade VARCHAR(50),
    feedback TEXT,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    graded_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uk_assignment_student UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_assignments_course ON public.assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date ON public.assignments(due_date);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON public.assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON public.assignment_submissions(student_id);

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

-- Admin Full Access
DROP POLICY IF EXISTS "Admin Full Access Assignments" ON public.assignments;
CREATE POLICY "Admin Full Access Assignments" ON public.assignments
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Admin Full Access Assignment Submissions" ON public.assignment_submissions;
CREATE POLICY "Admin Full Access Assignment Submissions" ON public.assignment_submissions
  FOR ALL USING (public.is_admin());

-- Student Read Published Assignments for Enrolled Courses
DROP POLICY IF EXISTS "Student Read Enrolled Assignments" ON public.assignments;
CREATE POLICY "Student Read Enrolled Assignments" ON public.assignments
  FOR SELECT USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.course_id = assignments.course_id
        AND e.student_id = auth.uid()
        AND e.status IN ('active', 'completed')
    )
  );

-- Student Manage Own Submissions
DROP POLICY IF EXISTS "Student Manage Own Submissions" ON public.assignment_submissions;
CREATE POLICY "Student Manage Own Submissions" ON public.assignment_submissions
  FOR ALL USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- Private Storage Bucket for Student Assignment File Uploads
INSERT INTO storage.buckets (id, name, public)
VALUES ('assignment_uploads', 'assignment_uploads', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Student Upload Own Assignment Files" ON storage.objects;
CREATE POLICY "Student Upload Own Assignment Files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'assignment_uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Read Assignment Files" ON storage.objects;
CREATE POLICY "Read Assignment Files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'assignment_uploads'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );
