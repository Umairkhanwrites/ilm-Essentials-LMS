-- Migration: Message Templates (Automated Emails & In-App Student Notifications)
-- Allows admins to customize subjects, bodies, and active toggles for all automated student communications.

CREATE TABLE IF NOT EXISTS public.message_templates (
  key TEXT PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'notification')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  trigger_event TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  cta_label TEXT DEFAULT '',
  variables JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  default_subject TEXT NOT NULL DEFAULT '',
  default_body TEXT NOT NULL DEFAULT '',
  default_cta_label TEXT DEFAULT '',
  updated_by TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read message_templates" ON public.message_templates;
CREATE POLICY "Admins can read message_templates"
  ON public.message_templates
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = auth.uid() AND s.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can manage message_templates" ON public.message_templates;
CREATE POLICY "Admins can manage message_templates"
  ON public.message_templates
  FOR ALL
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = auth.uid() AND s.role = 'admin'
    )
  )
  WITH CHECK (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = auth.uid() AND s.role = 'admin'
    )
  );

-- Seed Default Automated Email Templates
INSERT INTO public.message_templates (
  key, channel, name, description, trigger_event,
  subject, body, cta_label, variables, is_enabled,
  default_subject, default_body, default_cta_label
) VALUES
(
  'email_student_welcome',
  'email',
  'New Student Welcome & Credentials',
  'Sent automatically when a new student account is created individually or via Bulk CSV Upload.',
  'On New Student Account Created',
  'Welcome to Ilm Essentials — Your Student Portal Login Details',
  E'Assalamu Alaikum {{student_name}},\n\nWelcome to Ilm Essentials! Your student portal account has been created and is ready to use.\n\nRoll Number: {{roll_number}}\nEmail: {{email}}\nTemporary Password: {{temporary_password}}\nEnrolled Program: {{program_name}}\nDelivery Group: {{delivery_group}}\n\nFor your security, you will be asked to set your own private password the first time you sign in.\n\nIf you need any assistance, simply reply to this email or contact our admissions team.\n\nJazakAllahu Khayran,\nIlm Essentials Academic Team',
  'Sign In to Student Portal',
  '["student_name","roll_number","email","temporary_password","program_name","delivery_group","portal_url"]'::jsonb,
  true,
  'Welcome to Ilm Essentials — Your Student Portal Login Details',
  E'Assalamu Alaikum {{student_name}},\n\nWelcome to Ilm Essentials! Your student portal account has been created and is ready to use.\n\nRoll Number: {{roll_number}}\nEmail: {{email}}\nTemporary Password: {{temporary_password}}\nEnrolled Program: {{program_name}}\nDelivery Group: {{delivery_group}}\n\nFor your security, you will be asked to set your own private password the first time you sign in.\n\nIf you need any assistance, simply reply to this email or contact our admissions team.\n\nJazakAllahu Khayran,\nIlm Essentials Academic Team',
  'Sign In to Student Portal'
),
(
  'email_enrollment_confirmation',
  'email',
  'Course / Program Enrollment Confirmation',
  'Sent when an existing student is enrolled into a new Pathway, Semester, or Course (existing password unchanged).',
  'On Existing Student Enrolled',
  'You Have Been Enrolled in {{program_name}} — Ilm Essentials',
  E'Assalamu Alaikum {{student_name}},\n\nYou have been enrolled in {{program_name}} ({{delivery_group}}).\n\nYour existing Ilm Essentials account ({{email}} · {{roll_number}}) already has access — please sign in using your existing password to view your lessons, schedule, and course materials.\n\nJazakAllahu Khayran,\nIlm Essentials Academic Team',
  'Open My Courses',
  '["student_name","roll_number","email","program_name","course_title","delivery_group","portal_url"]'::jsonb,
  true,
  'You Have Been Enrolled in {{program_name}} — Ilm Essentials',
  E'Assalamu Alaikum {{student_name}},\n\nYou have been enrolled in {{program_name}} ({{delivery_group}}).\n\nYour existing Ilm Essentials account ({{email}} · {{roll_number}}) already has access — please sign in using your existing password to view your lessons, schedule, and course materials.\n\nJazakAllahu Khayran,\nIlm Essentials Academic Team',
  'Open My Courses'
),
(
  'email_password_reset',
  'email',
  'Admin Password Reset',
  'Sent when an administrator resets a student''s password from the Students page.',
  'On Admin Password Reset',
  'Your Ilm Essentials Password Has Been Reset',
  E'Assalamu Alaikum {{student_name}},\n\nAn administrator has reset the password for your Ilm Essentials student account ({{email}}).\n\nNew Temporary Password: {{temporary_password}}\n\nPlease sign in using the link below and choose a new private password.\n\nJazakAllahu Khayran,\nIlm Essentials Support',
  'Sign In & Set Password',
  '["student_name","roll_number","email","temporary_password","portal_url"]'::jsonb,
  true,
  'Your Ilm Essentials Password Has Been Reset',
  E'Assalamu Alaikum {{student_name}},\n\nAn administrator has reset the password for your Ilm Essentials student account ({{email}}).\n\nNew Temporary Password: {{temporary_password}}\n\nPlease sign in using the link below and choose a new private password.\n\nJazakAllahu Khayran,\nIlm Essentials Support',
  'Sign In & Set Password'
),
(
  'email_fee_approved',
  'email',
  'Fee Payment Approved / Receipt',
  'Sent when an admin approves a student''s fee installment in Accounts.',
  'On Fee Payment Approved',
  'Fee Payment Confirmed — {{program_name}}',
  E'Assalamu Alaikum {{student_name}},\n\nWe have received and approved your fee payment of {{amount}} for {{program_name}}.\n\nRoll Number: {{roll_number}}\nStatus: Paid\n\nThank you for your prompt payment. May Allah bless your pursuit of knowledge.\n\nIlm Essentials Accounts',
  'View Student Portal',
  '["student_name","roll_number","email","program_name","amount","portal_url"]'::jsonb,
  true,
  'Fee Payment Confirmed — {{program_name}}',
  E'Assalamu Alaikum {{student_name}},\n\nWe have received and approved your fee payment of {{amount}} for {{program_name}}.\n\nRoll Number: {{roll_number}}\nStatus: Paid\n\nThank you for your prompt payment. May Allah bless your pursuit of knowledge.\n\nIlm Essentials Accounts',
  'View Student Portal'
),
(
  'email_admission_approved',
  'email',
  'Admission Application Approved',
  'Sent when a prospective student''s admission application is approved.',
  'On Admission Approved',
  'Admission Approved — Welcome to Ilm Essentials',
  E'Assalamu Alaikum {{student_name}},\n\nCongratulations! Your admission application for {{program_name}} at Ilm Essentials has been approved.\n\nOur team will share your portal login details and class orientation schedule shortly.\n\nJazakAllahu Khayran,\nIlm Essentials Admissions',
  'Visit Ilm Essentials',
  '["student_name","email","program_name","portal_url"]'::jsonb,
  true,
  'Admission Approved — Welcome to Ilm Essentials',
  E'Assalamu Alaikum {{student_name}},\n\nCongratulations! Your admission application for {{program_name}} at Ilm Essentials has been approved.\n\nOur team will share your portal login details and class orientation schedule shortly.\n\nJazakAllahu Khayran,\nIlm Essentials Admissions',
  'Visit Ilm Essentials'
),
-- Seed Default In-App Student Notification Templates
(
  'notif_lesson_published',
  'notification',
  'New Lesson / Recording Published',
  'In-app alert shown to enrolled students when a new lesson or recording is published.',
  'On Lesson Published',
  'New Lesson Available',
  'A new lesson "{{lesson_title}}" has been published in {{course_title}}.',
  'Watch Lesson',
  '["student_name","course_title","lesson_title"]'::jsonb,
  true,
  'New Lesson Available',
  'A new lesson "{{lesson_title}}" has been published in {{course_title}}.',
  'Watch Lesson'
),
(
  'notif_handout_uploaded',
  'notification',
  'New Assignment or Handout Uploaded',
  'In-app alert when new reading materials, slides, or assignments are added to a course.',
  'On Assignment / Handout Added',
  'New Course Material Added',
  'New material "{{item_title}}" is now available in {{course_title}}.',
  'View Material',
  '["student_name","course_title","item_title"]'::jsonb,
  true,
  'New Course Material Added',
  'New material "{{item_title}}" is now available in {{course_title}}.',
  'View Material'
),
(
  'notif_lecture_access',
  'notification',
  'Lecture Access Granted',
  'In-app alert when an admin grants temporary or lifetime access to a specific lesson.',
  'On Lecture Access Override Granted',
  'Lecture Access Granted',
  'You have been granted {{access_duration}} access to "{{lesson_title}}" in {{course_title}}.',
  'Open Lesson',
  '["student_name","course_title","lesson_title","access_duration"]'::jsonb,
  true,
  'Lecture Access Granted',
  'You have been granted {{access_duration}} access to "{{lesson_title}}" in {{course_title}}.',
  'Open Lesson'
),
(
  'notif_fee_status',
  'notification',
  'Fee Status Updated',
  'In-app alert when an installment status is updated in Accounts.',
  'On Fee Status Changed',
  'Fee Status Updated',
  'Your fee installment ({{amount}}) for {{program_name}} is now marked as {{fee_status}}.',
  'View Accounts',
  '["student_name","program_name","amount","fee_status"]'::jsonb,
  true,
  'Fee Status Updated',
  'Your fee installment ({{amount}}) for {{program_name}} is now marked as {{fee_status}}.',
  'View Accounts'
),
(
  'notif_schedule_update',
  'notification',
  'Class Schedule Announcement',
  'In-app alert when class timings or live session links are updated.',
  'On Schedule Updated',
  'Class Schedule Updated',
  'The live class schedule for {{course_title}} has been updated. Please check your Academic Schedule.',
  'View Schedule',
  '["student_name","course_title","session_time"]'::jsonb,
  true,
  'Class Schedule Updated',
  'The live class schedule for {{course_title}} has been updated. Please check your Academic Schedule.',
  'View Schedule'
)
ON CONFLICT (key) DO NOTHING;
