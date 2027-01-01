/**
 * FacultyDashboard — Dedicated Faculty & Scholar Portal (/faculty)
 *
 * Scoped strictly to courses assigned to the authenticated instructor (courses.instructor_id).
 * Allows faculty to:
 *  1. Add, edit, and delete Quizzes (MCQs) attached to lessons in their courses
 *  2. Add Reading Material lessons and attach/remove Lesson-level Handouts
 *  3. Upload and manage Course-wide Downloadable Resources (shown in student Resources tab)
 *
 * All changes publish live immediately and are recorded in Admin History (admin_activity_logs).
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  GraduationCap,
  LogOut,
  BookOpen,
  FileText,
  FolderOpen,
  HelpCircle,
  Plus,
  Trash2,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Edit3,
  Check,
  X,
  Lock,
  Eye,
  EyeOff,
  File,
  Paperclip,
  Award,
  Download,
  Clock,
  Users,
  Calendar,
  Video,
  ExternalLink,
  ClipboardList,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import {
  uploadLessonHandoutSupabase,
  saveCourseHandoutSupabase,
  updateCourseHandoutSectionSupabase,
  deleteCourseHandoutSupabase,
  resolveAssignmentFileUrl,
} from '../hooks/useSupabaseData';
import { logAdminActivity } from '../services/activityHistory';
import logoWhite from '../assets/logo-white.png';

const EMPTY_QUESTION = () => ({
  question_text: '',
  options: ['', '', '', ''],
  correct_option_index: 0,
  explanation: '',
});

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FacultyDashboard() {
  const { user, logout, changePassword, mustChangePassword } = useAuth();

  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [activeTab, setActiveTab] = useState('quizzes'); // 'quizzes' | 'reading' | 'resources' | 'results' | 'submissions' | 'roster'
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Schedule bar, Roster & Assignment Submissions state
  const [courseScheduleSlots, setCourseScheduleSlots] = useState([]);
  const [roster, setRoster] = useState([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [gradingSub, setGradingSub] = useState(null);
  const [gradeScore, setGradeScore] = useState('');
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  // Voluntary Change Password modal state
  const [showChangePassModal, setShowChangePassModal] = useState(false);

  // Exam results tab state
  const [examResults, setExamResults] = useState([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [resultsTypeFilter, setResultsTypeFilter] = useState('all'); // 'all' | 'quiz' | 'midterm' | 'final'
  const [resultsLessonFilter, setResultsLessonFilter] = useState('all');

  // First-login password setup state
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [passError, setPassError] = useState('');

  // Quiz / Midterm / Final Exam builder state
  const [quizFormOpen, setQuizFormOpen] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [editingQuizLessonId, setEditingQuizLessonId] = useState(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizAssessmentType, setQuizAssessmentType] = useState('quiz'); // 'quiz' | 'midterm' | 'final'
  const [quizMaxAttempts, setQuizMaxAttempts] = useState(''); // '' = unlimited, or '1', '2', '3'...
  const [quizTimeLimit, setQuizTimeLimit] = useState(''); // '' = untimed, or minutes
  const [quizExamDate, setQuizExamDate] = useState('');
  const [quizIsOptional, setQuizIsOptional] = useState(false);
  const [quizModuleId, setQuizModuleId] = useState('');
  const [quizAfterLessonId, setQuizAfterLessonId] = useState('__END__'); // '__START__' | '__END__' | lesson UUID
  const [quizPassingScore, setQuizPassingScore] = useState(70);
  const [quizQuestions, setQuizQuestions] = useState([EMPTY_QUESTION()]);
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Reading material lesson form state
  const [readingFormOpen, setReadingFormOpen] = useState(false);
  const [editingReadingLessonId, setEditingReadingLessonId] = useState(null);
  const [readingModuleId, setReadingModuleId] = useState('');
  const [readingAfterLessonId, setReadingAfterLessonId] = useState('__END__');
  const [readingTitle, setReadingTitle] = useState('');
  const [readingNotes, setReadingNotes] = useState('');
  const [readingFile, setReadingFile] = useState(null);
  const [savingReading, setSavingReading] = useState(false);

  // Lesson handout upload state
  const [handoutLessonId, setHandoutLessonId] = useState('');
  const [handoutTitle, setHandoutTitle] = useState('');
  const [handoutFile, setHandoutFile] = useState(null);
  const [uploadingHandout, setUploadingHandout] = useState(false);

  // Course-wide resource upload state
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceSection, setResourceSection] = useState('General Resources');
  const [resourceFile, setResourceFile] = useState(null);
  const [uploadingResource, setUploadingResource] = useState(false);
  const [editingSectionResourceId, setEditingSectionResourceId] = useState(null);
  const [editingSectionValue, setEditingSectionValue] = useState('');
  const [savingSectionId, setSavingSectionId] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchAssignedCourses = useCallback(async () => {
    if (!user?.instructorId) {
      setCourses([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const { data: crsRows, error: crsErr } = await supabase
        .from('courses')
        .select(`
          id,
          title,
          pathway_id,
          semester,
          status,
          instructor_id,
          enable_live_meet,
          meeting_link,
          schedule_notes,
          modules(
            id,
            title,
            display_order,
            lessons(
              id,
              module_id,
              title,
              display_order,
              duration_minutes,
              bunny_video_guid,
              reading_notes,
              quizzes:lesson_quizzes(
                id,
                lesson_id,
                passing_score_percentage,
                assessment_type,
                max_attempts,
                time_limit_minutes,
                exam_date,
                is_optional,
                questions:quiz_questions(
                  id,
                  quiz_id,
                  question_text,
                  options,
                  correct_option_index,
                  explanation,
                  display_order
                )
              )
            )
          )
        `)
        .eq('instructor_id', user.instructorId)
        .order('title', { ascending: true });

      if (crsErr) throw crsErr;

      const courseIds = (crsRows || []).map((c) => c.id);
      let resourcesByCourse = {};
      if (courseIds.length > 0) {
        const { data: resRows } = await supabase
          .from('lesson_resources')
          .select('*')
          .in('course_id', courseIds)
          .order('created_at', { ascending: false });

        (resRows || []).forEach((r) => {
          if (!resourcesByCourse[r.course_id]) resourcesByCourse[r.course_id] = [];
          resourcesByCourse[r.course_id].push(r);
        });
      }

      const normalized = (crsRows || []).map((c) => {
        const sortedModules = [...(c.modules || [])]
          .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
          .map((m) => ({
            ...m,
            lessons: [...(m.lessons || [])]
              .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
              .map((l) => ({
                ...l,
                quizzes: (l.quizzes || []).map((q) => ({
                  ...q,
                  questions: [...(q.questions || [])].sort(
                    (a, b) => (a.display_order || 0) - (b.display_order || 0)
                  ),
                })),
              })),
          }));

        return {
          ...c,
          modules: sortedModules,
          resources: resourcesByCourse[c.id] || [],
        };
      });

      setCourses(normalized);
      setSelectedCourseId((prev) => {
        if (prev && normalized.some((c) => c.id === prev)) return prev;
        return normalized[0]?.id || '';
      });
    } catch (err) {
      console.error('Failed to load assigned courses:', err);
      showToast(err?.message || 'Failed to load your courses.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.instructorId]);

  useEffect(() => {
    fetchAssignedCourses();
  }, [fetchAssignedCourses]);

  // Fetch exam results for the selected course when Results tab is active
  const fetchCourseExamResults = useCallback(async () => {
    if (!selectedCourseId) {
      setExamResults([]);
      return;
    }
    setLoadingResults(true);
    try {
      const { data, error } = await supabase.rpc('get_course_exam_results', {
        p_course_id: selectedCourseId,
      });
      if (error) throw error;
      setExamResults(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Exam results load note:', err?.message);
      setExamResults([]);
    } finally {
      setLoadingResults(false);
    }
  }, [selectedCourseId]);

  useEffect(() => {
    if (activeTab === 'results') {
      fetchCourseExamResults();
    }
  }, [activeTab, fetchCourseExamResults]);

  // Fetch weekly schedule slots for the selected course
  useEffect(() => {
    if (!selectedCourseId) {
      setCourseScheduleSlots([]);
      return;
    }
    let cancelled = false;
    supabase
      .from('schedule_slots')
      .select('id, day_of_week, start_time, end_time, modality, campus_room, meet_link, status')
      .eq('course_id', selectedCourseId)
      .in('status', ['active', 'rescheduled'])
      .then(({ data }) => {
        if (!cancelled) setCourseScheduleSlots(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setCourseScheduleSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCourseId]);

  // Fetch enrolled students roster when Roster tab is active
  const fetchCourseRoster = useCallback(async () => {
    if (!selectedCourseId) {
      setRoster([]);
      return;
    }
    setLoadingRoster(true);
    try {
      const { data, error } = await supabase.rpc('get_faculty_course_roster', {
        p_course_id: selectedCourseId,
      });
      if (error) throw error;
      setRoster(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Roster load note:', err?.message);
      setRoster([]);
    } finally {
      setLoadingRoster(false);
    }
  }, [selectedCourseId]);

  useEffect(() => {
    if (activeTab === 'roster') {
      fetchCourseRoster();
    }
  }, [activeTab, fetchCourseRoster]);

  // Fetch student assignment submissions when Submissions tab is active
  const fetchCourseSubmissions = useCallback(async () => {
    if (!selectedCourseId) {
      setSubmissions([]);
      return;
    }
    setLoadingSubmissions(true);
    try {
      const { data, error } = await supabase.rpc('get_faculty_course_submissions', {
        p_course_id: selectedCourseId,
      });
      if (error) throw error;
      setSubmissions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Submissions load note:', err?.message);
      setSubmissions([]);
    } finally {
      setLoadingSubmissions(false);
    }
  }, [selectedCourseId]);

  useEffect(() => {
    if (activeTab === 'submissions') {
      fetchCourseSubmissions();
    }
  }, [activeTab, fetchCourseSubmissions]);

  const handleSaveSubmissionGrade = async (e) => {
    e.preventDefault();
    if (!gradingSub || savingGrade) return;
    const numericScore = Number(gradeScore);
    if (Number.isNaN(numericScore) || numericScore < 0) {
      showToast('Please enter a valid numeric score.', 'error');
      return;
    }
    setSavingGrade(true);
    try {
      const { error } = await supabase.rpc('grade_faculty_submission', {
        p_submission_id: gradingSub.submission_id,
        p_score: numericScore,
        p_feedback: gradeFeedback.trim() || null,
      });
      if (error) throw error;
      setGradingSub(null);
      setGradeScore('');
      setGradeFeedback('');
      await fetchCourseSubmissions();
      showToast('Grade saved and student notified.');
    } catch (err) {
      showToast(err?.message || 'Failed to save grade.', 'error');
    } finally {
      setSavingGrade(false);
    }
  };

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  const allLessons = useMemo(() => {
    if (!selectedCourse) return [];
    const list = [];
    for (const mod of selectedCourse.modules || []) {
      for (const les of mod.lessons || []) {
        list.push({ ...les, moduleTitle: mod.title });
      }
    }
    return list;
  }, [selectedCourse]);

  const existingQuizzes = useMemo(() => {
    const list = [];
    for (const les of allLessons) {
      for (const q of les.quizzes || []) {
        list.push({
          ...q,
          lessonTitle: les.title,
          moduleTitle: les.moduleTitle,
        });
      }
    }
    return list;
  }, [allLessons]);

  const lessonHandouts = useMemo(
    () => (selectedCourse?.resources || []).filter((r) => Boolean(r.lesson_id)),
    [selectedCourse]
  );

  const courseResources = useMemo(
    () => (selectedCourse?.resources || []).filter((r) => !r.lesson_id),
    [selectedCourse]
  );

  const resourceSectionOptions = useMemo(() => {
    const existing = courseResources
      .map((r) => (r.section_name || '').trim())
      .filter(Boolean);
    const defaults = ['Lectures', 'Grammar Notes', 'Vocabulary', 'General Resources'];
    return Array.from(new Set([...existing, ...defaults]));
  }, [courseResources]);

  const groupedCourseResources = useMemo(() => {
    const map = new Map();
    for (const r of courseResources) {
      const sec = (r.section_name || 'General Resources').trim() || 'General Resources';
      if (!map.has(sec)) map.set(sec, []);
      map.get(sec).push(r);
    }
    const entries = Array.from(map.entries());
    entries.sort((a, b) => {
      if (a[0] === 'General Resources' && b[0] !== 'General Resources') return 1;
      if (b[0] === 'General Resources' && a[0] !== 'General Resources') return -1;
      return 0;
    });
    return entries;
  }, [courseResources]);

  const readingLessons = useMemo(
    () => allLessons.filter((l) => !l.bunny_video_guid && (!l.quizzes || l.quizzes.length === 0)),
    [allLessons]
  );

  // ---- First-Login Password Setup ----
  const handleFirstLoginPassword = async (e) => {
    e.preventDefault();
    setPassError('');
    if (newPass.trim().length < 6) {
      setPassError('Password must be at least 6 characters.');
      return;
    }
    if (newPass.trim() !== confirmPass.trim()) {
      setPassError('Passwords do not match.');
      return;
    }
    setSavingPass(true);
    try {
      const res = await changePassword(newPass.trim());
      if (!res.success) {
        setPassError(res.error || 'Could not update password.');
      } else {
        setNewPass('');
        setConfirmPass('');
        setShowChangePassModal(false);
        showToast('Your private password has been saved.');
      }
    } finally {
      setSavingPass(false);
    }
  };

  // Helper: Insert a new lesson at a specific position inside a module and re-sequence display_order cleanly
  const insertPositionedLesson = async ({
    moduleId,
    afterLessonId,
    title,
    durationMinutes = 15,
    readingNotesText = null,
  }) => {
    const modObj = selectedCourse?.modules?.find((m) => m.id === moduleId);
    const existingLessons = [...(modObj?.lessons || [])].sort(
      (a, b) => (a.display_order || 0) - (b.display_order || 0)
    );

    let insertIndex = existingLessons.length;
    if (afterLessonId === '__START__') {
      insertIndex = 0;
    } else if (afterLessonId && afterLessonId !== '__END__') {
      const idx = existingLessons.findIndex((l) => l.id === afterLessonId);
      if (idx >= 0) insertIndex = idx + 1;
    }

    const { data: createdLesson, error: lesErr } = await supabase
      .from('lessons')
      .insert({
        module_id: moduleId,
        title: title.trim(),
        display_order: insertIndex + 1,
        duration_minutes: durationMinutes,
        reading_notes: readingNotesText,
      })
      .select()
      .single();
    if (lesErr) throw lesErr;

    // Re-sequence all lessons in this module cleanly (1..N)
    const reordered = [
      ...existingLessons.slice(0, insertIndex),
      createdLesson,
      ...existingLessons.slice(insertIndex),
    ];
    await Promise.all(
      reordered.map((l, i) =>
        supabase.from('lessons').update({ display_order: i + 1 }).eq('id', l.id)
      )
    );

    return createdLesson;
  };

  // ---- Quiz / Exam Handlers ----
  const openNewQuizForm = () => {
    setEditingQuizId(null);
    setEditingQuizLessonId(null);
    setQuizTitle('');
    setQuizAssessmentType('quiz');
    setQuizMaxAttempts('');
    setQuizTimeLimit('');
    setQuizExamDate('');
    setQuizIsOptional(false);
    setQuizModuleId(selectedCourse?.modules?.[0]?.id || '');
    setQuizAfterLessonId('__END__');
    setQuizPassingScore(70);
    setQuizQuestions([EMPTY_QUESTION()]);
    setQuizFormOpen(true);
  };

  const openEditQuizForm = (quiz) => {
    const les = allLessons.find((l) => l.id === quiz.lesson_id);
    const mod = selectedCourse?.modules?.find((m) => m.id === les?.module_id);
    const siblings = [...(mod?.lessons || [])].sort(
      (a, b) => (a.display_order || 0) - (b.display_order || 0)
    );
    const idx = siblings.findIndex((l) => l.id === quiz.lesson_id);
    const prevLessonId = idx > 0 ? siblings[idx - 1].id : '__START__';

    setEditingQuizId(quiz.id);
    setEditingQuizLessonId(quiz.lesson_id);
    setQuizTitle(les?.title || '');
    setQuizAssessmentType(quiz.assessment_type || 'quiz');
    setQuizMaxAttempts(quiz.max_attempts ? String(quiz.max_attempts) : '');
    setQuizTimeLimit(quiz.time_limit_minutes ? String(quiz.time_limit_minutes) : '');
    setQuizExamDate(quiz.exam_date ? String(quiz.exam_date).slice(0, 10) : '');
    setQuizIsOptional(Boolean(quiz.is_optional));
    setQuizModuleId(les?.module_id || selectedCourse?.modules?.[0]?.id || '');
    setQuizAfterLessonId(prevLessonId);
    setQuizPassingScore(quiz.passing_score_percentage || 70);
    const mappedQs = (quiz.questions || []).map((q) => ({
      question_text: q.question_text || '',
      options: Array.isArray(q.options) && q.options.length >= 2
        ? [...q.options, '', '', '', ''].slice(0, 4)
        : ['', '', '', ''],
      correct_option_index: Number(q.correct_option_index) || 0,
      explanation: q.explanation || '',
    }));
    setQuizQuestions(mappedQs.length > 0 ? mappedQs : [EMPTY_QUESTION()]);
    setQuizFormOpen(true);
  };

  const handleSaveQuiz = async (e) => {
    e.preventDefault();
    if (!selectedCourse) return;
    if (!quizTitle.trim()) {
      showToast('Please enter a title for this quiz.', 'error');
      return;
    }

    const validQuestions = quizQuestions
      .map((q) => ({
        question_text: q.question_text.trim(),
        options: q.options.map((o) => o.trim()),
        correct_option_index: Number(q.correct_option_index) || 0,
        explanation: q.explanation.trim() || null,
      }))
      .filter((q) => q.question_text && q.options.filter(Boolean).length >= 2);

    if (validQuestions.length === 0) {
      showToast('Please enter at least one question with at least 2 answer options.', 'error');
      return;
    }

    setSavingQuiz(true);
    try {
      let targetModuleId = quizModuleId || selectedCourse.modules?.[0]?.id;
      if (!targetModuleId) {
        const { data: newMod, error: modErr } = await supabase
          .from('modules')
          .insert({
            course_id: selectedCourse.id,
            title: 'Module 1: Course Curriculum',
            display_order: 1,
          })
          .select()
          .single();
        if (modErr) throw modErr;
        targetModuleId = newMod.id;
      }

      let targetLessonId = editingQuizLessonId;
      let quizId = editingQuizId;

      if (quizId && targetLessonId) {
        // Update existing quiz lesson title & reposition inside the module
        await supabase
          .from('lessons')
          .update({ title: quizTitle.trim(), module_id: targetModuleId })
          .eq('id', targetLessonId);

        const modObj = selectedCourse.modules?.find((m) => m.id === targetModuleId);
        const others = [...(modObj?.lessons || [])]
          .filter((l) => l.id !== targetLessonId)
          .sort((a, b) => (a.display_order || 0) - (b.display_order || 0));

        let insertIndex = others.length;
        if (quizAfterLessonId === '__START__') insertIndex = 0;
        else if (quizAfterLessonId && quizAfterLessonId !== '__END__') {
          const idx = others.findIndex((l) => l.id === quizAfterLessonId);
          if (idx >= 0) insertIndex = idx + 1;
        }
        const reorderedIds = [
          ...others.slice(0, insertIndex).map((l) => l.id),
          targetLessonId,
          ...others.slice(insertIndex).map((l) => l.id),
        ];
        await Promise.all(
          reorderedIds.map((lid, i) =>
            supabase.from('lessons').update({ display_order: i + 1 }).eq('id', lid)
          )
        );

        const parsedAttempts = quizMaxAttempts && Number(quizMaxAttempts) > 0 ? Math.round(Number(quizMaxAttempts)) : null;
        const parsedTimeLimit = quizTimeLimit && Number(quizTimeLimit) > 0 ? Math.round(Number(quizTimeLimit)) : null;

        const { error: updErr } = await supabase
          .from('lesson_quizzes')
          .update({
            passing_score_percentage: Number(quizPassingScore) || 70,
            assessment_type: quizAssessmentType || 'quiz',
            max_attempts: parsedAttempts,
            time_limit_minutes: parsedTimeLimit,
            exam_date:
              quizAssessmentType === 'midterm' || quizAssessmentType === 'final'
                ? quizExamDate || null
                : null,
            is_optional: Boolean(quizIsOptional),
          })
          .eq('id', quizId);
        if (updErr) throw updErr;

        await supabase.from('quiz_questions').delete().eq('quiz_id', quizId);
      } else {
        const parsedAttempts = quizMaxAttempts && Number(quizMaxAttempts) > 0 ? Math.round(Number(quizMaxAttempts)) : null;
        const parsedTimeLimit = quizTimeLimit && Number(quizTimeLimit) > 0 ? Math.round(Number(quizTimeLimit)) : null;

        // Create a dedicated Quiz / Exam Lesson placed right after the chosen lesson in the series
        const createdLesson = await insertPositionedLesson({
          moduleId: targetModuleId,
          afterLessonId: quizAfterLessonId,
          title: quizTitle.trim(),
          durationMinutes: parsedTimeLimit || Math.max(5, validQuestions.length * 2),
        });
        targetLessonId = createdLesson.id;

        const { data: createdQuiz, error: insErr } = await supabase
          .from('lesson_quizzes')
          .insert({
            lesson_id: targetLessonId,
            passing_score_percentage: Number(quizPassingScore) || 70,
            assessment_type: quizAssessmentType || 'quiz',
            max_attempts: parsedAttempts,
            time_limit_minutes: parsedTimeLimit,
            exam_date:
              quizAssessmentType === 'midterm' || quizAssessmentType === 'final'
                ? quizExamDate || null
                : null,
            is_optional: Boolean(quizIsOptional),
          })
          .select()
          .single();
        if (insErr) throw insErr;
        quizId = createdQuiz.id;
      }

      const qRows = validQuestions.map((q, idx) => {
        const cleanOpts = q.options.filter(Boolean);
        return {
          quiz_id: quizId,
          question_text: q.question_text,
          options: cleanOpts,
          correct_option_index: Math.min(q.correct_option_index, Math.max(0, cleanOpts.length - 1)),
          explanation: q.explanation,
          display_order: idx + 1,
        };
      });

      const { error: qErr } = await supabase.from('quiz_questions').insert(qRows);
      if (qErr) throw qErr;

      await logAdminActivity({
        category: 'lessons',
        actionType: editingQuizId ? 'update' : 'create',
        entityType: 'quiz',
        entityId: quizId,
        summary: `Faculty (${user?.name}) ${editingQuizId ? 'updated' : 'published'} quiz "${quizTitle.trim()}" (${qRows.length} questions) in ${selectedCourse.title}`,
        isReversible: false,
      });

      // Notify enrolled students on new quiz/exam publish (respects Admin -> Communications ON/OFF controls)
      if (!editingQuizId) {
        supabase.rpc('notify_assigned_course_students', {
          p_course_id: selectedCourse.id,
          p_template_key: 'notif_exam_published',
          p_type: 'new_quiz',
          p_title: `New Assessment: ${quizTitle.trim()}`,
          p_message: `A new ${quizAssessmentType === 'final' ? 'Final Exam' : quizAssessmentType === 'midterm' ? 'Midterm Exam' : 'Quiz'} "${quizTitle.trim()}" is now available in ${selectedCourse.title}.`,
          p_link: `/course/${selectedCourse.id}?lessonId=${targetLessonId}`,
        }).catch(() => {});
      }

      setQuizFormOpen(false);
      setEditingQuizId(null);
      setEditingQuizLessonId(null);
      await fetchAssignedCourses();
      showToast(`Quiz "${quizTitle.trim()}" ${editingQuizId ? 'updated' : 'published live'} in the course sequence.`);
    } catch (err) {
      showToast(err?.message || 'Failed to save quiz.', 'error');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleDeleteQuiz = async (quiz) => {
    if (!window.confirm(`Delete the quiz "${quiz.lessonTitle}"?`)) return;
    try {
      await supabase.from('quiz_questions').delete().eq('quiz_id', quiz.id);
      const { error } = await supabase.from('lesson_quizzes').delete().eq('id', quiz.id);
      if (error) throw error;

      // If this was a standalone Quiz Lesson (no video), remove the quiz lesson from the curriculum sequence too
      const les = allLessons.find((l) => l.id === quiz.lesson_id);
      if (les && !les.bunny_video_guid) {
        await supabase.from('lessons').delete().eq('id', les.id);
      }

      await logAdminActivity({
        category: 'lessons',
        actionType: 'delete',
        entityType: 'quiz',
        entityId: quiz.id,
        summary: `Faculty (${user?.name}) deleted quiz "${quiz.lessonTitle}" in ${selectedCourse?.title}`,
        isReversible: false,
      });

      await fetchAssignedCourses();
      showToast('Quiz deleted.');
    } catch (err) {
      showToast(err?.message || 'Failed to delete quiz.', 'error');
    }
  };

  // ---- Reading Material Lesson Handler (Create or Edit) ----
  const handleSaveReadingLesson = async (e) => {
    e.preventDefault();
    if (!selectedCourse) return;
    if (!readingTitle.trim()) {
      showToast('Please enter a title for the reading material.', 'error');
      return;
    }
    setSavingReading(true);
    try {
      if (editingReadingLessonId) {
        const { error: updErr } = await supabase
          .from('lessons')
          .update({
            title: readingTitle.trim(),
            reading_notes: readingNotes.trim() || null,
          })
          .eq('id', editingReadingLessonId);
        if (updErr) throw updErr;

        if (readingFile) {
          const up = await uploadLessonHandoutSupabase(readingFile, selectedCourse.id);
          if (!up.success) throw new Error(up.error);
          const saveRes = await saveCourseHandoutSupabase({
            courseId: selectedCourse.id,
            lessonId: editingReadingLessonId,
            title: up.title,
            fileType: up.fileType,
            storagePath: up.storagePath,
            fileSizeBytes: up.fileSizeBytes,
          });
          if (!saveRes.success) throw new Error(saveRes.error);
        }

        await logAdminActivity({
          category: 'lessons',
          actionType: 'update',
          entityType: 'lesson',
          entityId: editingReadingLessonId,
          summary: `Faculty (${user?.name}) updated reading material "${readingTitle.trim()}" in ${selectedCourse.title}`,
          isReversible: false,
        });

        setEditingReadingLessonId(null);
        setReadingTitle('');
        setReadingNotes('');
        setReadingFile(null);
        setReadingFormOpen(false);
        await fetchAssignedCourses();
        showToast('Reading material updated.');
        return;
      }

      let targetModuleId = readingModuleId || selectedCourse.modules?.[0]?.id;
      if (!targetModuleId) {
        const { data: newMod, error: modErr } = await supabase
          .from('modules')
          .insert({
            course_id: selectedCourse.id,
            title: 'Module 1: Course Materials',
            display_order: 1,
          })
          .select()
          .single();
        if (modErr) throw modErr;
        targetModuleId = newMod.id;
      }

      const createdLesson = await insertPositionedLesson({
        moduleId: targetModuleId,
        afterLessonId: readingAfterLessonId,
        title: readingTitle.trim(),
        durationMinutes: 15,
        readingNotesText: readingNotes.trim() || null,
      });

      if (readingFile) {
        const up = await uploadLessonHandoutSupabase(readingFile, selectedCourse.id);
        if (!up.success) throw new Error(up.error);
        const saveRes = await saveCourseHandoutSupabase({
          courseId: selectedCourse.id,
          lessonId: createdLesson.id,
          title: up.title,
          fileType: up.fileType,
          storagePath: up.storagePath,
          fileSizeBytes: up.fileSizeBytes,
        });
        if (!saveRes.success) throw new Error(saveRes.error);
      }

      await logAdminActivity({
        category: 'lessons',
        actionType: 'create',
        entityType: 'lesson',
        entityId: createdLesson.id,
        summary: `Faculty (${user?.name}) published reading material "${createdLesson.title}" in ${selectedCourse.title}`,
        isReversible: false,
      });

      supabase.rpc('notify_assigned_course_students', {
        p_course_id: selectedCourse.id,
        p_template_key: 'notif_lesson_published',
        p_type: 'new_lesson',
        p_title: `New Reading: ${createdLesson.title}`,
        p_message: `New reading material "${createdLesson.title}" has been published in ${selectedCourse.title}.`,
        p_link: `/course/${selectedCourse.id}?lessonId=${createdLesson.id}`,
      }).catch(() => {});

      setReadingTitle('');
      setReadingNotes('');
      setReadingFile(null);
      setReadingAfterLessonId('__END__');
      setReadingFormOpen(false);
      await fetchAssignedCourses();
      showToast('Reading material published live in the course sequence.');
    } catch (err) {
      showToast(err?.message || 'Failed to publish reading material.', 'error');
    } finally {
      setSavingReading(false);
    }
  };

  const handleDeleteReadingLesson = async (les) => {
    if (!window.confirm(`Delete reading lesson "${les.title}"?`)) return;
    try {
      const { error } = await supabase.from('lessons').delete().eq('id', les.id);
      if (error) throw error;
      await logAdminActivity({
        category: 'lessons',
        actionType: 'delete',
        entityType: 'lesson',
        entityId: les.id,
        summary: `Faculty (${user?.name}) deleted reading material "${les.title}" in ${selectedCourse?.title}`,
        isReversible: false,
      });
      await fetchAssignedCourses();
      showToast('Reading lesson deleted.');
    } catch (err) {
      showToast(err?.message || 'Failed to delete reading lesson.', 'error');
    }
  };

  // ---- Lesson Handout Upload Handler ----
  const handleUploadLessonHandout = async (e) => {
    e.preventDefault();
    if (!selectedCourse || !handoutLessonId || !handoutFile) {
      showToast('Select a lesson and choose a file to upload.', 'error');
      return;
    }
    setUploadingHandout(true);
    try {
      const up = await uploadLessonHandoutSupabase(handoutFile, selectedCourse.id);
      if (!up.success) throw new Error(up.error);

      const saveRes = await saveCourseHandoutSupabase({
        courseId: selectedCourse.id,
        lessonId: handoutLessonId,
        title: handoutTitle.trim() || up.title,
        fileType: up.fileType,
        storagePath: up.storagePath,
        fileSizeBytes: up.fileSizeBytes,
      });
      if (!saveRes.success) throw new Error(saveRes.error);

      setHandoutTitle('');
      setHandoutFile(null);
      supabase.rpc('notify_assigned_course_students', {
        p_course_id: selectedCourse.id,
        p_template_key: 'notif_handout_uploaded',
        p_type: 'new_assignment',
        p_title: `New Handout: ${handoutTitle.trim() || up.title}`,
        p_message: `A new lesson handout "${handoutTitle.trim() || up.title}" has been uploaded in ${selectedCourse.title}.`,
        p_link: `/course/${selectedCourse.id}?lessonId=${handoutLessonId}`,
      }).catch(() => {});
      await fetchAssignedCourses();
      showToast('Lesson handout uploaded and published live.');
    } catch (err) {
      showToast(err?.message || 'Failed to upload handout.', 'error');
    } finally {
      setUploadingHandout(false);
    }
  };

  // ---- Course-Wide Resource Upload Handler ----
  const handleUploadCourseResource = async (e) => {
    e.preventDefault();
    if (!selectedCourse || !resourceFile) {
      showToast('Please choose a file to upload.', 'error');
      return;
    }
    setUploadingResource(true);
    try {
      const up = await uploadLessonHandoutSupabase(resourceFile, selectedCourse.id);
      if (!up.success) throw new Error(up.error);

      const saveRes = await saveCourseHandoutSupabase({
        courseId: selectedCourse.id,
        lessonId: null,
        title: resourceTitle.trim() || up.title,
        sectionName: resourceSection.trim() || 'General Resources',
        fileType: up.fileType,
        storagePath: up.storagePath,
        fileSizeBytes: up.fileSizeBytes,
      });
      if (!saveRes.success) throw new Error(saveRes.error);

      setResourceTitle('');
      setResourceFile(null);
      await fetchAssignedCourses();
      showToast('Course resource uploaded and published to students.');
    } catch (err) {
      showToast(err?.message || 'Failed to upload course resource.', 'error');
    } finally {
      setUploadingResource(false);
    }
  };

  const handleSaveResourceSection = async (resItem) => {
    const cleanSection = editingSectionValue.trim() || 'General Resources';
    setSavingSectionId(resItem.id);
    try {
      const res = await updateCourseHandoutSectionSupabase(resItem.id, cleanSection);
      if (!res.success) {
        showToast(res.error || 'Could not update section.', 'error');
        return;
      }
      setEditingSectionResourceId(null);
      setEditingSectionValue('');
      await fetchAssignedCourses();
      showToast(`Moved "${resItem.title}" to "${cleanSection}".`);
    } finally {
      setSavingSectionId(null);
    }
  };

  const handleDeleteResource = async (resItem) => {
    if (!window.confirm(`Remove "${resItem.title}"?`)) return;
    const res = await deleteCourseHandoutSupabase(resItem.id);
    if (!res.success) {
      showToast(res.error || 'Could not delete resource.', 'error');
      return;
    }
    await fetchAssignedCourses();
    showToast('Resource removed.');
  };

  return (
    <div className="min-h-screen bg-sand-50 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-primary-950 text-white border-b border-white/10 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img src={logoWhite} alt="ilm essentials" className="h-7 w-auto object-contain shrink-0" />
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-emerald-200">
              <GraduationCap size={13} />
              Faculty Portal
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-white leading-tight">{user?.name}</div>
              <div className="text-[11px] text-primary-200 leading-tight">{user?.title || user?.email}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setNewPass('');
                setConfirmPass('');
                setPassError('');
                setShowChangePassModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
              title="Change your password"
            >
              <KeyRound size={14} />
              <span className="hidden sm:inline">Password</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-primary-900 border-primary-800 text-white'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} className="text-emerald-400" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Mandatory First-Login or Voluntary Change Password Modal */}
      {(mustChangePassword || showChangePassModal) && (
        <div className="fixed inset-0 bg-primary-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-900 text-white flex items-center justify-center">
                  <Lock size={16} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-ink-900 font-heading">
                    {mustChangePassword ? 'Set Your Private Password' : 'Change Faculty Password'}
                  </h2>
                  <p className="text-[11px] text-ink-500">
                    {mustChangePassword
                      ? 'Please replace your temporary password before continuing.'
                      : 'Choose a new private password (at least 6 characters).'}
                  </p>
                </div>
              </div>
              {!mustChangePassword && (
                <button
                  type="button"
                  onClick={() => setShowChangePassModal(false)}
                  className="p-1 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-100 cursor-pointer"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {passError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {passError}
              </div>
            )}

            <form onSubmit={handleFirstLoginPassword} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-ink-700 mb-1">New Password</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full px-3 pr-9 py-2 text-xs border border-sand-300 rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400 cursor-pointer"
                  >
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-700 mb-1">Confirm Password</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl"
                />
              </div>
              <button
                type="submit"
                disabled={savingPass}
                className="w-full py-2.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingPass ? 'Saving...' : 'Save Private Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1">
        {loading ? (
          <div className="bg-white rounded-2xl border border-sand-200 p-12 flex items-center justify-center gap-2.5 text-xs font-semibold text-primary-900">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading your assigned courses...</span>
          </div>
        ) : courses.length === 0 ? (
          <div className="bg-white rounded-2xl border border-sand-200 p-12 text-center space-y-2">
            <BookOpen className="w-9 h-9 text-sand-400 mx-auto" />
            <h2 className="text-base font-bold text-ink-900 font-heading">No Assigned Courses Yet</h2>
            <p className="text-xs text-ink-500 max-w-md mx-auto">
              Once the administration assigns courses to your faculty profile, they will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar: Assigned Courses */}
            <aside className="lg:col-span-3 bg-white rounded-2xl border border-sand-200 p-4 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-ink-400 px-1">
                My Assigned Courses ({courses.length})
              </div>
              <div className="space-y-1.5">
                {courses.map((c) => {
                  const isActive = c.id === selectedCourseId;
                  const lessonCount = (c.modules || []).reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCourseId(c.id);
                        setQuizFormOpen(false);
                        setReadingFormOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-primary-900 text-white border-primary-900 shadow-xs'
                          : 'bg-white text-ink-800 border-sand-200 hover:bg-sand-50'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{c.title}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          isActive ? 'text-primary-200' : 'text-ink-400'
                        }`}
                      >
                        {c.semester
                          ? (typeof c.semester === 'number' || /^\d+$/.test(String(c.semester))
                              ? `Semester ${c.semester}`
                              : c.semester)
                          : 'Course'}{' '}
                        · {lessonCount} {lessonCount === 1 ? 'lesson' : 'lessons'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Workspace: Selected Course Content Management */}
            <section className="lg:col-span-9 bg-white rounded-2xl border border-sand-200 p-6 space-y-5">
              {/* Course Header + Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-sand-200">
                <div>
                  <h1 className="text-lg font-bold font-heading text-ink-900">
                    {selectedCourse?.title}
                  </h1>
                  <p className="text-xs text-ink-500 mt-0.5">
                    Updates publish live immediately to enrolled students.
                  </p>
                </div>

                <div className="inline-flex flex-wrap bg-sand-100 p-1 rounded-xl border border-sand-200 self-start gap-0.5">
                  {[
                    { id: 'quizzes', label: 'Quizzes & Exams', icon: HelpCircle, count: existingQuizzes.length },
                    { id: 'reading', label: 'Reading & Handouts', icon: FileText, count: readingLessons.length + lessonHandouts.length },
                    { id: 'resources', label: 'Resources', icon: FolderOpen, count: courseResources.length },
                    { id: 'submissions', label: 'Submissions', icon: ClipboardList, count: null },
                    { id: 'results', label: 'Exam Results', icon: Award, count: null },
                    { id: 'roster', label: 'Students', icon: Users, count: null },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                          active
                            ? 'bg-white text-primary-900 shadow-2xs font-bold'
                            : 'text-ink-600 hover:text-ink-900'
                        }`}
                      >
                        <Icon size={13} />
                        <span>{tab.label}</span>
                        {tab.count !== null && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-sand-100 text-ink-600">
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* MY TEACHING SCHEDULE & JOIN MEET BAR */}
              {(courseScheduleSlots.length > 0 || selectedCourse?.schedule_notes || (selectedCourse?.enable_live_meet !== false && selectedCourse?.meeting_link)) && (
                <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-700/10 text-emerald-800 flex items-center justify-center shrink-0">
                      <Calendar size={15} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-emerald-950">Teaching Schedule</div>
                      <div className="text-[11px] text-emerald-900/90 flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
                        {courseScheduleSlots.length > 0 ? (
                          courseScheduleSlots.map((s) => (
                            <span key={s.id} className="font-medium">
                              {s.day_of_week} ({String(s.start_time || '').slice(0, 5)}–{String(s.end_time || '').slice(0, 5)} PKT)
                            </span>
                          ))
                        ) : (
                          <span>{selectedCourse?.schedule_notes || 'Flexible / On-Demand'}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {(() => {
                    const liveMeetUrl =
                      selectedCourse?.enable_live_meet === false
                        ? null
                        : courseScheduleSlots.find((s) => s.meet_link)?.meet_link || selectedCourse?.meeting_link || null;
                    if (!liveMeetUrl) return null;
                    const href = /^https?:\/\//i.test(liveMeetUrl) ? liveMeetUrl : `https://${liveMeetUrl}`;
                    return (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shrink-0 self-start sm:self-auto"
                      >
                        <Video size={13} />
                        <span>Launch Meet</span>
                        <ExternalLink size={12} />
                      </a>
                    );
                  })()}
                </div>
              )}

              {/* TAB 1: QUIZZES */}
              {activeTab === 'quizzes' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-ink-900">Quizzes, Midterms &amp; Final Exams</h2>
                    {!quizFormOpen && (
                      <button
                        type="button"
                        onClick={openNewQuizForm}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Add Quiz / Exam</span>
                      </button>
                    )}
                  </div>

                  {quizFormOpen && (
                    <form onSubmit={handleSaveQuiz} className="p-4 rounded-xl bg-sand-50 border border-sand-200 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-ink-900">
                          {editingQuizId ? 'Edit Assessment' : 'Create New Quiz / Exam'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setQuizFormOpen(false)}
                          className="p-1 text-ink-400 hover:text-ink-700 cursor-pointer"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-ink-700 mb-1">Title</label>
                          <input
                            type="text"
                            required
                            value={quizTitle}
                            onChange={(e) => setQuizTitle(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-ink-700 mb-1">Assessment Type</label>
                          <select
                            value={quizAssessmentType}
                            onChange={(e) => {
                              const nextType = e.target.value;
                              setQuizAssessmentType(nextType);
                              if ((nextType === 'midterm' || nextType === 'final') && !editingQuizId) {
                                if (!quizMaxAttempts) setQuizMaxAttempts('1');
                                if (!quizTimeLimit) setQuizTimeLimit('60');
                              }
                            }}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold"
                          >
                            <option value="quiz">Quiz (Answers shown after submit)</option>
                            <option value="midterm">Midterm Exam (Answers hidden)</option>
                            <option value="final">Final Exam (Answers hidden)</option>
                          </select>
                        </div>
                      </div>

                      <div
                        className={`grid grid-cols-2 gap-3 ${
                          quizAssessmentType === 'midterm' || quizAssessmentType === 'final'
                            ? 'sm:grid-cols-4'
                            : 'sm:grid-cols-3'
                        }`}
                      >
                        <div>
                          <label className="block text-xs font-semibold text-ink-700 mb-1">Allowed Attempts</label>
                          <select
                            value={quizMaxAttempts}
                            onChange={(e) => setQuizMaxAttempts(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                          >
                            <option value="">Unlimited</option>
                            <option value="1">1 Attempt</option>
                            <option value="2">2 Attempts</option>
                            <option value="3">3 Attempts</option>
                            <option value="5">5 Attempts</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-ink-700 mb-1">
                            Time Limit (Minutes)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={300}
                            placeholder="Untimed"
                            value={quizTimeLimit}
                            onChange={(e) => setQuizTimeLimit(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-ink-700 mb-1">Passing Score (%)</label>
                          <input
                            type="number"
                            min={10}
                            max={100}
                            value={quizPassingScore}
                            onChange={(e) => setQuizPassingScore(Number(e.target.value))}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                          />
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={quizIsOptional}
                          onChange={(e) => setQuizIsOptional(e.target.checked)}
                          className="w-4 h-4 rounded accent-primary-900 cursor-pointer"
                        />
                        <span>Optional / Skippable</span>
                        <span className="text-[11px] font-normal text-ink-500">
                          (Students can skip this quiz and still access the next lesson)
                        </span>
                      </label>

                      {(quizAssessmentType === 'midterm' || quizAssessmentType === 'final') && (
                          <div>
                            <label className="block text-xs font-semibold text-ink-700 mb-1">Exam Date (Optional)</label>
                            <input
                              type="date"
                              value={quizExamDate}
                              onChange={(e) => setQuizExamDate(e.target.value)}
                              className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                            />
                          </div>
                        )}
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={quizIsOptional}
                          onChange={(e) => setQuizIsOptional(e.target.checked)}
                          className="w-4 h-4 rounded accent-primary-900 cursor-pointer"
                        />
                        <span>Optional / Skippable</span>
                        <span className="text-[11px] font-normal text-ink-500">
                          (Students can skip this quiz and still access the next lesson)
                        </span>
                      </label>

                      {(quizAssessmentType === 'midterm' || quizAssessmentType === 'final') && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                          <strong>Exam Integrity Mode:</strong> Correct answers will stay hidden from students after submission. Official grades appear automatically in your <strong>Exam Results</strong> tab and the Admin Portal.
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-ink-700 mb-1">Module</label>
                          <select
                            value={quizModuleId}
                            onChange={(e) => {
                              setQuizModuleId(e.target.value);
                              setQuizAfterLessonId('__END__');
                            }}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                          >
                            {(selectedCourse?.modules || []).map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.title}
                              </option>
                            ))}
                            {(selectedCourse?.modules || []).length === 0 && (
                              <option value="">Module 1 (Auto-created)</option>
                            )}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-ink-700 mb-1">
                            Position in Course Series
                          </label>
                          <select
                            value={quizAfterLessonId}
                            onChange={(e) => setQuizAfterLessonId(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                          >
                            <option value="__START__">At the start of this module</option>
                            {(
                              selectedCourse?.modules?.find((m) => m.id === quizModuleId)?.lessons || []
                            )
                              .filter((l) => l.id !== editingQuizLessonId)
                              .map((l, idx) => (
                                <option key={l.id} value={l.id}>
                                  After Lesson {idx + 1}: {l.title}
                                </option>
                              ))}
                            <option value="__END__">At the end of this module</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {quizQuestions.map((q, qIdx) => (
                          <div key={qIdx} className="p-3.5 rounded-xl bg-white border border-sand-200 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-primary-900">Question {qIdx + 1}</span>
                              {quizQuestions.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setQuizQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                                  }
                                  className="text-xs text-red-600 hover:underline cursor-pointer"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              required
                              placeholder="Enter question text"
                              value={q.question_text}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuizQuestions((prev) =>
                                  prev.map((item, i) => (i === qIdx ? { ...item, question_text: val } : item))
                                );
                              }}
                              className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl"
                            />
                            <div className="flex items-center justify-between pt-0.5">
                              <span className="text-[11px] font-semibold text-ink-500">
                                Answer Options — select the circle next to the <strong className="text-emerald-800">Correct Answer</strong>
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {q.options.map((opt, oIdx) => {
                                const isCorrect = q.correct_option_index === oIdx;
                                return (
                                  <div
                                    key={oIdx}
                                    className={`flex items-center gap-2 p-1.5 rounded-xl border transition-colors ${
                                      isCorrect
                                        ? 'bg-emerald-50/80 border-emerald-300'
                                        : 'bg-white border-sand-200'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`correct_${qIdx}`}
                                      checked={isCorrect}
                                      onChange={() =>
                                        setQuizQuestions((prev) =>
                                          prev.map((item, i) =>
                                            i === qIdx ? { ...item, correct_option_index: oIdx } : item
                                          )
                                        )
                                      }
                                      title="Mark as correct answer"
                                      className="ml-1 accent-emerald-700 cursor-pointer shrink-0"
                                    />
                                    <input
                                      type="text"
                                      placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                                      value={opt}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setQuizQuestions((prev) =>
                                          prev.map((item, i) => {
                                            if (i !== qIdx) return item;
                                            const nextOpts = [...item.options];
                                            nextOpts[oIdx] = val;
                                            return { ...item, options: nextOpts };
                                          })
                                        );
                                      }}
                                      className="flex-1 px-2 py-1 text-xs bg-transparent focus:outline-none min-w-0"
                                    />
                                    {isCorrect && (
                                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
                                        ✓ Correct
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            <div>
                              <input
                                type="text"
                                placeholder="Answer explanation (optional — shown to students after submitting)"
                                value={q.explanation}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setQuizQuestions((prev) =>
                                    prev.map((item, i) => (i === qIdx ? { ...item, explanation: val } : item))
                                  );
                                }}
                                className="w-full px-3 py-1.5 text-xs border border-sand-200 rounded-lg bg-sand-50/50 text-ink-700"
                              />
                            </div>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={() => setQuizQuestions((prev) => [...prev, EMPTY_QUESTION()])}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-800 hover:text-primary-950 cursor-pointer"
                        >
                          <Plus size={13} />
                          <span>Add Another Question</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-sand-200">
                        <button
                          type="button"
                          onClick={() => setQuizFormOpen(false)}
                          className="px-3.5 py-2 text-xs font-semibold text-ink-600 hover:bg-sand-100 rounded-xl cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingQuiz}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {savingQuiz ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                          <span>{savingQuiz ? 'Publishing...' : 'Publish Quiz Live'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {existingQuizzes.length === 0 ? (
                    <div className="p-8 rounded-xl border border-dashed border-sand-300 text-center text-xs text-ink-500">
                      No quizzes added for this course yet. Click <strong>Add Quiz</strong> above to create one.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {existingQuizzes.map((q) => (
                        <div
                          key={q.id}
                          className="p-3.5 rounded-xl border border-sand-200 bg-white flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-ink-900">{q.lessonTitle}</span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                  q.assessment_type === 'final'
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : q.assessment_type === 'midterm'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                {q.assessment_type === 'final'
                                  ? 'Final Exam'
                                  : q.assessment_type === 'midterm'
                                  ? 'Midterm Exam'
                                  : 'Quiz'}
                              </span>
                            </div>
                            <div className="text-[11px] text-ink-500 mt-0.5 flex items-center gap-2 flex-wrap">
                              <span>{q.questions?.length || 0} questions</span>
                              <span>· Passing: {q.passing_score_percentage || 70}%</span>
                              <span>· {q.max_attempts ? `${q.max_attempts} attempt${q.max_attempts > 1 ? 's' : ''}` : 'Unlimited attempts'}</span>
                              {q.time_limit_minutes && (
                                <span className="inline-flex items-center gap-0.5">
                                  · <Clock size={10} /> {q.time_limit_minutes} min
                                </span>
                              )}
                              {q.exam_date && <span>· Date: {String(q.exam_date).slice(0, 10)}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditQuizForm(q)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-ink-700 hover:bg-sand-100 border border-sand-200 cursor-pointer"
                            >
                              <Edit3 size={12} />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuiz(q)}
                              className="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Delete quiz"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: READING MATERIALS & LESSON HANDOUTS */}
              {activeTab === 'reading' && (
                <div className="space-y-6">
                  {/* Section A: Attach Handout to Existing Lesson */}
                  <form
                    onSubmit={handleUploadLessonHandout}
                    className="p-4 rounded-xl bg-sand-50 border border-sand-200 space-y-3"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-ink-900">
                      <Paperclip size={14} className="text-primary-700" />
                      <span>Attach Downloadable Handout to a Lesson</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-ink-600 mb-1">Lesson</label>
                        <select
                          required
                          value={handoutLessonId}
                          onChange={(e) => setHandoutLessonId(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                        >
                          <option value="">Select Lesson</option>
                          {allLessons.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.moduleTitle} — {l.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-ink-600 mb-1">Handout Title (Optional)</label>
                        <input
                          type="text"
                          value={handoutTitle}
                          onChange={(e) => setHandoutTitle(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg"
                        onChange={(e) => setHandoutFile(e.target.files?.[0] || null)}
                        className="text-xs text-ink-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-white file:text-primary-900 hover:file:bg-sand-100"
                      />
                      <button
                        type="submit"
                        disabled={uploadingHandout || !handoutLessonId || !handoutFile}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer disabled:opacity-45 shrink-0"
                      >
                        {uploadingHandout ? <Loader2 size={13} className="animate-spin" /> : <UploadCloud size={14} />}
                        <span>{uploadingHandout ? 'Uploading...' : 'Upload Handout'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Section B: Add Reading Material Lesson */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-ink-900">Reading Material Lessons</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReadingLessonId(null);
                          setReadingTitle('');
                          setReadingNotes('');
                          setReadingFile(null);
                          setReadingModuleId(selectedCourse?.modules?.[0]?.id || '');
                          setReadingFormOpen((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-sand-50 border border-sand-300 text-xs font-bold text-primary-900 cursor-pointer"
                      >
                        <Plus size={13} />
                        <span>New Reading Lesson</span>
                      </button>
                    </div>

                    {readingFormOpen && (
                      <form
                        onSubmit={handleSaveReadingLesson}
                        className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-ink-700 mb-1">Module</label>
                            <select
                              value={readingModuleId}
                              onChange={(e) => {
                                setReadingModuleId(e.target.value);
                                setReadingAfterLessonId('__END__');
                              }}
                              className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                            >
                              {(selectedCourse?.modules || []).map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.title}
                                </option>
                              ))}
                              {(selectedCourse?.modules || []).length === 0 && (
                                <option value="">Module 1 (Auto-created)</option>
                              )}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-ink-700 mb-1">
                              Position in Course Series
                            </label>
                            <select
                              value={readingAfterLessonId}
                              onChange={(e) => setReadingAfterLessonId(e.target.value)}
                              className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                            >
                              <option value="__START__">At the start of this module</option>
                              {(
                                selectedCourse?.modules?.find((m) => m.id === readingModuleId)?.lessons || []
                              ).map((l, idx) => (
                                <option key={l.id} value={l.id}>
                                  After Lesson {idx + 1}: {l.title}
                                </option>
                              ))}
                              <option value="__END__">At the end of this module</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-ink-700 mb-1">Reading Title</label>
                            <input
                              type="text"
                              required
                              value={readingTitle}
                              onChange={(e) => setReadingTitle(e.target.value)}
                              className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-ink-700 mb-1">Reading Text / Notes</label>
                          <textarea
                            rows={4}
                            value={readingNotes}
                            onChange={(e) => setReadingNotes(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.ppt,.pptx"
                            onChange={(e) => setReadingFile(e.target.files?.[0] || null)}
                            className="text-xs text-ink-600"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setReadingFormOpen(false)}
                              className="px-3 py-1.5 text-xs font-semibold text-ink-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={savingReading}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              {savingReading ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                              <span>{editingReadingLessonId ? 'Update Reading' : 'Publish Reading'}</span>
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {/* Existing Reading Material Lessons (with Edit & Delete) */}
                    {readingLessons.length > 0 && (
                      <div className="space-y-2">
                        {readingLessons.map((les) => (
                          <div
                            key={les.id}
                            className="p-3 rounded-xl border border-sand-200 bg-white flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <BookOpen size={15} className="text-emerald-700 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-ink-900 truncate">{les.title}</div>
                                <div className="text-[11px] text-ink-500 truncate">
                                  {les.moduleTitle}
                                  {les.reading_notes ? ` · ${les.reading_notes.slice(0, 70)}${les.reading_notes.length > 70 ? '…' : ''}` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReadingLessonId(les.id);
                                  setReadingModuleId(les.module_id || selectedCourse?.modules?.[0]?.id || '');
                                  setReadingTitle(les.title || '');
                                  setReadingNotes(les.reading_notes || '');
                                  setReadingFile(null);
                                  setReadingFormOpen(true);
                                }}
                                className="p-1.5 rounded-lg text-ink-500 hover:text-primary-900 hover:bg-sand-100 cursor-pointer"
                                title="Edit reading lesson"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteReadingLesson(les)}
                                className="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                title="Delete reading lesson"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Existing Lesson Handouts List */}
                    {lessonHandouts.length === 0 ? (
                      <div className="p-6 rounded-xl border border-dashed border-sand-300 text-center text-xs text-ink-500">
                        No lesson-specific handouts uploaded yet.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {lessonHandouts.map((h) => {
                          const les = allLessons.find((l) => l.id === h.lesson_id);
                          return (
                            <div
                              key={h.id}
                              className="p-3 rounded-xl border border-sand-200 bg-white flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <File size={15} className="text-primary-700 shrink-0" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-ink-900 truncate">{h.title}</div>
                                  <div className="text-[11px] text-ink-500 truncate">
                                    Lesson: {les?.title || 'Lesson'} {h.file_size_bytes ? `· ${formatBytes(h.file_size_bytes)}` : ''}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteResource(h)}
                                className="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                title="Delete handout"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: COURSE-WIDE RESOURCES */}
              {activeTab === 'resources' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleUploadCourseResource}
                    className="p-4 rounded-xl bg-sand-50 border border-sand-200 space-y-3"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-ink-900">
                      <UploadCloud size={14} className="text-primary-700" />
                      <span>Upload Course Resource (Visible in Student Resources Tab)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                      <input
                        type="text"
                        placeholder="Resource title (optional — defaults to file name)"
                        value={resourceTitle}
                        onChange={(e) => setResourceTitle(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                      />
                      <input
                        type="text"
                        placeholder="Section heading (type new or pick below)"
                        value={resourceSection}
                        onChange={(e) => setResourceSection(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-ink-500 mr-1">Sections:</span>
                      {resourceSectionOptions.map((sec) => {
                        const active = resourceSection.trim() === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => setResourceSection(sec)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-primary-900 text-white'
                                : 'bg-white border border-sand-300 text-ink-700 hover:bg-sand-100'
                            }`}
                          >
                            {sec}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg"
                        onChange={(e) => setResourceFile(e.target.files?.[0] || null)}
                        className="text-xs text-ink-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-white file:text-primary-900 hover:file:bg-sand-100"
                      />
                      <button
                        type="submit"
                        disabled={uploadingResource || !resourceFile}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer disabled:opacity-45 shrink-0"
                      >
                        {uploadingResource ? <Loader2 size={13} className="animate-spin" /> : <UploadCloud size={14} />}
                        <span>{uploadingResource ? 'Uploading...' : 'Publish Course Resource'}</span>
                      </button>
                    </div>
                  </form>

                  {courseResources.length === 0 ? (
                    <div className="p-8 rounded-xl border border-dashed border-sand-300 text-center text-xs text-ink-500">
                      No general course resources uploaded yet.
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {groupedCourseResources.map(([sectionTitle, items]) => (
                        <div key={sectionTitle} className="space-y-2">
                          <div className="flex items-center justify-between border-b border-sand-200 pb-1.5">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-700">
                              {sectionTitle}
                            </h4>
                            <span className="text-[11px] font-semibold text-ink-500 bg-sand-100 px-2 py-0.5 rounded-full">
                              {items.length} {items.length === 1 ? 'file' : 'files'}
                            </span>
                          </div>
                          <div className="space-y-2">
                            {items.map((r) => {
                              const isEditingThis = editingSectionResourceId === r.id;
                              return (
                                <div
                                  key={r.id}
                                  className="p-3.5 rounded-xl border border-sand-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <FileText size={15} className="text-primary-700 shrink-0" />
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-ink-900 truncate">{r.title}</div>
                                      <div className="text-[11px] text-ink-500">
                                        {(r.file_type || 'file').toUpperCase()} {r.file_size_bytes ? `· ${formatBytes(r.file_size_bytes)}` : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {isEditingThis ? (
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="text"
                                          value={editingSectionValue}
                                          onChange={(e) => setEditingSectionValue(e.target.value)}
                                          list="faculty-resource-sections"
                                          className="px-2.5 py-1 text-xs border border-sand-300 rounded-lg bg-sand-50 w-40"
                                          placeholder="Section name"
                                        />
                                        <datalist id="faculty-resource-sections">
                                          {resourceSectionOptions.map((opt) => (
                                            <option key={opt} value={opt} />
                                          ))}
                                        </datalist>
                                        <button
                                          type="button"
                                          disabled={savingSectionId === r.id}
                                          onClick={() => handleSaveResourceSection(r)}
                                          className="px-2.5 py-1 rounded-lg bg-primary-900 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                        >
                                          {savingSectionId === r.id ? 'Saving...' : 'Save'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingSectionResourceId(null);
                                            setEditingSectionValue('');
                                          }}
                                          className="px-2 py-1 rounded-lg text-ink-500 hover:bg-sand-100 text-[11px] font-semibold cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSectionResourceId(r.id);
                                          setEditingSectionValue(r.section_name || 'General Resources');
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-sand-200 text-[11px] font-semibold text-ink-600 hover:text-primary-900 hover:bg-sand-50 cursor-pointer"
                                        title="Move to another section"
                                      >
                                        Move Section
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteResource(r)}
                                      className="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                      title="Delete course resource"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: EXAM & QUIZ RESULTS */}
              {activeTab === 'results' && (() => {
                const filteredRes = examResults.filter((r) => {
                  if (resultsTypeFilter !== 'all' && (r.assessment_type || 'quiz') !== resultsTypeFilter) {
                    return false;
                  }
                  if (resultsLessonFilter !== 'all' && r.lesson_id !== resultsLessonFilter) {
                    return false;
                  }
                  return true;
                });

                const avgScore =
                  filteredRes.length > 0
                    ? Math.round(
                        filteredRes.reduce((acc, r) => acc + (Number(r.score_percentage) || 0), 0) /
                          filteredRes.length
                      )
                    : 0;
                const passRate =
                  filteredRes.length > 0
                    ? Math.round(
                        (filteredRes.filter((r) => r.passed).length / filteredRes.length) * 100
                      )
                    : 0;

                const uniqueAssessments = Array.from(
                  new Map(examResults.map((r) => [r.lesson_id, r.lesson_title])).entries()
                );

                const exportCsv = () => {
                  const headers = [
                    'Student Name',
                    'Roll Number',
                    'Email',
                    'Assessment',
                    'Type',
                    'Correct',
                    'Total',
                    'Score %',
                    'Status',
                    'Submitted At',
                  ];
                  const rows = filteredRes.map((r) => [
                    `"${String(r.student_name || '').replace(/"/g, '""')}"`,
                    `"${String(r.roll_number || '').replace(/"/g, '""')}"`,
                    `"${String(r.student_email || '').replace(/"/g, '""')}"`,
                    `"${String(r.lesson_title || '').replace(/"/g, '""')}"`,
                    r.assessment_type || 'quiz',
                    r.correct_count,
                    r.total_questions,
                    `${r.score_percentage}%`,
                    r.passed ? 'Passed' : 'Failed',
                    r.created_at ? new Date(r.created_at).toLocaleString() : '',
                  ]);
                  const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${(selectedCourse?.title || 'course').replace(/[^a-z0-9]+/gi, '_')}_exam_results.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                };

                return (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <select
                          value={resultsTypeFilter}
                          onChange={(e) => setResultsTypeFilter(e.target.value)}
                          className="px-3 py-1.5 text-xs border border-sand-300 rounded-xl bg-white font-semibold"
                        >
                          <option value="all">All Types</option>
                          <option value="quiz">Quizzes</option>
                          <option value="midterm">Midterm Exams</option>
                          <option value="final">Final Exams</option>
                        </select>
                        <select
                          value={resultsLessonFilter}
                          onChange={(e) => setResultsLessonFilter(e.target.value)}
                          className="px-3 py-1.5 text-xs border border-sand-300 rounded-xl bg-white font-semibold"
                        >
                          <option value="all">All Assessments</option>
                          {uniqueAssessments.map(([lid, ltitle]) => (
                            <option key={lid} value={lid}>
                              {ltitle}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={filteredRes.length === 0}
                        onClick={exportCsv}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer disabled:opacity-45 self-start sm:self-auto"
                      >
                        <Download size={13} />
                        <span>Export CSV</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 rounded-xl bg-sand-50 border border-sand-200">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">Submissions</div>
                        <div className="text-lg font-extrabold text-ink-900 mt-0.5">{filteredRes.length}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-sand-50 border border-sand-200">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">Average Score</div>
                        <div className="text-lg font-extrabold text-primary-900 mt-0.5">{avgScore}%</div>
                      </div>
                      <div className="p-3 rounded-xl bg-sand-50 border border-sand-200">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">Pass Rate</div>
                        <div className="text-lg font-extrabold text-emerald-700 mt-0.5">{passRate}%</div>
                      </div>
                    </div>

                    {loadingResults ? (
                      <div className="py-10 flex items-center justify-center gap-2 text-xs text-ink-500">
                        <Loader2 size={15} className="animate-spin text-primary-700" />
                        <span>Loading exam results...</span>
                      </div>
                    ) : filteredRes.length === 0 ? (
                      <div className="p-8 rounded-xl border border-dashed border-sand-300 text-center text-xs text-ink-500">
                        No student quiz or exam submissions recorded for this filter yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-sand-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-sand-100/70 text-[11px] font-bold uppercase tracking-wider text-ink-600 border-b border-sand-200">
                            <tr>
                              <th className="py-2.5 px-3">Student</th>
                              <th className="py-2.5 px-3">Assessment</th>
                              <th className="py-2.5 px-3">Type</th>
                              <th className="py-2.5 px-3">Score</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3">Submitted</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-sand-100">
                            {filteredRes.map((r) => (
                              <tr key={r.attempt_id} className="hover:bg-sand-50/70">
                                <td className="py-2.5 px-3">
                                  <div className="font-bold text-ink-900">{r.student_name}</div>
                                  <div className="text-[10px] text-ink-500">
                                    {r.roll_number ? `${r.roll_number} · ` : ''}{r.student_email}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-ink-800">{r.lesson_title}</td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                      r.assessment_type === 'final'
                                        ? 'bg-red-50 text-red-700 border border-red-200'
                                        : r.assessment_type === 'midterm'
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    }`}
                                  >
                                    {r.assessment_type === 'final'
                                      ? 'Final'
                                      : r.assessment_type === 'midterm'
                                      ? 'Midterm'
                                      : 'Quiz'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-bold text-ink-900">
                                  {r.score_percentage}%{' '}
                                  <span className="font-normal text-ink-500">
                                    ({r.correct_count}/{r.total_questions})
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                      r.passed
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-red-100 text-red-700'
                                    }`}
                                  >
                                    {r.passed ? 'Passed' : 'Needs Review'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-ink-500 whitespace-nowrap">
                                  {r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* TAB 5: ASSIGNMENT SUBMISSIONS & GRADING */}
              {activeTab === 'submissions' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-ink-900">Assignment Submissions &amp; Grading</h2>
                      <p className="text-[11px] text-ink-500 mt-0.5">
                        Review written responses or uploaded files and post grades directly to students.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={fetchCourseSubmissions}
                      className="px-3 py-1.5 rounded-xl border border-sand-200 bg-white hover:bg-sand-50 text-xs font-semibold text-ink-700 cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>

                  {loadingSubmissions ? (
                    <div className="py-10 text-center text-xs text-ink-500">
                      <Loader2 size={18} className="animate-spin mx-auto mb-1.5 text-primary-700" />
                      Loading student submissions...
                    </div>
                  ) : submissions.length === 0 ? (
                    <div className="p-8 rounded-xl border border-dashed border-sand-300 text-center text-xs text-ink-500">
                      No assignment submissions received yet for this course.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-sand-200">
                      <table className="w-full text-left text-xs min-w-[720px]">
                        <thead className="bg-sand-50 border-b border-sand-200 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                          <tr>
                            <th className="py-2.5 px-3">Student</th>
                            <th className="py-2.5 px-3">Assignment</th>
                            <th className="py-2.5 px-3">Submission</th>
                            <th className="py-2.5 px-3">Grade</th>
                            <th className="py-2.5 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sand-100">
                          {submissions.map((sub) => (
                            <tr key={sub.submission_id} className="hover:bg-sand-50/70">
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-ink-900">{sub.student_name}</div>
                                <div className="text-[10px] text-ink-500">
                                  {sub.roll_number ? `${sub.roll_number} · ` : ''}{sub.student_email}
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-ink-900">{sub.assignment_title}</div>
                                <div className="text-[10px] text-ink-400">
                                  {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString() : '—'}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 max-w-xs space-y-1">
                                {sub.submission_text && (
                                  <p className="text-ink-700 line-clamp-2">{sub.submission_text}</p>
                                )}
                                {sub.attachment_url && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const url = await resolveAssignmentFileUrl(sub.attachment_url);
                                      if (url) window.open(url, '_blank', 'noopener,noreferrer');
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-800 hover:underline cursor-pointer"
                                  >
                                    <Paperclip size={11} />
                                    Open Attachment
                                  </button>
                                )}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {sub.status === 'graded' ? (
                                  <div>
                                    <span className="font-bold text-emerald-800">
                                      {sub.score} / {sub.max_score}
                                    </span>
                                    {sub.feedback && (
                                      <div className="text-[10px] text-ink-500 max-w-[160px] truncate" title={sub.feedback}>
                                        {sub.feedback}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                    Needs Grading
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGradingSub(sub);
                                    setGradeScore(sub.score !== null && sub.score !== undefined ? String(sub.score) : '');
                                    setGradeFeedback(sub.feedback || '');
                                  }}
                                  className="px-3 py-1 rounded-lg bg-primary-900 hover:bg-primary-800 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  {sub.status === 'graded' ? 'Edit Grade' : 'Grade'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {gradingSub && (
                    <div className="fixed inset-0 bg-primary-950/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                      <form
                        onSubmit={handleSaveSubmissionGrade}
                        className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 p-5 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-ink-900">Grade Submission</h3>
                            <p className="text-[11px] text-ink-500">
                              {gradingSub.student_name} · {gradingSub.assignment_title}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setGradingSub(null)}
                            className="p-1 text-ink-400 hover:text-ink-700 cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        {gradingSub.submission_text && (
                          <div className="p-3 rounded-xl bg-sand-50 border border-sand-200 text-xs text-ink-800 max-h-36 overflow-y-auto whitespace-pre-wrap">
                            {gradingSub.submission_text}
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-semibold text-ink-700 mb-1">
                            Score (out of {gradingSub.max_score}) *
                          </label>
                          <input
                            type="number"
                            required
                            min={0}
                            max={gradingSub.max_score}
                            step="0.5"
                            value={gradeScore}
                            onChange={(e) => setGradeScore(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-ink-700 mb-1">
                            Instructor Feedback (Optional)
                          </label>
                          <textarea
                            rows={3}
                            value={gradeFeedback}
                            onChange={(e) => setGradeFeedback(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl resize-none"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setGradingSub(null)}
                            className="px-3 py-1.5 text-xs font-semibold text-ink-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={savingGrade}
                            className="px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {savingGrade ? 'Saving...' : 'Save & Notify Student'}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 6: ENROLLED STUDENTS ROSTER (READ-ONLY) */}
              {activeTab === 'roster' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-ink-900">
                        Enrolled Students ({roster.length})
                      </h2>
                      <p className="text-[11px] text-ink-500 mt-0.5">
                        Live roster and lesson completion progress for {selectedCourse?.title}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={fetchCourseRoster}
                      className="px-3 py-1.5 rounded-xl border border-sand-200 bg-white hover:bg-sand-50 text-xs font-semibold text-ink-700 cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>

                  {loadingRoster ? (
                    <div className="py-10 text-center text-xs text-ink-500">
                      <Loader2 size={18} className="animate-spin mx-auto mb-1.5 text-primary-700" />
                      Loading enrolled students...
                    </div>
                  ) : roster.length === 0 ? (
                    <div className="p-8 rounded-xl border border-dashed border-sand-300 text-center text-xs text-ink-500">
                      No students are currently enrolled in this course.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-sand-200">
                      <table className="w-full text-left text-xs min-w-[640px]">
                        <thead className="bg-sand-50 border-b border-sand-200 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                          <tr>
                            <th className="py-2.5 px-3">Student</th>
                            <th className="py-2.5 px-3">Roll Number</th>
                            <th className="py-2.5 px-3">Group</th>
                            <th className="py-2.5 px-3">Course Progress</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sand-100">
                          {roster.map((st) => {
                            const completed = Number(st.completed_lessons) || 0;
                            const total = Number(st.total_lessons) || 0;
                            const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
                            return (
                              <tr key={st.student_id} className="hover:bg-sand-50/70">
                                <td className="py-2.5 px-3">
                                  <div className="font-bold text-ink-900">{st.name}</div>
                                  <div className="text-[10px] text-ink-500">{st.email}</div>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px] text-ink-700">
                                  {st.roll_number || '—'}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                      st.delivery_mode === 'onsite'
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    {st.delivery_mode === 'onsite' ? 'On-Site' : 'Online'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 w-48">
                                  <div className="flex items-center justify-between text-[11px] mb-1">
                                    <span className="text-ink-600">{completed}/{total} lessons</span>
                                    <span className="font-bold text-primary-900">{pct}%</span>
                                  </div>
                                  <div className="w-full h-1.5 rounded-full bg-sand-100 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-primary-800"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
