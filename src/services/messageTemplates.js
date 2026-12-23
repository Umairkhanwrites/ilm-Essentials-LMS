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

export async function resetMessageTemplateToDefault(template, adminName = 'Administrator') {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  if (!template?.key) throw new Error('Template key is required.');

  const payload = {
    subject: template.default_subject || '',
    body: template.default_body || '',
    cta_label: template.default_cta_label || '',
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
