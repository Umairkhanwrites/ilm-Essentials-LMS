-- Persist all Course Builder settings directly in public.courses (zero reliance on localStorage)
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS subtitle TEXT,
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS end_date DATE,
  ADD COLUMN IF NOT EXISTS duration VARCHAR,
  ADD COLUMN IF NOT EXISTS schedule_notes TEXT,
  ADD COLUMN IF NOT EXISTS meeting_link TEXT,
  ADD COLUMN IF NOT EXISTS meeting_platform VARCHAR,
  ADD COLUMN IF NOT EXISTS meeting_passcode VARCHAR,
  ADD COLUMN IF NOT EXISTS meeting_instructions TEXT,
  ADD COLUMN IF NOT EXISTS campus_location TEXT,
  ADD COLUMN IF NOT EXISTS campus_room VARCHAR,
  ADD COLUMN IF NOT EXISTS capacity INTEGER,
  ADD COLUMN IF NOT EXISTS color VARCHAR;
