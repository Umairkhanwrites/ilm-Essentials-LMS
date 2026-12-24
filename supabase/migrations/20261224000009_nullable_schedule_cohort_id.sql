-- Migration: Allow schedule_slots.cohort_id to be NULL for modular / intensive courses without a cohort batch
ALTER TABLE public.schedule_slots
  ALTER COLUMN cohort_id DROP NOT NULL;
