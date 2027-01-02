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
  resolveLibraryPdfUrl,
  uploadAssignmentPromptFileSupabase,
  uploadLessonHandoutSupabase,
  saveCourseHandoutSupabase,
  deleteCourseHandoutSupabase,
  detectVideoDurationMinutes,
} from '../../hooks/useSupabaseData';
import PaginationBar, { usePagination } from './PaginationBar';
import BunnyVideoUploader from './BunnyVideoUploader';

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
    fullLabel: 'Quiz',
    icon: FileCheck,
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  assignment: {
    label: 'Assignment',
    fullLabel: 'Assignment',
    icon: FileText,
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  handout: {
    label: 'Handout',
    fullLabel: 'Handout / Reading Material',
    icon: Paperclip,
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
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

  const [yearFilter, setYearFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState(initialCourseId || 'all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const availableYears = useMemo(() => {
    const yrs = new Set();
    (courses || []).forEach((c) => {
      const y = Number(c.academic_year || c.academicYear || c.year);
      if (y >= 2020) yrs.add(y);
    });
    if (yrs.size === 0) yrs.add(new Date().getFullYear());
    return Array.from(yrs).sort((a, b) => b - a);
  }, [courses]);

  const yearFilteredCourses = useMemo(() => {
    if (yearFilter === 'all') return courses || [];
    return (courses || []).filter(
      (c) => Number(c.academic_year || c.academicYear || c.year || 2026) === Number(yearFilter)
    );
  }, [courses, yearFilter]);

  // Full-Page Composer State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formState, setFormState] = useState({
    courseId: '',
    moduleId: '',
    newModuleTitle: '',
    afterLessonId: '__END__',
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
    assessmentType: 'quiz',
    maxAttempts: '',
    timeLimitMinutes: '',
    examDate: '',
    isOptional: false,
    quizQuestions: [],
    handouts: [],
  });
  const [pendingPromptFile, setPendingPromptFile] = useState(null);
  const [isDetectingDuration, setIsDetectingDuration] = useState(false);
  const [isUploadingHandout, setIsUploadingHandout] = useState(false);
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
      const lessonTitleById = {};
      (course.modules || []).forEach((mod, modIdx) => {
        (mod.lessons || []).forEach((les, lesIdx) => {
          lessonTitleById[les.id] = les.title;
          const linkedAsg = assignmentsByLessonId[les.id] || null;
          const itemType = linkedAsg ? 'assignment' : les.type || 'video';
          list.push({
            key: `les_${les.id}`,
            kind: 'lesson',
            id: les.id,
            courseId: course.id,
            courseTitle: course.title,
            academicYear: Number(course.academic_year || course.academicYear || course.year || 2026),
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
            assessmentType: les.assessmentType || 'quiz',
            maxAttempts: les.maxAttempts || null,
            timeLimitMinutes: les.timeLimitMinutes || null,
            examDate: les.examDate || null,
            isOptional: Boolean(les.isOptional),
            assignmentId: linkedAsg?.id || les.assignmentId || null,
            assignmentInstructions: linkedAsg?.instructions ?? les.assignmentInstructions ?? '',
            assignmentDueDate: linkedAsg?.due_date || les.assignmentDueDate || null,
            assignmentMaxPoints: Number(linkedAsg?.max_points ?? les.assignmentMaxPoints) || 100,
            assignmentAttachmentUrl: linkedAsg?.attachment_url ?? les.assignmentAttachmentUrl ?? null,
            assignmentAttachmentName: linkedAsg?.attachment_name ?? les.assignmentAttachmentName ?? null,
            assignmentSubmissionMode: linkedAsg?.submission_mode || les.assignmentSubmissionMode || 'both',
            assignmentMaxFileSizeMb: Number(linkedAsg?.max_file_size_mb ?? les.assignmentMaxFileSizeMb) || 5,
            submissions: linkedAsg?.submissions || [],
            resources: Array.isArray(les.resources) ? les.resources : [],
            createdAt: les.created_at || linkedAsg?.created_at || null,
            rawAssignment: linkedAsg,
          });
        });
      });

      // Course-wide & lesson-attached downloadable handouts / reading materials
      (course.courseResources || []).forEach((resItem, rIdx) => {
        const attachedLessonTitle = resItem.lessonId ? lessonTitleById[resItem.lessonId] : null;
        const sizeLabel = resItem.fileSizeBytes
          ? resItem.fileSizeBytes >= 1024 * 1024
            ? `${(resItem.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(resItem.fileSizeBytes / 1024))} KB`
          : 'Uploaded';
        list.push({
          key: `res_${resItem.id}`,
          kind: 'handout',
          id: resItem.id,
          courseId: course.id,
          courseTitle: course.title,
          academicYear: Number(course.academic_year || course.academicYear || course.year || 2026),
          moduleId: null,
          moduleTitle: attachedLessonTitle
            ? `Lesson: ${attachedLessonTitle}`
            : `Section: ${resItem.sectionName || resItem.section_name || 'General Resources'}`,
          moduleOrder: 998,
          lessonOrder: rIdx + 1,
          type: 'handout',
          title: resItem.title,
          fileType: (resItem.fileType || 'pdf').toUpperCase(),
          fileSizeLabel: sizeLabel,
          storagePath: resItem.storagePath,
          createdAt: resItem.createdAt || null,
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
    const scoped = unifiedItems.filter((i) => {
      if (yearFilter !== 'all' && Number(i.academicYear || 2026) !== Number(yearFilter)) return false;
      if (courseFilter !== 'all' && i.courseId !== courseFilter) return false;
      return true;
    });
    return {
      all: scoped.length,
      video: scoped.filter((i) => i.type === 'video').length,
      reading: scoped.filter((i) => i.type === 'reading').length,
      assessment: scoped.filter((i) => i.type === 'assessment').length,
      assignment: scoped.filter((i) => i.type === 'assignment').length,
      handout: scoped.filter((i) => i.type === 'handout').length,
    };
  }, [unifiedItems, yearFilter, courseFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const res = unifiedItems.filter((item) => {
      const matchYear =
        yearFilter === 'all' || Number(item.academicYear || 2026) === Number(yearFilter);
      const matchCourse = courseFilter === 'all' || item.courseId === courseFilter;
      const matchType = typeFilter === 'all' || item.type === typeFilter;
      const matchSearch =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.courseTitle?.toLowerCase().includes(q) ||
        item.moduleTitle?.toLowerCase().includes(q);
      return matchYear && matchCourse && matchType && matchSearch;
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
  }, [unifiedItems, yearFilter, courseFilter, typeFilter, searchQuery, sortBy]);

  const contentPg = usePagination(
    filteredItems,
    20,
    `${yearFilter}|${courseFilter}|${typeFilter}|${searchQuery}|${sortBy}`
  );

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
    setFormState({
      courseId: targetCourseId,
      moduleId: defaultModId,
      newModuleTitle: mods.length === 0 ? 'Module 1' : '',
      afterLessonId: '__END__',
      type: presetType,
      title: '',
      durationMinutes: 0,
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
      assessmentType: 'quiz',
      maxAttempts: '',
      timeLimitMinutes: '',
      examDate: '',
      isOptional: false,
      quizQuestions: [],
      handouts: [],
    });
    setFormError('');
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditPage = (item) => {
    const crs = courses.find((c) => c.id === item.courseId);
    const mod = crs?.modules?.find((m) => m.id === item.moduleId);
    const siblings = [...(mod?.lessons || [])].sort(
      (a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0)
    );
    const curIdx = siblings.findIndex((l) => l.id === item.id);
    const prevLessonId = curIdx > 0 ? siblings[curIdx - 1].id : '__START__';

    setEditingItem(item);
    setPendingPromptFile(null);
    setFormState({
      courseId: item.courseId,
      moduleId: item.moduleId || '__new__',
      newModuleTitle: '',
      afterLessonId: prevLessonId,
      type: item.type || 'video',
      title: item.title || '',
      durationMinutes: item.durationMinutes || 0,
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
      assessmentType: item.assessmentType || 'quiz',
      maxAttempts: item.maxAttempts ? String(item.maxAttempts) : '',
      timeLimitMinutes: item.timeLimitMinutes ? String(item.timeLimitMinutes) : '',
      examDate: item.examDate ? String(item.examDate).slice(0, 10) : '',
      isOptional: Boolean(item.isOptional),
      quizQuestions: Array.isArray(item.quizQuestions) ? item.quizQuestions : [],
      handouts: Array.isArray(item.resources) ? item.resources : [],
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

  const handleVideoUrlChange = async (newUrl) => {
    setFormState((s) => ({ ...s, videoUrl: newUrl }));
    const trimmed = String(newUrl || '').trim();
    if (!trimmed || !trimmed.startsWith('http')) return;
    setIsDetectingDuration(true);
    const detected = await detectVideoDurationMinutes(trimmed);
    setIsDetectingDuration(false);
    if (detected > 0) {
      setFormState((s) => ({ ...s, durationMinutes: detected }));
    }
  };

  const handleHandoutUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setFormError('');
    setIsUploadingHandout(true);
    const added = [];
    for (const file of files) {
      const up = await uploadLessonHandoutSupabase(file, formState.courseId || 'general', 15);
      if (!up.success) {
        setFormError(up.error || `Failed to upload ${file.name}`);
      } else {
        added.push({
          id: `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: up.title,
          fileType: up.fileType,
          type: up.fileType,
          storagePath: up.storagePath,
          fileSizeBytes: up.fileSizeBytes,
          size:
            up.fileSizeBytes >= 1024 * 1024
              ? `${(up.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
              : `${Math.max(1, Math.round(up.fileSizeBytes / 1024))} KB`,
        });
      }
    }
    setIsUploadingHandout(false);
    if (added.length > 0) {
      setFormState((s) => ({ ...s, handouts: [...(s.handouts || []), ...added] }));
    }
  };

  const handleRemoveHandout = (idx) => {
    setFormState((s) => ({
      ...s,
      handouts: (s.handouts || []).filter((_, i) => i !== idx),
    }));
  };

  const handleOpenHandout = async (storagePath) => {
    const url = await resolveLibraryPdfUrl(storagePath);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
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
      // Auto-calculate duration from video metadata, reading word count, or quiz length
      let computedDuration = Number(formState.durationMinutes) || 0;
      if (formState.type === 'video' && computedDuration === 0 && formState.videoUrl) {
        computedDuration = await detectVideoDurationMinutes(formState.videoUrl);
      } else if (formState.type === 'reading') {
        const words = String(formState.readingNotes || '').trim().split(/\s+/).filter(Boolean).length;
        computedDuration = words > 0 ? Math.max(1, Math.ceil(words / 200)) : 5;
      } else if (formState.type === 'assessment') {
        computedDuration = Math.max(5, (formState.quizQuestions || []).length * 2);
      }

      res = await saveQuickLessonSupabase({
        id: editingItem?.id || null,
        courseId: formState.courseId,
        moduleId: formState.moduleId === '__new__' ? null : formState.moduleId,
        newModuleTitle: formState.moduleId === '__new__' ? formState.newModuleTitle : '',
        afterLessonId: formState.afterLessonId || '__END__',
        title: formState.title,
        type: formState.type,
        durationMinutes: computedDuration,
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
        assessmentType: formState.assessmentType || 'quiz',
        maxAttempts: formState.maxAttempts ? Number(formState.maxAttempts) : null,
        timeLimitMinutes: formState.timeLimitMinutes ? Number(formState.timeLimitMinutes) : null,
        examDate:
          formState.assessmentType === 'midterm' || formState.assessmentType === 'final'
            ? formState.examDate || null
            : null,
        isOptional: Boolean(formState.isOptional),
        handouts: formState.handouts || [],
        adminName,
      });
    }

    setIsSaving(false);

    if (!res.success) {
      setFormError(res.error || 'Failed to save content.');
      return;
    }

    setIsFormOpen(false);
    setPendingPromptFile(null);
    await Promise.all([refetchAssignments(), onContentChanged?.()]);
    showToast(editingItem ? `Updated "${formState.title}"` : `Published "${formState.title}"`);
  };

  // Quick Course/Lesson Handout Upload Modal State
  const [isHandoutModalOpen, setIsHandoutModalOpen] = useState(false);
  const [handoutForm, setHandoutForm] = useState({
    courseId: '',
    lessonId: '',
    sectionName: 'General Resources',
    title: '',
    file: null,
  });
  const [handoutSaving, setHandoutSaving] = useState(false);
  const [handoutError, setHandoutError] = useState('');

  const openHandoutModal = () => {
    const defaultCourseId =
      courseFilter !== 'all' ? courseFilter : (courses[0]?.id || '');
    setHandoutForm({
      courseId: defaultCourseId,
      lessonId: '',
      sectionName: 'General Resources',
      title: '',
      file: null,
    });
    setHandoutError('');
    setIsHandoutModalOpen(true);
  };

  const handoutSectionOptions = useMemo(() => {
    const crs = courses.find((c) => c.id === handoutForm.courseId);
    const existing = (crs?.courseResources || [])
      .filter((r) => !r.lessonId)
      .map((r) => (r.sectionName || r.section_name || '').trim())
      .filter(Boolean);
    return Array.from(new Set([...existing, 'Lectures', 'Grammar Notes', 'Vocabulary', 'General Resources']));
  }, [courses, handoutForm.courseId]);

  const handoutCourseLessons = useMemo(() => {
    const crs = courses.find((c) => c.id === handoutForm.courseId);
    if (!crs) return [];
    return (crs.modules || []).flatMap((m) =>
      (m.lessons || []).map((l) => ({
        id: l.id,
        title: `${m.title ? `${m.title} — ` : ''}${l.title}`,
      }))
    );
  }, [courses, handoutForm.courseId]);

  const handleSaveCourseHandout = async (e) => {
    e.preventDefault();
    setHandoutError('');
    if (!handoutForm.courseId) {
      setHandoutError('Please select a course.');
      return;
    }
    if (!handoutForm.file) {
      setHandoutError('Please upload a PDF, DOCX, slides, or image file.');
      return;
    }
    setHandoutSaving(true);
    try {
      const up = await uploadLessonHandoutSupabase(handoutForm.file, handoutForm.courseId, 15);
      if (!up.success) {
        setHandoutError(up.error || 'Failed to upload handout file.');
        setHandoutSaving(false);
        return;
      }
      const saveRes = await saveCourseHandoutSupabase({
        courseId: handoutForm.courseId,
        lessonId: handoutForm.lessonId || null,
        title: handoutForm.title.trim() || up.title,
        sectionName: handoutForm.lessonId
          ? 'General Resources'
          : handoutForm.sectionName?.trim() || 'General Resources',
        fileType: up.fileType,
        storagePath: up.storagePath,
        fileSizeBytes: up.fileSizeBytes,
      });
      if (!saveRes.success) {
        setHandoutError(saveRes.error || 'Failed to save handout record.');
        setHandoutSaving(false);
        return;
      }
      setIsHandoutModalOpen(false);
      await onContentChanged?.();
      showToast(`Added handout "${handoutForm.title.trim() || up.title}"`);
    } catch (err) {
      setHandoutError(err?.message || 'Unexpected error saving handout.');
    } finally {
      setHandoutSaving(false);
    }
  };

  const handleDelete = async (item) => {
    const label = TYPE_META[item.type]?.fullLabel || 'item';
    if (!window.confirm(`Delete ${label} "${item.title}"? This cannot be undone.`)) {
      return;
    }
    if (item.kind === 'handout') {
      await deleteCourseHandoutSupabase(item.id);
    } else if (item.kind === 'standalone_assignment') {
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
  // FULL-PAGE DEDICATED COMPOSER VIEW (Add Downloadable Handout / Reading Material)
  // =========================================================================
  if (isHandoutModalOpen) {
    return (
      <div className="space-y-6">
        {/* Top Back & Action Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-sand-200">
          <div>
            <button
              type="button"
              disabled={handoutSaving}
              onClick={() => setIsHandoutModalOpen(false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-primary-900 mb-1.5 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Back to Lessons</span>
            </button>
            <h2 className="font-heading text-2xl font-bold text-ink-900">
              Add Downloadable Handout / Reading Material
            </h2>
            <p className="text-xs text-ink-500 mt-0.5">
              Uploaded PDFs, slides, classical texts, or lecture notes sync immediately to the student&apos;s Course Resources tab.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={handoutSaving}
              onClick={() => setIsHandoutModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-sand-300 text-xs font-semibold text-ink-700 hover:bg-sand-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="course-handout-form"
              disabled={handoutSaving || !handoutForm.courseId || !handoutForm.file}
              className="px-5 py-2.5 rounded-xl bg-[#0B3324] hover:bg-[#072318] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {handoutSaving ? 'Uploading...' : 'Publish Handout'}
            </button>
          </div>
        </div>

        <form id="course-handout-form" onSubmit={handleSaveCourseHandout} className="space-y-5 max-w-3xl">
          {handoutError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
              {handoutError}
            </p>
          )}

          {/* 1. Target Course & Optional Lesson */}
          <div className="p-5 rounded-2xl bg-white border border-sand-200 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-600">
              1. Destination Course &amp; Scope
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-ink-700 mb-1.5">Course *</label>
                <select
                  required
                  value={handoutForm.courseId}
                  onChange={(e) =>
                    setHandoutForm((prev) => ({ ...prev, courseId: e.target.value, lessonId: '' }))
                  }
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-sand-300 bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                >
                  <option value="">-- Select Course --</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-700 mb-1.5">
                  Attach to Specific Lesson <span className="font-normal text-ink-400">(Optional)</span>
                </label>
                <select
                  value={handoutForm.lessonId}
                  onChange={(e) => setHandoutForm((prev) => ({ ...prev, lessonId: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-sand-300 bg-white text-ink-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                >
                  <option value="">Course-Wide (All Lessons / Syllabus / Classical Text)</option>
                  {handoutCourseLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!handoutForm.lessonId && (
              <div className="pt-2 border-t border-sand-100 space-y-2">
                <label className="block text-xs font-bold text-ink-700">
                  Resource Category / Section Heading{' '}
                  <span className="font-normal text-ink-400">(Groups files in the student&apos;s Resources tab)</span>
                </label>
                <input
                  type="text"
                  value={handoutForm.sectionName || ''}
                  onChange={(e) => setHandoutForm((prev) => ({ ...prev, sectionName: e.target.value }))}
                  placeholder="Type a section name or pick one below"
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-sand-300 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
                <div className="flex flex-wrap gap-1.5">
                  {handoutSectionOptions.map((sec) => {
                    const active = (handoutForm.sectionName || '').trim() === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setHandoutForm((prev) => ({ ...prev, sectionName: sec }))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-primary-900 text-white'
                            : 'bg-sand-50 border border-sand-200 text-ink-700 hover:bg-sand-100'
                        }`}
                      >
                        {sec}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Handout Details & File Upload */}
          <div className="p-5 rounded-2xl bg-white border border-sand-200 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-600">
              2. Handout Title &amp; File Upload
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-700 mb-1.5">Handout Title *</label>
              <input
                type="text"
                required
                value={handoutForm.title}
                onChange={(e) => setHandoutForm((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-sand-300 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-700 mb-1.5">
                Upload File * <span className="font-normal text-ink-400">(PDF, DOCX, Slides, Image — Max 15 MB)</span>
              </label>
              <label className="flex flex-col items-center justify-center gap-2 p-8 rounded-2xl border-2 border-dashed border-sand-300 bg-sand-50/60 hover:bg-sand-100/70 transition-colors cursor-pointer text-xs text-ink-700">
                <UploadCloud size={26} className="text-primary-800" />
                <span className="font-bold text-sm text-ink-900">
                  {handoutForm.file
                    ? `${handoutForm.file.name} (${(handoutForm.file.size / (1024 * 1024)).toFixed(2)} MB)`
                    : 'Click to choose a file from your computer'}
                </span>
                <span className="text-[11px] text-ink-500">
                  PDF, Word, Excel, PowerPoint, or Images up to 15 MB
                </span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setHandoutForm((prev) => ({
                      ...prev,
                      file: f,
                      title: prev.title || f.name.replace(/\.[^/.]+$/, ''),
                    }));
                  }}
                />
              </label>
            </div>
          </div>

          {/* Bottom Save Bar */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-sand-200">
            <button
              type="button"
              disabled={handoutSaving}
              onClick={() => setIsHandoutModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-sand-300 text-xs font-semibold text-ink-700 hover:bg-sand-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={handoutSaving || !handoutForm.courseId || !handoutForm.file}
              className="px-5 py-2.5 rounded-xl bg-[#0B3324] hover:bg-[#072318] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {handoutSaving ? 'Uploading...' : 'Publish Handout'}
            </button>
          </div>
        </form>
      </div>
    );
  }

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
              <span>Back to Lessons</span>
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
                {Object.entries(TYPE_META)
                  .filter(([key]) => key !== 'handout')
                  .map(([key, meta]) => {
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
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, moduleId: e.target.value, afterLessonId: '__END__' }))
                    }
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

            {formState.moduleId !== '__new__' && editingItem?.kind !== 'standalone_assignment' && (
              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1">
                  Position in Course Series
                </label>
                <select
                  value={formState.afterLessonId || '__END__'}
                  onChange={(e) => setFormState((s) => ({ ...s, afterLessonId: e.target.value }))}
                  className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm bg-white"
                >
                  <option value="__START__">At the start of this module</option>
                  {(
                    selectedCourseObj?.modules?.find((m) => m.id === formState.moduleId)?.lessons || []
                  )
                    .filter((l) => l.id !== editingItem?.id)
                    .map((l, idx) => (
                      <option key={l.id} value={l.id}>
                        After Lesson {idx + 1}: {l.title}
                      </option>
                    ))}
                  <option value="__END__">At the end of this module</option>
                </select>
              </div>
            )}

            {formState.moduleId === '__new__' && editingItem?.kind !== 'standalone_assignment' && (
              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1">
                  New Module Title
                </label>
                <input
                  type="text"
                  value={formState.newModuleTitle}
                  onChange={(e) => setFormState((s) => ({ ...s, newModuleTitle: e.target.value }))}
                  className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-ink-800 mb-1">Title *</label>
              <input
                type="text"
                value={formState.title}
                onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                placeholder=""
                className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm"
                required
              />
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
                <BunnyVideoUploader
                  lessonTitle={formState.title}
                  courseTitle={courses.find((c) => c.id === formState.courseId)?.title || ''}
                  onUploaded={({ embedUrl, durationMinutes, fileName }) => {
                    setFormState((s) => ({
                      ...s,
                      videoUrl: embedUrl,
                      durationMinutes: durationMinutes > 0 ? durationMinutes : s.durationMinutes,
                      title: s.title.trim() ? s.title : fileName.replace(/\.[^/.]+$/, ''),
                    }));
                  }}
                />
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-ink-800">
                      Or Paste Existing Bunny Stream / Video Embed URL
                    </label>
                    <span className="text-[11px] text-ink-500">
                      {isDetectingDuration
                        ? 'Detecting video duration...'
                        : formState.durationMinutes > 0
                        ? `Duration: ${formState.durationMinutes} min (auto-detected)`
                        : 'Duration auto-calculated from video'}
                    </span>
                  </div>
                  <input
                    type="url"
                    value={formState.videoUrl}
                    onChange={(e) => handleVideoUrlChange(e.target.value)}
                    placeholder=""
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
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-700 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={Boolean(formState.isOptional)}
                    onChange={(e) => setFormState((s) => ({ ...s, isOptional: e.target.checked }))}
                    className="w-4 h-4 rounded accent-primary-900 cursor-pointer"
                  />
                  <span>Optional / Skippable Video</span>
                  <span className="text-[11px] font-normal text-ink-500">
                    (Unchecked = students must watch 90% of the video to unlock the next lesson)
                  </span>
                </label>
              </div>
            )}

            {/* READING */}
            {formState.type === 'reading' && (
              <div className="space-y-3">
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
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(formState.isOptional)}
                    onChange={(e) => setFormState((s) => ({ ...s, isOptional: e.target.checked }))}
                    className="w-4 h-4 rounded accent-primary-900 cursor-pointer"
                  />
                  <span>Optional / Skippable Reading</span>
                  <span className="text-[11px] font-normal text-ink-500">
                    (Students can skip this reading and still access the next lesson)
                  </span>
                </label>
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

            {/* QUIZ / MIDTERM / FINAL EXAM */}
            {formState.type === 'assessment' && (
              <div className="space-y-4">
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${
                    formState.assessmentType === 'midterm' || formState.assessmentType === 'final'
                      ? 'lg:grid-cols-5'
                      : 'lg:grid-cols-4'
                  }`}
                >
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">Assessment Type</label>
                    <select
                      value={formState.assessmentType || 'quiz'}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setFormState((s) => ({
                          ...s,
                          assessmentType: nextType,
                          examDate:
                            nextType === 'midterm' || nextType === 'final' ? s.examDate : '',
                          maxAttempts:
                            (nextType === 'midterm' || nextType === 'final') && !s.maxAttempts
                              ? '1'
                              : s.maxAttempts,
                          timeLimitMinutes:
                            (nextType === 'midterm' || nextType === 'final') && !s.timeLimitMinutes
                              ? '60'
                              : s.timeLimitMinutes,
                        }));
                      }}
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs font-semibold bg-white"
                    >
                      <option value="quiz">Quiz (Answers shown)</option>
                      <option value="midterm">Midterm Exam (Hidden key)</option>
                      <option value="final">Final Exam (Hidden key)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">Allowed Attempts</label>
                    <select
                      value={formState.maxAttempts || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, maxAttempts: e.target.value }))}
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs bg-white"
                    >
                      <option value="">Unlimited</option>
                      <option value="1">1 Attempt</option>
                      <option value="2">2 Attempts</option>
                      <option value="3">3 Attempts</option>
                      <option value="5">5 Attempts</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">Time Limit (min)</label>
                    <input
                      type="number"
                      min="0"
                      max="300"
                      placeholder="Untimed"
                      value={formState.timeLimitMinutes || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, timeLimitMinutes: e.target.value }))}
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-800 mb-1">Passing Score (%)</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={formState.passingScore}
                      onChange={(e) => setFormState((s) => ({ ...s, passingScore: e.target.value }))}
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs bg-white"
                    />
                  </div>
                  {(formState.assessmentType === 'midterm' || formState.assessmentType === 'final') && (
                    <div>
                      <label className="block text-xs font-semibold text-ink-800 mb-1">Exam Date</label>
                      <input
                        type="date"
                        value={formState.examDate || ''}
                        onChange={(e) => setFormState((s) => ({ ...s, examDate: e.target.value }))}
                        className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs bg-white"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(formState.isOptional)}
                      onChange={(e) => setFormState((s) => ({ ...s, isOptional: e.target.checked }))}
                      className="w-4 h-4 rounded accent-primary-900 cursor-pointer"
                    />
                    <span>Optional / Skippable</span>
                    <span className="text-[11px] font-normal text-ink-500">
                      (Students can skip this assessment and still access the next lesson)
                    </span>
                  </label>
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

          {/* 4. Downloadable Handouts & Reading Materials (for Video Lectures & Readings) */}
          {(formState.type === 'video' || formState.type === 'reading') && (
            <div className="p-5 rounded-2xl bg-white border border-sand-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-ink-600">
                    4. Downloadable Handouts &amp; Reading Materials (Optional)
                  </label>
                  <p className="text-[11px] text-ink-500 mt-0.5">
                    Attached directly to this lesson — visible to students only while viewing this specific lesson (separate from general Course Resources).
                  </p>
                </div>
                <span className="text-[11px] text-ink-500">Max 15 MB per file</span>
              </div>

              {(formState.handouts || []).length > 0 && (
                <div className="space-y-2">
                  {(formState.handouts || []).map((h, idx) => (
                    <div
                      key={h.id || idx}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-sand-50 border border-sand-200 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <FileText size={15} className="text-primary-800 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-ink-900 truncate">{h.title}</p>
                          <p className="text-[11px] text-ink-500 uppercase">
                            {h.fileType || h.type || 'PDF'} &bull; {h.size || 'Uploaded'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        {h.storagePath && (
                          <button
                            type="button"
                            onClick={() => handleOpenHandout(h.storagePath)}
                            className="text-primary-800 hover:underline font-semibold cursor-pointer"
                          >
                            Preview
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveHandout(idx)}
                          className="text-red-600 hover:underline font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <label className="flex items-center justify-center gap-2 p-5 rounded-xl border border-dashed border-sand-300 bg-sand-50/50 hover:bg-sand-100/70 transition-colors cursor-pointer text-xs font-medium text-ink-700">
                <UploadCloud size={16} className="text-primary-800" />
                <span>
                  {isUploadingHandout
                    ? 'Uploading handout...'
                    : 'Click to upload PDF, DOCX, Slides, or Reading Material'}
                </span>
                <input
                  type="file"
                  multiple
                  disabled={isUploadingHandout}
                  className="hidden"
                  onChange={handleHandoutUpload}
                />
              </label>
            </div>
          )}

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
            Lessons
          </h2>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
            Quickly publish lectures, readings, quizzes, or assignments to any course and track your complete content history.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {toastMsg && (
            <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
              {toastMsg}
            </span>
          )}
          <button
            type="button"
            onClick={openHandoutModal}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-sand-100 text-primary-900 border border-sand-300 text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <Paperclip size={14} />
            <span>Add Handout / Reading Material</span>
          </button>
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
          { id: 'handout', label: 'Handouts', count: typeCounts.handout },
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
          value={yearFilter}
          onChange={(e) => {
            setYearFilter(e.target.value);
            setCourseFilter('all');
          }}
          className="px-3.5 py-2 rounded-xl border border-sand-200 bg-white text-xs sm:text-sm font-medium text-ink-700"
        >
          <option value="all">All Years</option>
          {availableYears.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-sand-200 bg-white text-xs sm:text-sm font-medium text-ink-700"
        >
          <option value="all">All Courses</option>
          {yearFilteredCourses.map((c) => (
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
          {contentPg.paginatedItems.map((item) => {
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
                    ) : item.type === 'handout' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-teal-800">
                        <Paperclip size={11} /> {item.fileType || 'PDF'} &bull; {item.fileSizeLabel || 'Uploaded'}
                      </span>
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
                  {item.kind === 'handout' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenHandout(item.storagePath)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-bold transition-colors cursor-pointer"
                      title="Download / Preview handout"
                    >
                      <Download size={13} />
                      <span>Open File</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEditPage(item)}
                      className="p-2 rounded-xl border border-sand-200 text-ink-600 hover:text-primary-800 hover:bg-sand-50 transition-colors cursor-pointer"
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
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
          <PaginationBar
            page={contentPg.page}
            pageSize={contentPg.pageSize}
            totalItems={contentPg.totalItems}
            totalPages={contentPg.totalPages}
            onPageChange={contentPg.setPage}
            onPageSizeChange={contentPg.setPageSize}
            itemLabel="items"
          />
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
                          placeholder={`Grade / ${reviewingAssignment.max_points}`}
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
