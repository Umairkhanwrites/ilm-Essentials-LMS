-- ============================================================================
-- ILM ESSENTIALS LMS — MIGRATION: ENROLLMENT DELIVERY MODE & STUDENT PROFILE
-- Moves delivery mode (online / onsite) & pathway/course assignment to
-- public.enrollments, decouples public.students into an identity-only profile,
-- and adds auto-generated roll numbers + optional student demographic fields.
-- ============================================================================

-- 1. ADD delivery_mode TO public.enrollments (Online vs. On-site student groups)
ALTER TABLE public.enrollments
ADD COLUMN IF NOT EXISTS delivery_mode VARCHAR(20) NOT NULL DEFAULT 'online';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'chk_enrollments_delivery_mode'
          AND table_name = 'enrollments'
    ) THEN
        ALTER TABLE public.enrollments
        ADD CONSTRAINT chk_enrollments_delivery_mode
        CHECK (delivery_mode IN ('online', 'onsite'));
    END IF;
END $$;

-- Backfill delivery_mode from legacy students.format ('onsite' -> 'onsite', else 'online')
UPDATE public.enrollments e
SET delivery_mode = CASE
    WHEN LOWER(COALESCE(s.format, 'online')) IN ('onsite', 'on-site') THEN 'onsite'
    ELSE 'online'
END
FROM public.students s
WHERE e.student_id = s.id
  AND e.delivery_mode = 'online'
  AND LOWER(COALESCE(s.format, 'online')) IN ('onsite', 'on-site');

CREATE INDEX IF NOT EXISTS idx_enrollments_course_delivery_mode
    ON public.enrollments (course_id, delivery_mode);

-- 2. MAKE public.students.cohort_id AND public.students.format NULLABLE
-- Student accounts can now be created without assigning a pathway/cohort or format.
ALTER TABLE public.students
ALTER COLUMN cohort_id DROP NOT NULL;

ALTER TABLE public.students
ALTER COLUMN format DROP NOT NULL;

-- 3. ADD STUDENT IDENTITY & OPTIONAL PROFILE FIELDS TO public.students
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS roll_number VARCHAR(32),
ADD COLUMN IF NOT EXISTS gender VARCHAR(20),
ADD COLUMN IF NOT EXISTS city VARCHAR(100),
ADD COLUMN IF NOT EXISTS country VARCHAR(100),
ADD COLUMN IF NOT EXISTS timezone VARCHAR(64),
ADD COLUMN IF NOT EXISTS date_of_birth DATE,
ADD COLUMN IF NOT EXISTS cnic VARCHAR(50),
ADD COLUMN IF NOT EXISTS guardian_name VARCHAR(150),
ADD COLUMN IF NOT EXISTS guardian_phone VARCHAR(32);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'chk_students_gender'
          AND table_name = 'students'
    ) THEN
        ALTER TABLE public.students
        ADD CONSTRAINT chk_students_gender
        CHECK (gender IS NULL OR gender IN ('male', 'female'));
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uk_students_roll_number
    ON public.students (roll_number)
    WHERE roll_number IS NOT NULL;

-- 4. AUTO-GENERATED ROLL NUMBER SEQUENCE & TRIGGER (e.g. ILM-2026-0001)
CREATE SEQUENCE IF NOT EXISTS public.student_roll_seq START WITH 1 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION public.assign_student_roll_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    yr TEXT;
    seq_val BIGINT;
BEGIN
    IF COALESCE(NEW.role, 'student') = 'student'
       AND (NEW.roll_number IS NULL OR BTRIM(NEW.roll_number) = '') THEN
        yr := EXTRACT(YEAR FROM COALESCE(NEW.created_at, CURRENT_TIMESTAMP))::TEXT;
        seq_val := nextval('public.student_roll_seq');
        NEW.roll_number := 'ILM-' || yr || '-' || LPAD(seq_val::TEXT, 4, '0');
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_student_roll_number ON public.students;
CREATE TRIGGER trg_assign_student_roll_number
    BEFORE INSERT ON public.students
    FOR EACH ROW
    EXECUTE FUNCTION public.assign_student_roll_number();

-- Backfill existing student rows that do not yet have a roll_number
DO $$
DECLARE
    rec RECORD;
    yr TEXT;
    seq_val BIGINT;
BEGIN
    FOR rec IN
        SELECT id, created_at
        FROM public.students
        WHERE role = 'student' AND (roll_number IS NULL OR BTRIM(roll_number) = '')
        ORDER BY created_at ASC, id ASC
    LOOP
        yr := EXTRACT(YEAR FROM COALESCE(rec.created_at, CURRENT_TIMESTAMP))::TEXT;
        seq_val := nextval('public.student_roll_seq');
        UPDATE public.students
        SET roll_number = 'ILM-' || yr || '-' || LPAD(seq_val::TEXT, 4, '0')
        WHERE id = rec.id;
    END LOOP;
END $$;
