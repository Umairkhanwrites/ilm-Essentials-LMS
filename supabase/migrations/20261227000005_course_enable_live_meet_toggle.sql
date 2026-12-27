-- Add per-course Live Online Classes (Google Meet) toggle (enabled by default for existing courses)
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS enable_live_meet BOOLEAN NOT NULL DEFAULT true;
