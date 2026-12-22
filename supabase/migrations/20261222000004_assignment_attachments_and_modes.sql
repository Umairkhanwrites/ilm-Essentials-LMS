-- ============================================================================
-- Assignment Prompt Attachments, Student Submission Modes & File Size Limits
-- ============================================================================

ALTER TABLE public.assignments
  ADD COLUMN IF NOT EXISTS attachment_url TEXT,
  ADD COLUMN IF NOT EXISTS attachment_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS submission_mode VARCHAR(20) DEFAULT 'both'
    CHECK (submission_mode IN ('written', 'file', 'both')),
  ADD COLUMN IF NOT EXISTS max_file_size_mb INTEGER DEFAULT 5
    CHECK (max_file_size_mb BETWEEN 1 AND 50);

-- Allow Admins full control of assignment_uploads bucket (including prompts/ folder)
DROP POLICY IF EXISTS "Admin Full Access Assignment Uploads" ON storage.objects;
CREATE POLICY "Admin Full Access Assignment Uploads" ON storage.objects
  FOR ALL USING (
    bucket_id = 'assignment_uploads'
    AND public.is_admin()
  );

-- Allow authenticated students to download admin-attached prompt files under prompts/
DROP POLICY IF EXISTS "Read Assignment Files" ON storage.objects;
CREATE POLICY "Read Assignment Files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'assignment_uploads'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (storage.foldername(name))[1] = 'prompts'
      OR public.is_admin()
    )
  );
