import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  UserPlus,
  KeyRound,
  Edit3,
  Trash2,
  Ban,
  CheckCircle2,
  RefreshCw,
  Loader2,
  Eye,
  EyeOff,
  Check,
  X,
  Lock,
  AlertCircle,
  Sparkles,
  Copy,
} from 'lucide-react';
import { supabase } from '../../services/supabase';
import { generateTemporaryPassword } from '../../services/courseStorage';
import { logAdminActivity } from '../../services/activityHistory';

const ADMIN_TABS_CATALOG = [
  { id: 'pathways', label: 'Academic Pathways', group: 'Curriculum' },
  { id: 'courses', label: 'Course Management', group: 'Curriculum' },
  { id: 'assignments', label: 'Lessons', group: 'Curriculum' },
  { id: 'students', label: 'Students', group: 'Operations' },
  { id: 'access', label: 'Lecture Access', group: 'Operations' },
  { id: 'attendance', label: 'Attendance', group: 'Operations' },
  { id: 'exam_results', label: 'Exam Results', group: 'Academics' },
  { id: 'fees', label: 'Accounts', group: 'Finance' },
  { id: 'schedules', label: 'Schedule', group: 'Operations' },
  { id: 'instructors', label: 'Faculty', group: 'Operations' },
  { id: 'applications', label: 'Admissions', group: 'Operations' },
  { id: 'quotes', label: 'Quotes', group: 'Content' },
  { id: 'library', label: 'e-Library', group: 'Content' },
  { id: 'communications', label: 'Communications', group: 'System' },
  { id: 'history', label: 'History & Revert', group: 'System' },
];

const ROLE_PRESETS = [
  {
    id: 'ops',
    label: 'Operations Admin',
    tabs: [
      'assignments',
      'students',
      'access',
      'attendance',
      'fees',
      'schedules',
      'instructors',
      'applications',
      'quotes',
      'library',
    ],
  },
  {
    id: 'academic',
    label: 'Academic Coordinator',
    tabs: ['assignments', 'students', 'access', 'attendance', 'schedules', 'library'],
  },
  {
    id: 'accounts',
    label: 'Accounts & Admissions',
    tabs: ['students', 'fees', 'applications'],
  },
  {
    id: 'all',
    label: 'All 13 Tabs',
    tabs: ADMIN_TABS_CATALOG.map((t) => t.id),
  },
];

function formatDateTime(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'Never';
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }) + ' · ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export default function AdminTeamTab({ currentUser, onChangeOwnPassword, onShowToast }) {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Create / Edit Admin Form Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null); // null => create mode
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formIsSuperAdmin, setFormIsSuperAdmin] = useState(false);
  const [formTabs, setFormTabs] = useState(ROLE_PRESETS[0].tabs);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Reset Another Admin's Password Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetSaving, setResetSaving] = useState(false);
  const [resetError, setResetError] = useState('');
  const [copiedPass, setCopiedPass] = useState(false);

  // Change Own Super Admin Password Modal
  const [isOwnPassOpen, setIsOwnPassOpen] = useState(false);
  const [ownNewPass, setOwnNewPass] = useState('');
  const [ownConfirmPass, setOwnConfirmPass] = useState('');
  const [showOwnPass, setShowOwnPass] = useState(false);
  const [ownPassSaving, setOwnPassSaving] = useState(false);
  const [ownPassError, setOwnPassError] = useState('');

  const invokeManageAdmins = useCallback(async (body) => {
    const getFreshToken = async (forceRefresh = false) => {
      if (forceRefresh) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        return refreshed?.session?.access_token || null;
      }
      const { data: current } = await supabase.auth.getSession();
      const sess = current?.session;
      const nowSec = Math.floor(Date.now() / 1000);
      // Proactively refresh if missing or expiring within 60 seconds
      if (!sess?.access_token || (sess.expires_at && sess.expires_at - nowSec < 60)) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        return refreshed?.session?.access_token || sess?.access_token || null;
      }
      return sess.access_token;
    };

    const runCall = async (accessToken) => {
      const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
      const { data, error } = await supabase.functions.invoke('manage-admin-users', {
        body,
        headers,
      });
      if (error) {
        let msg = error.message || 'Request failed';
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
      return await runCall(token);
    } catch (firstErr) {
      const isAuthErr =
        firstErr?.status === 401 ||
        /unauthorized|jwt|token|session/i.test(String(firstErr?.message || ''));
      if (isAuthErr) {
        const refreshedToken = await getFreshToken(true);
        if (refreshedToken) {
          return await runCall(refreshedToken);
        }
        throw new Error('Your admin session expired. Please log out and sign in again.');
      }
      throw firstErr;
    }
  }, []);

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await invokeManageAdmins({ action: 'list' });
      setAdmins(Array.isArray(data?.admins) ? data.admins : []);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to load admin accounts.');
    } finally {
      setLoading(false);
    }
  }, [invokeManageAdmins]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const openCreateModal = () => {
    setEditingAdmin(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setShowFormPassword(false);
    setFormIsSuperAdmin(false);
    setFormTabs([...ROLE_PRESETS[0].tabs]);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (admin) => {
    setEditingAdmin(admin);
    setFormName(admin.name || '');
    setFormEmail(admin.email || '');
    setFormPassword('');
    setFormIsSuperAdmin(Boolean(admin.isSuperAdmin));
    setFormTabs(
      admin.isSuperAdmin
        ? ADMIN_TABS_CATALOG.map((t) => t.id)
        : Array.isArray(admin.allowedTabs)
        ? [...admin.allowedTabs]
        : []
    );
    setFormError('');
    setIsFormOpen(true);
  };

  const toggleTab = (tabId) => {
    setFormTabs((prev) =>
      prev.includes(tabId) ? prev.filter((id) => id !== tabId) : [...prev, tabId]
    );
  };

  const handleSaveAdmin = async (e) => {
    e.preventDefault();
    setFormError('');

    const cleanName = formName.trim();
    const cleanEmail = formEmail.trim().toLowerCase();

    if (!cleanName) {
      setFormError('Full name is required.');
      return;
    }
    if (!editingAdmin && (!cleanEmail || !cleanEmail.includes('@'))) {
      setFormError('A valid email address is required.');
      return;
    }
    if (!editingAdmin && formPassword.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (!formIsSuperAdmin && formTabs.length === 0) {
      setFormError('Select at least one tab for a Staff Admin account.');
      return;
    }

    setFormSaving(true);
    try {
      if (editingAdmin) {
        const res = await invokeManageAdmins({
          action: 'update',
          id: editingAdmin.id,
          name: cleanName,
          isSuperAdmin: formIsSuperAdmin,
          allowedTabs: formIsSuperAdmin ? null : formTabs,
        });
        setAdmins(res.admins || []);
        await logAdminActivity({
          category: 'system',
          actionType: 'update',
          entityType: 'admin_user',
          entityId: editingAdmin.id,
          summary: `Updated admin access for ${cleanName} (${editingAdmin.email}): ${
            formIsSuperAdmin ? 'Super Admin' : `${formTabs.length} tabs`
          }`,
          isReversible: false,
        });
        onShowToast?.({ type: 'success', message: `Updated permissions for ${cleanName}.` });
      } else {
        const res = await invokeManageAdmins({
          action: 'create',
          name: cleanName,
          email: cleanEmail,
          password: formPassword,
          isSuperAdmin: formIsSuperAdmin,
          allowedTabs: formIsSuperAdmin ? null : formTabs,
        });
        setAdmins(res.admins || []);
        await logAdminActivity({
          category: 'system',
          actionType: 'create',
          entityType: 'admin_user',
          entityId: res.id || '',
          summary: `Created ${formIsSuperAdmin ? 'Super Admin' : 'Staff Admin'} account: ${cleanName} (${cleanEmail})`,
          isReversible: false,
        });
        onShowToast?.({ type: 'success', message: `Created admin account for ${cleanName}.` });
      }
      setIsFormOpen(false);
    } catch (err) {
      setFormError(err?.message || 'Failed to save admin account.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError('');
    if (resetPasswordVal.length < 6) {
      setResetError('Password must be at least 6 characters.');
      return;
    }
    setResetSaving(true);
    try {
      await invokeManageAdmins({
        action: 'reset_password',
        id: resetTarget.id,
        password: resetPasswordVal,
      });
      await logAdminActivity({
        category: 'system',
        actionType: 'update',
        entityType: 'admin_user',
        entityId: resetTarget.id,
        summary: `Reset password for admin account ${resetTarget.name} (${resetTarget.email})`,
        isReversible: false,
      });
      onShowToast?.({ type: 'success', message: `Password updated for ${resetTarget.name}.` });
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err) {
      setResetError(err?.message || 'Failed to reset password.');
    } finally {
      setResetSaving(false);
    }
  };

  const handleToggleSuspend = async (admin) => {
    const nextSuspend = !admin.isSuspended;
    const confirmed = window.confirm(
      nextSuspend
        ? `Suspend ${admin.name} (${admin.email})? They will immediately be blocked from signing in.`
        : `Reactivate ${admin.name} (${admin.email}) so they can sign in again?`
    );
    if (!confirmed) return;

    setBusyId(admin.id);
    try {
      const res = await invokeManageAdmins({
        action: 'toggle_suspend',
        id: admin.id,
        suspend: nextSuspend,
      });
      setAdmins(res.admins || []);
      await logAdminActivity({
        category: 'system',
        actionType: 'update',
        entityType: 'admin_user',
        entityId: admin.id,
        summary: `${nextSuspend ? 'Suspended' : 'Reactivated'} admin account ${admin.name} (${admin.email})`,
        isReversible: false,
      });
      onShowToast?.({
        type: 'success',
        message: `${admin.name} has been ${nextSuspend ? 'suspended' : 'reactivated'}.`,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to update account status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAdmin = async (admin) => {
    const confirmed = window.confirm(
      `Permanently delete admin account "${admin.name}" (${admin.email})? This cannot be undone.`
    );
    if (!confirmed) return;

    setBusyId(admin.id);
    try {
      const res = await invokeManageAdmins({
        action: 'delete',
        id: admin.id,
      });
      setAdmins(res.admins || []);
      await logAdminActivity({
        category: 'system',
        actionType: 'delete',
        entityType: 'admin_user',
        entityId: admin.id,
        summary: `Deleted admin account ${admin.name} (${admin.email})`,
        isReversible: false,
      });
      onShowToast?.({ type: 'success', message: `Deleted admin account ${admin.name}.` });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to delete admin account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOwnPasswordSubmit = async (e) => {
    e.preventDefault();
    setOwnPassError('');
    if (ownNewPass.length < 6) {
      setOwnPassError('New password must be at least 6 characters.');
      return;
    }
    if (ownNewPass !== ownConfirmPass) {
      setOwnPassError('Passwords do not match.');
      return;
    }
    setOwnPassSaving(true);
    try {
      const res = await onChangeOwnPassword?.(ownNewPass);
      if (res && res.success === false) {
        throw new Error(res.error || 'Failed to update password.');
      }
      onShowToast?.({ type: 'success', message: 'Your Super Admin password has been updated.' });
      setIsOwnPassOpen(false);
      setOwnNewPass('');
      setOwnConfirmPass('');
    } catch (err) {
      setOwnPassError(err?.message || 'Failed to update password.');
    } finally {
      setOwnPassSaving(false);
    }
  };

  const copyPasswordToClipboard = (val) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).then(() => {
      setCopiedPass(true);
      setTimeout(() => setCopiedPass(false), 1800);
    });
  };

  const tabLabelMap = Object.fromEntries(ADMIN_TABS_CATALOG.map((t) => [t.id, t.label]));

  return (
    <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-sand-200/80">
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
            <Shield size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                Admin Team
              </h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sand-100 text-ink-700 border border-sand-200">
                {admins.length} {admins.length === 1 ? 'Account' : 'Accounts'}
              </span>
            </div>
            <p className="text-xs text-ink-500 mt-0.5">
              Manage administrator accounts, assign tab permissions, reset passwords, or suspend access.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          <button
            type="button"
            onClick={fetchAdmins}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white hover:bg-sand-100 text-ink-700 border border-sand-200 text-xs font-semibold transition-all cursor-pointer"
            title="Refresh admin list"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setOwnNewPass('');
              setOwnConfirmPass('');
              setOwnPassError('');
              setShowOwnPass(false);
              setIsOwnPassOpen(true);
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white hover:bg-sand-100 text-primary-900 border border-sand-300 text-xs font-bold transition-all shadow-2xs cursor-pointer whitespace-nowrap"
          >
            <KeyRound size={14} />
            Change My Password
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
          >
            <UserPlus size={14} />
            Add Admin Account
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')} className="text-red-500 hover:text-red-800 cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Admin Accounts Table */}
      <div className="overflow-x-auto rounded-xl border border-sand-200">
        <table className="w-full text-left text-sm min-w-[760px]">
          <thead className="bg-sand-100/70 text-ink-700 text-[11px] font-bold uppercase tracking-wider border-b border-sand-200">
            <tr>
              <th className="py-3 px-4">Administrator</th>
              <th className="py-3 px-3">Role</th>
              <th className="py-3 px-3">Tab Access</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3">Last Sign-In</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-100 text-ink-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-xs text-ink-500">
                  <Loader2 size={18} className="animate-spin mx-auto mb-2 text-primary-700" />
                  Loading admin accounts...
                </td>
              </tr>
            ) : admins.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-xs text-ink-500">
                  No administrator accounts found.
                </td>
              </tr>
            ) : (
              admins.map((adm) => {
                const isBusy = busyId === adm.id;
                const tabsList = Array.isArray(adm.allowedTabs) ? adm.allowedTabs : [];

                return (
                  <tr
                    key={adm.id}
                    className={`transition-colors ${
                      adm.isSuspended ? 'bg-red-50/30 opacity-80' : 'hover:bg-sand-50/70'
                    }`}
                  >
                    {/* Administrator */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink-900">{adm.name}</span>
                        {adm.isCurrentUser && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary-100 text-primary-900 border border-primary-200">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-ink-500 mt-0.5">{adm.email}</div>
                    </td>

                    {/* Role */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {adm.isSuperAdmin ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary-900 text-white">
                          <Shield size={11} />
                          Super Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sand-100 text-ink-800 border border-sand-300">
                          Staff Admin
                        </span>
                      )}
                    </td>

                    {/* Tab Access */}
                    <td className="py-3.5 px-3 max-w-[280px]">
                      {adm.isSuperAdmin ? (
                        <span className="text-xs font-semibold text-emerald-800">
                          Full Access (All Tabs + Admin Team)
                        </span>
                      ) : (
                        <div className="space-y-1">
                          <div className="text-[11px] font-bold text-ink-700">
                            {tabsList.length} of {ADMIN_TABS_CATALOG.length} tabs
                          </div>
                          <div className="flex items-center gap-1 flex-wrap">
                            {tabsList.slice(0, 4).map((tid) => (
                              <span
                                key={tid}
                                className="px-1.5 py-0.5 rounded bg-sand-100 text-ink-700 border border-sand-200 text-[10px] font-medium"
                              >
                                {tabLabelMap[tid] || tid}
                              </span>
                            ))}
                            {tabsList.length > 4 && (
                              <span className="px-1.5 py-0.5 rounded bg-sand-200/70 text-ink-600 text-[10px] font-bold">
                                +{tabsList.length - 4} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {adm.isSuspended ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800">
                          <Ban size={10} />
                          Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={10} />
                          Active
                        </span>
                      )}
                    </td>

                    {/* Last Sign-In */}
                    <td className="py-3.5 px-3 text-xs text-ink-500 whitespace-nowrap">
                      {formatDateTime(adm.lastSignInAt)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openEditModal(adm)}
                          className="p-1.5 rounded-lg text-ink-600 hover:text-primary-900 hover:bg-sand-100 transition-colors cursor-pointer disabled:opacity-40"
                          title="Edit name, role & tab access"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setResetTarget(adm);
                            setResetPasswordVal('');
                            setResetError('');
                            setShowResetPassword(false);
                          }}
                          className="p-1.5 rounded-lg text-amber-700 hover:text-amber-900 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-40"
                          title="Reset password"
                        >
                          <KeyRound size={14} />
                        </button>
                        {!adm.isCurrentUser && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleSuspend(adm)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-40 ${
                                adm.isSuspended
                                  ? 'text-emerald-700 hover:bg-emerald-50'
                                  : 'text-ink-500 hover:text-amber-800 hover:bg-amber-50'
                              }`}
                              title={adm.isSuspended ? 'Reactivate account' : 'Suspend account'}
                            >
                              {adm.isSuspended ? <CheckCircle2 size={14} /> : <Ban size={14} />}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteAdmin(adm)}
                              className="p-1.5 rounded-lg text-ink-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-40"
                              title="Delete admin account"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── MODAL 1: Create / Edit Admin Account & Tab Permissions ── */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col border border-sand-200 overflow-hidden">
            <div className="px-6 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-primary-100 text-primary-900">
                  {editingAdmin ? <Edit3 size={16} /> : <UserPlus size={16} />}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink-900">
                    {editingAdmin ? `Edit Admin Access — ${editingAdmin.name}` : 'Create New Admin Account'}
                  </h3>
                  <p className="text-[11px] text-ink-500">
                    Configure role level and choose which Admin Portal tabs this user can access.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={formSaving}
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-200/60 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAdmin} className="p-6 overflow-y-auto space-y-5 flex-1">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-ink-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-ink-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingAdmin)}
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 disabled:bg-sand-100 disabled:text-ink-500 focus:outline-none focus:border-primary-600"
                  />
                </div>
              </div>

              {!editingAdmin && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-ink-700">Initial Password *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setFormPassword(generateTemporaryPassword());
                        setShowFormPassword(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-800 hover:text-primary-950 cursor-pointer"
                    >
                      <Sparkles size={11} />
                      Generate Password
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showFormPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      className="w-full pl-3 pr-16 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {formPassword && (
                        <button
                          type="button"
                          onClick={() => copyPasswordToClipboard(formPassword)}
                          className="p-1 text-ink-400 hover:text-ink-700 cursor-pointer"
                          title="Copy password"
                        >
                          {copiedPass ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowFormPassword((s) => !s)}
                        className="p-1 text-ink-400 hover:text-ink-700 cursor-pointer"
                      >
                        {showFormPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Role Level Selector */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-ink-700">Role Level</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={editingAdmin?.isCurrentUser}
                    onClick={() => setFormIsSuperAdmin(false)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 ${
                      !formIsSuperAdmin
                        ? 'bg-emerald-50/70 border-emerald-400 ring-1 ring-emerald-300'
                        : 'bg-white border-sand-200 hover:bg-sand-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-ink-900">Staff / Operations Admin</div>
                    <div className="text-[11px] text-ink-500 mt-0.5">
                      Access only the specific tabs selected below. Cannot manage Admin Team.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormIsSuperAdmin(true)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      formIsSuperAdmin
                        ? 'bg-primary-50 border-primary-500 ring-1 ring-primary-400'
                        : 'bg-white border-sand-200 hover:bg-sand-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-primary-950 flex items-center gap-1.5">
                      <Shield size={13} className="text-primary-800" />
                      Super Admin
                    </div>
                    <div className="text-[11px] text-ink-500 mt-0.5">
                      Unrestricted access to all tabs, History &amp; Revert, and Admin Team.
                    </div>
                  </button>
                </div>
              </div>

              {/* Tab Access Checklist (only for Staff Admin) */}
              {!formIsSuperAdmin && (
                <div className="space-y-3 p-4 rounded-xl bg-sand-50/80 border border-sand-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink-900">
                      Allowed Admin Tabs ({formTabs.length} / {ADMIN_TABS_CATALOG.length} selected)
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ROLE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setFormTabs([...preset.tabs])}
                          className="px-2 py-1 rounded-lg bg-white hover:bg-primary-900 hover:text-white text-ink-700 border border-sand-300 text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {ADMIN_TABS_CATALOG.map((tab) => {
                      const checked = formTabs.includes(tab.id);
                      return (
                        <label
                          key={tab.id}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-white border-emerald-400 text-emerald-950 font-semibold shadow-2xs'
                              : 'bg-white/60 border-sand-200 text-ink-600 hover:bg-white'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleTab(tab.id)}
                            className="rounded accent-emerald-700 cursor-pointer"
                          />
                          <span className="truncate">{tab.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-sand-100">
                <button
                  type="button"
                  disabled={formSaving}
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-ink-600 hover:text-ink-900 bg-sand-100 hover:bg-sand-200 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-primary-900 hover:bg-primary-800 disabled:opacity-50 rounded-xl shadow-sm cursor-pointer"
                >
                  {formSaving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  {editingAdmin ? 'Save Access Changes' : 'Create Admin Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2: Reset Another Admin's Password ── */}
      {resetTarget && (
        <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 overflow-hidden">
            <div className="px-5 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound size={16} className="text-amber-700" />
                <div>
                  <h3 className="text-sm font-bold text-ink-900">Reset Admin Password</h3>
                  <p className="text-[11px] text-ink-500">
                    {resetTarget.name} ({resetTarget.email})
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={resetSaving}
                onClick={() => setResetTarget(null)}
                className="p-1 text-ink-400 hover:text-ink-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleResetPasswordSubmit} className="p-5 space-y-4">
              {resetError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {resetError}
                </div>
              )}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-ink-700">New Password *</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetPasswordVal(generateTemporaryPassword());
                      setShowResetPassword(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-800 hover:text-primary-950 cursor-pointer"
                  >
                    <Sparkles size={11} />
                    Generate
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    className="w-full pl-3 pr-16 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                    autoFocus
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {resetPasswordVal && (
                      <button
                        type="button"
                        onClick={() => copyPasswordToClipboard(resetPasswordVal)}
                        className="p-1 text-ink-400 hover:text-ink-700 cursor-pointer"
                        title="Copy password"
                      >
                        {copiedPass ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((s) => !s)}
                      className="p-1 text-ink-400 hover:text-ink-700 cursor-pointer"
                    >
                      {showResetPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={resetSaving}
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-ink-600 bg-sand-100 hover:bg-sand-200 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-primary-900 hover:bg-primary-800 disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  {resetSaving ? <Loader2 size={13} className="animate-spin" /> : <KeyRound size={13} />}
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 3: Change Own Super Admin Password ── */}
      {isOwnPassOpen && (
        <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 overflow-hidden">
            <div className="px-5 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock size={16} className="text-primary-900" />
                <div>
                  <h3 className="text-sm font-bold text-ink-900">Change Your Super Admin Password</h3>
                  <p className="text-[11px] text-ink-500">{currentUser?.email}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={ownPassSaving}
                onClick={() => setIsOwnPassOpen(false)}
                className="p-1 text-ink-400 hover:text-ink-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleOwnPasswordSubmit} className="p-5 space-y-3.5">
              {ownPassError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {ownPassError}
                </div>
              )}
              <div>
                <label className="block text-[11px] font-bold text-ink-700 mb-1">New Password *</label>
                <div className="relative">
                  <input
                    type={showOwnPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={ownNewPass}
                    onChange={(e) => setOwnNewPass(e.target.value)}
                    className="w-full pl-3 pr-9 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowOwnPass((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700 cursor-pointer"
                  >
                    {showOwnPass ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-ink-700 mb-1">Confirm New Password *</label>
                <input
                  type={showOwnPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={ownConfirmPass}
                  onChange={(e) => setOwnConfirmPass(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-sand-300 bg-white text-ink-900 focus:outline-none focus:border-primary-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={ownPassSaving}
                  onClick={() => setIsOwnPassOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-ink-600 bg-sand-100 hover:bg-sand-200 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={ownPassSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-primary-900 hover:bg-primary-800 disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  {ownPassSaving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  Save New Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
