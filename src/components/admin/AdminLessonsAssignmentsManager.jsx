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
  ArrowLeft,
  UploadCloud,
  Paperclip,
  Download,
} from 'lucide-react';
import {
  useSupabaseAssignments,
  saveQuickLessonSupabase,
  deleteLessonSupabase,
  saveAssignmentSupabase,
  deleteAssignmentSupabase,
  gradeAssignmentSubmissionSupabase,
  purgeSubmissionFileSupabase,
  resolveAssignmentFileUrl,
  uploadAssignmentPromptFileSupabase,
  uploadCourseResourceSupabase,
  deleteCourseResourceSupabase,
  useCourseResources,
  resolveLibraryPdfUrl,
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

const SUBMISSION_MODE_LABELS = {
  written: 'Written Answer Only',
  file: 'File Upload Only',
  both: 'Written + File Upload',
};

const ADMIN_PROMPT_MAX_MB = 10;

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
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  // Full-Page Composer State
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
    assignmentAttachmentUrl: null,
    assignmentAttachmentName: null,
    assignmentSubmissionMode: 'both',
    assignmentMaxFileSizeMb: 5,
    passingScore: 70,
    quizQuestions: [],
  });
  const [pendingPromptFile, setPendingPromptFile] = useState(null);
  const [queuedHandouts, setQueuedHandouts] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const {
    resources: existingHandouts,
    refetch: refetchHandouts,
  } = useCourseResources(
    isFormOpen ? formState.courseId : null,
    isFormOpen && editingItem?.kind === 'lesson' ? editingItem.id : null
  );

  // Submissions Grading Modal State
  const [reviewingAssignment, setReviewingAssignment] = useState(null);
  const [gradingDrafts, setGradingDrafts] = useState({});
  const [savingGradeId, setSavingGradeId] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  useEffect(() => {
    if (initialCourseId) {
      setCourseFilter(initialCourseId);
    }
    if (autoOpenTrigger > 0) {
      openCreatePage(initialCourseId || courses[0]?.id || '', 'video');
    }
  }, [initialCourseId, autoOpenTrigger]);

  const assignmentsByLessonId = useMemo(() => {
    const map = {};
    (sbAssignments || []).forEach((a) => {
      if (a.lesson_id) map[a.lesson_id] = a;
    });
    return map;
  }, [sbAssignments]);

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
            assignmentAttachmentUrl: linkedAsg?.attachment_url ?? les.assignmentAttachmentUrl ?? null,
            assignmentAttachmentName: linkedAsg?.attachment_name ?? les.assignmentAttachmentName ?? null,
            assignmentSubmissionMode: linkedAsg?.submission_mode || les.assignmentSubmissionMode || 'both',
            assignmentMaxFileSizeMb: Number(linkedAsg?.max_file_size_mb ?? les.assignmentMaxFileSizeMb) || 5,
            submissions: linkedAsg?.submissions || [],
            createdAt: les.created_at || linkedAsg?.created_at || null,
            rawAssignment: linkedAsg,
          });
        });
      });
    });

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
        assignmentAttachmentUrl: asg.attachment_url || null,
        assignmentAttachmentName: asg.attachment_name || null,
        assignmentSubmissionMode: asg.submission_mode || 'both',
        assignmentMaxFileSizeMb: Number(asg.max_file_size_mb) || 5,
        submissions: asg.submissions || [],
        createdAt: asg.created_at || null,
        rawAssignment: asg,
      });
    });

    return list;
  }, [courses, sbAssignments, assignmentsByLessonId]);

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

  const selectedCourseObj = useMemo(
    () => courses.find((c) => c.id === formState.courseId) || null,
    [courses, formState.courseId]
  );

  const openCreatePage = (presetCourseId = null, presetType = 'video') => {
    const targetCourseId =
      presetCourseId ||
      (courseFilter !== 'all' ? courseFilter : courses[0]?.id || '');
    const targetCourse = courses.find((c) => c.id === targetCourseId);
    const mods = targetCourse?.modules || [];
    const defaultModId = mods.length > 0 ? mods[mods.length - 1].id : '__new__';

    setEditingItem(null);
    setPendingPromptFile(null);
    setQueuedHandouts([]);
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
      assignmentAttachmentUrl: null,
      assignmentAttachmentName: null,
      assignmentSubmissionMode: 'both',
      assignmentMaxFileSizeMb: 5,
      passingScore: 70,
      quizQuestions: [],
    });
    setFormError('');
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditPage = (item) => {
    setEditingItem(item);
    setPendingPromptFile(null);
    setQueuedHandouts([]);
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
      assignmentAttachmentUrl: item.assignmentAttachmentUrl || null,
      assignmentAttachmentName: item.assignmentAttachmentName || null,
      assignmentSubmissionMode: item.assignmentSubmissionMode || 'both',
      assignmentMaxFileSizeMb: item.assignmentMaxFileSizeMb || 5,
      passingScore: item.passingScore || 70,
      quizQuestions: Array.isArray(item.quizQuestions) ? item.quizQuestions : [],
    });
    setFormError('');
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCourseChangeInForm = (newCourseId) => {
    const crs = courses.find((c) => c.id === newCourseId);
    const mods = crs?.modules || [];
    setFormState((s) => ({
      ...s,
      courseId: newCourseId,
      moduleId: mods.length > 0 ? mods[mods.length - 1].id : '__new__',
      newModuleTitle: mods.length === 0 ? 'Module 1' : '',
    }));
  };

  const handlePromptFileChange = (e) => {
    const file = e.target.files?.[0];
    setFormError('');
    if (!file) return;
    if (file.size > ADMIN_PROMPT_MAX_MB * 1024 * 1024) {
      setFormError(
        `Attachment exceeds the ${ADMIN_PROMPT_MAX_MB} MB limit (selected file is ${(file.size / (1024 * 1024)).toFixed(1)} MB).`
      );
      return;
    }
    setPendingPromptFile(file);
  };

  const handleAddQuizQ = () => {
    setFormState((s) => ({
      ...s,
      quizQuestions: [
        ...s.quizQuestions,
        {
          id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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

    let finalAttachmentUrl = formState.assignmentAttachmentUrl || null;
    let finalAttachmentName = formState.assignmentAttachmentName || null;

    // Upload admin assignment worksheet/file if selected
    if (formState.type === 'assignment' && pendingPromptFile) {
      const upRes = await uploadAssignmentPromptFileSupabase(
        pendingPromptFile,
        formState.courseId,
        ADMIN_PROMPT_MAX_MB
      );
      if (!upRes.success) {
        setIsSaving(false);
        setFormError(upRes.error || 'Failed to upload assignment file.');
        return;
      }
      finalAttachmentUrl = upRes.storagePath;
      finalAttachmentName = upRes.fileName;
    }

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
        attachment_url: finalAttachmentUrl,
        attachment_name: finalAttachmentName,
        submission_mode: formState.assignmentSubmissionMode || 'both',
        max_file_size_mb: Number(formState.assignmentMaxFileSizeMb) || 5,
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
        assignmentAttachmentUrl: finalAttachmentUrl,
        assignmentAttachmentName: finalAttachmentName,
        assignmentSubmissionMode: formState.assignmentSubmissionMode || 'both',
        assignmentMaxFileSizeMb: Number(formState.assignmentMaxFileSizeMb) || 5,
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

    // Upload any queued Downloadable Handouts & Reading Materials
    const savedLessonId =
      editingItem?.kind === 'standalone_assignment' ? null : (res.data?.id || editingItem?.id || null);
    if (queuedHandouts.length > 0) {
      for (const h of queuedHandouts) {
        const hRes = await uploadCourseResourceSupabase({
          file: h.file,
          courseId: formState.courseId,
          lessonId: savedLessonId,
          title: h.title,
          maxMb: 15,
        });
        if (!hRes.success) {
          setFormError(`Saved lesson, but handout "${h.title}" failed: ${hRes.error}`);
          setIsSaving(false);
          return;
        }
      }
    }

    setIsFormOpen(false);
    setPendingPromptFile(null);
    setQueuedHandouts([]);
    await Promise.all([refetchAssignments(), refetchHandouts(), onContentChanged?.()]);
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

  const handlePurgeSubmissionFile = async (sub) => {
    if (!window.confirm(`Remove the uploaded file for ${sub.student?.name || 'this student'}? Their grade and feedback will remain saved.`)) {
      return;
    }
    const res = await purgeSubmissionFileSupabase(sub.id, sub.attachment_url);
    if (res.success) {
      await refetchAssignments();
      setReviewingAssignment((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === sub.id
              ? { ...s, attachment_url: null, attachment_name: null, file_purged_at: new Date().toISOString() }
              : s
          ),
        };
      });
      showToast('Submission file removed to free storage.');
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

  // =========================================================================
  // FULL-PAGE DEDICATED COMPOSER VIEW (Add / Edit Lesson, Quiz, or Assignment)
  // =========================================================================
  if (isFormOpen) {
    return (
      <div className="space-y-6">
        {/* Top Back & Action Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-sand-200">
          <div>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-primary-900 mb-1.5 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Back to Lessons &amp; Assignments</span>
            </button>
            <h2 className="font-heading text-2xl font-bold text-ink-900">
              {editingItem ? 'Edit Course Content' : 'Create New Lesson or Assignment'}
            </h2>
            <p className="text-xs text-ink-500 mt-0.5">
              Changes sync immediately to enrolled students&apos; courses and dashboard.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-sand-300 text-xs font-semibold text-ink-700 hover:bg-sand-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="px-5 py-2.5 rounded-xl bg-[#0B3324] hover:bg-[#072318] disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              {isSaving ? 'Saving...' : editingItem ? 'Save Changes' : 'Publish Now'}
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* 1. Content Type Selector */}
          {editingItem?.kind !== 'standalone_assignment' && (
            <div className="p-5 rounded-2xl bg-sand-50/60 border border-sand-200 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-ink-600">
                1. Choose Content Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(TYPE_META).map(([key, meta]) => {
                  const Icon = meta.icon;
                  const active = formState.type === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFormState((s) => ({ ...s, type: key }))}
                      className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0B3324] text-white border-[#0B3324] shadow-sm'
                          : 'bg-white text-ink-700 border-sand-200 hover:border-primary-400 hover:bg-white'
                      }`}
                    >
                      <Icon size={15} />
                      <span>{meta.fullLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Course, Module & Title */}
          <div className="p-5 rounded-2xl bg-white border border-sand-200 space-y-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-ink-600">
              2. Placement &amp; Basic Details
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1">Course *</label>
                <select
                  value={formState.courseId}
                  onChange={(e) => handleCourseChangeInForm(e.target.value)}
                  disabled={Boolean(editingItem)}
                  className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm bg-white disabled:bg-sand-100"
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
                    className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm bg-white"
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
                  className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className={formState.type === 'assignment' ? 'md:col-span-4' : 'md:col-span-3'}>
                <label className="block text-xs font-semibold text-ink-800 mb-1">Title *</label>
                <input
                  type="text"
                  value={formState.title}
                  onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                  placeholder={
                    formState.type === 'assignment'
                      ? 'e.g., Week 2 Reflection & Worksheet Assignment'
                      : formState.type === 'assessment'
                      ? 'e.g., Module 1 Comprehension Quiz'
                      : 'e.g., Lesson 5: Rules of Noon Sakinah'
                  }
                  className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
                  required
                />
              </div>
              {formState.type !== 'assignment' && (
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formState.durationMinutes}
                    onChange={(e) => setFormState((s) => ({ ...s, durationMinutes: e.target.value }))}
                    className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 3. Type-Specific Content Area */}
          <div className="p-5 rounded-2xl bg-white border border-sand-200 space-y-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-ink-600">
              3. {TYPE_META[formState.type]?.fullLabel || 'Content'} Details
            </label>

            {/* VIDEO */}
            {formState.type === 'video' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">
                    Bunny Stream / Video Embed URL
                  </label>
                  <input
                    type="url"
                    value={formState.videoUrl}
                    onChange={(e) => setFormState((s) => ({ ...s, videoUrl: e.target.value }))}
                    placeholder="https://iframe.mediadelivery.net/embed/..."
                    className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">
                    Lecture Notes (optional)
                  </label>
                  <textarea
                    rows={5}
                    value={formState.readingNotes}
                    onChange={(e) => setFormState((s) => ({ ...s, readingNotes: e.target.value }))}
                    placeholder="Key takeaways, Arabic vocabulary, or notes for students..."
                    className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            )}

            {/* READING */}
            {formState.type === 'reading' && (
              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1">
                  Reading Text / Study Guide
                </label>
                <textarea
                  rows={12}
                  value={formState.readingNotes}
                  onChange={(e) => setFormState((s) => ({ ...s, readingNotes: e.target.value }))}
                  placeholder="Write or paste the full reading text, commentary, or study guide..."
                  className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm leading-relaxed"
                />
              </div>
            )}

            {/* ASSIGNMENT */}
            {formState.type === 'assignment' && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">
                    Assignment Prompt &amp; Instructions
                  </label>
                  <textarea
                    rows={5}
                    value={formState.assignmentInstructions}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, assignmentInstructions: e.target.value }))
                    }
                    placeholder="Write clear instructions for students (e.g., download the attached worksheet, answer questions 1–5, and submit below)..."
                    className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm leading-relaxed"
                  />
                </div>

                {/* Admin Downloadable Attachment for Students */}
                <div className="p-4 rounded-xl bg-sand-50 border border-sand-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-ink-800 flex items-center gap-1.5">
                      <Paperclip size={13} className="text-primary-800" />
                      <span>Attach Assignment File for Students to Download (optional)</span>
                    </label>
                    <span className="text-[11px] text-ink-500">Max {ADMIN_PROMPT_MAX_MB} MB</span>
                  </div>

                  {(pendingPromptFile || formState.assignmentAttachmentUrl) && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-sand-300 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText size={14} className="text-primary-800 shrink-0" />
                        <span className="font-medium text-ink-900 truncate">
                          {pendingPromptFile
                            ? `${pendingPromptFile.name} (${(pendingPromptFile.size / 1024).toFixed(1)} KB — ready to upload)`
                            : formState.assignmentAttachmentName || 'Attached File'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!pendingPromptFile && formState.assignmentAttachmentUrl && (
                          <button
                            type="button"
                            onClick={() => handleOpenFile(formState.assignmentAttachmentUrl)}
                            className="text-primary-800 hover:underline font-semibold cursor-pointer"
                          >
                            Preview
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPendingPromptFile(null);
                            setFormState((s) => ({
                              ...s,
                              assignmentAttachmentUrl: null,
                              assignmentAttachmentName: null,
                            }));
                          }}
                          className="text-red-600 hover:underline font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}

                  <label className="flex items-center justify-center gap-2 p-4 rounded-xl border border-dashed border-sand-300 bg-white hover:bg-sand-50 transition-colors cursor-pointer text-xs text-ink-700">
                    <UploadCloud size={16} className="text-primary-800" />
                    <span>
                      {pendingPromptFile || formState.assignmentAttachmentUrl
                        ? 'Replace attached file (PDF, DOCX, Image)'
                        : 'Click to attach worksheet / PDF / DOCX for students to download'}
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={handlePromptFileChange}
                    />
                  </label>
                </div>

                {/* Student Submission Mode & Upload Limit */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2 space-y-1.5">
                    <label className="block text-xs font-semibold text-ink-800">
                      How Should Students Submit?
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        { id: 'written', title: 'Written Only', desc: 'Text box only' },
                        { id: 'file', title: 'File Upload Only', desc: 'Must attach a file' },
                        { id: 'both', title: 'Written + File', desc: 'Text & optional file' },
                      ].map((mode) => {
                        const active = formState.assignmentSubmissionMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() =>
                              setFormState((s) => ({ ...s, assignmentSubmissionMode: mode.id }))
                            }
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-primary-50 border-primary-700 ring-1 ring-primary-700/20'
                                : 'bg-white border-sand-200 hover:border-sand-300'
                            }`}
                          >
                            <p className="text-xs font-bold text-ink-900">{mode.title}</p>
                            <p className="text-[11px] text-ink-500 mt-0.5">{mode.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1.5">
                      Max Student File Size
                    </label>
                    <select
                      value={formState.assignmentMaxFileSizeMb}
                      disabled={formState.assignmentSubmissionMode === 'written'}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          assignmentMaxFileSizeMb: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm bg-white disabled:bg-sand-100 disabled:text-ink-400"
                    >
                      <option value={2}>2 MB</option>
                      <option value={5}>5 MB (Recommended)</option>
                      <option value={10}>10 MB</option>
                      <option value={20}>20 MB</option>
                    </select>
                    <p className="text-[11px] text-ink-500 mt-1">
                      Prevents oversized student uploads.
                    </p>
                  </div>
                </div>

                {/* Due Date & Points */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                      className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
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
                      className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* QUIZ */}
            {formState.type === 'assessment' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-ink-800">Passing Score (%):</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={formState.passingScore}
                      onChange={(e) => setFormState((s) => ({ ...s, passingScore: e.target.value }))}
                      className="w-20 rounded-xl border border-sand-300 px-3 py-1.5 text-sm text-center"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddQuizQ}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus size={14} /> Add Question
                  </button>
                </div>

                {formState.quizQuestions.length === 0 ? (
                  <div className="p-8 text-center rounded-xl bg-sand-50 border border-dashed border-sand-300 text-xs text-ink-500">
                    No questions added yet. Click &ldquo;Add Question&rdquo; above to build your quiz.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {formState.quizQuestions.map((q, qIdx) => (
                      <div key={q.id || qIdx} className="p-4 rounded-xl bg-sand-50 border border-sand-200 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-primary-900">
                            Question {qIdx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveQuizQ(qIdx)}
                            className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline cursor-pointer"
                          >
                            <Trash2 size={13} /> Remove
                          </button>
                        </div>
                        <input
                          type="text"
                          value={q.question || ''}
                          onChange={(e) => handleUpdateQuizQ(qIdx, 'question', e.target.value)}
                          placeholder="Type the question..."
                          className="w-full rounded-xl border border-sand-300 bg-white px-3.5 py-2 text-sm"
                        />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {(q.options || ['', '', '', '']).map((opt, oIdx) => (
                            <div
                              key={oIdx}
                              className={`flex items-center gap-2 px-3 py-2 rounded-xl border bg-white ${
                                Number(q.correctIndex) === oIdx
                                  ? 'border-emerald-500 ring-1 ring-emerald-500/20'
                                  : 'border-sand-200'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`correct_${qIdx}`}
                                checked={Number(q.correctIndex) === oIdx}
                                onChange={() => handleUpdateQuizQ(qIdx, 'correctIndex', oIdx)}
                                title="Mark as correct answer"
                              />
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => handleUpdateQuizOption(qIdx, oIdx, e.target.value)}
                                placeholder={`Option ${oIdx + 1}`}
                                className="flex-1 text-xs sm:text-sm focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={q.explanation || ''}
                          onChange={(e) => handleUpdateQuizQ(qIdx, 'explanation', e.target.value)}
                          placeholder="Optional explanation shown after student answers..."
                          className="w-full rounded-xl border border-sand-200 bg-white px-3 py-1.5 text-xs text-ink-600"
                        />
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={handleAddQuizQ}
                      className="w-full py-2.5 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={14} /> Add Another Question
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. Downloadable Handouts & Reading Materials */}
          <div className="p-5 rounded-2xl bg-white border border-sand-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-ink-600">
                  4. Downloadable Handouts &amp; Reading Materials (Optional)
                </label>
                <p className="text-[11px] text-ink-500 mt-0.5">
                  Attach slides, PDFs, or study sheets (Max 15 MB per file). Students see these automatically in the course&apos;s Resources tab.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-50 hover:bg-primary-100 text-primary-900 border border-primary-200 text-xs font-bold transition-colors cursor-pointer">
                <UploadCloud size={14} />
                <span>Add Handout / PDF</span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setFormError('');
                    const next = [];
                    for (const f of files) {
                      if (f.size > 15 * 1024 * 1024) {
                        setFormError(
                          `Handout "${f.name}" exceeds the 15 MB limit (${(f.size / (1024 * 1024)).toFixed(1)} MB).`
                        );
                        continue;
                      }
                      next.push({
                        id: `qh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        file: f,
                        title: f.name.replace(/\.[^/.]+$/, ''),
                      });
                    }
                    if (next.length > 0) {
                      setQueuedHandouts((prev) => [...prev, ...next]);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {/* Queued New Handouts */}
            {queuedHandouts.length > 0 && (
              <div className="space-y-2">
                {queuedHandouts.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50/50 border border-emerald-200"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <FileText size={15} className="text-primary-800 shrink-0" />
                      <input
                        type="text"
                        value={h.title}
                        onChange={(e) =>
                          setQueuedHandouts((prev) =>
                            prev.map((item) =>
                              item.id === h.id ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        className="flex-1 bg-white border border-sand-200 rounded-lg px-2.5 py-1 text-xs font-medium text-ink-900"
                        placeholder="Handout display title"
                      />
                      <span className="text-[11px] text-ink-500 shrink-0">
                        {(h.file.size / 1024).toFixed(0)} KB
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setQueuedHandouts((prev) => prev.filter((item) => item.id !== h.id))
                      }
                      className="text-xs font-semibold text-red-600 hover:underline self-end sm:self-auto cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Existing Saved Handouts */}
            {existingHandouts.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-ink-500">
                  Already Attached ({existingHandouts.length})
                </p>
                {existingHandouts.map((resItem) => (
                  <div
                    key={resItem.id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-sand-50 border border-sand-200 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText size={14} className="text-primary-800 shrink-0" />
                      <span className="font-semibold text-ink-900 truncate">{resItem.title}</span>
                      <span className="text-[11px] text-ink-500 shrink-0">
                        ({resItem.file_size || 'PDF'})
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const url = await resolveLibraryPdfUrl(resItem.storage_path);
                          if (url) window.open(url, '_blank', 'noopener,noreferrer');
                        }}
                        className="text-primary-800 hover:underline font-semibold cursor-pointer"
                      >
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Delete handout "${resItem.title}"?`)) return;
                          await deleteCourseResourceSupabase(resItem.id, resItem.storage_path);
                          refetchHandouts();
                        }}
                        className="text-red-600 hover:underline font-semibold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
              {formError}
            </p>
          )}

          {/* Bottom Save Bar */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-sand-200">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-sand-300 text-xs font-semibold text-ink-700 hover:bg-sand-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-[#0B3324] hover:bg-[#072318] disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              {isSaving ? 'Saving...' : editingItem ? 'Save Changes' : 'Publish Now'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // MAIN HISTORY & CONTENT FEED VIEW
  // =========================================================================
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
            onClick={() => openCreatePage()}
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
                        <span>
                          {SUBMISSION_MODE_LABELS[item.assignmentSubmissionMode] || 'Written + File'}
                          {item.assignmentSubmissionMode !== 'written' ? ` (Max ${item.assignmentMaxFileSizeMb} MB)` : ''}
                        </span>
                        {item.assignmentAttachmentUrl && (
                          <button
                            type="button"
                            onClick={() => handleOpenFile(item.assignmentAttachmentUrl)}
                            className="inline-flex items-center gap-1 text-primary-800 hover:underline font-semibold cursor-pointer"
                          >
                            <Download size={11} /> {item.assignmentAttachmentName || 'Attachment'}
                          </button>
                        )}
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
                    onClick={() => openEditPage(item)}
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
                  {reviewingAssignment.course?.title} &bull; Due {formatDate(reviewingAssignment.due_date)} &bull; Files auto-clean 60 days after grading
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

                      {sub.attachment_url ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenFile(sub.attachment_url)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-800 hover:underline cursor-pointer"
                          >
                            <ExternalLink size={12} />
                            <span>Open Attachment ({sub.attachment_name || 'File'})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePurgeSubmissionFile(sub)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                            title="Delete file from server storage while keeping grade and feedback"
                          >
                            <Trash2 size={11} /> Remove File
                          </button>
                        </div>
                      ) : sub.file_purged_at ? (
                        <p className="text-[11px] text-ink-400 italic">
                          Uploaded file removed on {formatDate(sub.file_purged_at)} (grade &amp; feedback preserved).
                        </p>
                      ) : null}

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
