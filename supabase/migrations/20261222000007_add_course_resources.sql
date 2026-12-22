-- ============================================================================
-- Course & Lesson Downloadable Handouts / Reading Materials (with RLS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.course_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id VARCHAR(64) NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    lesson_id UUID REFERENCES public.lessons(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    file_type VARCHAR(20) DEFAULT 'pdf',
    file_size VARCHAR(32),
    storage_path TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_course_resources_course ON public.course_resources(course_id);
CREATE INDEX IF NOT EXISTS idx_course_resources_lesson ON public.course_resources(lesson_id);

ALTER TABLE public.course_resources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Course Resources" ON public.course_resources;
CREATE POLICY "Admin Full Access Course Resources" ON public.course_resources
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Student Read Enrolled Course Resources" ON public.course_resources;
CREATE POLICY "Student Read Enrolled Course Resources" ON public.course_resources
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.course_id = course_resources.course_id
        AND e.student_id = auth.uid()
        AND e.status IN ('active', 'completed')
    )
  );
