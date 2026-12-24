-- Migration: Public Supabase Storage bucket for Faculty profile photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('faculty_avatars', 'faculty_avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public can view faculty avatars" ON storage.objects;
CREATE POLICY "Public can view faculty avatars"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'faculty_avatars');

DROP POLICY IF EXISTS "Admins can upload faculty avatars" ON storage.objects;
CREATE POLICY "Admins can upload faculty avatars"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'faculty_avatars'
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = auth.uid() AND s.role = 'admin')
    )
  );

DROP POLICY IF EXISTS "Admins can update faculty avatars" ON storage.objects;
CREATE POLICY "Admins can update faculty avatars"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'faculty_avatars'
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = auth.uid() AND s.role = 'admin')
    )
  );

DROP POLICY IF EXISTS "Admins can delete faculty avatars" ON storage.objects;
CREATE POLICY "Admins can delete faculty avatars"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'faculty_avatars'
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = auth.uid() AND s.role = 'admin')
    )
  );
