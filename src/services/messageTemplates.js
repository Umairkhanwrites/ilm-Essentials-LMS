/**
 * Message Templates Service — Automated Emails & In-App Student Notifications
 * Backed by PostgreSQL table `public.message_templates`
 */

import { supabase, isSupabaseConfigured } from './supabase';
import { logAdminActivity } from './activityHistory';

export const SAMPLE_PREVIEW_DATA = {
  student_name: 'Ahmad Raza',
  roll_number: 'ILM-2026-0042',
  email: 'ahmad.raza@student.pk',
  temporary_password: 'ILM-84K2-P9',
  program_name: 'Ilm Foundations — Semester 1',
  course_title: 'Qurʾānic Arabic',
  lesson_title: 'Lesson 3: The Noun (Ism) & Grammatical States',
  item_title: 'Week 3 Reading Handout (PDF)',
  delivery_group: 'Online Group',
  portal_url: 'https://learn.ilmessentials.pk/login',
  amount: 'PKR 15,000',
  fee_status: 'Approved',
  access_duration: '7-Day',
  session_time: 'Saturday · 7:00 PM PKT',
};

export function renderTemplateString(str, values = {}) {
  if (!str) return '';
  return String(str).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    if (values[key] !== undefined && values[key] !== null) {
      return String(values[key]);
    }
    return `{{${key}}}`;
  });
}

export async function fetchMessageTemplates() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('message_templates')
    .select('*')
    .order('channel', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    console.error('fetchMessageTemplates error:', error);
    throw error;
  }
  return Array.isArray(data) ? data : [];
}

export async function saveMessageTemplate(template, adminName = 'Administrator') {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  if (!template?.key) throw new Error('Template key is required.');

  const payload = {
    subject: String(template.subject || '').trim(),
    body: String(template.body || ''),
    cta_label: String(template.cta_label || '').trim(),
    ...(template.channel === 'email'
      ? {
          header_title: String(template.header_title ?? 'ilm essentials').trim(),
          header_subtitle: String(template.header_subtitle ?? 'Student Learning Portal').trim(),
          footer_text: String(template.footer_text ?? 'Ilm Essentials LMS').trim(),
        }
      : {}),
    is_enabled: Boolean(template.is_enabled),
    updated_by: adminName,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('message_templates')
    .update(payload)
    .eq('key', template.key)
    .select('*')
    .single();

  if (error) throw error;

  await logAdminActivity({
    category: 'system',
    actionType: 'update',
    entityType: 'message_template',
    entityId: template.key,
    summary: `Updated ${template.channel === 'email' ? 'email' : 'notification'} template "${template.name}" (${
      payload.is_enabled ? 'Enabled' : 'Disabled'
    })`,
    isReversible: false,
  });

  return data;
}

/**
 * Instantly toggle a single email or notification template ON/OFF in public.message_templates
 */
export async function toggleMessageTemplateEnabled(template, nextEnabled, adminName = 'Administrator') {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  if (!template?.key) throw new Error('Template key is required.');

  const execute = async () => {
    const { data, error } = await supabase
      .from('message_templates')
      .update({
        is_enabled: Boolean(nextEnabled),
        updated_by: adminName,
        updated_at: new Date().toISOString(),
      })
      .eq('key', template.key)
      .select('*')
      .single();
    if (error) throw error;

    await logAdminActivity({
      category: 'system',
      actionType: 'update',
      entityType: 'message_template',
      entityId: template.key,
      summary: `${nextEnabled ? 'Enabled' : 'Paused'} automated ${template.channel === 'email' ? 'email' : 'notification'} "${template.name}"`,
      isReversible: false,
    });
    return data;
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      await supabase.auth.refreshSession().catch(() => {});
      return await execute();
    }
    throw err;
  }
}

/**
 * Master Switch: Turn ALL automated emails or ALL automated notifications ON or OFF at once
 */
export async function bulkToggleChannelTemplates(channel, nextEnabled, adminName = 'Administrator') {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  if (!['email', 'notification'].includes(channel)) throw new Error('Invalid channel.');

  const execute = async () => {
    const { data, error } = await supabase
      .from('message_templates')
      .update({
        is_enabled: Boolean(nextEnabled),
        updated_by: adminName,
        updated_at: new Date().toISOString(),
      })
      .eq('channel', channel)
      .select('*');
    if (error) throw error;

    await logAdminActivity({
      category: 'system',
      actionType: 'update',
      entityType: 'message_template_channel',
      entityId: channel,
      summary: `${nextEnabled ? 'Enabled' : 'Paused'} ALL automated ${channel === 'email' ? 'emails' : 'student notifications'}`,
      isReversible: false,
    });
    return Array.isArray(data) ? data : [];
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      await supabase.auth.refreshSession().catch(() => {});
      return await execute();
    }
    throw err;
  }
}

export async function resetMessageTemplateToDefault(template, adminName = 'Administrator') {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  if (!template?.key) throw new Error('Template key is required.');

  const payload = {
    subject: template.default_subject || '',
    body: template.default_body || '',
    cta_label: template.default_cta_label || '',
    ...(template.channel === 'email'
      ? {
          header_title: template.default_header_title || 'ilm essentials',
          header_subtitle: template.default_header_subtitle || 'Student Learning Portal',
          footer_text: template.default_footer_text || 'Ilm Essentials LMS',
        }
      : {}),
    updated_by: adminName,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('message_templates')
    .update(payload)
    .eq('key', template.key)
    .select('*')
    .single();

  if (error) throw error;

  await logAdminActivity({
    category: 'system',
    actionType: 'update',
    entityType: 'message_template',
    entityId: template.key,
    summary: `Reset ${template.channel === 'email' ? 'email' : 'notification'} template "${template.name}" to default wording`,
    isReversible: false,
  });

  return data;
}

/**
 * Send an automated or test branded email via the send-lms-email Edge Function
 * (backed by Gmail / Google Workspace SMTP + live public.message_templates)
 */
export async function sendLmsEmail({
  to,
  templateKey,
  variables = {},
  overrideSubject,
  overrideBody,
  overrideCtaLabel,
  overrideHeaderTitle,
  overrideHeaderSubtitle,
  overrideFooterText,
  isTest = false,
}) {
  if (!isSupabaseConfigured) {
    return { success: false, error: 'Supabase is not configured.' };
  }

  const getFreshToken = async (forceRefresh = false) => {
    if (forceRefresh) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      return refreshed?.session?.access_token || null;
    }
    const { data: current } = await supabase.auth.getSession();
    const sess = current?.session;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!sess?.access_token || (sess.expires_at && sess.expires_at - nowSec < 60)) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      return refreshed?.session?.access_token || sess?.access_token || null;
    }
    return sess.access_token;
  };

  const invokeOnce = async (accessToken) => {
    const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
    const { data, error } = await supabase.functions.invoke('send-lms-email', {
      body: {
        to,
        templateKey,
        variables,
        overrideSubject,
        overrideBody,
        overrideCtaLabel,
        overrideHeaderTitle,
        overrideHeaderSubtitle,
        overrideFooterText,
        isTest,
      },
      headers,
    });
    if (error) {
      let msg = error.message || 'Failed to send email.';
      let status = error.context?.status || null;
      try {
        const ctx = await error.context?.json?.();
        if (ctx?.error) msg = ctx.error;
      } catch (_) {}
      const err = new Error(msg);
      err.status = status;
      throw err;
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    return data;
  };

  try {
    const token = await getFreshToken(false);
    const data = await invokeOnce(token);
    return { success: true, ...data };
  } catch (firstErr) {
    const isAuthErr =
      firstErr?.status === 401 ||
      /unauthorized|jwt|token|session/i.test(String(firstErr?.message || ''));
    if (isAuthErr) {
      try {
        const refreshed = await getFreshToken(true);
        if (refreshed) {
          const data = await invokeOnce(refreshed);
          return { success: true, ...data };
        }
      } catch (retryErr) {
        return { success: false, error: retryErr?.message || 'Session expired. Please sign in again.' };
      }
    }
    return { success: false, error: firstErr?.message || 'Failed to send email.' };
  }
}

/**
 * Fetch recent email delivery logs from public.email_logs (Admin only)
 */
export async function fetchEmailLogs(limit = 150) {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('email_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    console.error('fetchEmailLogs error:', error);
    throw error;
  }
  return Array.isArray(data) ? data : [];
}

/**
 * Send an in-app portal notification using a live editable template from public.message_templates.
 * Respects `is_enabled` (if paused by admin, skips cleanly without inserting).
 */
export async function sendTemplatedNotification({
  studentIds = [],
  courseId = null,
  templateKey = null,
  type = 'announcement',
  variables = {},
  fallbackTitle = '',
  fallbackMessage = '',
  link = null,
}) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const uniqueIds = Array.from(new Set((studentIds || []).filter((id) => UUID_RE.test(String(id || '')))));
  if (uniqueIds.length === 0) return { success: true, count: 0 };

  try {
    let title = fallbackTitle;
    let message = fallbackMessage;

    if (templateKey) {
      const { data: tpl } = await supabase
        .from('message_templates')
        .select('subject, body, default_subject, default_body, is_enabled')
        .eq('key', templateKey)
        .maybeSingle();

      if (tpl) {
        if (tpl.is_enabled === false) {
          return { success: true, skipped: true, count: 0 };
        }
        const rawSubj = tpl.subject || tpl.default_subject || fallbackTitle;
        const rawBody = tpl.body || tpl.default_body || fallbackMessage;
        if (rawSubj) title = renderTemplateString(rawSubj, variables);
        if (rawBody) message = renderTemplateString(rawBody, variables);
      }
    }

    if (!message) return { success: false, error: 'Notification message is required' };

    const rows = uniqueIds.map((sid) => ({
      student_id: sid,
      course_id: courseId || null,
      type,
      title: title || null,
      message,
      link: link || null,
      is_read: false,
    }));

    const { error } = await supabase.from('notifications').insert(rows);
    if (error) throw error;
    return { success: true, count: rows.length };
  } catch (err) {
    console.warn('sendTemplatedNotification notice:', err?.message || err);
    return { success: false, error: err?.message || 'Failed to send notification' };
  }
}
