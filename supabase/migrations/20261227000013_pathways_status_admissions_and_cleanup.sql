-- 1. Add status (active/archived) and accepting_admissions toggle to public.pathways
ALTER TABLE public.pathways
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  ADD COLUMN IF NOT EXISTS accepting_admissions BOOLEAN NOT NULL DEFAULT true;

-- 2. Archive legacy fallback batch cohort_2026 so Admin & public dropdowns stay clean
UPDATE public.batches
SET status = 'archived'
WHERE id = 'cohort_2026' AND status = 'active';
