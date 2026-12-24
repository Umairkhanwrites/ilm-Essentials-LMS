-- Migration: Add notes column to public.students for extra CSV columns & admin notes
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS notes TEXT;
