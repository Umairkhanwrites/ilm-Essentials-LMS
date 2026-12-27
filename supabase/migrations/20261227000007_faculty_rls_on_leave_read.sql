-- Allow authenticated students/users to read instructor profiles even if marked 'On Leave'
-- so enrolled courses never lose instructor name, photo, or bio.
DROP POLICY IF EXISTS "Authenticated Read All Instructors" ON public.instructors;
CREATE POLICY "Authenticated Read All Instructors"
  ON public.instructors
  FOR SELECT
  USING (auth.role() = 'authenticated');
