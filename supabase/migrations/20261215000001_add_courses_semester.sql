-- Ensure courses.semester column matches live production schema
ALTER TABLE public.courses
ADD COLUMN IF NOT EXISTS semester INTEGER DEFAULT 1;
