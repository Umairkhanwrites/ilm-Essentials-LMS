-- 1. Remove unscoped / duplicate storage policies on library_docs bucket
DROP POLICY IF EXISTS "Authenticated Read Library Docs" ON storage.objects;
DROP POLICY IF EXISTS "Library Admin Full Access" ON storage.objects;

-- 2. Add composite index for fast Student & Admin E-Library catalog queries
CREATE INDEX IF NOT EXISTS idx_library_items_status_featured_title
  ON public.library_items (status, featured DESC, title);

-- 3. Remove the 3 placeholder seeded books that have no uploaded PDF files
DELETE FROM public.library_items
WHERE storage_path IN (
  'catalog/al-fiqh-al-muyassar.pdf',
  'catalog/tafsir-as-sadi.pdf',
  'catalog/matn-al-ajrumiyyah.pdf'
);
