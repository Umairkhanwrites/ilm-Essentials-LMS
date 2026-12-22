-- ============================================================================
-- Downloadable Lesson & Course Handouts / Reading Materials (with RLS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.lesson_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id VARCHAR(64) NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    lesson_id UUID REFERENCES public.lessons(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    file_type VARCHAR(20) DEFAULT 'pdf',
    storage_path TEXT NOT NULL,
    file_size_bytes BIGINT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lesson_resources_course ON public.lesson_resources(course_id);
CREATE INDEX IF NOT EXISTS idx_lesson_resources_lesson ON public.lesson_resources(lesson_id);

ALTER TABLE public.lesson_resources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Lesson Resources" ON public.lesson_resources;
CREATE POLICY "Admin Full Access Lesson Resources" ON public.lesson_resources
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Student Read Enrolled Lesson Resources" ON public.lesson_resources;
CREATE POLICY "Student Read Enrolled Lesson Resources" ON public.lesson_resources
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.course_id = lesson_resources.course_id
        AND e.student_id = auth.uid()
        AND e.status IN ('active', 'completed')
    )
  );
