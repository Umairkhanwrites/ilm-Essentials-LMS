import React, { useState, useMemo } from 'react';
import {
  FileText,
  Plus,
  Pencil,
  Trash2,
  Calendar,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  X,
  Users,
  Search,
} from 'lucide-react';
import {
  useSupabaseAssignments,
  saveAssignmentSupabase,
  deleteAssignmentSupabase,
  gradeAssignmentSubmissionSupabase,
  resolveAssignmentFileUrl,
} from '../../hooks/useSupabaseData';

function formatDue(dueDate) {
  if (!dueDate) return 'No due date';
  try {
    return new Date(dueDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dueDate;
  }
}

export default function AdminAssignmentsManager({ courses = [], adminName = 'Faculty Administrator' }) {
  const { assignments, isLoading, refetch } = useSupabaseAssignments();

  const [courseFilter, setCourseFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formState, setFormState] = useState({
    course_id: '',
    title: '',
    instructions: '',
    due_date: '',
    max_points: 100,
    status: 'published',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Submissions review drawer state
  const [reviewingAssignment, setReviewingAssignment] = useState(null);
  const [gradingDrafts, setGradingDrafts] = useState({});
  const [savingGradeId, setSavingGradeId] = useState(null);

  const filteredAssignments = useMemo(() => {
    return (assignments || []).filter((a) => {
      const matchCourse = courseFilter === 'all' || a.course_id === courseFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        a.title?.toLowerCase().includes(q) ||
        a.course?.title?.toLowerCase().includes(q);
      return matchCourse && matchSearch;
    });
  }, [assignments, courseFilter, searchQuery]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormState({
      course_id: courses[0]?.id || '',
      title: '',
      instructions: '',
      due_date: '',
      max_points: 100,
      status: 'published',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (asg) => {
    setEditingId(asg.id);
    setFormState({
      course_id: asg.course_id || '',
      title: asg.title || '',
      instructions: asg.instructions || '',
      due_date: asg.due_date ? String(asg.due_date).slice(0, 10) : '',
      max_points: asg.max_points ?? 100,
      status: asg.status || 'published',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formState.course_id || !formState.title.trim()) {
      setFormError('Please select a course and enter an assignment title.');
      return;
    }
    setIsSaving(true);
    setFormError('');
    const res = await saveAssignmentSupabase({
      id: editingId,
      course_id: formState.course_id,
      title: formState.title,
      instructions: formState.instructions,
      due_date: formState.due_date ? new Date(`${formState.due_date}T23:59:00`).toISOString() : null,
      max_points: Number(formState.max_points) || 100,
      status: formState.status,
      created_by: adminName,
    });
    setIsSaving(false);

    if (!res.success) {
      setFormError(res.error || 'Failed to save assignment.');
      return;
    }

    setIsFormOpen(false);
    refetch();
  };

  const handleDelete = async (asg) => {
    if (!window.confirm(`Delete assignment "${asg.title}"? All student submissions for it will also be deleted.`)) {
      return;
    }
    await deleteAssignmentSupabase(asg.id);
    refetch();
  };

  const handleOpenFile = async (urlOrPath) => {
    const resolved = await resolveAssignmentFileUrl(urlOrPath);
    if (resolved) {
      window.open(resolved, '_blank', 'noopener,noreferrer');
    }
  };

  const handleGradeSave = async (sub, status = 'graded') => {
    const draft = gradingDrafts[sub.id] || {
      grade: sub.grade || '',
      feedback: sub.feedback || '',
    };
    setSavingGradeId(sub.id);
    const res = await gradeAssignmentSubmissionSupabase({
      submissionId: sub.id,
      grade: draft.grade,
      feedback: draft.feedback,
      status,
    });
    setSavingGradeId(null);
    if (res.success) {
      await refetch();
      setReviewingAssignment((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === sub.id ? { ...s, grade: draft.grade, feedback: draft.feedback, status } : s
          ),
        };
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-bold text-ink-900">Course Assignments</h2>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
            Create course assignments with deadlines and review student submissions.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B3324] hover:bg-[#072318] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
        >
          <Plus size={15} />
          <span>Create Assignment</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search assignments..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-sand-200 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20"
          />
        </div>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-sand-200 bg-white text-xs sm:text-sm font-medium text-ink-700"
        >
          <option value="all">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      {/* Assignments List */}
      {isLoading ? (
        <div className="p-10 text-center text-sm text-ink-500 bg-white rounded-2xl border border-sand-200">
          Loading assignments...
        </div>
      ) : filteredAssignments.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-sand-300 space-y-2">
          <FileText className="mx-auto h-10 w-10 text-sand-400" />
          <h3 className="font-heading font-bold text-base text-ink-900">No Assignments Created Yet</h3>
          <p className="text-xs text-ink-500 max-w-md mx-auto">
            Create your first course assignment and it will immediately appear in enrolled students&apos; &ldquo;Assignments Due&rdquo; card on their dashboard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredAssignments.map((asg) => {
            const subs = Array.isArray(asg.submissions) ? asg.submissions : [];
            const gradedCount = subs.filter((s) => s.status === 'graded').length;
            return (
              <div
                key={asg.id}
                className="p-4 sm:p-5 rounded-2xl bg-white border border-sand-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-primary-900 bg-sand-100 px-2.5 py-0.5 rounded-md border border-sand-200">
                      {asg.course?.title || asg.course_id}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        asg.status === 'published'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sand-200 text-ink-600'
                      }`}
                    >
                      {asg.status}
                    </span>
                  </div>
                  <h3 className="font-heading font-bold text-base text-ink-900">
                    {asg.title}
                  </h3>
                  {asg.instructions && (
                    <p className="text-xs text-ink-600 line-clamp-2">{asg.instructions}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-ink-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} /> Due: {formatDue(asg.due_date)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Award size={12} /> {asg.max_points} pts
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-primary-800">
                      <Users size={12} /> {subs.length} submitted ({gradedCount} graded)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReviewingAssignment(asg)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sand-100 hover:bg-sand-200 text-ink-800 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <CheckCircle2 size={13} />
                    <span>Submissions ({subs.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(asg)}
                    className="p-2 rounded-xl border border-sand-200 text-ink-600 hover:text-primary-800 hover:bg-sand-50 transition-colors cursor-pointer"
                    title="Edit Assignment"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(asg)}
                    className="p-2 rounded-xl border border-sand-200 text-ink-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Delete Assignment"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/50 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-sand-200 shadow-elevated overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-sand-200 bg-sand-50/70">
              <h3 className="font-heading font-bold text-base text-ink-900">
                {editingId ? 'Edit Assignment' : 'Create Course Assignment'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-ink-500 hover:bg-sand-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1">Course *</label>
                <select
                  value={formState.course_id}
                  onChange={(e) => setFormState((s) => ({ ...s, course_id: e.target.value }))}
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  required
                >
                  <option value="">Select course...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1">Title *</label>
                <input
                  type="text"
                  value={formState.title}
                  onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                  placeholder="e.g., Week 2 Surah Al-Fatiha Reflection"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1">Instructions</label>
                <textarea
                  rows={3}
                  value={formState.instructions}
                  onChange={(e) => setFormState((s) => ({ ...s, instructions: e.target.value }))}
                  placeholder="Explain what students should write or upload..."
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={formState.due_date}
                    onChange={(e) => setFormState((s) => ({ ...s, due_date: e.target.value }))}
                    className="w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">Max Points</label>
                  <input
                    type="number"
                    min="0"
                    value={formState.max_points}
                    onChange={(e) => setFormState((s) => ({ ...s, max_points: e.target.value }))}
                    className="w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">Status</label>
                  <select
                    value={formState.status}
                    onChange={(e) => setFormState((s) => ({ ...s, status: e.target.value }))}
                    className="w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>

              {formError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-sand-300 text-xs font-semibold text-ink-700 hover:bg-sand-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-[#0B3324] hover:bg-[#072318] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submissions Grading Modal */}
      {reviewingAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white border border-sand-200 shadow-elevated overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-sand-200 bg-sand-50/70">
              <div>
                <h3 className="font-heading font-bold text-base text-ink-900">
                  Submissions: {reviewingAssignment.title}
                </h3>
                <p className="text-xs text-ink-500">
                  {reviewingAssignment.course?.title} &bull; Due {formatDue(reviewingAssignment.due_date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingAssignment(null)}
                className="p-1.5 rounded-lg text-ink-500 hover:bg-sand-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {(!reviewingAssignment.submissions || reviewingAssignment.submissions.length === 0) ? (
                <div className="py-10 text-center text-xs text-ink-500">
                  No students have submitted this assignment yet.
                </div>
              ) : (
                reviewingAssignment.submissions.map((sub) => {
                  const draft = gradingDrafts[sub.id] || {
                    grade: sub.grade || '',
                    feedback: sub.feedback || '',
                  };
                  return (
                    <div key={sub.id} className="p-4 rounded-xl border border-sand-200 bg-sand-50/40 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm text-ink-900">
                            {sub.student?.name || 'Student'}
                          </p>
                          <p className="text-[11px] text-ink-500">
                            {sub.student?.email} &bull; Submitted {formatDue(sub.submitted_at)}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            sub.status === 'graded'
                              ? 'bg-emerald-100 text-emerald-800'
                              : sub.status === 'returned'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>

                      {sub.submission_text && (
                        <div className="p-3 rounded-lg bg-white border border-sand-200 text-xs text-ink-800 whitespace-pre-wrap">
                          {sub.submission_text}
                        </div>
                      )}

                      {sub.attachment_url && (
                        <button
                          type="button"
                          onClick={() => handleOpenFile(sub.attachment_url)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-800 hover:underline cursor-pointer"
                        >
                          <ExternalLink size={12} />
                          <span>Open Attachment ({sub.attachment_name || 'File'})</span>
                        </button>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                        <input
                          type="text"
                          value={draft.grade}
                          onChange={(e) =>
                            setGradingDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, grade: e.target.value },
                            }))
                          }
                          placeholder={`Grade (e.g. 90/${reviewingAssignment.max_points})`}
                          className="rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={draft.feedback}
                          onChange={(e) =>
                            setGradingDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, feedback: e.target.value },
                            }))
                          }
                          placeholder="Feedback for student..."
                          className="sm:col-span-2 rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={savingGradeId === sub.id}
                          onClick={() => handleGradeSave(sub, 'returned')}
                          className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer"
                        >
                          Return for Revision
                        </button>
                        <button
                          type="button"
                          disabled={savingGradeId === sub.id}
                          onClick={() => handleGradeSave(sub, 'graded')}
                          className="px-3 py-1.5 rounded-lg bg-[#0B3324] hover:bg-[#072318] text-white text-xs font-bold cursor-pointer"
                        >
                          {savingGradeId === sub.id ? 'Saving...' : 'Save Grade'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
