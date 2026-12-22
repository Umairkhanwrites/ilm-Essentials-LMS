-- ============================================================================
-- Add student lesson completion progress tracking table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.lesson_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id VARCHAR(64) NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
    completed BOOLEAN NOT NULL DEFAULT TRUE,
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_student_lesson_progress UNIQUE (student_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_progress_student ON public.lesson_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_lesson_progress_course ON public.lesson_progress(student_id, course_id);

ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Lesson Progress" ON public.lesson_progress;
CREATE POLICY "Admin Full Access Lesson Progress" ON public.lesson_progress
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Student Manage Own Lesson Progress" ON public.lesson_progress;
CREATE POLICY "Student Manage Own Lesson Progress" ON public.lesson_progress
  FOR ALL USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);
