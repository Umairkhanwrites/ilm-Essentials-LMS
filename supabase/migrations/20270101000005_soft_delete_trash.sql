-- ============================================================================
-- Migration: 20270101000005_soft_delete_trash.sql
-- Purpose:
--   Add soft-delete (deleted_at) support to students, instructors (faculty),
--   courses, and lessons so accidental deletes move items into Trash where
--   they can be restored 100% intact (preserving auth logins, grades,
--   attendance, and enrollments) or permanently deleted later.
-- ============================================================================

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE public.instructors
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_students_deleted_at ON public.students (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_instructors_deleted_at ON public.instructors (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_courses_deleted_at ON public.courses (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_lessons_deleted_at ON public.lessons (deleted_at) WHERE deleted_at IS NOT NULL;

NOTIFY pgrst, 'reload schema';
