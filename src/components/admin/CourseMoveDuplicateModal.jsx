import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Copy,
  ArrowLeftRight,
  Loader2,
  AlertCircle,
  Check,
  ChevronDown,
} from 'lucide-react';

export default function CourseMoveDuplicateModal({
  isOpen,
  mode = 'duplicate', // 'duplicate' | 'move'
  course = null,
  pathways = [],
  onClose,
  onConfirm,
}) {
  const isDuplicate = mode === 'duplicate';

  const [newTitle, setNewTitle] = useState('');
  const [targetPathwayId, setTargetPathwayId] = useState('');
  const [targetSemester, setTargetSemester] = useState(1);
  const [targetStatus, setTargetStatus] = useState('draft');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !course) return;
    setErrorMsg('');
    setNewTitle(isDuplicate ? `${course.title} (Copy)` : course.title || '');
    setTargetPathwayId(course.pathway_id || course.category || pathways[0]?.id || '');
    setTargetSemester(Number(course.semester_number) || 1);
    setTargetStatus('draft');
  }, [isOpen, course, isDuplicate, pathways]);

  const selectedPathway = useMemo(
    () => pathways.find((p) => p.id === targetPathwayId || p.slug === targetPathwayId) || null,
    [pathways, targetPathwayId]
  );

  const isCohortTarget =
    selectedPathway?.type === 'cohort' ||
    selectedPathway?.programStructure === 'multi_semester' ||
    Number(selectedPathway?.semesters) > 1;

  const semesterCount = Math.max(1, Number(selectedPathway?.semesters) || 2);

  if (!isOpen || !course) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (isDuplicate && !newTitle.trim()) {
      setErrorMsg('Please enter a title for the duplicated course.');
      return;
    }
    if (!targetPathwayId) {
      setErrorMsg('Please select a target Academic Pathway.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onConfirm({
        mode,
        courseId: course.id,
        newTitle: newTitle.trim(),
        targetPathwayId,
        targetSemester: isCohortTarget ? Number(targetSemester) : 1,
        targetStatus,
      });
      if (res && res.success === false) {
        setErrorMsg(res.error || 'Operation failed.');
      } else {
        onClose();
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unexpected error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-primary-950/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-sand-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
              {isDuplicate ? <Copy size={16} /> : <ArrowLeftRight size={16} />}
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink-900 font-heading">
                {isDuplicate ? 'Duplicate Course Content' : 'Move Course to Pathway'}
              </h3>
              <p className="text-[11px] text-ink-500 truncate max-w-[260px]">
                {course.title}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isDuplicate ? (
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed">
              Copies all <strong>modules, lessons, videos, quizzes/exams, assignments, and handouts</strong> into a fresh course. <strong>Zero</strong> student enrollments, grades, or attendance records are copied.
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
              Moves this course and automatically updates its enrolled students and timetable slots to the target pathway.
            </div>
          )}

          {isDuplicate && (
            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1">
                New Course Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">
              Target Academic Pathway <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                required
                value={targetPathwayId}
                onChange={(e) => setTargetPathwayId(e.target.value)}
                className="w-full appearance-none pl-3 pr-9 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 cursor-pointer"
              >
                {pathways.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.academic_year || p.academicYear || 2026})
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" />
            </div>
          </div>

          {isCohortTarget && (
            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1">
                Target Semester
              </label>
              <div className="relative">
                <select
                  value={targetSemester}
                  onChange={(e) => setTargetSemester(Number(e.target.value))}
                  className="w-full appearance-none pl-3 pr-9 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 cursor-pointer"
                >
                  {Array.from({ length: semesterCount }, (_, i) => i + 1).map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" />
              </div>
            </div>
          )}

          {isDuplicate && (
            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1">
                Initial Status
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'draft', label: 'Draft (Recommended)' },
                  { id: 'active', label: 'Active Immediately' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTargetStatus(opt.id)}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      targetStatus === opt.id
                        ? 'bg-primary-900 text-white border-primary-900'
                        : 'bg-white text-ink-700 border-sand-300 hover:bg-sand-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-sand-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-ink-600 hover:bg-sand-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-55"
            >
              {submitting ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
              <span>
                {submitting
                  ? isDuplicate
                    ? 'Duplicating...'
                    : 'Moving...'
                  : isDuplicate
                  ? 'Duplicate Course'
                  : 'Move Course'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
