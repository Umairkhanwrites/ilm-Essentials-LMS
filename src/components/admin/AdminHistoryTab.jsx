import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  History,
  RotateCcw,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  X,
  User,
  Clock,
  ShieldAlert,
  Loader2,
  Download,
  Eye,
  Trash2,
} from 'lucide-react';
import PaginationBar, { usePagination } from './PaginationBar';
import {
  fetchAdminActivityLogs,
  fetchAdminActivityLogById,
  revertAdminActivitySupabase,
  checkRevertSafetySupabase,
} from '../../services/activityHistory';
import {
  fetchTrashItemsSupabase,
  restoreTrashItemSupabase,
  permanentlyDeleteTrashItemSupabase,
} from '../../hooks/useSupabaseData';

const CATEGORY_OPTIONS = [
  { id: 'all', label: 'All Activity' },
  { id: 'students', label: 'Students & Enrollments' },
  { id: 'courses', label: 'Courses' },
  { id: 'pathways', label: 'Pathways' },
  { id: 'lessons', label: 'Lessons & Handouts' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'accounts', label: 'Accounts / Fees' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'library', label: 'e-Library' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'system', label: 'System & Team' },
];

const ACTION_BADGE_STYLES = {
  delete: 'bg-red-50 text-red-800 border-red-200',
  unenroll: 'bg-red-50 text-red-800 border-red-200',
  create: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  enroll: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  bulk_import: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  update: 'bg-amber-50 text-amber-900 border-amber-200',
  video_restriction: 'bg-amber-50 text-amber-900 border-amber-200',
  bulk_video_restriction: 'bg-amber-50 text-amber-900 border-amber-200',
  revert: 'bg-purple-50 text-purple-800 border-purple-200',
};

function formatTimestamp(ts) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return ts;
  }
}

export default function AdminHistoryTab({ onAfterRevert }) {
  const [subView, setSubView] = useState('log'); // 'log' | 'trash'
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  // Trash / Recycle Bin state
  const [trashItems, setTrashItems] = useState([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const [trashTypeFilter, setTrashTypeFilter] = useState('all'); // 'all' | 'student' | 'instructor' | 'course' | 'lesson'
  const [trashBusyId, setTrashBusyId] = useState(null);

  // Revert confirmation modal state + live pre-revert safety check
  const [confirmLog, setConfirmLog] = useState(null);
  const [bulkRevertMode, setBulkRevertMode] = useState('enrollments_only');
  const [reverting, setReverting] = useState(false);
  const [revertError, setRevertError] = useState('');
  const [safetyCheck, setSafetyCheck] = useState(null); // { loading, status, reasons, newerLogs }

  // Details inspector modal state (on-demand full snapshot fetch)
  const [inspectLog, setInspectLog] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    const data = await fetchAdminActivityLogs(500);
    setLogs(data);
    setLoading(false);
  }, []);

  const loadTrash = useCallback(async () => {
    setTrashLoading(true);
    const data = await fetchTrashItemsSupabase();
    setTrashItems(data);
    setTrashLoading(false);
  }, []);

  useEffect(() => {
    loadLogs();
    loadTrash();
  }, [loadLogs, loadTrash]);

  const filteredTrash = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trashItems.filter((item) => {
      if (trashTypeFilter !== 'all' && item.entityType !== trashTypeFilter) return false;
      if (!q) return true;
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.subtitle || '').toLowerCase().includes(q) ||
        (item.entityType || '').toLowerCase().includes(q)
      );
    });
  }, [trashItems, trashTypeFilter, searchQuery]);

  const handleRestoreTrash = async (item) => {
    setTrashBusyId(item.id);
    try {
      const res = await restoreTrashItemSupabase(item.entityType, item.id, item.title);
      if (!res.success) {
        setToast({ type: 'error', message: res.error || 'Could not restore item.' });
        return;
      }
      setToast({ type: 'success', message: `Restored "${item.title}" cleanly.` });
      await Promise.all([loadTrash(), loadLogs(), onAfterRevert ? onAfterRevert() : Promise.resolve()]);
    } finally {
      setTrashBusyId(null);
    }
  };

  const handlePermanentDeleteTrash = async (item) => {
    const confirmed = window.confirm(
      `Permanently delete "${item.title}"? This will wipe all linked records${
        item.entityType === 'student' || item.entityType === 'instructor' ? ' and revoke their login' : ''
      } and CANNOT be undone.`
    );
    if (!confirmed) return;
    setTrashBusyId(item.id);
    try {
      const res = await permanentlyDeleteTrashItemSupabase(item.entityType, item.id, {
        email: item.email || '',
        label: item.title,
      });
      if (!res.success) {
        setToast({ type: 'error', message: res.error || 'Permanent delete failed.' });
        return;
      }
      setToast({ type: 'success', message: `Permanently deleted "${item.title}".` });
      await Promise.all([loadTrash(), loadLogs(), onAfterRevert ? onAfterRevert() : Promise.resolve()]);
    } finally {
      setTrashBusyId(null);
    }
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (categoryFilter !== 'all' && log.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        (log.summary || '').toLowerCase().includes(q) ||
        (log.actor_name || '').toLowerCase().includes(q) ||
        (log.actor_email || '').toLowerCase().includes(q) ||
        (log.entity_type || '').toLowerCase().includes(q) ||
        (log.action_type || '').toLowerCase().includes(q)
      );
    });
  }, [logs, categoryFilter, searchQuery]);

  const pg = usePagination(filteredLogs, 20, `${categoryFilter}|${searchQuery}`);

  const openRevertModal = async (log) => {
    setConfirmLog(log);
    setBulkRevertMode('enrollments_only');
    setRevertError('');
    setSafetyCheck({ loading: true, status: null, reasons: [], newerLogs: [] });
    const fullLog = (await fetchAdminActivityLogById(log.id)) || log;
    setConfirmLog(fullLog);
    const result = await checkRevertSafetySupabase(fullLog);
    setSafetyCheck({ loading: false, ...result });
  };

  const openDetailsModal = async (log) => {
    setInspectLog(log);
    setInspectLoading(true);
    const fullLog = await fetchAdminActivityLogById(log.id);
    if (fullLog) setInspectLog(fullLog);
    setInspectLoading(false);
  };

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Timestamp', 'Admin Name', 'Admin Email', 'Category', 'Action', 'Entity Type', 'Entity ID', 'Summary', 'Reverted At'];
    const rows = filteredLogs.map((l) => [
      esc(l.created_at),
      esc(l.actor_name),
      esc(l.actor_email),
      esc(l.category),
      esc(l.action_type),
      esc(l.entity_type),
      esc(l.entity_id),
      esc(l.summary),
      esc(l.reverted_at || ''),
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ilm-activity-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmRevert = async () => {
    if (!confirmLog) return;
    setReverting(true);
    setRevertError('');
    try {
      const res = await revertAdminActivitySupabase(confirmLog, {
        bulkMode: bulkRevertMode,
      });
      if (!res.success) {
        setRevertError(res.error || 'Could not revert this action.');
        setReverting(false);
        return;
      }
      setConfirmLog(null);
      setToast({
        type: 'success',
        message: res.message || 'Action reverted successfully.',
      });
      setTimeout(() => setToast(null), 8000);
      await loadLogs();
      if (onAfterRevert) await onAfterRevert();
    } catch (err) {
      setRevertError(err?.message || 'Unexpected error during revert.');
    } finally {
      setReverting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sand-200/80">
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-primary-50 text-primary-900 border border-primary-200/70 flex items-center justify-center shrink-0">
            <History size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                Activity History &amp; Revert
              </h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sand-100 text-ink-700 border border-sand-200">
                {logs.length} Events
              </span>
              <span
                title="History records older than 90 days are automatically purged weekly on the server"
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80"
              >
                <Clock size={11} />
                Auto-cleaned after 90 days
              </span>
            </div>
            <p className="text-xs text-ink-500 mt-0.5">
              Complete audit trail of all admin actions across courses, pathways, students, enrollments, accounts, and content — with 1-click revert.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {subView === 'log' && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white hover:bg-sand-100 text-ink-800 border border-sand-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
            >
              <Download size={13} />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => (subView === 'trash' ? loadTrash() : loadLogs())}
            disabled={loading || trashLoading}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white hover:bg-sand-100 text-ink-800 border border-sand-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw size={13} className={loading || trashLoading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Sub-view Switcher: Activity Log vs Trash / Recycle Bin */}
      <div className="flex items-center gap-2 border-b border-sand-200 pb-3">
        <button
          type="button"
          onClick={() => setSubView('log')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subView === 'log'
              ? 'bg-primary-900 text-white shadow-2xs'
              : 'bg-sand-100 text-ink-700 hover:bg-sand-200'
          }`}
        >
          <History size={13} />
          <span>Activity Log</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSubView('trash');
            loadTrash();
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subView === 'trash'
              ? 'bg-red-700 text-white shadow-2xs'
              : 'bg-sand-100 text-ink-700 hover:bg-sand-200'
          }`}
        >
          <Trash2 size={13} />
          <span>Trash</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
              subView === 'trash' ? 'bg-white/20 text-white' : 'bg-white text-ink-700 border border-sand-200'
            }`}
          >
            {trashItems.length}
          </span>
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'error' ? (
              <AlertTriangle size={15} className="text-red-700 shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
            )}
            <span className="font-semibold">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {subView === 'trash' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all', label: `All (${trashItems.length})` },
                { id: 'student', label: `Students (${trashItems.filter((i) => i.entityType === 'student').length})` },
                { id: 'instructor', label: `Faculty (${trashItems.filter((i) => i.entityType === 'instructor').length})` },
                { id: 'course', label: `Courses (${trashItems.filter((i) => i.entityType === 'course').length})` },
                { id: 'lesson', label: `Lessons & Quizzes (${trashItems.filter((i) => i.entityType === 'lesson').length})` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setTrashTypeFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    trashTypeFilter === pill.id
                      ? 'bg-primary-900 text-white border-primary-900'
                      : 'bg-white text-ink-700 border-sand-200 hover:bg-sand-50'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search deleted items..."
                className="w-full h-9 pl-9 pr-4 rounded-xl border border-sand-200 bg-sand-50/50 focus:bg-white text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900">
            Items in Trash are hidden from students and logins are blocked, while preserving grades, attendance, enrollments, and passwords. Click <strong>Restore</strong> to bring any item back 100% intact, or <strong>Delete Permanently</strong> to remove it forever.
          </div>

          {trashLoading && trashItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-ink-500">Loading Trash...</div>
          ) : filteredTrash.length === 0 ? (
            <div className="py-12 rounded-xl border border-dashed border-sand-300 text-center text-xs text-ink-500">
              Trash is empty. Deleted students, faculty, courses, and lessons/quizzes will appear here.
            </div>
          ) : (
            <div className="divide-y divide-sand-100 rounded-xl border border-sand-200 bg-white overflow-hidden">
              {filteredTrash.map((item) => {
                const badgeMap = {
                  student: 'bg-sky-50 text-sky-800 border-sky-200',
                  instructor: 'bg-purple-50 text-purple-800 border-purple-200',
                  course: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                  lesson: 'bg-amber-50 text-amber-900 border-amber-200',
                };
                const labelMap = {
                  student: 'Student',
                  instructor: 'Faculty',
                  course: 'Course',
                  lesson: 'Lesson / Quiz',
                };
                const busy = trashBusyId === item.id;
                return (
                  <div
                    key={`${item.entityType}_${item.id}`}
                    className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-sand-50/50 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                            badgeMap[item.entityType] || 'bg-sand-100 text-ink-700 border-sand-200'
                          }`}
                        >
                          {labelMap[item.entityType] || item.entityType}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-ink-900 truncate">
                          {item.title}
                        </span>
                      </div>
                      <div className="text-[11px] text-ink-500 flex items-center gap-2 flex-wrap">
                        {item.subtitle && <span>{item.subtitle}</span>}
                        <span>· Deleted {formatTimestamp(item.deletedAt)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRestoreTrash(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw size={12} />
                        <span>{busy ? 'Working...' : 'Restore'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handlePermanentDeleteTrash(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={12} />
                        <span>Delete Permanently</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
      <>
      {/* Filter Pills + Search */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORY_OPTIONS.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary-900 text-white border-primary-900'
                    : 'bg-white text-ink-700 border-sand-200 hover:bg-sand-50'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="relative max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by action, course, student, or admin email..."
            className="w-full h-9 pl-9 pr-4 rounded-xl border border-sand-200 bg-sand-50/50 focus:bg-white text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
          />
        </div>
      </div>

      {/* Activity Log Table */}
      <div className="overflow-x-auto rounded-xl border border-sand-200">
        <table className="w-full text-left text-xs min-w-[820px]">
          <thead className="bg-sand-100/70 text-ink-700 text-[11px] font-bold uppercase tracking-wider border-b border-sand-200">
            <tr>
              <th className="py-3 px-4 whitespace-nowrap">Time</th>
              <th className="py-3 px-3 whitespace-nowrap">Admin</th>
              <th className="py-3 px-3 whitespace-nowrap">Category &amp; Action</th>
              <th className="py-3 px-3">Details</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Revert</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-100 text-ink-800">
            {loading && logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-ink-500">
                  Loading activity history...
                </td>
              </tr>
            ) : pg.paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-ink-500">
                  No activity events recorded yet matching your filters.
                </td>
              </tr>
            ) : (
              pg.paginatedItems.map((log) => {
                const badgeClass =
                  ACTION_BADGE_STYLES[log.action_type] || 'bg-sand-100 text-ink-700 border-sand-200';
                const canRevert = Boolean(log.is_reversible) && !log.reverted_at;

                return (
                  <tr
                    key={log.id}
                    className={`transition-colors ${
                      log.reverted_at ? 'bg-sand-50/60 opacity-75' : 'hover:bg-sand-50/70'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap text-ink-500 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} className="text-ink-400" />
                        {formatTimestamp(log.created_at)}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-ink-900 flex items-center gap-1.5">
                        <User size={11} className="text-ink-400" />
                        <span>{log.actor_name || 'Administrator'}</span>
                      </div>
                      {log.actor_email && (
                        <div className="text-[10px] text-ink-400 pl-4">{log.actor_email}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-sand-100 text-ink-700 border border-sand-200 text-[10px] font-bold uppercase">
                          {log.category}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${badgeClass}`}
                        >
                          {(log.action_type || '').replace(/_/g, ' ')}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 max-w-[360px]">
                      <div className="font-medium text-ink-900 leading-snug">{log.summary}</div>
                      {log.reverted_at && (
                        <div className="text-[10px] text-purple-700 font-semibold mt-0.5">
                          Reverted on {formatTimestamp(log.reverted_at)} by {log.reverted_by_name || 'Admin'}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetailsModal(log)}
                          className="p-1.5 rounded-lg text-ink-400 hover:text-primary-900 hover:bg-sand-100 transition-colors cursor-pointer"
                          title="Inspect event details"
                        >
                          <Eye size={13} />
                        </button>
                        {log.reverted_at ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 border border-purple-200 text-[11px] font-bold">
                            <CheckCircle2 size={11} />
                            Reverted
                          </span>
                        ) : canRevert ? (
                          <button
                            type="button"
                            onClick={() => openRevertModal(log)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 text-ink-800 hover:text-red-800 border border-sand-300 hover:border-red-300 text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                          >
                            <RotateCcw size={12} />
                            Revert
                          </button>
                        ) : (
                          <span className="text-[11px] text-ink-400">Logged</span>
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

      <PaginationBar
        page={pg.page}
        pageSize={pg.pageSize}
        totalItems={pg.totalItems}
        totalPages={pg.totalPages}
        onPageChange={pg.setPage}
        onPageSizeChange={pg.setPageSize}
        itemLabel="events"
      />
      </>
      )}

      {/* Revert Confirmation Modal */}
      {confirmLog && (
        <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 overflow-hidden">
            <div className="px-5 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
                  <ShieldAlert size={16} />
                </div>
                <h3 className="text-sm font-bold text-ink-900">Confirm Revert Action</h3>
              </div>
              <button
                type="button"
                disabled={reverting}
                onClick={() => setConfirmLog(null)}
                className="p-1 rounded-lg text-ink-400 hover:text-ink-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-sand-50 border border-sand-200 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-ink-400">
                  Action to Reverse
                </div>
                <div className="font-bold text-ink-900">{confirmLog.summary}</div>
                <div className="text-[11px] text-ink-500">
                  Performed by {confirmLog.actor_name} on {formatTimestamp(confirmLog.created_at)}
                </div>
              </div>

              {confirmLog.action_type === 'bulk_import' && (
                <div className="space-y-2">
                  <div className="font-bold text-ink-800">Choose Bulk Rollback Scope:</div>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-sand-200 cursor-pointer hover:bg-sand-50">
                    <input
                      type="radio"
                      name="bulkRevertMode"
                      value="enrollments_only"
                      checked={bulkRevertMode === 'enrollments_only'}
                      onChange={() => setBulkRevertMode('enrollments_only')}
                      className="mt-0.5 accent-primary-800"
                    />
                    <div>
                      <div className="font-bold text-ink-900">Undo Course Enrollments Only (Recommended)</div>
                      <div className="text-[11px] text-ink-500">
                        Removes all {confirmLog.after_snapshot?.created_enrollment_ids?.length || 0} enrollments from that upload, while keeping the student accounts intact so you can enroll them into the right course.
                      </div>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 bg-red-50/30 cursor-pointer hover:bg-red-50/60">
                    <input
                      type="radio"
                      name="bulkRevertMode"
                      value="full_rollback"
                      checked={bulkRevertMode === 'full_rollback'}
                      onChange={() => setBulkRevertMode('full_rollback')}
                      className="mt-0.5 accent-red-700"
                    />
                    <div>
                      <div className="font-bold text-red-900">Full Batch Rollback (Remove Accounts + Enrollments)</div>
                      <div className="text-[11px] text-red-700">
                        Removes all {confirmLog.after_snapshot?.created_enrollment_ids?.length || 0} enrollments AND deletes the {confirmLog.after_snapshot?.created_student_ids?.length || 0} newly created student accounts.
                      </div>
                    </div>
                  </label>
                </div>
              )}

              {confirmLog.action_type === 'delete' && confirmLog.entity_type === 'course' && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
                  <CheckCircle2 size={14} className="shrink-0 mt-0.5 text-emerald-700" />
                  <span>
                    This will restore the deleted course along with its saved modules, lessons, quizzes, handouts, enrollments, and schedule slots.
                  </span>
                </div>
              )}

              {/* Live Pre-Revert Safety & Conflict Check */}
              {safetyCheck?.loading ? (
                <div className="p-3 rounded-xl bg-sand-50 border border-sand-200 text-ink-600 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin text-primary-700 shrink-0" />
                  <span>Checking database dependencies &amp; newer conflicts...</span>
                </div>
              ) : safetyCheck?.status === 'blocked' ? (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5 text-red-800">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>Cannot Revert — Dependency Missing or Conflict</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-red-800">
                    {(safetyCheck.reasons || []).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              ) : safetyCheck?.status === 'warning' ? (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-2">
                  <div className="font-bold flex items-center gap-1.5 text-amber-900">
                    <AlertTriangle size={14} className="shrink-0 text-amber-700" />
                    <span>Newer Changes Detected</span>
                  </div>
                  <p className="text-[11px] text-amber-900">{safetyCheck.reasons?.[0]}</p>
                  {Array.isArray(safetyCheck.newerLogs) && safetyCheck.newerLogs.length > 0 && (
                    <ul className="text-[11px] bg-white/80 rounded-lg p-2 border border-amber-200/80 space-y-1 max-h-28 overflow-y-auto">
                      {safetyCheck.newerLogs.map((nl) => (
                        <li key={nl.id} className="flex items-start justify-between gap-2">
                          <span className="font-medium text-ink-800">{nl.summary}</span>
                          <span className="text-[10px] text-ink-400 whitespace-nowrap">
                            {formatTimestamp(nl.created_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : safetyCheck?.status === 'safe' ? (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
                  <CheckCircle2 size={14} className="shrink-0 mt-0.5 text-emerald-700" />
                  <span>{safetyCheck.reasons?.[0]}</span>
                </div>
              ) : null}

              {revertError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{revertError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-sand-200">
                <button
                  type="button"
                  disabled={reverting}
                  onClick={() => setConfirmLog(null)}
                  className="px-4 py-2 rounded-xl bg-sand-100 hover:bg-sand-200 text-ink-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={reverting || safetyCheck?.loading || safetyCheck?.status === 'blocked'}
                  onClick={handleConfirmRevert}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-40 text-white font-bold shadow-xs cursor-pointer"
                >
                  {reverting ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                  {reverting
                    ? 'Reverting...'
                    : safetyCheck?.status === 'warning'
                    ? 'Revert Anyway'
                    : 'Yes, Revert Action'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Event Details & Snapshot Inspector Modal */}
      {inspectLog && (
        <div className="fixed inset-0 bg-primary-950/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] border border-sand-200 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-sand-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-ink-900">Activity Event Details</h3>
                <p className="text-[11px] text-ink-500 mt-0.5">
                  {formatTimestamp(inspectLog.created_at)} · {inspectLog.actor_name || 'Administrator'}
                  {inspectLog.actor_email ? ` (${inspectLog.actor_email})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-sand-50 border border-sand-200 space-y-1">
                <div className="font-bold text-ink-900">{inspectLog.summary}</div>
                <div className="text-[11px] text-ink-500 font-mono">
                  category={inspectLog.category} · action={inspectLog.action_type} · entity={inspectLog.entity_type}
                  {inspectLog.entity_id ? ` (${inspectLog.entity_id})` : ''}
                </div>
              </div>
              {inspectLoading ? (
                <div className="py-6 text-center text-ink-500">
                  <Loader2 size={16} className="animate-spin mx-auto mb-1.5 text-primary-700" />
                  Loading snapshots...
                </div>
              ) : (
                <>
                  {inspectLog.before_snapshot && (
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500 mb-1">
                        Before Snapshot
                      </div>
                      <pre className="p-3 rounded-xl bg-sand-50 border border-sand-200 text-[11px] text-ink-800 overflow-x-auto max-h-52">
                        {JSON.stringify(inspectLog.before_snapshot, null, 2)}
                      </pre>
                    </div>
                  )}
                  {inspectLog.after_snapshot && (
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500 mb-1">
                        After Snapshot
                      </div>
                      <pre className="p-3 rounded-xl bg-sand-50 border border-sand-200 text-[11px] text-ink-800 overflow-x-auto max-h-52">
                        {JSON.stringify(inspectLog.after_snapshot, null, 2)}
                      </pre>
                    </div>
                  )}
                  {!inspectLog.before_snapshot && !inspectLog.after_snapshot && (
                    <p className="text-ink-500 italic">No snapshot payload recorded for this event.</p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
