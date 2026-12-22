import React, { useState, useMemo, useEffect } from 'react';
import {
  FileText,
  Video,
  BookOpen,
  FileCheck,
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
  Layers,
  ArrowUpDown,
} from 'lucide-react';
import {
  useSupabaseAssignments,
  saveQuickLessonSupabase,
  deleteLessonSupabase,
  saveAssignmentSupabase,
  deleteAssignmentSupabase,
  gradeAssignmentSubmissionSupabase,
  resolveAssignmentFileUrl,
} from '../../hooks/useSupabaseData';

const TYPE_META = {
  video: {
    label: 'Video',
    fullLabel: 'Video Lecture',
    icon: Video,
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  reading: {
    label: 'Reading',
    fullLabel: 'Reading Text',
    icon: BookOpen,
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  assessment: {
    label: 'Quiz',
    fullLabel: 'Quiz / Assessment',
    icon: FileCheck,
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  assignment: {
    label: 'Assignment',
    fullLabel: 'Assignment',
    icon: FileText,
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
};

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export default function AdminLessonsAssignmentsManager({
  courses = [],
  adminName = 'Faculty Administrator',
  initialCourseId = null,
  autoOpenTrigger = 0,
  onContentChanged,
}) {
  const { assignments: sbAssignments, isLoading: asgLoading, refetch: refetchAssignments } = useSupabaseAssignments();

  const [courseFilter, setCourseFilter] = useState(initialCourseId || 'all');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'video' | 'reading' | 'assessment' | 'assignment'
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'course'

  // Quick Add / Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formState, setFormState] = useState({
    courseId: '',
    moduleId: '',
    newModuleTitle: '',
    type: 'video',
    title: '',
    durationMinutes: 45,
    videoUrl: '',
    readingNotes: '',
    assignmentInstructions: '',
    assignmentDueDate: '',
    assignmentMaxPoints: 100,
    passingScore: 70,
    quizQuestions: [],
  });
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Submissions Grading Modal State
  const [reviewingAssignment, setReviewingAssignment] = useState(null);
  const [gradingDrafts, setGradingDrafts] = useState({});
  const [savingGradeId, setSavingGradeId] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  // Sync when launched via Course Management "+ Content" shortcut
  useEffect(() => {
    if (initialCourseId) {
      setCourseFilter(initialCourseId);
    }
    if (autoOpenTrigger > 0) {
      openCreateModal(initialCourseId || courses[0]?.id || '', 'video');
    }
  }, [initialCourseId, autoOpenTrigger]);

  // Index live assignments by lesson_id and by id so submissions attach cleanly
  const assignmentsByLessonId = useMemo(() => {
    const map = {};
    (sbAssignments || []).forEach((a) => {
      if (a.lesson_id) map[a.lesson_id] = a;
    });
    return map;
  }, [sbAssignments]);

  // Build unified history list of ALL lessons + standalone assignments
  const unifiedItems = useMemo(() => {
    const list = [];

    (courses || []).forEach((course) => {
      (course.modules || []).forEach((mod, modIdx) => {
        (mod.lessons || []).forEach((les, lesIdx) => {
          const linkedAsg = assignmentsByLessonId[les.id] || null;
          const itemType = linkedAsg ? 'assignment' : les.type || 'video';
          list.push({
            key: `les_${les.id}`,
            kind: 'lesson',
            id: les.id,
            courseId: course.id,
            courseTitle: course.title,
            moduleId: mod.id,
            moduleTitle: mod.title || `Module ${modIdx + 1}`,
            moduleOrder: Number(mod.display_order) || modIdx + 1,
            lessonOrder: Number(les.display_order) || lesIdx + 1,
            type: itemType,
            title: les.title,
            duration: les.duration,
            durationMinutes: Number(les.duration_minutes) || 0,
            videoUrl: les.videoUrl || '',
            readingNotes: les.readingNotes || '',
            quizQuestions: les.quizQuestions || [],
            passingScore: parseInt(String(les.passingScore || '70').replace(/\D/g, ''), 10) || 70,
            assignmentId: linkedAsg?.id || les.assignmentId || null,
            assignmentInstructions: linkedAsg?.instructions ?? les.assignmentInstructions ?? '',
            assignmentDueDate: linkedAsg?.due_date || les.assignmentDueDate || null,
            assignmentMaxPoints: Number(linkedAsg?.max_points ?? les.assignmentMaxPoints) || 100,
            submissions: linkedAsg?.submissions || [],
            createdAt: les.created_at || linkedAsg?.created_at || null,
            rawAssignment: linkedAsg,
          });
        });
      });
    });

    // Also include standalone course assignments (not attached to a specific lesson_id)
    (sbAssignments || []).forEach((asg) => {
      if (asg.lesson_id) return;
      list.push({
        key: `asg_${asg.id}`,
        kind: 'standalone_assignment',
        id: asg.id,
        courseId: asg.course_id,
        courseTitle: asg.course?.title || asg.course_id,
        moduleId: null,
        moduleTitle: 'Course-Wide Assignment',
        moduleOrder: 999,
        lessonOrder: 999,
        type: 'assignment',
        title: asg.title,
        duration: 'Assignment',
        durationMinutes: 0,
        videoUrl: '',
        readingNotes: '',
        quizQuestions: [],
        passingScore: 70,
        assignmentId: asg.id,
        assignmentInstructions: asg.instructions || '',
        assignmentDueDate: asg.due_date || null,
        assignmentMaxPoints: Number(asg.max_points) || 100,
        submissions: asg.submissions || [],
        createdAt: asg.created_at || null,
        rawAssignment: asg,
      });
    });

    return list;
  }, [courses, sbAssignments, assignmentsByLessonId]);

  // Counts per type (respecting courseFilter)
  const typeCounts = useMemo(() => {
    const scoped =
      courseFilter === 'all'
        ? unifiedItems
        : unifiedItems.filter((i) => i.courseId === courseFilter);
    return {
      all: scoped.length,
      video: scoped.filter((i) => i.type === 'video').length,
      reading: scoped.filter((i) => i.type === 'reading').length,
      assessment: scoped.filter((i) => i.type === 'assessment').length,
      assignment: scoped.filter((i) => i.type === 'assignment').length,
    };
  }, [unifiedItems, courseFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const res = unifiedItems.filter((item) => {
      const matchCourse = courseFilter === 'all' || item.courseId === courseFilter;
      const matchType = typeFilter === 'all' || item.type === typeFilter;
      const matchSearch =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.courseTitle?.toLowerCase().includes(q) ||
        item.moduleTitle?.toLowerCase().includes(q);
      return matchCourse && matchType && matchSearch;
    });

    return [...res].sort((a, b) => {
      if (sortBy === 'newest') {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (tb !== ta) return tb - ta;
      }
      if (a.courseTitle !== b.courseTitle) return a.courseTitle.localeCompare(b.courseTitle);
      if (a.moduleOrder !== b.moduleOrder) return a.moduleOrder - b.moduleOrder;
      return a.lessonOrder - b.lessonOrder;
    });
  }, [unifiedItems, courseFilter, typeFilter, searchQuery, sortBy]);

  // Modules for currently selected course in modal
  const selectedCourseObj = useMemo(
    () => courses.find((c) => c.id === formState.courseId) || null,
    [courses, formState.courseId]
  );

  const openCreateModal = (presetCourseId = null, presetType = 'video') => {
    const targetCourseId =
      presetCourseId ||
      (courseFilter !== 'all' ? courseFilter : courses[0]?.id || '');
    const targetCourse = courses.find((c) => c.id === targetCourseId);
    const mods = targetCourse?.modules || [];
    const defaultModId = mods.length > 0 ? mods[mods.length - 1].id : '__new__';

    setEditingItem(null);
    setFormState({
      courseId: targetCourseId,
      moduleId: defaultModId,
      newModuleTitle: mods.length === 0 ? 'Module 1' : '',
      type: presetType,
      title: '',
      durationMinutes: 45,
      videoUrl: '',
      readingNotes: '',
      assignmentInstructions: '',
      assignmentDueDate: '',
      assignmentMaxPoints: 100,
      passingScore: 70,
      quizQuestions: [],
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormState({
      courseId: item.courseId,
      moduleId: item.moduleId || '__new__',
      newModuleTitle: '',
      type: item.type || 'video',
      title: item.title || '',
      durationMinutes: item.durationMinutes || 45,
      videoUrl: item.videoUrl || '',
      readingNotes: item.readingNotes || '',
      assignmentInstructions: item.assignmentInstructions || '',
      assignmentDueDate: item.assignmentDueDate ? String(item.assignmentDueDate).slice(0, 10) : '',
      assignmentMaxPoints: item.assignmentMaxPoints || 100,
      passingScore: item.passingScore || 70,
      quizQuestions: Array.isArray(item.quizQuestions) ? item.quizQuestions : [],
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleCourseChangeInModal = (newCourseId) => {
    const crs = courses.find((c) => c.id === newCourseId);
    const mods = crs?.modules || [];
    setFormState((s) => ({
      ...s,
      courseId: newCourseId,
      moduleId: mods.length > 0 ? mods[mods.length - 1].id : '__new__',
      newModuleTitle: mods.length === 0 ? 'Module 1' : '',
    }));
  };

  const handleAddQuizQ = () => {
    setFormState((s) => ({
      ...s,
      quizQuestions: [
        ...s.quizQuestions,
        {
          id: `q_${Date.now()}`,
          question: '',
          options: ['', '', '', ''],
          correctIndex: 0,
          explanation: '',
        },
      ],
    }));
  };

  const handleUpdateQuizQ = (idx, field, val) => {
    setFormState((s) => ({
      ...s,
      quizQuestions: s.quizQuestions.map((q, i) => (i === idx ? { ...q, [field]: val } : q)),
    }));
  };

  const handleUpdateQuizOption = (qIdx, optIdx, val) => {
    setFormState((s) => ({
      ...s,
      quizQuestions: s.quizQuestions.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...(q.options || ['', '', '', ''])];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      }),
    }));
  };

  const handleRemoveQuizQ = (idx) => {
    setFormState((s) => ({
      ...s,
      quizQuestions: s.quizQuestions.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formState.courseId || !formState.title.trim()) {
      setFormError('Please select a course and enter a title.');
      return;
    }

    setIsSaving(true);
    setFormError('');

    let res;
    if (editingItem?.kind === 'standalone_assignment') {
      res = await saveAssignmentSupabase({
        id: editingItem.id,
        course_id: formState.courseId,
        title: formState.title,
        instructions: formState.assignmentInstructions,
        due_date: formState.assignmentDueDate
          ? new Date(`${formState.assignmentDueDate}T23:59:00`).toISOString()
          : null,
        max_points: Number(formState.assignmentMaxPoints) || 100,
        status: 'published',
        created_by: adminName,
      });
    } else {
      res = await saveQuickLessonSupabase({
        id: editingItem?.id || null,
        courseId: formState.courseId,
        moduleId: formState.moduleId === '__new__' ? null : formState.moduleId,
        newModuleTitle: formState.moduleId === '__new__' ? formState.newModuleTitle : '',
        title: formState.title,
        type: formState.type,
        durationMinutes: formState.durationMinutes,
        videoUrl: formState.videoUrl,
        readingNotes: formState.readingNotes,
        assignmentInstructions: formState.assignmentInstructions,
        assignmentDueDate: formState.assignmentDueDate,
        assignmentMaxPoints: formState.assignmentMaxPoints,
        quizQuestions: formState.quizQuestions,
        passingScore: formState.passingScore,
        adminName,
      });
    }

    setIsSaving(false);

    if (!res.success) {
      setFormError(res.error || 'Failed to save content.');
      return;
    }

    setIsFormOpen(false);
    await Promise.all([refetchAssignments(), onContentChanged?.()]);
    showToast(editingItem ? `Updated "${formState.title}"` : `Published "${formState.title}"`);
  };

  const handleDelete = async (item) => {
    const label = TYPE_META[item.type]?.fullLabel || 'item';
    if (!window.confirm(`Delete ${label} "${item.title}"? This cannot be undone.`)) {
      return;
    }
    if (item.kind === 'standalone_assignment') {
      await deleteAssignmentSupabase(item.id);
    } else {
      await deleteLessonSupabase(item.id);
    }
    await Promise.all([refetchAssignments(), onContentChanged?.()]);
    showToast(`Deleted "${item.title}"`);
  };

  const handleOpenFile = async (urlOrPath) => {
    const resolved = await resolveAssignmentFileUrl(urlOrPath);
    if (resolved) window.open(resolved, '_blank', 'noopener,noreferrer');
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
      await refetchAssignments();
      setReviewingAssignment((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === sub.id ? { ...s, grade: draft.grade, feedback: draft.feedback, status } : s
          ),
        };
      });
      showToast('Submission grade saved.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-bold text-ink-900">
            Lessons &amp; Assignments
          </h2>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
            Quickly publish lectures, readings, quizzes, or assignments to any course and track your complete content history.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {toastMsg && (
            <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
              {toastMsg}
            </span>
          )}
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B3324] hover:bg-[#072318] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>Add Lesson / Assignment</span>
          </button>
        </div>
      </div>

      {/* Type Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'All Content', count: typeCounts.all },
          { id: 'video', label: 'Videos', count: typeCounts.video },
          { id: 'reading', label: 'Readings', count: typeCounts.reading },
          { id: 'assessment', label: 'Quizzes', count: typeCounts.assessment },
          { id: 'assignment', label: 'Assignments', count: typeCounts.assignment },
        ].map((tab) => {
          const active = typeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B3324] text-white border-[#0B3324]'
                  : 'bg-white text-ink-700 border-sand-200 hover:bg-sand-50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-sand-100 text-ink-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Course Filter & Sort Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search lessons, modules, or assignments..."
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
        <button
          type="button"
          onClick={() => setSortBy((prev) => (prev === 'newest' ? 'course' : 'newest'))}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-sand-200 bg-white hover:bg-sand-50 text-xs font-semibold text-ink-700 cursor-pointer shrink-0"
          title="Toggle sort order"
        >
          <ArrowUpDown size={13} />
          <span>{sortBy === 'newest' ? 'Newest Added' : 'Course Order'}</span>
        </button>
      </div>

      {/* Content History List */}
      {asgLoading && unifiedItems.length === 0 ? (
        <div className="p-10 text-center text-sm text-ink-500 bg-white rounded-2xl border border-sand-200">
          Loading course content history...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-sand-300 space-y-2">
          <Layers className="mx-auto h-10 w-10 text-sand-400" />
          <h3 className="font-heading font-bold text-base text-ink-900">
            No Content Found
          </h3>
          <p className="text-xs text-ink-500 max-w-md mx-auto">
            Click &ldquo;Add Lesson / Assignment&rdquo; above to publish a video lecture, reading, quiz, or assignment directly to any course.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const meta = TYPE_META[item.type] || TYPE_META.video;
            const TypeIcon = meta.icon;
            const subs = item.submissions || [];
            const gradedCount = subs.filter((s) => s.status === 'graded').length;

            return (
              <div
                key={item.key}
                className="p-4 rounded-2xl bg-white border border-sand-200 hover:border-sand-300 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3 transition-all"
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-primary-900 bg-sand-100 px-2.5 py-0.5 rounded-md border border-sand-200">
                      {item.courseTitle}
                    </span>
                    <span className="text-[11px] text-ink-500 font-medium">
                      {item.moduleTitle}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                    >
                      <TypeIcon size={10} />
                      {meta.label}
                    </span>
                  </div>

                  <h3 className="font-heading font-bold text-sm sm:text-base text-ink-900 truncate">
                    {item.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-ink-500 pt-0.5">
                    {item.createdAt && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={11} /> Added {formatDate(item.createdAt)}
                      </span>
                    )}
                    {item.type === 'assignment' ? (
                      <>
                        {item.assignmentDueDate && (
                          <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                            <Clock size={11} /> Due {formatDate(item.assignmentDueDate)}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Award size={11} /> {item.assignmentMaxPoints} pts
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-primary-800">
                          <Users size={11} /> {subs.length} submitted ({gradedCount} graded)
                        </span>
                      </>
                    ) : item.type === 'assessment' ? (
                      <span>
                        {item.quizQuestions?.length || 0} questions &bull; Pass {item.passingScore}%
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} /> {item.duration || '45 min'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.type === 'assignment' && item.rawAssignment && (
                    <button
                      type="button"
                      onClick={() => setReviewingAssignment(item.rawAssignment)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sand-100 hover:bg-sand-200 text-ink-800 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <CheckCircle2 size={13} />
                      <span>Submissions ({subs.length})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="p-2 rounded-xl border border-sand-200 text-ink-600 hover:text-primary-800 hover:bg-sand-50 transition-colors cursor-pointer"
                    title="Edit"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-2 rounded-xl border border-sand-200 text-ink-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Add / Edit Content Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-ink-950/50 backdrop-blur-xs">
          <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-sand-200 shadow-elevated overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-sand-200 bg-sand-50/70">
              <h3 className="font-heading font-bold text-base text-ink-900">
                {editingItem ? 'Edit Course Content' : 'Add Lesson or Assignment'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-ink-500 hover:bg-sand-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Content Type Selector (4 one-click pills) */}
              {editingItem?.kind !== 'standalone_assignment' && (
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1.5">
                    Content Type
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(TYPE_META).map(([key, meta]) => {
                      const Icon = meta.icon;
                      const active = formState.type === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setFormState((s) => ({ ...s, type: key }))}
                          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#0B3324] text-white border-[#0B3324] shadow-2xs'
                              : 'bg-white text-ink-700 border-sand-200 hover:bg-sand-50'
                          }`}
                        >
                          <Icon size={13} />
                          <span>{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Course & Module */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">Course *</label>
                  <select
                    value={formState.courseId}
                    onChange={(e) => handleCourseChangeInModal(e.target.value)}
                    disabled={Boolean(editingItem)}
                    className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm bg-white disabled:bg-sand-100"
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

                {editingItem?.kind !== 'standalone_assignment' && (
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">Module</label>
                    <select
                      value={formState.moduleId}
                      onChange={(e) => setFormState((s) => ({ ...s, moduleId: e.target.value }))}
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm bg-white"
                    >
                      {(selectedCourseObj?.modules || []).map((m, idx) => (
                        <option key={m.id} value={m.id}>
                          {m.title || `Module ${idx + 1}`}
                        </option>
                      ))}
                      <option value="__new__">+ Create New Module</option>
                    </select>
                  </div>
                )}
              </div>

              {formState.moduleId === '__new__' && editingItem?.kind !== 'standalone_assignment' && (
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">
                    New Module Title
                  </label>
                  <input
                    type="text"
                    value={formState.newModuleTitle}
                    onChange={(e) => setFormState((s) => ({ ...s, newModuleTitle: e.target.value }))}
                    placeholder="e.g., Week 2: Foundations of Grammar"
                    className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              )}

              {/* Title & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={formState.type === 'assignment' ? 'sm:col-span-3' : 'sm:col-span-2'}>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">Title *</label>
                  <input
                    type="text"
                    value={formState.title}
                    onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                    placeholder={
                      formState.type === 'assignment'
                        ? 'e.g., Week 2 Reflection Assignment'
                        : formState.type === 'assessment'
                        ? 'e.g., Module 1 Comprehension Quiz'
                        : 'e.g., Lesson 5: Rules of Noon Sakinah'
                    }
                    className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                    required
                  />
                </div>
                {formState.type !== 'assignment' && (
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">
                      Duration (min)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formState.durationMinutes}
                      onChange={(e) => setFormState((s) => ({ ...s, durationMinutes: e.target.value }))}
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                )}
              </div>

              {/* VIDEO FIELDS */}
              {formState.type === 'video' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">
                      Bunny Stream / Video Embed URL
                    </label>
                    <input
                      type="url"
                      value={formState.videoUrl}
                      onChange={(e) => setFormState((s) => ({ ...s, videoUrl: e.target.value }))}
                      placeholder="https://iframe.mediadelivery.net/embed/..."
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">
                      Lecture Notes (optional)
                    </label>
                    <textarea
                      rows={2}
                      value={formState.readingNotes}
                      onChange={(e) => setFormState((s) => ({ ...s, readingNotes: e.target.value }))}
                      placeholder="Key takeaways or notes for students..."
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              )}

              {/* READING FIELDS */}
              {formState.type === 'reading' && (
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">
                    Reading Text / Study Notes
                  </label>
                  <textarea
                    rows={5}
                    value={formState.readingNotes}
                    onChange={(e) => setFormState((s) => ({ ...s, readingNotes: e.target.value }))}
                    placeholder="Paste reading material, commentary, or study guide..."
                    className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              )}

              {/* ASSIGNMENT FIELDS */}
              {formState.type === 'assignment' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">
                      Assignment Prompt / Instructions
                    </label>
                    <textarea
                      rows={3}
                      value={formState.assignmentInstructions}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, assignmentInstructions: e.target.value }))
                      }
                      placeholder="Explain what students should write or upload..."
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-ink-800 mb-1">
                        Due Date (optional)
                      </label>
                      <input
                        type="date"
                        value={formState.assignmentDueDate}
                        onChange={(e) =>
                          setFormState((s) => ({ ...s, assignmentDueDate: e.target.value }))
                        }
                        className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink-800 mb-1">
                        Max Points
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formState.assignmentMaxPoints}
                        onChange={(e) =>
                          setFormState((s) => ({ ...s, assignmentMaxPoints: e.target.value }))
                        }
                        className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* QUIZ FIELDS */}
              {formState.type === 'assessment' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-ink-800">Passing Score (%):</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formState.passingScore}
                        onChange={(e) => setFormState((s) => ({ ...s, passingScore: e.target.value }))}
                        className="w-16 rounded-lg border border-sand-300 px-2 py-1 text-xs text-center"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddQuizQ}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold cursor-pointer"
                    >
                      <Plus size={12} /> Add Question
                    </button>
                  </div>

                  {formState.quizQuestions.length === 0 ? (
                    <p className="text-xs text-ink-500 bg-sand-50 border border-dashed border-sand-300 rounded-xl p-4 text-center">
                      Click &ldquo;Add Question&rdquo; to add multiple-choice quiz questions.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {formState.quizQuestions.map((q, qIdx) => (
                        <div key={q.id || qIdx} className="p-3 rounded-xl bg-sand-50 border border-sand-200 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-ink-700">Question {qIdx + 1}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveQuizQ(qIdx)}
                              className="text-ink-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={q.question || ''}
                            onChange={(e) => handleUpdateQuizQ(qIdx, 'question', e.target.value)}
                            placeholder="Enter question text..."
                            className="w-full rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {(q.options || ['', '', '', '']).map((opt, oIdx) => (
                              <div key={oIdx} className="flex items-center gap-1.5">
                                <input
                                  type="radio"
                                  name={`correct_${qIdx}`}
                                  checked={Number(q.correctIndex) === oIdx}
                                  onChange={() => handleUpdateQuizQ(qIdx, 'correctIndex', oIdx)}
                                  title="Mark as correct option"
                                />
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) => handleUpdateQuizOption(qIdx, oIdx, e.target.value)}
                                  placeholder={`Option ${oIdx + 1}`}
                                  className="flex-1 rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {formError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-sand-100">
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
                  {isSaving ? 'Saving...' : editingItem ? 'Save Changes' : 'Publish Now'}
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
                  {reviewingAssignment.course?.title} &bull; Due {formatDate(reviewingAssignment.due_date)}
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
              {!reviewingAssignment.submissions || reviewingAssignment.submissions.length === 0 ? (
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
                            {sub.student?.email} &bull; Submitted {formatDate(sub.submitted_at)}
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
