-- ============================================================================
-- Migration: 20261227000014_lesson_resources_section_name.sql
-- Purpose:
--   1. Add section_name to public.lesson_resources so Admins and Faculty can
--      organize course-wide resources into custom heading sections
--      (e.g., Lecture Slides, Grammar Notes, Vocabulary).
--   2. Auto-organize the 15 uploaded PDFs for "The Qurʾānic Language"
--      (crs_1798144835454) into Lecture Slides, Grammar Notes, and Vocabulary.
-- ============================================================================

ALTER TABLE public.lesson_resources
  ADD COLUMN IF NOT EXISTS section_name VARCHAR(120) NOT NULL DEFAULT 'General Resources';

CREATE INDEX IF NOT EXISTS idx_lesson_resources_course_section
  ON public.lesson_resources (course_id, section_name);

-- Auto-group the 15 PDFs already uploaded for "The Qurʾānic Language"
UPDATE public.lesson_resources
SET section_name = 'Lecture Slides'
WHERE course_id = 'crs_1798144835454'
  AND lesson_id IS NULL
  AND title ILIKE 'TQL Lecture%';

UPDATE public.lesson_resources
SET section_name = 'Grammar Notes'
WHERE course_id = 'crs_1798144835454'
  AND lesson_id IS NULL
  AND title ILIKE '%Grammar Notes%';

UPDATE public.lesson_resources
SET section_name = 'Vocabulary'
WHERE course_id = 'crs_1798144835454'
  AND lesson_id IS NULL
  AND (
    title ILIKE '%Vocab%'
    OR title ILIKE '%Muannas%'
    OR title ILIKE '%Shamsi%'
  );

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
