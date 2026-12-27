-- Speed up lesson-scoped queries and bulk updates in Lecture Access at 1,000+ students
CREATE INDEX IF NOT EXISTS idx_lesson_access_overrides_lesson
  ON public.lesson_access_overrides (lesson_id);
