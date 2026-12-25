import React, { useState, useEffect } from 'react';
import {
  X,
  Key,
  Mail,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Copy,
  Check,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '../../services/supabase';
import { sendLmsEmail } from '../../services/messageTemplates';

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += chars[Math.floor(Math.random() * chars.length)];
    part2 += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ILM-${part1}-${part2}`;
}

async function callManageFacultyAuth(payload) {
  const invoke = async () => {
    const { data, error } = await supabase.functions.invoke('manage-faculty-auth', {
      body: payload,
    });
    if (error) {
      let msg = error.message || 'Request failed';
      try {
        const ctxBody = await error.context?.json?.();
        if (ctxBody?.error) msg = ctxBody.error;
      } catch (_) {}
      return { ok: false, status: error.context?.status || 0, error: msg };
    }
    if (data?.error) {
      return { ok: false, status: 400, error: data.error };
    }
    return { ok: true, data };
  };

  let res = await invoke();
  if (!res.ok && (res.status === 401 || /unauthorized|jwt/i.test(res.error))) {
    await supabase.auth.refreshSession().catch(() => {});
    res = await invoke();
  }
  return res;
}

export default function FacultyPortalAccessModal({
  isOpen,
  instructor,
  onClose,
  onUpdated,
}) {
  const hasLogin = Boolean(instructor?.auth_user_id);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [loading, setLoading] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !instructor) return;
    setEmail(instructor.email || '');
    setPassword(generateTempPassword());
    setSendEmail(true);
    setErrorMsg('');
    setSuccessInfo(null);
    setCopied(false);
  }, [isOpen, instructor]);

  if (!isOpen || !instructor) return null;

  const facultyLoginUrl = `${window.location.origin}/faculty/login`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessInfo(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!hasLogin && (!cleanEmail || !cleanEmail.includes('@'))) {
      setErrorMsg('Please enter a valid email address for this faculty member.');
      return;
    }
    if (cleanPass.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      const action = hasLogin ? 'reset_password' : 'create_or_link';
      const res = await callManageFacultyAuth({
        action,
        instructor_id: instructor.id,
        email: cleanEmail,
        password: cleanPass,
        name: instructor.name,
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to update faculty portal access.');
        return;
      }

      const targetEmail = res.data?.email || cleanEmail;
      let emailed = false;

      if (sendEmail && targetEmail) {
        const emailRes = await sendLmsEmail({
          to: targetEmail,
          overrideSubject: hasLogin
            ? 'Ilm Essentials Faculty Portal — Password Reset'
            : 'Welcome to Ilm Essentials Faculty Portal',
          overrideBody: `Assalamu Alaikum ${instructor.name},\n\n${
            hasLogin
              ? 'Your Ilm Essentials Faculty Portal password has been reset by the administration.'
              : 'Your Ilm Essentials Faculty Portal account is ready. You can manage quizzes, reading materials, lesson handouts, and downloadable resources for your assigned courses.'
          }\n\nFaculty Portal Link: ${facultyLoginUrl}\nEmail: ${targetEmail}\nTemporary Password: ${cleanPass}\n\nFor your security, you will be asked to set your own private password on your first sign-in.\n\nJazakAllahu Khayran,\nIlm Essentials Academic Administration`,
          overrideCtaLabel: 'Open Faculty Portal',
          variables: {
            student_name: instructor.name,
            portal_url: facultyLoginUrl,
          },
        });
        emailed = Boolean(emailRes?.success && !emailRes?.skipped);
      }

      setSuccessInfo({
        email: targetEmail,
        password: cleanPass,
        emailed,
        wasReset: hasLogin,
      });
      if (onUpdated) await onUpdated();
    } catch (err) {
      setErrorMsg(err?.message || 'Unexpected error.');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (
      !window.confirm(
        `Revoke Faculty Portal login for "${instructor.name}"? Their faculty profile and assigned courses will remain intact, but they will no longer be able to sign in.`
      )
    ) {
      return;
    }
    setErrorMsg('');
    setRevoking(true);
    try {
      const res = await callManageFacultyAuth({
        action: 'revoke_access',
        instructor_id: instructor.id,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not revoke access.');
        return;
      }
      if (onUpdated) await onUpdated();
      onClose();
    } finally {
      setRevoking(false);
    }
  };

  const handleCopyCredentials = () => {
    const info = successInfo || { email, password };
    const text = `Ilm Essentials Faculty Portal\nURL: ${facultyLoginUrl}\nEmail: ${info.email}\nTemporary Password: ${info.password}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-primary-950/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-sand-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
              <Key size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink-900 font-heading">
                Faculty Portal Access
              </h3>
              <p className="text-[11px] text-ink-500 truncate max-w-[260px]">
                {instructor.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-100 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Status Strip */}
          <div className="p-3 rounded-xl bg-sand-50 border border-sand-200 flex items-center justify-between gap-2 text-xs">
            <span className="text-ink-600 font-medium">Portal Status</span>
            {hasLogin ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                <ShieldCheck size={12} />
                Active Login
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sand-200 text-ink-600 font-semibold text-[11px]">
                No Portal Login Yet
              </span>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successInfo ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs text-emerald-900">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>
                    {successInfo.wasReset
                      ? 'Faculty Password Reset Successfully'
                      : 'Faculty Portal Login Created'}
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-emerald-200/80 p-3 space-y-1 font-mono text-[11px] text-ink-800">
                  <div>
                    <span className="text-ink-400">URL: </span>
                    {facultyLoginUrl}
                  </div>
                  <div>
                    <span className="text-ink-400">Email: </span>
                    {successInfo.email}
                  </div>
                  <div>
                    <span className="text-ink-400">Temp Password: </span>
                    <span className="font-bold text-primary-900">{successInfo.password}</span>
                  </div>
                </div>
                {successInfo.emailed && (
                  <p className="text-[11px] text-emerald-800 flex items-center gap-1.5">
                    <Mail size={12} />
                    Credentials emailed from admin@ilmessentials.pk.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sand-300 bg-white hover:bg-sand-50 text-xs font-semibold text-ink-800 cursor-pointer"
                >
                  {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  <span>{copied ? 'Copied!' : 'Copy Credentials'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-700 mb-1">
                  Faculty Login Email
                </label>
                <input
                  type="email"
                  required
                  disabled={hasLogin}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white disabled:bg-sand-100 disabled:text-ink-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-ink-700">
                    {hasLogin ? 'New Temporary Password' : 'Temporary Password'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setPassword(generateTempPassword())}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-800 hover:text-primary-950 cursor-pointer"
                  >
                    <RefreshCw size={11} />
                    Regenerate
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-sand-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
                <p className="text-[11px] text-ink-400 mt-1">
                  The faculty member will be prompted to set their own private password on first sign-in.
                </p>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="w-4 h-4 rounded accent-primary-900 cursor-pointer"
                />
                <span className="text-xs text-ink-700">
                  Email login link &amp; temporary password via admin@ilmessentials.pk
                </span>
              </label>

              <div className="pt-2 border-t border-sand-200 flex items-center justify-between gap-2">
                {hasLogin ? (
                  <button
                    type="button"
                    disabled={revoking || loading}
                    onClick={handleRevoke}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 cursor-pointer disabled:opacity-50"
                  >
                    {revoking ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    <span>Revoke Access</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-ink-600 hover:bg-sand-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading || revoking}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Key size={13} />
                        <span>{hasLogin ? 'Reset Password' : 'Create Portal Login'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
