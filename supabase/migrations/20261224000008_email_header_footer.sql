-- Migration: Add editable header & footer fields to public.message_templates
ALTER TABLE public.message_templates
  ADD COLUMN IF NOT EXISTS header_title TEXT NOT NULL DEFAULT 'ilm essentials',
  ADD COLUMN IF NOT EXISTS header_subtitle TEXT NOT NULL DEFAULT 'Student Learning Portal',
  ADD COLUMN IF NOT EXISTS footer_text TEXT NOT NULL DEFAULT 'Ilm Essentials LMS',
  ADD COLUMN IF NOT EXISTS default_header_title TEXT NOT NULL DEFAULT 'ilm essentials',
  ADD COLUMN IF NOT EXISTS default_header_subtitle TEXT NOT NULL DEFAULT 'Student Learning Portal',
  ADD COLUMN IF NOT EXISTS default_footer_text TEXT NOT NULL DEFAULT 'Ilm Essentials LMS';
