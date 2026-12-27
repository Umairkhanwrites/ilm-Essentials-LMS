/**
 * LectureAccessSection — Minimalist Admin Command Center for Granular Video Permissions
 *
 * Designed with a clean, unified single-surface layout:
 * - Single header bar with compact Course & Lecture dropdown selectors
 * - Subtle Cohort Actions menu
 * - Clean student roster table without noisy repeated input fields
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Lock,
  Unlock,
  Clock,
  Infinity as InfinityIcon,
  RotateCcw,
  Search,
  ChevronDown,
  Filter,
  Check,
  MoreHorizontal,
  X,
} from 'lucide-react';

import {
  getAllCourses,
  getCourseDetailById,
  getAllStudents,
  getAllPathways,
  getLessonAccessOverrides,
  setStudentLessonAccess,
  setBulkLessonAccess,
  getActiveAccessOverridesCount,
  matchesCourseYear,
  getStoredAcademicYears,
} from '../../services/courseStorage';
import PaginationBar, { usePagination } from './PaginationBar';
import {
  useSupabaseCourses,
  useSupabaseStudents,
  useSupabasePathways,
  useSupabaseAccessOverrides,
  setLessonAccessOverrideSupabase,
  setBulkLessonAccessOverridesSupabase,
} from '../../hooks/useSupabaseData';
import { isSupabaseConfigured } from '../../services/supabase';
import { sendTemplatedNotification } from '../../services/messageTemplates';
import MinimalDropdown from './MinimalDropdown';

export default function LectureAccessSection({
  onShowToast,
  initialAcademicYear = 2026,
  availableYears = [],
  coursesProp = null,
  studentsProp = null,
  pathwaysProp = null,
  onOverridesChanged = null,
  adminName = 'Administrator',
}) {
  const effectiveAdminName = adminName || 'Administrator';
  const { courses: sbCourses, hasLoaded: sbCoursesLoaded } = useSupabaseCourses();
  const { students: sbStudents, hasLoaded: sbStudentsLoaded } = useSupabaseStudents();
  const { pathways: sbPathways, hasLoaded: sbPathwaysLoaded } = useSupabasePathways();

  const allCourses = useMemo(() => {
    if (Array.isArray(coursesProp) && coursesProp.length > 0) return coursesProp;
    if (sbCoursesLoaded) return sbCourses;
    return getAllCourses();
  }, [coursesProp, sbCourses, sbCoursesLoaded]);

  const allStudents = useMemo(() => {
    if (Array.isArray(studentsProp)) return studentsProp;
    if (sbStudentsLoaded) {
      return sbStudents.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        program: s.cohort_id === 'foundations_sem1' ? 'Ilm Foundations' : 'Ilm Intensives',
      }));
    }
    return [];
  }, [studentsProp, sbStudents, sbStudentsLoaded]);

  const allPathways = useMemo(() => {
    if (Array.isArray(pathwaysProp) && pathwaysProp.length > 0) return pathwaysProp;
    if (sbPathwaysLoaded) return sbPathways;
    return getAllPathways();
  }, [pathwaysProp, sbPathways, sbPathwaysLoaded]);

  // Academic Year Filter (nothing pre-selected by default)
  const [selectedAcademicYear, setSelectedAcademicYear] = useState('');

  const academicYearsList = useMemo(() => {
    if (Array.isArray(availableYears) && availableYears.length > 0) return availableYears;
    const stored = getStoredAcademicYears();
    const set = new Set(stored);
    set.add(2026);
    set.add(2027);
    (allCourses || []).forEach((c) => {
      const y = c.academic_year || c.year || (c.startDate ? new Date(c.startDate).getFullYear() : null);
      if (y && y >= 2020 && y <= 2035) set.add(Number(y));
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [availableYears, allCourses]);

  const academicYearOptions = useMemo(() => [
    { value: 'all', label: 'All Years' },
    ...academicYearsList.map((yr) => ({
      value: yr,
      label: String(yr),
    })),
  ], [academicYearsList]);

  // Academic Pathway / Program & Semester Filters (nothing pre-selected by default)
  const [selectedPathwayId, setSelectedPathwayId] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');

  const activePathwayObj = useMemo(
    () => allPathways.find((p) => p.id === selectedPathwayId || p.slug === selectedPathwayId) || null,
    [allPathways, selectedPathwayId]
  );

  const isCohortProgram = useMemo(() => {
    if (!selectedPathwayId || selectedPathwayId === 'all') return false;
    return (
      activePathwayObj?.type === 'cohort' ||
      activePathwayObj?.programStructure === 'multi_semester' ||
      selectedPathwayId === 'foundations' ||
      activePathwayObj?.slug === 'foundations'
    );
  }, [selectedPathwayId, activePathwayObj]);

  // Reset semester when switching program
  useEffect(() => {
    setSelectedSemester('');
  }, [selectedPathwayId]);

  // Courses matching selected Year and Program (before Semester filter)
  const programCourses = useMemo(() => {
    let list = allCourses;
    if (selectedAcademicYear && selectedAcademicYear !== 'all') {
      list = list.filter((course) => matchesCourseYear(course, selectedAcademicYear));
    }
    if (selectedPathwayId && selectedPathwayId !== 'all') {
      list = list.filter((course) => {
        const cat = (course.category || '').toLowerCase();
        const prog = (course.program || '').toLowerCase();
        const sub = (course.subtitle || '').toLowerCase();
        const pathId = (course.pathwayId || '').toLowerCase();
        const targetId = selectedPathwayId.toLowerCase();
        const targetSlug = (activePathwayObj?.slug || selectedPathwayId).toLowerCase();
        const targetName = (activePathwayObj?.name || '').toLowerCase();

        return (
          cat === targetId ||
          cat === targetSlug ||
          pathId === targetId ||
          pathId === targetSlug ||
          (targetName && prog.includes(targetName)) ||
          (targetSlug && sub.includes(targetSlug)) ||
          (targetName && sub.includes(targetName))
        );
      });
    }
    return list;
  }, [allCourses, selectedAcademicYear, selectedPathwayId, activePathwayObj]);

  const semesterOptions = useMemo(() => {
    if (!isCohortProgram) return [];
    const semSet = new Set();
    const declaredCount = Number(activePathwayObj?.semesters) || 1;
    for (let i = 1; i <= declaredCount; i++) semSet.add(i);
    programCourses.forEach((c) => {
      const n = Number(c.semester_number) || parseInt(String(c.semester || '1').replace(/\D/g, ''), 10) || 1;
      semSet.add(n);
    });
    const sorted = Array.from(semSet).sort((a, b) => a - b);
    return [
      { value: 'all', label: 'All Semesters' },
      ...sorted.map((s) => ({ value: String(s), label: `Semester ${s}` })),
    ];
  }, [isCohortProgram, activePathwayObj, programCourses]);

  // Filter courses further by selected Semester (for cohort programs)
  const filteredCourses = useMemo(() => {
    if (!isCohortProgram || !selectedSemester || selectedSemester === 'all') {
      return programCourses;
    }
    const targetSem = Number(selectedSemester);
    return programCourses.filter((c) => {
      const n = Number(c.semester_number) || parseInt(String(c.semester || '1').replace(/\D/g, ''), 10) || 1;
      return n === targetSem;
    });
  }, [programCourses, isCohortProgram, selectedSemester]);

  // Selected Course & Lesson (manual selection — nothing pre-selected by default)
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'granted' | 'locked' | 'overrides'
  const [isCohortMenuOpen, setIsCohortMenuOpen] = useState(false);
  const cohortMenuRef = useRef(null);

  // Clear course selection only if the chosen specific course is no longer in filteredCourses
  useEffect(() => {
    if (
      selectedCourseId &&
      selectedCourseId !== 'all' &&
      !filteredCourses.some((c) => c.id === selectedCourseId)
    ) {
      setSelectedCourseId('');
    }
  }, [filteredCourses, selectedCourseId]);

  // Active editing student note modal/popover
  const [editingNoteStudentId, setEditingNoteStudentId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Live Supabase Overrides Hook (fetches ALL overrides across platform for accurate total count + course filtering)
  const {
    overridesMap: sbOverridesMap,
    activeCount: totalOverridesCount,
    refetch: refetchSbOverrides,
  } = useSupabaseAccessOverrides();

  // Active course details with live PostgreSQL modules & lessons
  const activeCourse = useMemo(() => {
    if (!selectedCourseId || selectedCourseId === 'all') return null;
    const matched = allCourses.find((c) => c.id === selectedCourseId);
    if (matched && Array.isArray(matched.modules) && matched.modules.length > 0) {
      return matched;
    }
    return getCourseDetailById(selectedCourseId) || matched || null;
  }, [selectedCourseId, allCourses]);

  // Flatten all lessons from selected course (or all filtered courses when 'all' is selected)
  const courseLessons = useMemo(() => {
    if (!selectedCourseId) return [];
    const sourceCourses =
      selectedCourseId === 'all'
        ? filteredCourses
        : activeCourse
        ? [activeCourse]
        : [];
    const list = [];
    sourceCourses.forEach((crs) => {
      const hydrated =
        Array.isArray(crs.modules) && crs.modules.length > 0
          ? crs
          : getCourseDetailById(crs.id) || crs;
      (hydrated?.modules || []).forEach((mod) => {
        (mod.lessons || []).forEach((les) => {
          list.push({
            ...les,
            moduleTitle: mod.title,
            courseId: hydrated.id,
            courseTitle: hydrated.title,
          });
        });
      });
    });
    return list;
  }, [selectedCourseId, filteredCourses, activeCourse]);

  // Dropdown options
  const pathwayOptions = useMemo(() => [
    { value: 'all', label: 'All Programs' },
    ...allPathways.map((p) => ({ value: p.id, label: p.name })),
  ], [allPathways]);

  const courseOptions = useMemo(() => {
    if (filteredCourses.length === 0) return [];
    return [
      {
        value: 'all',
        label: 'All Courses',
        sublabel: `${filteredCourses.length} course${filteredCourses.length === 1 ? '' : 's'}`,
      },
      ...filteredCourses.map((c) => ({
        value: c.id,
        label: c.title,
        sublabel: c.semester || (c.category === 'foundations' ? 'Foundations' : 'Intensive'),
      })),
    ];
  }, [filteredCourses]);

  const lessonOptions = useMemo(() => {
    if (courseLessons.length === 0) return [];
    return [
      {
        value: 'all',
        label: 'All Lessons',
        sublabel: `${courseLessons.length} lesson${courseLessons.length === 1 ? '' : 's'}`,
      },
      ...courseLessons.map((les) => ({
        value: les.id,
        label: `${les.lessonNumber ? `Lesson ${les.lessonNumber}: ` : ''}${les.title}`,
        sublabel: selectedCourseId === 'all' ? les.courseTitle : les.duration || '45m',
      })),
    ];
  }, [courseLessons, selectedCourseId]);

  // Clear lesson selection only if the chosen specific lesson is no longer in courseLessons
  useEffect(() => {
    if (
      selectedLessonId &&
      selectedLessonId !== 'all' &&
      !courseLessons.some((l) => l.id === selectedLessonId)
    ) {
      setSelectedLessonId('');
    }
  }, [courseLessons, selectedLessonId]);

  // Close cohort menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (cohortMenuRef.current && !cohortMenuRef.current.contains(e.target)) {
        setIsCohortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeLesson = useMemo(() => {
    if (!selectedLessonId || selectedLessonId === 'all') return null;
    return courseLessons.find((l) => l.id === selectedLessonId) || null;
  }, [courseLessons, selectedLessonId]);

  const targetLessons = useMemo(() => {
    if (!selectedCourseId || !selectedLessonId) return [];
    if (selectedLessonId === 'all') return courseLessons;
    return activeLesson ? [activeLesson] : [];
  }, [selectedCourseId, selectedLessonId, courseLessons, activeLesson]);

  // Map of studentId -> live PostgreSQL override record for the selected lesson(s)
  const overridesMap = useMemo(() => {
    const map = {};
    if (!sbOverridesMap || targetLessons.length === 0) return map;

    if (selectedLessonId !== 'all' && activeLesson) {
      Object.values(sbOverridesMap).forEach((o) => {
        const matchesLesson =
          o.lesson_id === selectedLessonId ||
          (activeLesson?.title && o.lessonTitle === activeLesson.title);

        if (matchesLesson) {
          const expiryDateFormatted = o.expires_at
            ? new Date(o.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
            : null;
          map[o.student_id] = {
            id: o.id,
            studentId: o.student_id,
            studentName: o.studentName,
            studentEmail: o.studentEmail,
            lessonId: o.lesson_id,
            status: o.effectiveStatus || o.status,
            expiresAt: o.expires_at,
            expiryDateFormatted,
            durationType: o.expires_at ? '7_days' : 'lifetime',
            reason: o.reason,
          };
        }
      });
      return map;
    }

    // Aggregate status across all targetLessons when "All Lessons" is selected
    const targetLessonIds = new Set(targetLessons.map((l) => l.id));
    const targetLessonTitles = new Set(targetLessons.map((l) => l.title).filter(Boolean));
    const byStudent = {};

    Object.values(sbOverridesMap).forEach((o) => {
      if (targetLessonIds.has(o.lesson_id) || (o.lessonTitle && targetLessonTitles.has(o.lessonTitle))) {
        if (!byStudent[o.student_id]) byStudent[o.student_id] = [];
        byStudent[o.student_id].push(o);
      }
    });

    Object.entries(byStudent).forEach(([studentId, list]) => {
      const grantedList = list.filter((o) => (o.effectiveStatus || o.status) === 'granted');
      const lockedList = list.filter((o) => (o.effectiveStatus || o.status) === 'locked');
      if (grantedList.length === 0 && lockedList.length === 0) return;

      const dominant = grantedList.length >= lockedList.length ? 'granted' : 'locked';
      const sample = (dominant === 'granted' ? grantedList[0] : lockedList[0]) || list[0];
      const countLabel = `${dominant === 'granted' ? grantedList.length : lockedList.length}/${targetLessons.length} lessons`;
      const expiryDateFormatted = sample.expires_at
        ? new Date(sample.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
        : null;

      map[studentId] = {
        id: sample.id,
        studentId,
        studentName: sample.studentName,
        studentEmail: sample.studentEmail,
        lessonId: 'all',
        status: dominant,
        expiresAt: sample.expires_at,
        expiryDateFormatted,
        durationType: sample.expires_at ? '7_days' : 'lifetime',
        reason: sample.reason ? `${countLabel} • ${sample.reason}` : countLabel,
      };
    });

    return map;
  }, [sbOverridesMap, selectedLessonId, activeLesson, targetLessons]);

  const hasSelection = Boolean(selectedCourseId && selectedLessonId && targetLessons.length > 0);

  // Only include students actually enrolled in the selected course(s) (matching Year + Program + Course filters)
  const enrolledStudentsInSelection = useMemo(() => {
    if (!hasSelection) return [];
    const targetCourses =
      selectedCourseId === 'all'
        ? filteredCourses
        : activeCourse
        ? [activeCourse]
        : [];
    if (targetCourses.length === 0) return [];

    const targetCourseIds = new Set(targetCourses.map((c) => c.id));
    const enrolledIdsSet = new Set();
    targetCourses.forEach((c) => {
      if (Array.isArray(c.enrolledStudentIds)) {
        c.enrolledStudentIds.forEach((id) => enrolledIdsSet.add(id));
      }
    });

    return allStudents.filter((std) => {
      if (enrolledIdsSet.has(std.id)) return true;
      if (Array.isArray(std.enrollments)) {
        return std.enrollments.some((e) => targetCourseIds.has(e.courseId || e.course_id));
      }
      return false;
    });
  }, [hasSelection, selectedCourseId, filteredCourses, activeCourse, allStudents]);

  // Filter enrolled students based on search and status (only when a Course & Lesson are selected)
  const filteredStudents = useMemo(() => {
    if (!hasSelection) return [];
    return enrolledStudentsInSelection.filter((std) => {
      const q = studentSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (std.name || '').toLowerCase().includes(q) ||
        (std.email || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;

      const override = overridesMap[std.id] || overridesMap[std.email?.toLowerCase()];
      const status = override?.status || 'default';

      if (statusFilter === 'granted') return status === 'granted';
      if (statusFilter === 'locked') return status === 'locked';
      if (statusFilter === 'overrides') return status === 'granted' || status === 'locked';

      return true;
    });
  }, [hasSelection, enrolledStudentsInSelection, studentSearchQuery, overridesMap, statusFilter]);

  const accessPg = usePagination(
    filteredStudents,
    20,
    `${studentSearchQuery}|${statusFilter}|${selectedCourseId || ''}|${selectedLessonId || ''}`
  );

  // Handle single student access change (supports single lesson or "All Lessons" across course(s))
  const handleAccessChange = async (student, newStatus, durationType = '7_days', customReason = '') => {
    if (targetLessons.length === 0) return;

    let failedCount = 0;
    let lastError = '';

    const CHUNK = 5;
    for (let i = 0; i < targetLessons.length; i += CHUNK) {
      const slice = targetLessons.slice(i, i + CHUNK);
      await Promise.all(
        slice.map(async (les) => {
          const crsId = les.courseId || activeCourse?.id;
          const crsTitle = les.courseTitle || activeCourse?.title || '';
          if (isSupabaseConfigured) {
            const sbRes = await setLessonAccessOverrideSupabase({
              studentId: student.id,
              studentEmail: student.email,
              courseId: crsId,
              lessonId: les.id,
              lessonTitle: les.title,
              status: newStatus,
              durationType,
              reason: customReason,
              adminName: effectiveAdminName,
            });
            if (!sbRes?.success) {
              failedCount += 1;
              lastError = sbRes?.error || 'Database update failed';
              return;
            }
          }

          await setStudentLessonAccess({
            studentId: student.id,
            studentName: student.name,
            studentEmail: student.email,
            courseId: crsId,
            courseTitle: crsTitle,
            lessonId: les.id,
            lessonTitle: les.title,
            status: newStatus,
            durationType,
            reason: customReason,
            adminName: effectiveAdminName,
          });
        })
      );
    }

    if (isSupabaseConfigured) {
      if (refetchSbOverrides) await refetchSbOverrides();
      if (onOverridesChanged) await onOverridesChanged();
    }

    if (failedCount > 0) {
      if (onShowToast) {
        onShowToast(
          `Database error: ${failedCount} of ${targetLessons.length} lesson update(s) failed (${lastError}).`,
          true
        );
      }
      return;
    }

    const scopeSuffix =
      targetLessons.length > 1 ? ` across ${targetLessons.length} lessons` : '';

    // Notify student in-app when Lecture Access is explicitly granted (respects Admin -> Communications toggle)
    if (isSupabaseConfigured && newStatus === 'granted' && student?.id) {
      const durLabel = durationType === '7_days' ? '7-Day' : 'Lifetime';
      const firstLesson = targetLessons[0];
      const crsTitle = firstLesson?.courseTitle || activeCourse?.title || 'your course';
      const lesTitle =
        targetLessons.length > 1
          ? `${targetLessons.length} lessons`
          : (firstLesson?.title || 'selected lecture');
      sendTemplatedNotification({
        studentIds: [student.id],
        courseId: firstLesson?.courseId || activeCourse?.id || null,
        templateKey: 'notif_lecture_access',
        type: 'announcement',
        variables: {
          course_title: crsTitle,
          lesson_title: lesTitle,
          access_duration: durLabel,
        },
        fallbackTitle: `Lecture Access Granted (${durLabel})`,
        fallbackMessage: `Administration has granted you ${durLabel} access to ${lesTitle} in ${crsTitle}.`,
        link: firstLesson?.courseId ? `/course/${firstLesson.courseId}` : '/my-courses',
      }).catch(() => {});
    }

    if (onShowToast) {
      if (newStatus === 'granted') {
        const durLabel = durationType === '7_days' ? '7-Day' : 'Lifetime';
        onShowToast(`Granted ${durLabel} access${scopeSuffix} to ${student.name}`);
      } else if (newStatus === 'locked') {
        onShowToast(`Locked video${scopeSuffix} for ${student.name} (Silent)`);
      } else {
        onShowToast(`Reset ${student.name} to default${scopeSuffix}`);
      }
    }
  };

  // Bulk actions for all visible students (supports single lesson or "All Lessons" across course(s))
  const handleBulkAction = async (newStatus, durationType = '7_days', reason = '') => {
    if (targetLessons.length === 0 || filteredStudents.length === 0) return;
    setIsCohortMenuOpen(false);

    let failedCount = 0;
    let lastError = '';

    const CHUNK = 5;
    for (let i = 0; i < targetLessons.length; i += CHUNK) {
      const slice = targetLessons.slice(i, i + CHUNK);
      await Promise.all(
        slice.map(async (les) => {
          const crsId = les.courseId || activeCourse?.id;
          const crsTitle = les.courseTitle || activeCourse?.title || '';
          if (isSupabaseConfigured) {
            const sbRes = await setBulkLessonAccessOverridesSupabase({
              studentIds: filteredStudents.map((s) => s.id),
              courseId: crsId,
              lessonId: les.id,
              lessonTitle: les.title,
              status: newStatus,
              durationType,
              reason,
              adminName: effectiveAdminName,
            });
            if (!sbRes?.success) {
              failedCount += 1;
              lastError = sbRes?.error || 'Bulk database update failed';
              return;
            }
          }

          await setBulkLessonAccess({
            students: filteredStudents,
            courseId: crsId,
            courseTitle: crsTitle,
            lessonId: les.id,
            lessonTitle: les.title,
            status: newStatus,
            durationType,
            reason,
            adminName: effectiveAdminName,
          });
        })
      );
    }

    if (isSupabaseConfigured) {
      if (refetchSbOverrides) await refetchSbOverrides();
      if (onOverridesChanged) await onOverridesChanged();
    }

    if (failedCount > 0) {
      if (onShowToast) {
        onShowToast(
          `Database error: ${failedCount} of ${targetLessons.length} bulk update(s) failed (${lastError}).`,
          true
        );
      }
      return;
    }

    const scopeSuffix =
      targetLessons.length > 1 ? ` across ${targetLessons.length} lessons` : '';

    // Notify student in-app when Lecture Access is explicitly granted (respects Admin -> Communications toggle)
    if (isSupabaseConfigured && newStatus === 'granted' && student?.id) {
      const durLabel = durationType === '7_days' ? '7-Day' : 'Lifetime';
      const firstLesson = targetLessons[0];
      const crsTitle = firstLesson?.courseTitle || activeCourse?.title || 'your course';
      const lesTitle =
        targetLessons.length > 1
          ? `${targetLessons.length} lessons`
          : (firstLesson?.title || 'selected lecture');
      sendTemplatedNotification({
        studentIds: [student.id],
        courseId: firstLesson?.courseId || activeCourse?.id || null,
        templateKey: 'notif_lecture_access',
        type: 'announcement',
        variables: {
          course_title: crsTitle,
          lesson_title: lesTitle,
          access_duration: durLabel,
        },
        fallbackTitle: `Lecture Access Granted (${durLabel})`,
        fallbackMessage: `Administration has granted you ${durLabel} access to ${lesTitle} in ${crsTitle}.`,
        link: firstLesson?.courseId ? `/course/${firstLesson.courseId}` : '/my-courses',
      }).catch(() => {});
    }

    if (onShowToast) {
      if (newStatus === 'granted') {
        const durLabel = durationType === '7_days' ? '7-Day' : 'Lifetime';
        onShowToast(`Bulk granted ${durLabel} access${scopeSuffix} to ${filteredStudents.length} students`);
      } else if (newStatus === 'locked') {
        onShowToast(`Bulk locked video${scopeSuffix} for ${filteredStudents.length} students (Silent)`);
      } else {
        onShowToast(`Reset access${scopeSuffix} for ${filteredStudents.length} students`);
      }
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-sand-200 shadow-xs">
      {/* ── 1. Top Header & Unified Controls ── */}
      <div className="p-5 border-b border-sand-200 space-y-4">
        {/* Title & Active Override Pill */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink-900 flex items-center gap-2">
              <span>Lecture Access</span>
              {totalOverridesCount > 0 && (
                <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  {totalOverridesCount} overrides
                </span>
              )}
            </h2>
            <p className="text-xs text-ink-400">
              Grant temporary or lifetime access, or enforce custom lesson lockouts.
            </p>
          </div>
        </div>

        {/* Unified Selectors & Cohort Action Menu in a Single Row */}
        <div className="flex items-center gap-2.5 flex-wrap xl:flex-nowrap pt-1">
          {/* Academic Year Dropdown */}
          <MinimalDropdown
            value={selectedAcademicYear}
            onChange={setSelectedAcademicYear}
            options={academicYearOptions}
            placeholder="Select Year"
            className="w-32 shrink-0"
            menuWidth="w-36"
            title="Filter by Academic Year"
          />

          {/* Academic Pathway / Program Dropdown */}
          <MinimalDropdown
            value={selectedPathwayId}
            onChange={setSelectedPathwayId}
            options={pathwayOptions}
            placeholder="Select Program"
            className="w-40 shrink-0"
            menuWidth="w-52"
            title="Filter by Academic Pathway / Program"
          />

          {/* Dynamic Semester Dropdown (only for semester-based cohort programs) */}
          {isCohortProgram && (
            <MinimalDropdown
              value={selectedSemester}
              onChange={setSelectedSemester}
              options={semesterOptions}
              placeholder="Select Semester"
              className="w-36 shrink-0"
              menuWidth="w-44"
              title="Filter by Semester"
            />
          )}

          {/* Course Dropdown */}
          <MinimalDropdown
            value={selectedCourseId}
            onChange={setSelectedCourseId}
            options={courseOptions}
            placeholder={courseOptions.length === 0 ? 'No courses' : 'Select Course'}
            disabled={courseOptions.length === 0}
            className="w-44 shrink-0"
            menuWidth="w-64"
            title="Select Enrolled Course"
          />

          {/* Lesson Dropdown */}
          <MinimalDropdown
            value={selectedLessonId}
            onChange={setSelectedLessonId}
            options={lessonOptions}
            placeholder={!selectedCourseId ? 'Select Lesson' : lessonOptions.length === 0 ? 'No lessons' : 'Select Lesson'}
            disabled={!selectedCourseId || lessonOptions.length === 0}
            className="flex-1 min-w-[200px] max-w-[340px]"
            menuWidth="w-80"
            title="Select Target Lecture / Video"
          />

          {/* Cohort Actions Dropdown */}
          <div className={`relative shrink-0 ${isCohortMenuOpen ? 'z-50' : 'z-20'}`} ref={cohortMenuRef}>
            <button
              type="button"
              disabled={!selectedLessonId}
              onClick={() => setIsCohortMenuOpen((prev) => !prev)}
              title={!selectedLessonId ? 'Select a course and lesson first' : 'Apply bulk permission to all students'}
              className={`h-9 px-3 py-2 text-xs font-semibold rounded-xl border border-sand-200 bg-sand-50/70 hover:bg-sand-100/70 text-ink-800 flex items-center gap-1.5 transition-all cursor-pointer select-none disabled:opacity-45 disabled:cursor-not-allowed ${
                isCohortMenuOpen ? 'ring-2 ring-primary-500/15 border-sand-300 bg-white shadow-2xs' : ''
              }`}
            >
              <span>Cohort Actions</span>
              <ChevronDown size={12} className={`text-ink-400 transition-transform duration-150 ${isCohortMenuOpen ? 'rotate-180 text-ink-700' : ''}`} />
            </button>

              {isCohortMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-white rounded-xl shadow-2xl border border-sand-200 py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => {
                      handleBulkAction('granted', '7_days');
                      setIsCohortMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 text-emerald-900 flex items-center gap-2 cursor-pointer font-medium transition-colors"
                  >
                    <Clock size={13} className="text-emerald-700" />
                    <span>Grant All (7 Days)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleBulkAction('granted', 'lifetime');
                      setIsCohortMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-sand-50 text-ink-800 flex items-center gap-2 cursor-pointer font-medium transition-colors"
                  >
                    <InfinityIcon size={13} className="text-primary-700" />
                    <span>Grant All (Lifetime)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleBulkAction('locked', 'lifetime', 'Restricted by administrator');
                      setIsCohortMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-red-50 text-red-800 flex items-center gap-2 cursor-pointer font-medium transition-colors"
                  >
                    <Lock size={13} className="text-red-700" />
                    <span>Lock All (Silent)</span>
                  </button>

                  <div className="my-1 border-t border-sand-100" />

                  <button
                    type="button"
                    onClick={() => {
                      handleBulkAction('default');
                      setIsCohortMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-sand-50 text-ink-600 flex items-center gap-2 cursor-pointer font-medium transition-colors"
                  >
                    <RotateCcw size={13} />
                    <span>Reset All to Default</span>
                  </button>
                </div>
              )}
            </div>
          </div>

        {/* ── 2. Filter & Search Strip ── */}
        <div className="mt-4 pt-3 border-t border-sand-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-64">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              placeholder="Search students..."
              value={studentSearchQuery}
              onChange={(e) => setStudentSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-sand-50/50 border border-sand-200 text-xs text-ink-800 placeholder-ink-400 focus:outline-none focus:bg-white focus:border-sand-400"
            />
          </div>

          <div className="flex items-center gap-1 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: 'all', label: hasSelection ? `All (${enrolledStudentsInSelection.length})` : 'All' },
              { id: 'granted', label: 'Granted' },
              { id: 'locked', label: 'Locked' },
              { id: 'overrides', label: 'Custom' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-ink-900 text-white'
                    : 'text-ink-600 hover:bg-sand-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── 3. Minimal Roster Table ── */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-sand-50/60 border-b border-sand-200 text-[11px] font-semibold text-ink-500 uppercase tracking-wider">
            <tr>
              <th className="py-2.5 px-5">Student</th>
              <th className="py-2.5 px-4">Program</th>
              <th className="py-2.5 px-4 text-center">Permission</th>
              <th className="py-2.5 px-4">Duration & Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-100">
            {!selectedCourseId || !selectedLessonId ? (
              <tr>
                <td colSpan="4" className="py-12 text-center text-ink-500 text-xs">
                  Select a <strong>Course</strong> and <strong>Lesson</strong> above to view and manage student lecture permissions.
                </td>
              </tr>
            ) : accessPg.paginatedItems.length > 0 ? (
              accessPg.paginatedItems.map((std) => {
                const override = overridesMap[std.id];
                const currentStatus = override?.status || 'default';
                const isGranted = currentStatus === 'granted';
                const isLocked = currentStatus === 'locked';
                const durationType = override?.durationType || '7_days';
                const isEditingNote = editingNoteStudentId === std.id;

                return (
                  <tr key={std.id} className="hover:bg-sand-50/40 transition-colors">
                    {/* Student Info */}
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-sand-100 text-ink-700 font-bold flex items-center justify-center text-[11px] shrink-0">
                          {(std.name || 'S')
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-ink-900 leading-tight">{std.name}</p>
                          <p className="text-[11px] text-ink-400">{std.email}</p>
                        </div>
                      </div>
                    </td>

                    {/* Program */}
                    <td className="py-3 px-4 text-ink-500 text-[11px]">
                      {std.program || 'Ilm Foundations'}
                    </td>

                    {/* 3-State Minimal Segmented Toggle */}
                    <td className="py-3 px-4 text-center">
                      <div className="inline-flex rounded-lg p-0.5 bg-sand-100/80 border border-sand-200">
                        <button
                          type="button"
                          onClick={() => handleAccessChange(std, 'default')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer ${
                            currentStatus === 'default'
                              ? 'bg-white text-ink-900 shadow-2xs font-semibold'
                              : 'text-ink-500 hover:text-ink-800'
                          }`}
                        >
                          Default
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAccessChange(std, 'granted', durationType, override?.reason || '')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer flex items-center gap-1 ${
                            isGranted
                              ? 'bg-[#0B3324] text-white shadow-2xs font-semibold'
                              : 'text-ink-500 hover:text-emerald-800'
                          }`}
                        >
                          <Unlock size={10} />
                          <span>Grant</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAccessChange(std, 'locked', null, override?.reason || '')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer flex items-center gap-1 ${
                            isLocked
                              ? 'bg-rose-800 text-white shadow-2xs font-semibold'
                              : 'text-ink-500 hover:text-rose-700'
                          }`}
                        >
                          <Lock size={10} />
                          <span>Lock</span>
                        </button>
                      </div>
                    </td>

                    {/* Duration & Reason (Clean inline presentation) */}
                    <td className="py-3 px-4">
                      {isGranted ? (
                        <div className="flex items-center gap-2">
                          {/* Minimal Duration Toggle */}
                          <button
                            type="button"
                            onClick={() => {
                              const nextDur = durationType === '7_days' ? 'lifetime' : '7_days';
                              handleAccessChange(std, 'granted', nextDur, override?.reason || '');
                            }}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer border ${
                              durationType === '7_days'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-sand-50 text-ink-700 border-sand-200'
                            }`}
                            title="Click to toggle between 7 Days and Lifetime access"
                          >
                            {durationType === '7_days' ? '7 Days' : 'Lifetime'}
                          </button>

                          {durationType === '7_days' && override?.expiryDateFormatted && (
                            <span className="text-[11px] text-ink-400">
                              (until {override.expiryDateFormatted})
                            </span>
                          )}

                          {override?.reason && (
                            <span className="text-[11px] text-ink-400 truncate max-w-[150px]" title={override.reason}>
                              • {override.reason}
                            </span>
                          )}
                        </div>
                      ) : isLocked ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                            Locked
                          </span>

                          {isEditingNote ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                autoFocus
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleAccessChange(std, 'locked', null, noteDraft);
                                    setEditingNoteStudentId(null);
                                  } else if (e.key === 'Escape') {
                                    setEditingNoteStudentId(null);
                                  }
                                }}
                                className="px-2 py-0.5 rounded border border-sand-300 text-[11px] w-36 bg-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  handleAccessChange(std, 'locked', null, noteDraft);
                                  setEditingNoteStudentId(null);
                                }}
                                className="p-1 text-emerald-700 hover:text-emerald-900 cursor-pointer"
                              >
                                <Check size={12} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteStudentId(std.id);
                                setNoteDraft(override?.reason || '');
                              }}
                              className="text-[11px] text-ink-400 hover:text-ink-700 truncate max-w-[180px] cursor-pointer"
                              title="Click to edit reason"
                            >
                              {override?.reason ? `• ${override.reason}` : '+ Add reason note'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-ink-300">Sequential</span>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="4" className="py-8 text-center text-ink-400 text-xs">
                  No students found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {hasSelection && accessPg.totalItems > 0 && (
        <div className="px-5 pb-4">
          <PaginationBar
            page={accessPg.page}
            pageSize={accessPg.pageSize}
            totalItems={accessPg.totalItems}
            totalPages={accessPg.totalPages}
            onPageChange={accessPg.setPage}
            onPageSizeChange={accessPg.setPageSize}
            itemLabel="students"
          />
        </div>
      )}
    </div>
  );
}
