-- ============================================================================
-- Real-Time Database-Backed Student Notifications (with RLS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id VARCHAR(64) REFERENCES public.courses(id) ON DELETE CASCADE,
    type VARCHAR(30) DEFAULT 'announcement'
      CHECK (type IN ('new_lesson', 'new_assignment', 'new_quiz', 'grade_posted', 'schedule_update', 'announcement')),
    title VARCHAR(200),
    message TEXT NOT NULL,
    link TEXT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_student_created
  ON public.notifications(student_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Notifications" ON public.notifications;
CREATE POLICY "Admin Full Access Notifications" ON public.notifications
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Student Manage Own Notifications" ON public.notifications;
CREATE POLICY "Student Manage Own Notifications" ON public.notifications
  FOR ALL USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);
