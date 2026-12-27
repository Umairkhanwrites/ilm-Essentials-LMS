-- 1. Add topic column to public.schedule_slots so custom session topics persist
ALTER TABLE public.schedule_slots
  ADD COLUMN IF NOT EXISTS topic VARCHAR(255);

-- 2. Expand status check constraint to support 'rescheduled' alongside 'active' and 'cancelled'
ALTER TABLE public.schedule_slots
  DROP CONSTRAINT IF EXISTS schedule_slots_status_check;

ALTER TABLE public.schedule_slots
  ADD CONSTRAINT schedule_slots_status_check
  CHECK (status IN ('active', 'rescheduled', 'cancelled'));

-- 3. Tighten Student RLS so students only see schedule slots for courses they are actively enrolled in
DROP POLICY IF EXISTS "Student Read Enrolled Schedule" ON public.schedule_slots;
CREATE POLICY "Student Read Enrolled Schedule"
  ON public.schedule_slots
  FOR SELECT
  USING (
    status IN ('active', 'rescheduled')
    AND EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.course_id = schedule_slots.course_id
        AND e.student_id = auth.uid()
        AND e.status = 'active'
    )
  );

-- 4. Add performance indexes for course-scoped and timetable queries
CREATE INDEX IF NOT EXISTS idx_schedule_slots_course
  ON public.schedule_slots (course_id);

CREATE INDEX IF NOT EXISTS idx_schedule_slots_status_day_time
  ON public.schedule_slots (status, day_of_week, start_time);
