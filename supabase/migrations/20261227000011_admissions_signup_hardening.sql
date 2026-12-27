-- 1. Add student profile & Intensive course fields to public.admissions_applications
ALTER TABLE public.admissions_applications
  ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age IS NULL OR (age >= 5 AND age <= 120)),
  ADD COLUMN IF NOT EXISTS city VARCHAR(120),
  ADD COLUMN IF NOT EXISTS country VARCHAR(120),
  ADD COLUMN IF NOT EXISTS applied_course_id VARCHAR(64) REFERENCES public.courses(id) ON DELETE SET NULL;

-- 2. Tighten public INSERT RLS so anonymous visitors cannot spoof pre-approved applications
DROP POLICY IF EXISTS "Public Insert Admissions" ON public.admissions_applications;
CREATE POLICY "Public Insert Admissions"
  ON public.admissions_applications
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'SUBMITTED'
    AND converted_student_id IS NULL
  );

-- 3. Prevent duplicate pending applications for the same email + batch + course
CREATE UNIQUE INDEX IF NOT EXISTS idx_admissions_unique_pending
  ON public.admissions_applications (
    LOWER(applicant_email),
    COALESCE(applied_cohort_id, ''),
    COALESCE(applied_course_id, '')
  )
  WHERE status IN ('SUBMITTED', 'UNDER_REVIEW', 'INTERVIEW_SCHEDULED');

-- 4. Speed up Admin Admissions queue filtering
CREATE INDEX IF NOT EXISTS idx_admissions_status_created
  ON public.admissions_applications (status, created_at DESC);
