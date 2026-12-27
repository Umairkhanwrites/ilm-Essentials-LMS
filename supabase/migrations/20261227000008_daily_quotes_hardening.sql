-- 1. Expand text & source column lengths to match UI word-count limits cleanly
ALTER TABLE public.daily_quotes
  ALTER COLUMN text TYPE TEXT,
  ALTER COLUMN source TYPE VARCHAR(160);

-- 2. Ensure no archived quote remains pinned
UPDATE public.daily_quotes
SET pinned = false
WHERE active = false AND pinned = true;

-- 3. Guarantee at most one pinned quote at the database level
CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_quotes_single_pinned
  ON public.daily_quotes (pinned)
  WHERE pinned = true;

-- 4. Speed up active quote rotation queries on Student Dashboard
CREATE INDEX IF NOT EXISTS idx_daily_quotes_active_order
  ON public.daily_quotes (active, pinned DESC, created_at DESC);
