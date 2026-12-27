-- 1. Remove duplicate read policy on public.message_templates
DROP POLICY IF EXISTS "Admins can read message_templates" ON public.message_templates;

-- 2. Create public.email_logs for full delivery auditing in Admin -> Communications
CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_email VARCHAR(255) NOT NULL,
  template_key VARCHAR(100),
  subject TEXT NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('sent', 'failed', 'skipped')),
  error_message TEXT,
  sent_by VARCHAR(150),
  is_test BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_email_logs_created_at
  ON public.email_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_logs_recipient
  ON public.email_logs (recipient_email);

ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read email_logs" ON public.email_logs;
CREATE POLICY "Admins can read email_logs"
  ON public.email_logs
  FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage email_logs" ON public.email_logs;
CREATE POLICY "Admins can manage email_logs"
  ON public.email_logs
  FOR ALL
  USING (public.is_admin());

-- 3. Seed 2 additional high-value in-app notification templates
INSERT INTO public.message_templates (
  key, channel, name, description, trigger_event,
  subject, body, cta_label, variables, is_enabled,
  default_subject, default_body, default_cta_label
) VALUES
(
  'notif_exam_published',
  'notification',
  'New Quiz or Exam Published',
  'Sent to enrolled students when a new quiz, midterm, or final exam is published in their course.',
  'On Quiz / Exam Published',
  'New Assessment: {{item_title}}',
  'A new assessment "{{item_title}}" is now available in {{course_title}}. Open the course to review instructions and attempt it.',
  'Open Course',
  '["course_title","item_title"]'::jsonb,
  true,
  'New Assessment: {{item_title}}',
  'A new assessment "{{item_title}}" is now available in {{course_title}}. Open the course to review instructions and attempt it.',
  'Open Course'
),
(
  'notif_attendance_review',
  'notification',
  'Attendance Review Request Resolved',
  'Sent to a student when an administrator approves or declines their attendance review request.',
  'On Attendance Review Resolved',
  'Attendance Review {{fee_status}}: {{course_title}}',
  'Your attendance review request for "{{lesson_title}}" in {{course_title}} has been {{fee_status}} by administration.',
  'View Attendance',
  '["course_title","lesson_title","fee_status"]'::jsonb,
  true,
  'Attendance Review {{fee_status}}: {{course_title}}',
  'Your attendance review request for "{{lesson_title}}" in {{course_title}} has been {{fee_status}} by administration.',
  'View Attendance'
)
ON CONFLICT (key) DO NOTHING;
