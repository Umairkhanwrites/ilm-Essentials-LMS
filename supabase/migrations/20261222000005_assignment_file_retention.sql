-- ============================================================================
-- Track automated 60-day post-grading attachment cleanup on submissions
-- ============================================================================

ALTER TABLE public.assignment_submissions
  ADD COLUMN IF NOT EXISTS file_purged_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_submissions_graded_cleanup
  ON public.assignment_submissions(status, graded_at)
  WHERE status = 'graded' AND attachment_url IS NOT NULL;
