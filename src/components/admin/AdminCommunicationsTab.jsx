import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Mail,
  Bell,
  Save,
  RotateCcw,
  Check,
  Loader2,
  AlertCircle,
  Sparkles,
  Eye,
  Info,
  CheckCircle2,
  Send,
  Megaphone,
  History,
  RefreshCw,
  Search,
  Users,
  SlidersHorizontal,
} from 'lucide-react';
import {
  fetchMessageTemplates,
  saveMessageTemplate,
  resetMessageTemplateToDefault,
  toggleMessageTemplateEnabled,
  bulkToggleChannelTemplates,
  renderTemplateString,
  sendLmsEmail,
  fetchEmailLogs,
  sendTemplatedNotification,
  SAMPLE_PREVIEW_DATA,
} from '../../services/messageTemplates';

export default function AdminCommunicationsTab({
  adminName = 'Administrator',
  students = [],
  courses = [],
  pathways = [],
  onShowToast,
}) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [activeChannel, setActiveChannel] = useState('controls'); // 'controls' | 'email' | 'notification' | 'broadcast' | 'logs'
  const [selectedKey, setSelectedKey] = useState('');
  const [togglingKey, setTogglingKey] = useState('');
  const [bulkTogglingChannel, setBulkTogglingChannel] = useState('');

  // Broadcast Composer state
  const [bcAudienceType, setBcAudienceType] = useState('all'); // 'all' | 'pathway' | 'course'
  const [bcPathwayId, setBcPathwayId] = useState('');
  const [bcCourseId, setBcCourseId] = useState('');
  const [bcSendPortal, setBcSendPortal] = useState(true);
  const [bcSendEmail, setBcSendEmail] = useState(false);
  const [bcSubject, setBcSubject] = useState('');
  const [bcBody, setBcBody] = useState('');
  const [bcSending, setBcSending] = useState(false);
  const [bcProgress, setBcProgress] = useState(null); // { sent, total, failed }

  // Email Delivery Logs state
  const [emailLogs, setEmailLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsSearch, setLogsSearch] = useState('');

  // Draft state for currently selected template
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftCta, setDraftCta] = useState('');
  const [draftHeaderTitle, setDraftHeaderTitle] = useState('ilm essentials');
  const [draftHeaderSubtitle, setDraftHeaderSubtitle] = useState('Student Learning Portal');
  const [draftFooterText, setDraftFooterText] = useState('Ilm Essentials LMS');
  const [draftEnabled, setDraftEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('admin@ilmessentials.pk');
  const [sendingTest, setSendingTest] = useState(false);

  const bodyRef = useRef(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const rows = await fetchMessageTemplates();
      setTemplates(rows);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to load communication templates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const loadEmailLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const rows = await fetchEmailLogs(150);
      setEmailLogs(rows);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to load email delivery logs.');
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeChannel === 'logs') {
      loadEmailLogs();
    }
  }, [activeChannel, loadEmailLogs]);

  // Compute broadcast target students
  const broadcastTargets = useMemo(() => {
    const activeStudents = (students || []).filter(
      (s) => s && (s.status || 'Active').toLowerCase() !== 'suspended'
    );
    if (bcAudienceType === 'all') return activeStudents;
    if (bcAudienceType === 'course' && bcCourseId) {
      const crs = (courses || []).find((c) => c.id === bcCourseId);
      const enrolledSet = new Set(crs?.enrolledStudentIds || []);
      return activeStudents.filter((s) => enrolledSet.has(s.id));
    }
    if (bcAudienceType === 'pathway' && bcPathwayId) {
      const pathwayCourseIds = new Set(
        (courses || [])
          .filter((c) => (c.category || c.pathway_id) === bcPathwayId)
          .map((c) => c.id)
      );
      const enrolledSet = new Set();
      (courses || []).forEach((c) => {
        if (pathwayCourseIds.has(c.id)) {
          (c.enrolledStudentIds || []).forEach((sid) => enrolledSet.add(sid));
        }
      });
      return activeStudents.filter((s) => enrolledSet.has(s.id));
    }
    return [];
  }, [students, courses, bcAudienceType, bcPathwayId, bcCourseId]);

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (bcSending) return;
    setErrorMsg('');

    if (!bcSubject.trim() || !bcBody.trim()) {
      setErrorMsg('Please enter both an announcement title/subject and message.');
      return;
    }
    if (!bcSendPortal && !bcSendEmail) {
      setErrorMsg('Select at least one delivery channel (Portal Notification or Email).');
      return;
    }
    if (broadcastTargets.length === 0) {
      setErrorMsg('No active students match the selected audience.');
      return;
    }
    if (
      bcSendEmail &&
      !window.confirm(
        `Send this broadcast email to ${broadcastTargets.length} student(s)?`
      )
    ) {
      return;
    }

    setBcSending(true);
    setBcProgress({ sent: 0, total: broadcastTargets.length, failed: 0 });
    try {
      let portalSent = 0;
      if (bcSendPortal) {
        const res = await sendTemplatedNotification({
          studentIds: broadcastTargets.map((s) => s.id),
          courseId: bcAudienceType === 'course' ? bcCourseId : null,
          type: 'announcement',
          fallbackTitle: bcSubject.trim(),
          fallbackMessage: bcBody.trim(),
          link: bcAudienceType === 'course' && bcCourseId ? `/course/${bcCourseId}` : '/dashboard',
        });
        if (res.success) portalSent = res.count || 0;
      }

      let emailSent = 0;
      let emailFailed = 0;
      if (bcSendEmail) {
        const emailTargets = broadcastTargets.filter((s) => s.email && s.email.includes('@'));
        setBcProgress({ sent: 0, total: emailTargets.length, failed: 0 });
        // Safe paced sending (batches of 2 with 400ms pause to respect Google Workspace SMTP limits)
        for (let i = 0; i < emailTargets.length; i += 2) {
          const batch = emailTargets.slice(i, i + 2);
          await Promise.all(
            batch.map(async (std) => {
              const res = await sendLmsEmail({
                to: std.email,
                overrideSubject: bcSubject.trim(),
                overrideBody: bcBody.trim(),
                overrideCtaLabel: 'Open Student Portal',
                variables: {
                  student_name: std.name || 'Student',
                  portal_url: 'https://learn.ilmessentials.pk/dashboard',
                },
              });
              if (res.success) emailSent += 1;
              else emailFailed += 1;
            })
          );
          setBcProgress({ sent: emailSent, total: emailTargets.length, failed: emailFailed });
          if (i + 2 < emailTargets.length) {
            await new Promise((r) => setTimeout(r, 400));
          }
        }
      }

      const parts = [];
      if (bcSendPortal) parts.push(`${portalSent} portal notification(s)`);
      if (bcSendEmail) parts.push(`${emailSent} email(s) sent${emailFailed > 0 ? ` (${emailFailed} failed)` : ''}`);
      onShowToast?.({
        title: 'Broadcast Sent',
        message: `Delivered ${parts.join(' & ')}.`,
      });
      setBcSubject('');
      setBcBody('');
    } catch (err) {
      setErrorMsg(err?.message || 'Broadcast failed.');
    } finally {
      setBcSending(false);
    }
  };

  const filteredEmailLogs = useMemo(() => {
    const q = logsSearch.trim().toLowerCase();
    if (!q) return emailLogs;
    return emailLogs.filter(
      (log) =>
        (log.recipient_email || '').toLowerCase().includes(q) ||
        (log.subject || '').toLowerCase().includes(q) ||
        (log.template_key || '').toLowerCase().includes(q) ||
        (log.status || '').toLowerCase().includes(q)
    );
  }, [emailLogs, logsSearch]);

  const channelTemplates = useMemo(
    () => templates.filter((t) => t.channel === activeChannel),
    [templates, activeChannel]
  );

  // Auto-select first template in active channel when channel changes or data loads
  useEffect(() => {
    if (channelTemplates.length === 0) {
      setSelectedKey('');
      return;
    }
    if (!channelTemplates.some((t) => t.key === selectedKey)) {
      setSelectedKey(channelTemplates[0].key);
    }
  }, [channelTemplates, selectedKey]);

  const activeTemplate = useMemo(
    () => channelTemplates.find((t) => t.key === selectedKey) || null,
    [channelTemplates, selectedKey]
  );

  // Hydrate editor drafts when activeTemplate changes
  useEffect(() => {
    if (!activeTemplate) return;
    setDraftSubject(activeTemplate.subject || '');
    setDraftBody(activeTemplate.body || '');
    setDraftCta(activeTemplate.cta_label || '');
    setDraftHeaderTitle(activeTemplate.header_title ?? 'ilm essentials');
    setDraftHeaderSubtitle(activeTemplate.header_subtitle ?? 'Student Learning Portal');
    setDraftFooterText(activeTemplate.footer_text ?? 'Ilm Essentials LMS');
    setDraftEnabled(Boolean(activeTemplate.is_enabled));
  }, [activeTemplate]);

  const isDirty = useMemo(() => {
    if (!activeTemplate) return false;
    return (
      draftSubject !== (activeTemplate.subject || '') ||
      draftBody !== (activeTemplate.body || '') ||
      draftCta !== (activeTemplate.cta_label || '') ||
      (activeTemplate.channel === 'email' &&
        (draftHeaderTitle !== (activeTemplate.header_title ?? 'ilm essentials') ||
          draftHeaderSubtitle !== (activeTemplate.header_subtitle ?? 'Student Learning Portal') ||
          draftFooterText !== (activeTemplate.footer_text ?? 'Ilm Essentials LMS'))) ||
      draftEnabled !== Boolean(activeTemplate.is_enabled)
    );
  }, [activeTemplate, draftSubject, draftBody, draftCta, draftHeaderTitle, draftHeaderSubtitle, draftFooterText, draftEnabled]);

  const insertVariable = (varName) => {
    const token = `{{${varName}}}`;
    const el = bodyRef.current;
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = draftBody.slice(0, start) + token + draftBody.slice(end);
      setDraftBody(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
    } else {
      setDraftBody((prev) => (prev ? `${prev} ${token}` : token));
    }
  };

  const handleSave = async () => {
    if (!activeTemplate) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const updated = await saveMessageTemplate(
        {
          ...activeTemplate,
          subject: draftSubject,
          body: draftBody,
          cta_label: draftCta,
          header_title: draftHeaderTitle,
          header_subtitle: draftHeaderSubtitle,
          footer_text: draftFooterText,
          is_enabled: draftEnabled,
        },
        adminName
      );
      setTemplates((prev) => prev.map((t) => (t.key === updated.key ? updated : t)));
      onShowToast?.({ type: 'success', message: `Saved "${activeTemplate.name}" template.` });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save template.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    if (!activeTemplate) return;
    const confirmed = window.confirm(
      `Restore "${activeTemplate.name}" back to its default subject and message wording?`
    );
    if (!confirmed) return;
    setResetting(true);
    setErrorMsg('');
    try {
      const updated = await resetMessageTemplateToDefault(activeTemplate, adminName);
      setTemplates((prev) => prev.map((t) => (t.key === updated.key ? updated : t)));
      onShowToast?.({ type: 'success', message: `Restored "${activeTemplate.name}" to default.` });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to reset template.');
    } finally {
      setResetting(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!activeTemplate || activeChannel !== 'email') return;
    const recipient = String(testEmailTo || '').trim();
    if (!recipient || !recipient.includes('@')) {
      setErrorMsg('Enter a valid email address to receive the test email.');
      return;
    }
    setSendingTest(true);
    setErrorMsg('');
    try {
      const res = await sendLmsEmail({
        to: recipient,
        templateKey: activeTemplate.key,
        variables: SAMPLE_PREVIEW_DATA,
        overrideSubject: draftSubject,
        overrideBody: draftBody,
        overrideCtaLabel: draftCta,
        overrideHeaderTitle: draftHeaderTitle,
        overrideHeaderSubtitle: draftHeaderSubtitle,
        overrideFooterText: draftFooterText,
        isTest: true,
      });
      if (!res.success) {
        throw new Error(res.error || 'Failed to send test email.');
      }
      onShowToast?.({
        type: 'success',
        message: `Test email sent to ${recipient}. Check your inbox!`,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to send test email.');
    } finally {
      setSendingTest(false);
    }
  };

  const emailTemplatesList = useMemo(
    () => templates.filter((t) => t.channel === 'email'),
    [templates]
  );
  const notifTemplatesList = useMemo(
    () => templates.filter((t) => t.channel === 'notification'),
    [templates]
  );
  const enabledEmailCount = emailTemplatesList.filter((t) => t.is_enabled).length;
  const enabledNotifCount = notifTemplatesList.filter((t) => t.is_enabled).length;

  const handleInstantToggleTemplate = async (tpl) => {
    if (!tpl?.key || togglingKey) return;
    const nextEnabled = !Boolean(tpl.is_enabled);
    setTogglingKey(tpl.key);
    setErrorMsg('');
    try {
      const updated = await toggleMessageTemplateEnabled(tpl, nextEnabled, adminName);
      setTemplates((prev) => prev.map((t) => (t.key === updated.key ? updated : t)));
      onShowToast?.({
        title: nextEnabled ? 'Automation Enabled' : 'Automation Paused',
        message: `"${tpl.name}" is now ${nextEnabled ? 'ON' : 'OFF'}.`,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to update toggle.');
    } finally {
      setTogglingKey('');
    }
  };

  const handleBulkToggleChannel = async (channel, nextEnabled) => {
    if (bulkTogglingChannel) return;
    setBulkTogglingChannel(channel);
    setErrorMsg('');
    try {
      const updatedRows = await bulkToggleChannelTemplates(channel, nextEnabled, adminName);
      const updatedByKey = new Map(updatedRows.map((r) => [r.key, r]));
      setTemplates((prev) => prev.map((t) => updatedByKey.get(t.key) || t));
      onShowToast?.({
        title: nextEnabled ? 'All Automations Enabled' : 'All Automations Paused',
        message: `All automated ${channel === 'email' ? 'emails' : 'student notifications'} are now ${nextEnabled ? 'ON' : 'OFF'}.`,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to update master switch.');
    } finally {
      setBulkTogglingChannel('');
    }
  };

  const emailCount = emailTemplatesList.length;
  const notifCount = notifTemplatesList.length;

  const renderedSubject = renderTemplateString(draftSubject, SAMPLE_PREVIEW_DATA);
  const renderedBody = renderTemplateString(draftBody, SAMPLE_PREVIEW_DATA);
  const renderedCta = renderTemplateString(draftCta, SAMPLE_PREVIEW_DATA);

  return (
    <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-sand-200/80">
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
            <Mail size={18} />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
              Communications &amp; Templates
            </h2>
            <p className="text-xs text-ink-500 mt-0.5">
              Customize automated student emails and in-app notification templates from one place.
            </p>
          </div>
        </div>

        {/* Channel Switcher Pills */}
        <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-sand-100 border border-sand-200 shrink-0 self-start lg:self-auto gap-0.5">
          <button
            type="button"
            onClick={() => setActiveChannel('controls')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeChannel === 'controls'
                ? 'bg-primary-900 text-white shadow-xs'
                : 'text-ink-600 hover:text-ink-950'
            }`}
          >
            <SlidersHorizontal size={13} />
            <span>ON / OFF Controls</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveChannel('email')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeChannel === 'email'
                ? 'bg-primary-900 text-white shadow-xs'
                : 'text-ink-600 hover:text-ink-950'
            }`}
          >
            <Mail size={13} />
            <span>Automated Emails</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                activeChannel === 'email' ? 'bg-white/20 text-white' : 'bg-sand-200 text-ink-700'
              }`}
            >
              {emailCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveChannel('notification')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeChannel === 'notification'
                ? 'bg-primary-900 text-white shadow-xs'
                : 'text-ink-600 hover:text-ink-950'
            }`}
          >
            <Bell size={13} />
            <span>Student Notifications</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                activeChannel === 'notification' ? 'bg-white/20 text-white' : 'bg-sand-200 text-ink-700'
              }`}
            >
              {notifCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveChannel('broadcast')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeChannel === 'broadcast'
                ? 'bg-primary-900 text-white shadow-xs'
                : 'text-ink-600 hover:text-ink-950'
            }`}
          >
            <Megaphone size={13} />
            <span>Broadcast</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveChannel('logs')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeChannel === 'logs'
                ? 'bg-primary-900 text-white shadow-xs'
                : 'text-ink-600 hover:text-ink-950'
            }`}
          >
            <History size={13} />
            <span>Sent Log</span>
          </button>
        </div>
      </div>

      {/* Live SMTP Status Banner (only on Email sub-tab) */}
      {activeChannel === 'email' && (
        <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-emerald-950">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 size={15} className="text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Automated Email Delivery Connected</span>{' '}
              <span className="text-emerald-900/90">
                via <strong>Ilm Essentials</strong> (<code>admin@ilmessentials.pk</code>). Live emails use the exact templates below.
              </span>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* DEDICATED ON / OFF AUTOMATION CONTROLS */}
      {activeChannel === 'controls' && (
        loading ? (
          <div className="py-16 text-center text-xs text-ink-500">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-primary-700" />
            Loading automation controls...
          </div>
        ) : (
          <div className="space-y-6">
            {/* Master Controls Strip */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Automated Emails Master Card */}
              <div className="p-4 rounded-2xl border border-sand-200 bg-sand-50/70 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
                    <Mail size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-ink-900">Automated Emails</h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          enabledEmailCount > 0
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-sand-200 text-ink-600 border-sand-300'
                        }`}
                      >
                        {enabledEmailCount} / {emailCount} ON
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-500 mt-0.5">
                      Sent from <code>admin@ilmessentials.pk</code>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={bulkTogglingChannel === 'email' || enabledEmailCount === emailCount}
                    onClick={() => handleBulkToggleChannel('email', true)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer disabled:opacity-40"
                  >
                    All ON
                  </button>
                  <button
                    type="button"
                    disabled={bulkTogglingChannel === 'email' || enabledEmailCount === 0}
                    onClick={() => handleBulkToggleChannel('email', false)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white hover:bg-sand-100 text-ink-700 border border-sand-300 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    All OFF
                  </button>
                </div>
              </div>

              {/* Student Portal Notifications Master Card */}
              <div className="p-4 rounded-2xl border border-sand-200 bg-sand-50/70 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
                    <Bell size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-ink-900">Student Notifications</h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          enabledNotifCount > 0
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-sand-200 text-ink-600 border-sand-300'
                        }`}
                      >
                        {enabledNotifCount} / {notifCount} ON
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-500 mt-0.5">
                      In-app alerts on Student Portal bell icon
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={bulkTogglingChannel === 'notification' || enabledNotifCount === notifCount}
                    onClick={() => handleBulkToggleChannel('notification', true)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer disabled:opacity-40"
                  >
                    All ON
                  </button>
                  <button
                    type="button"
                    disabled={bulkTogglingChannel === 'notification' || enabledNotifCount === 0}
                    onClick={() => handleBulkToggleChannel('notification', false)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white hover:bg-sand-100 text-ink-700 border border-sand-300 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    All OFF
                  </button>
                </div>
              </div>
            </div>

            {/* Individual Email Triggers */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-500 flex items-center gap-1.5">
                <Mail size={13} className="text-primary-800" />
                Automated Email Controls
              </h4>
              <div className="divide-y divide-sand-200 rounded-2xl border border-sand-200 overflow-hidden bg-white">
                {emailTemplatesList.map((tpl) => {
                  const isOn = Boolean(tpl.is_enabled);
                  const isBusy = togglingKey === tpl.key || bulkTogglingChannel === 'email';
                  return (
                    <div
                      key={tpl.key}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-sand-50/50 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs sm:text-sm font-bold text-ink-900">{tpl.name}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sand-100 text-ink-600 border border-sand-200">
                            {tpl.trigger_event || 'Automated Trigger'}
                          </span>
                        </div>
                        {tpl.description && (
                          <p className="text-xs text-ink-500 leading-relaxed">{tpl.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveChannel('email');
                            setSelectedKey(tpl.key);
                          }}
                          className="text-[11px] font-semibold text-primary-800 hover:text-primary-950 hover:underline cursor-pointer"
                        >
                          Edit Template
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOn}
                          disabled={isBusy}
                          onClick={() => handleInstantToggleTemplate(tpl)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                            isOn ? 'bg-primary-900' : 'bg-sand-300'
                          }`}
                          title={isOn ? 'Click to pause this automated email' : 'Click to enable this automated email'}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                              isOn ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Individual Notification Triggers */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-500 flex items-center gap-1.5">
                <Bell size={13} className="text-primary-800" />
                Student Portal Notification Controls
              </h4>
              <div className="divide-y divide-sand-200 rounded-2xl border border-sand-200 overflow-hidden bg-white">
                {notifTemplatesList.map((tpl) => {
                  const isOn = Boolean(tpl.is_enabled);
                  const isBusy = togglingKey === tpl.key || bulkTogglingChannel === 'notification';
                  return (
                    <div
                      key={tpl.key}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-sand-50/50 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs sm:text-sm font-bold text-ink-900">{tpl.name}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sand-100 text-ink-600 border border-sand-200">
                            {tpl.trigger_event || 'Automated Trigger'}
                          </span>
                        </div>
                        {tpl.description && (
                          <p className="text-xs text-ink-500 leading-relaxed">{tpl.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveChannel('notification');
                            setSelectedKey(tpl.key);
                          }}
                          className="text-[11px] font-semibold text-primary-800 hover:text-primary-950 hover:underline cursor-pointer"
                        >
                          Edit Template
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOn}
                          disabled={isBusy}
                          onClick={() => handleInstantToggleTemplate(tpl)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                            isOn ? 'bg-primary-900' : 'bg-sand-300'
                          }`}
                          title={isOn ? 'Click to pause this notification' : 'Click to enable this notification'}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                              isOn ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )
      )}

      {/* BROADCAST ANNOUNCEMENT COMPOSER */}
      {activeChannel === 'broadcast' && (
        <form onSubmit={handleSendBroadcast} className="max-w-3xl space-y-5">
          <div className="p-4 rounded-xl bg-sand-50 border border-sand-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-700 flex items-center gap-1.5">
                <Users size={13} className="text-primary-800" />
                Target Audience
              </span>
              <span className="text-xs font-bold text-primary-900 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                {broadcastTargets.length} Active {broadcastTargets.length === 1 ? 'Student' : 'Students'} Selected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'all', label: 'All Active Students' },
                { id: 'pathway', label: 'Specific Academic Pathway' },
                { id: 'course', label: 'Specific Course' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBcAudienceType(opt.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    bcAudienceType === opt.id
                      ? 'bg-primary-900 text-white border-primary-900 shadow-2xs'
                      : 'bg-white text-ink-700 border-sand-200 hover:bg-sand-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {bcAudienceType === 'pathway' && (
              <select
                value={bcPathwayId}
                onChange={(e) => setBcPathwayId(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl border border-sand-300 bg-white text-xs font-medium text-ink-900"
              >
                <option value="">-- Select Academic Pathway --</option>
                {(pathways || []).map((p) => (
                  <option key={p.id || p.slug} value={p.slug || p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            {bcAudienceType === 'course' && (
              <select
                value={bcCourseId}
                onChange={(e) => setBcCourseId(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl border border-sand-300 bg-white text-xs font-medium text-ink-900"
              >
                <option value="">-- Select Course --</option>
                {(courses || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.enrolledCount || 0} enrolled)
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl bg-white border border-sand-200">
            <span className="text-xs font-bold text-ink-700">Delivery Channels:</span>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-800 cursor-pointer">
              <input
                type="checkbox"
                checked={bcSendPortal}
                onChange={(e) => setBcSendPortal(e.target.checked)}
                className="rounded accent-primary-900 cursor-pointer"
              />
              <Bell size={13} className="text-primary-800" />
              <span>In-App Portal Notification</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-800 cursor-pointer">
              <input
                type="checkbox"
                checked={bcSendEmail}
                onChange={(e) => setBcSendEmail(e.target.checked)}
                className="rounded accent-primary-900 cursor-pointer"
              />
              <Mail size={13} className="text-primary-800" />
              <span>Branded Email (admin@ilmessentials.pk)</span>
            </label>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-ink-700 mb-1">
                Announcement Title / Email Subject *
              </label>
              <input
                type="text"
                required
                value={bcSubject}
                onChange={(e) => setBcSubject(e.target.value)}
                placeholder="Important Academic Announcement"
                className="w-full px-3.5 py-2.5 rounded-xl border border-sand-300 text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-700 mb-1">
                Message Body *
              </label>
              <textarea
                rows={6}
                required
                value={bcBody}
                onChange={(e) => setBcBody(e.target.value)}
                placeholder="Write your message to students here..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-sand-300 text-xs text-ink-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-500/20 resize-y"
              />
            </div>
          </div>

          {bcSending && bcProgress && bcSendEmail && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-semibold">
                <Loader2 size={14} className="animate-spin text-emerald-700" />
                Sending emails safely ({bcProgress.sent} / {bcProgress.total})...
              </span>
              {bcProgress.failed > 0 && (
                <span className="text-rose-700 font-bold">{bcProgress.failed} failed</span>
              )}
            </div>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={bcSending || broadcastTargets.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {bcSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              <span>{bcSending ? 'Sending Broadcast...' : `Send to ${broadcastTargets.length} Student(s)`}</span>
            </button>
          </div>
        </form>
      )}

      {/* EMAIL DELIVERY LOG TABLE */}
      {activeChannel === 'logs' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-400" />
              <input
                type="text"
                value={logsSearch}
                onChange={(e) => setLogsSearch(e.target.value)}
                placeholder="Search recipient, subject, template, or status..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>
            <button
              type="button"
              onClick={loadEmailLogs}
              disabled={logsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sand-200 bg-white hover:bg-sand-50 text-xs font-semibold text-ink-700 cursor-pointer self-start sm:self-auto"
            >
              <RefreshCw size={13} className={logsLoading ? 'animate-spin' : ''} />
              <span>Refresh Log</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-sand-200">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead className="bg-sand-50 border-b border-sand-200 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Subject &amp; Template</th>
                  <th className="py-3 px-4">Sent By</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {logsLoading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-ink-500">
                      <Loader2 size={18} className="animate-spin mx-auto mb-1.5 text-primary-700" />
                      Loading email delivery log...
                    </td>
                  </tr>
                ) : filteredEmailLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-ink-500">
                      No email deliveries logged yet.
                    </td>
                  </tr>
                ) : (
                  filteredEmailLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-sand-50/70">
                      <td className="py-3 px-4 whitespace-nowrap text-ink-500 font-mono text-[11px]">
                        {log.created_at
                          ? new Date(log.created_at).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-ink-900">
                        {log.recipient_email}
                        {log.is_test && (
                          <span className="ml-1.5 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            Test
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-sm">
                        <div className="font-semibold text-ink-900 truncate">{log.subject}</div>
                        <div className="text-[10px] text-ink-400 font-mono">{log.template_key || 'custom'}</div>
                        {log.error_message && (
                          <div className="text-[10px] text-rose-700 mt-0.5">{log.error_message}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-ink-600">{log.sent_by || 'System'}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {log.status === 'sent' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            Sent
                          </span>
                        ) : log.status === 'skipped' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            Skipped (Paused)
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                            Failed
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(activeChannel === 'email' || activeChannel === 'notification') && (loading ? (
        <div className="py-16 text-center text-xs text-ink-500">
          <Loader2 size={20} className="animate-spin mx-auto mb-2 text-primary-700" />
          Loading communication templates...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Template Selector List */}
          <div className="lg:col-span-4 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-400 px-1">
              {activeChannel === 'email' ? 'Email Triggers' : 'Notification Triggers'}
            </div>
            <div className="space-y-1.5">
              {channelTemplates.map((tpl) => {
                const isSelected = tpl.key === selectedKey;
                return (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => setSelectedKey(tpl.key)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary-50/70 border-primary-400 shadow-2xs ring-1 ring-primary-300/60'
                        : 'bg-white border-sand-200 hover:bg-sand-50/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={`text-xs font-bold leading-snug ${isSelected ? 'text-primary-950' : 'text-ink-900'}`}>
                        {tpl.name}
                      </span>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                          tpl.is_enabled
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-sand-200 text-ink-500'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            tpl.is_enabled ? 'bg-emerald-600' : 'bg-ink-400'
                          }`}
                        />
                        {tpl.is_enabled ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-500 mt-1">{tpl.trigger_event}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Editor + Live Preview */}
          {activeTemplate && (
            <div className="lg:col-span-8 space-y-5">
              {/* Editor Card */}
              <div className="rounded-2xl border border-sand-200 bg-sand-50/40 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-sand-200/80">
                  <div>
                    <h3 className="text-sm font-bold text-ink-900">{activeTemplate.name}</h3>
                    <p className="text-[11px] text-ink-500 mt-0.5">{activeTemplate.description}</p>
                  </div>

                  {/* Enable / Pause Toggle */}
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none shrink-0 bg-white px-3 py-1.5 rounded-xl border border-sand-200">
                    <input
                      type="checkbox"
                      checked={draftEnabled}
                      onChange={(e) => setDraftEnabled(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-700 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-ink-800">
                      {draftEnabled ? 'Enabled' : 'Paused'}
                    </span>
                  </label>
                </div>

                {/* Subject / Title & CTA Label */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-ink-700 mb-1">
                      {activeChannel === 'email' ? 'Email Subject Line *' : 'Notification Title *'}
                    </label>
                    <input
                      type="text"
                      value={draftSubject}
                      onChange={(e) => setDraftSubject(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 font-medium focus:outline-none focus:border-primary-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-ink-700 mb-1">
                      Action Button Label
                    </label>
                    <input
                      type="text"
                      value={draftCta}
                      onChange={(e) => setDraftCta(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                    />
                  </div>
                </div>

                {/* Email Header & Footer Branding Fields */}
                {activeChannel === 'email' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-ink-700 mb-1">
                        Email Header Title
                      </label>
                      <input
                        type="text"
                        value={draftHeaderTitle}
                        onChange={(e) => setDraftHeaderTitle(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-ink-700 mb-1">
                        Email Header Subtitle
                      </label>
                      <input
                        type="text"
                        value={draftHeaderSubtitle}
                        onChange={(e) => setDraftHeaderSubtitle(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-ink-700 mb-1">
                        Email Footer Text
                      </label>
                      <input
                        type="text"
                        value={draftFooterText}
                        onChange={(e) => setDraftFooterText(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                      />
                    </div>
                  </div>
                )}

                {/* Clickable Dynamic Variables */}
                {Array.isArray(activeTemplate.variables) && activeTemplate.variables.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink-600">
                      <Sparkles size={12} className="text-primary-700" />
                      <span>Click a dynamic variable to insert into the message:</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {activeTemplate.variables.map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => insertVariable(v)}
                          className="px-2 py-1 rounded-lg bg-white hover:bg-primary-900 hover:text-white text-primary-900 border border-primary-200 text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                        >
                          {`{{${v}}}`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Message Body */}
                <div>
                  <label className="block text-[11px] font-bold text-ink-700 mb-1">
                    {activeChannel === 'email' ? 'Email Message Body *' : 'Notification Message *'}
                  </label>
                  <textarea
                    ref={bodyRef}
                    rows={activeChannel === 'email' ? 9 : 4}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 leading-relaxed focus:outline-none focus:border-primary-600 font-sans"
                  />
                </div>

                {/* Action Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-sand-200/70">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={saving || resetting}
                      onClick={handleResetDefault}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-ink-600 hover:text-ink-900 bg-white hover:bg-sand-100 border border-sand-200 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
                    >
                      {resetting ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                      Reset to Default
                    </button>

                    {activeChannel === 'email' && (
                      <div className="inline-flex items-center gap-1.5 bg-white p-1 rounded-xl border border-sand-200">
                        <input
                          type="email"
                          value={testEmailTo}
                          onChange={(e) => setTestEmailTo(e.target.value)}
                          placeholder="Recipient email"
                          className="w-44 px-2 py-1 text-[11px] text-ink-800 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={sendingTest || !testEmailTo.trim()}
                          onClick={handleSendTestEmail}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          {sendingTest ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
                          Send Test
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 justify-end">
                    {isDirty && (
                      <span className="text-[11px] font-semibold text-amber-700">Unsaved changes</span>
                    )}
                    <button
                      type="button"
                      disabled={saving || !isDirty}
                      onClick={handleSave}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-primary-900 hover:bg-primary-800 disabled:opacity-40 rounded-xl shadow-sm transition-all cursor-pointer"
                    >
                      {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                      Save Template
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Branded Preview Panel */}
              <div className="rounded-2xl border border-sand-200 overflow-hidden bg-white">
                <div className="px-4 py-2.5 bg-sand-100/80 border-b border-sand-200 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-600">
                    <Eye size={13} className="text-primary-800" />
                    Live Student Preview (Sample Data)
                  </span>
                  {activeTemplate.updated_by && (
                    <span className="text-[10px] text-ink-400">
                      Last edited by {activeTemplate.updated_by}
                    </span>
                  )}
                </div>

                {activeChannel === 'email' ? (
                  <div className="p-5 bg-sand-50/50">
                    <div className="max-w-xl mx-auto rounded-2xl border border-sand-200 bg-white shadow-xs overflow-hidden">
                      {/* Branded Email Header */}
                      <div className="px-6 py-4 bg-primary-950 text-white flex items-center justify-between">
                        <div>
                          <div className="text-sm font-heading font-bold tracking-tight">
                            {draftHeaderTitle || 'ilm essentials'}
                          </div>
                          {draftHeaderSubtitle && (
                            <div className="text-[10px] text-gold-300 uppercase tracking-wider">
                              {draftHeaderSubtitle}
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/80 font-medium">
                          Automated Email
                        </span>
                      </div>

                      {/* Subject Line */}
                      <div className="px-6 py-3 bg-sand-50/80 border-b border-sand-200 text-xs">
                        <span className="text-ink-400 font-semibold mr-1.5">Subject:</span>
                        <span className="font-bold text-ink-900">{renderedSubject || '—'}</span>
                      </div>

                      {/* Rendered Body */}
                      <div className="px-6 py-5 text-xs text-ink-800 leading-relaxed whitespace-pre-line">
                        {renderedBody || '—'}
                      </div>

                      {/* Rendered CTA Button */}
                      {renderedCta && (
                        <div className="px-6 pb-6">
                          <span className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-900 text-white text-xs font-bold shadow-xs">
                            {renderedCta}
                          </span>
                        </div>
                      )}

                      {/* Footer */}
                      {draftFooterText && (
                        <div className="px-6 py-3 bg-sand-50 border-t border-sand-100 text-[10px] text-ink-400 text-center">
                          {draftFooterText}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 bg-sand-50/50">
                    <div className="max-w-md mx-auto rounded-2xl border border-sand-200 bg-white shadow-sm p-4 flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
                        <Bell size={16} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-ink-900">{renderedSubject || '—'}</span>
                          <span className="text-[10px] text-ink-400">Just now</span>
                        </div>
                        <p className="text-xs text-ink-600 mt-1 leading-relaxed">{renderedBody || '—'}</p>
                        {renderedCta && (
                          <span className="inline-flex items-center gap-1 mt-2.5 text-[11px] font-bold text-primary-900">
                            <CheckCircle2 size={12} className="text-emerald-700" />
                            {renderedCta} →
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
