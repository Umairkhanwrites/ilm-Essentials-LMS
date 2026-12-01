-- ============================================================================
-- ILM ESSENTIALS LMS — MIGRATION: YEAR-SCOPED ACADEMIC PATHWAYS
-- Target Engine: PostgreSQL 15+ (Supabase)
--
-- Ensures each Academic Year (2026, 2027, ...) has completely independent
-- academic pathways and courses rather than sharing global pathways.
-- ============================================================================

-- 1. Add academic_year column to pathways (defaulting existing rows to 2026)
ALTER TABLE public.pathways
ADD COLUMN IF NOT EXISTS academic_year INTEGER NOT NULL DEFAULT 2026;

-- 2. Replace global unique constraint on slug with year-scoped uniqueness
ALTER TABLE public.pathways
DROP CONSTRAINT IF EXISTS pathways_slug_key;

CREATE UNIQUE INDEX IF NOT EXISTS uk_pathways_slug_year
ON public.pathways (slug, academic_year);

-- 3. Index for fast year filtering
CREATE INDEX IF NOT EXISTS idx_pathways_academic_year
ON public.pathways (academic_year);
