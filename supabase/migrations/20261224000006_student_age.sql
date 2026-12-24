-- Migration: Add optional age column to public.students
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS age INTEGER;
