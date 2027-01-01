/**
 * CourseView — Individual Course Interface (Learning Environment)
 *
 * Provides a responsive media player, collapsible syllabus
 * sidebar (CurriculumSidebar), course header, and tabbed panels for:
 * 1. Overview (Course description, instructor bio, objectives)
 * 2. Resources (Downloadable slides, notes, e-Library link)
 * 3. Community (Threaded Q&A forum with instructor badges)
 *
 * @module pages/CourseView
 * TODO: Fetch course by ID from backend API using useParams()
 * TODO: Save user progress & active lesson to backend on change
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import {
  BookOpen,
  FileText,
  MessageSquare,
  ListOrdered,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  Target,
  Info,
  CheckCircle,
  Video,
  ExternalLink,
  Lock,
  Clock,
  Calendar,
  CalendarCheck,
  MapPin,
  Download,
  Paperclip,
  StickyNote,
} from 'lucide-react';

import Layout from '../components/layout/Layout';
import CourseHeader from '../components/course/CourseHeader';
import MediaPlayer from '../components/course/MediaPlayer';
import CurriculumSidebar from '../components/course/CurriculumSidebar';
import ResourceTab from '../components/course/ResourceTab';
import AttendanceTab from '../components/course/AttendanceTab';
import NotesTab from '../components/course/NotesTab';
import CommunityTab from '../components/course/CommunityTab';
import Tabs from '../components/ui/Tabs';
import Skeleton from '../components/ui/Skeleton';
import Card from '../components/ui/Card';
import Avatar from '../components/ui/Avatar';

import { courseDetail as defaultCourseDetail, courseFormats, enrolledCourses } from '../data/mockData';
import {
  getCourseDetailById,
  saveCourseDetail,
  updateCourseProgress,
  getStudentVideoRestriction,
  getStudentCourseAccessOverrides,
  getStudentCourseAttendance,
} from '../services/courseStorage';
import { evaluateLessonPlaybackAccess } from '../services/accessEngine';
import {
  useSupabaseAccessOverrides,
  useSupabaseInvoices,
  useSupabaseCourseDetail,
  toggleLessonProgressSupabase,
  useStudentCourseAttendance,
  resolveLibraryPdfUrl,
} from '../hooks/useSupabaseData';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../services/supabase';
import { SHOW_STUDENT_ACCOUNTS } from '../config/featureFlags';

export default function CourseView() {
  const { user } = useAuth();
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = useCallback((toast) => {
    if (typeof toast === 'string') {
      setToastMessage({ type: 'info', text: toast });
    } else {
      setToastMessage(toast);
    }
    setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const { id } = useParams();
  const navigate = useNavigate();

  // Live Supabase Course Detail, Lesson Progress, and Student Video Restriction
  const {
    course: sbCourse,
    isVideoRestricted: sbVideoRestricted,
    isLoading: isSbCourseLoading,
    hasLoaded: hasSbCourseLoaded,
  } = useSupabaseCourseDetail(id, user?.id);

  // Fallback while loading
  const initialCourse = useMemo(() => {
    if (sbCourse) return sbCourse;
    if (id) {
      return getCourseDetailById(id);
    }
    return defaultCourseDetail;
  }, [id, sbCourse]);

  const [course, setCourse] = useState(initialCourse);

  useEffect(() => {
    if (sbCourse) {
      setCourse(sbCourse);
    } else if (!hasSbCourseLoaded) {
      setCourse(initialCourse);
    }
  }, [sbCourse, hasSbCourseLoaded, initialCourse]);

  const restriction = useMemo(() => {
    const isRestricted = user?.role === 'admin'
      ? false
      : Boolean(sbVideoRestricted || user?.isVideoRestricted);
    return {
      isVideoRestricted: isRestricted,
      reason: isRestricted ? 'Your video lecture access is currently restricted by administration.' : null,
    };
  }, [sbVideoRestricted, user?.isVideoRestricted, user?.role]);

  const formatMeta = courseFormats[course.format] || courseFormats['live-online'];

  // Flatten lessons to find all lessons in linear sequence
  const allLessons = useMemo(() => {
    return (course.modules || []).flatMap((m) => m.lessons || []);
  }, [course]);

  // Load custom admin lecture access overrides for active user and course
  const [accessOverrides, setAccessOverrides] = useState(() => {
    return user ? getStudentCourseAccessOverrides(user, course.id) : {};
  });

  // Live Supabase Overrides & Invoices Hooks
  const { overridesMap: sbOverridesMap } = useSupabaseAccessOverrides(course?.id);
  const { invoices: sbInvoices } = useSupabaseInvoices(user?.id);

  useEffect(() => {
    if (user) {
      setAccessOverrides(getStudentCourseAccessOverrides(user, course.id));
    }
  }, [user, course.id]);

  useEffect(() => {
    const handleUpdate = () => {
      if (user) {
        setAccessOverrides(getStudentCourseAccessOverrides(user, course.id));
      }
    };
    window.addEventListener('ilm-lesson-access-updated', handleUpdate);
    return () => window.removeEventListener('ilm-lesson-access-updated', handleUpdate);
  }, [user, course.id]);

  // Use live Supabase overrides exclusively when connected; fall back to localStorage only in offline mode
  const effectiveOverrides = useMemo(() => {
    const merged = isSupabaseConfigured ? {} : { ...accessOverrides };
    if (sbOverridesMap && user?.id) {
      Object.values(sbOverridesMap).forEach((o) => {
        const matchesUser = o.student_id === user.id ||
                            (user.email && o.studentEmail?.toLowerCase() === user.email.toLowerCase());
        if (matchesUser) {
          merged[o.lesson_id] = {
            status: o.effectiveStatus || o.status,
            durationType: o.expires_at ? '7_days' : 'lifetime',
            expiresAt: o.expires_at ? new Date(o.expires_at).getTime() : null,
            reason: o.reason,
          };
        }
      });
    }
    return merged;
  }, [accessOverrides, sbOverridesMap, user]);

  // 4-Tier Access Engine: Sequential Lesson Progression + Live Admin Overrides + Tuition Ledger Check
  const { unlockedLessonIds, lockedLessonReasons, overrideDetails } = useMemo(() => {
    const unlocked = new Set();
    const reasons = {};
    const details = {};
    let canUnlock = true;

    for (let i = 0; i < allLessons.length; i++) {
      const les = allLessons[i];
      const override = effectiveOverrides[les.id];

      const accessResult = evaluateLessonPlaybackAccess({
        user,
        course,
        lesson: les,
        accessOverride: override,
        invoices: sbInvoices,
        isPrerequisiteMet: canUnlock,
      });

      if (!accessResult.allowed) {
        const lockedReason = accessResult.reason || 'Lesson Restricted';
        reasons[les.id] = lockedReason;
        details[les.id] = {
          type: accessResult.isOverrideLocked ? 'locked' : accessResult.isFeeLocked ? 'fee_locked' : 'prereq_locked',
          reason: lockedReason,
        };
        canUnlock = Boolean(les.completed) || Boolean(les.isOptional);
      } else {
        unlocked.add(les.id);
        if (accessResult.overrideInfo) {
          const rawExpiry = accessResult.overrideInfo.expiresAt || accessResult.overrideInfo.expires_at;
          const expiryDateFormatted = rawExpiry
            ? new Date(rawExpiry).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })
            : null;
          details[les.id] = {
            type: 'granted',
            durationType: accessResult.overrideInfo.durationType,
            expiresAt: rawExpiry,
            expiryDateFormatted,
          };
        }
        canUnlock = Boolean(les.completed) || Boolean(les.isOptional);
      }
    }

    return { unlockedLessonIds: unlocked, lockedLessonReasons: reasons, overrideDetails: details };
  }, [allLessons, effectiveOverrides, user, course, sbInvoices]);

  // Default accessible lesson: earliest incomplete lesson that is unlocked
  const defaultLesson = useMemo(() => {
    const firstIncomplete = allLessons.find((l) => unlockedLessonIds.has(l.id) && !l.completed);
    if (firstIncomplete) return firstIncomplete;

    const firstUnlocked = allLessons.find((l) => unlockedLessonIds.has(l.id));
    if (firstUnlocked) return firstUnlocked;

    return allLessons[0];
  }, [allLessons, unlockedLessonIds]);

  const [currentLesson, setCurrentLesson] = useState(defaultLesson);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [videoWatchPct, setVideoWatchPct] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const [searchParams] = useSearchParams();
  const queryLessonId = searchParams.get('lessonId');

  // If a specific lesson was requested via query param, activate it
  useEffect(() => {
    if (queryLessonId && allLessons.length > 0) {
      const match = allLessons.find((l) => l.id === queryLessonId);
      if (match) {
        setCurrentLesson(match);
      }
    }
  }, [queryLessonId, allLessons, unlockedLessonIds, accessOverrides, user, showToast]);

  // If current lesson becomes locked by sequential progression, fall back to highest unlocked.
  // BUT if it is an explicit admin lock, DO NOT redirect away—let MediaPlayer show the restriction overlay!
  useEffect(() => {
    if (currentLesson && !unlockedLessonIds.has(currentLesson.id) && user?.role !== 'admin') {
      const isExplicitAdminLock = effectiveOverrides[currentLesson.id]?.status === 'locked';
      if (isExplicitAdminLock) {
        return; // Stay on the locked lesson so student sees the lockout screen!
      }
      const fallback = allLessons.find((l) => unlockedLessonIds.has(l.id) && !l.completed)
        || allLessons.find((l) => unlockedLessonIds.has(l.id))
        || allLessons[0];
      if (fallback && fallback.id !== currentLesson.id) {
        setCurrentLesson(fallback);
      }
    }
  }, [unlockedLessonIds, currentLesson, allLessons, user, effectiveOverrides]);

  // Keep currentLesson synchronized with course changes
  useEffect(() => {
    if (currentLesson) {
      const updated = allLessons.find((l) => l.id === currentLesson.id);
      if (updated) {
        setCurrentLesson(updated);
      } else if (allLessons.length > 0) {
        setCurrentLesson(defaultLesson || allLessons[0]);
      }
    } else if (allLessons.length > 0) {
      setCurrentLesson(defaultLesson || allLessons[0]);
    }
  }, [allLessons]);

  // Sync loading state with Supabase course fetch
  useEffect(() => {
    if (!isSbCourseLoading) {
      setIsLoading(false);
    }
  }, [isSbCourseLoading]);

  // Handle lesson selection from syllabus: allow selecting locked lessons so player displays restriction overlay
  const handleLessonSelect = useCallback(
    (lessonOrId) => {
      const lessonId = typeof lessonOrId === 'object' && lessonOrId ? lessonOrId.id : lessonOrId;
      const selected = allLessons.find((l) => l.id === lessonId);
      if (!selected) return;

      const isUnlocked = unlockedLessonIds.has(selected.id);
      const isExplicitAdminLock = accessOverrides[selected.id]?.status === 'locked';

      setCurrentLesson(selected);
    },
    [allLessons]
  );

  // Interactive toggle for lesson completion
  const handleToggleLessonCompletion = useCallback((lessonId) => {
    if (!lessonId) return;

    // Guard: only allow completing unlocked lessons
    if (!unlockedLessonIds.has(lessonId) && user?.role !== 'admin') {
      showToast({
        type: 'locked',
        title: 'Lesson Locked',
        text: 'Complete earlier lessons to unlock this lesson.',
      });
      return;
    }

    setCourse((prevCourse) => {
      let isNowCompleted = false;
      const updatedModules = prevCourse.modules.map((mod) => ({
        ...mod,
        lessons: mod.lessons.map((lesson) => {
          if (lesson.id === lessonId) {
            isNowCompleted = !lesson.completed;
            return { ...lesson, completed: isNowCompleted };
          }
          return lesson;
        }),
      }));

      const totalLessons = updatedModules.flatMap((m) => m.lessons).length;
      const completedLessons = updatedModules
        .flatMap((m) => m.lessons)
        .filter((l) => l.completed).length;
      const progress = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

      setCurrentLesson((prev) =>
        prev && prev.id === lessonId ? { ...prev, completed: isNowCompleted } : prev
      );

      const updatedCourseObj = {
        ...prevCourse,
        modules: updatedModules,
        completedLessons,
        progress,
      };

      // Persist to PostgreSQL lesson_progress so dashboard & curriculum stay permanently synchronized across devices
      if (user?.id) {
        toggleLessonProgressSupabase({
          studentId: user.id,
          courseId: prevCourse.id,
          lessonId,
          completed: isNowCompleted,
        });
      }
      saveCourseDetail(prevCourse.id, updatedCourseObj);
      updateCourseProgress(prevCourse.id, completedLessons, totalLessons, progress);

      if (isNowCompleted) {
        showToast({
          type: 'success',
          title: 'Lesson Completed',
          text: 'Next lesson is now unlocked.',
        });
      }

      return updatedCourseObj;
    });
  }, [unlockedLessonIds, user, showToast]);

  // Current lesson sequence helpers
  const currentLessonIndex = useMemo(() => {
    if (!currentLesson) return -1;
    return allLessons.findIndex((l) => l.id === currentLesson.id);
  }, [allLessons, currentLesson]);

  const prevLessonInSequence = useMemo(() => {
    if (currentLessonIndex > 0) return allLessons[currentLessonIndex - 1];
    return null;
  }, [allLessons, currentLessonIndex]);

  const nextLessonInSequence = useMemo(() => {
    if (currentLessonIndex >= 0 && currentLessonIndex < allLessons.length - 1) {
      return allLessons[currentLessonIndex + 1];
    }
    return null;
  }, [allLessons, currentLessonIndex]);

  const isNextLessonUnlocked = useMemo(() => {
    if (!nextLessonInSequence) return false;
    return unlockedLessonIds.has(nextLessonInSequence.id) || Boolean(currentLesson?.completed) || user?.role === 'admin';
  }, [nextLessonInSequence, unlockedLessonIds, currentLesson, user]);

  const activeLessonForPlayer = useMemo(() => {
    if (!currentLesson) return null;
    const isUnlocked = unlockedLessonIds.has(currentLesson.id);
    const isExplicitAdminLock = effectiveOverrides[currentLesson.id]?.status === 'locked';
    return {
      ...currentLesson,
      isLocked: (!isUnlocked || isExplicitAdminLock) && user?.role !== 'admin',
      lockReason: lockedLessonReasons[currentLesson.id] || (isExplicitAdminLock ? (effectiveOverrides[currentLesson.id]?.reason || 'Lesson restricted.') : null),
      isOverrideLocked: isExplicitAdminLock,
      overrideInfo: overrideDetails[currentLesson.id],
    };
  }, [currentLesson, unlockedLessonIds, lockedLessonReasons, effectiveOverrides, overrideDetails, user]);

  // Add discussion thread to active course state
  const handleAddDiscussion = useCallback((newThread) => {
    setCourse((prevCourse) => ({
      ...prevCourse,
      discussions: [newThread, ...(prevCourse.discussions || [])],
    }));
  }, []);

  // Student course attendance stats from Supabase
  const { attendance: courseAttendance } = useStudentCourseAttendance(user?.id, course?.id);

  // Tabs setup
  // Separate general course-wide resources (lesson_id IS NULL) from lesson-specific handouts
  const courseWideResources = useMemo(() => {
    return (course?.resources || []).filter((r) => !r.lessonId && !r.lesson_id);
  }, [course?.resources]);

  const currentLessonResources = useMemo(() => {
    if (!currentLesson?.id) return [];
    const seen = new Set();
    const list = [];
    const addItem = (r) => {
      if (!r) return;
      const key = r.id || r.storagePath || r.storage_path || r.title;
      if (seen.has(key)) return;
      seen.add(key);
      list.push({
        id: r.id || key,
        title: r.title || 'Lesson Handout',
        type: (r.type || r.file_type || r.fileType || 'pdf').toUpperCase(),
        size: r.size || (r.file_size_bytes
          ? r.file_size_bytes >= 1024 * 1024
            ? `${(r.file_size_bytes / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(r.file_size_bytes / 1024))} KB`
          : 'File'),
        storagePath: r.storagePath || r.storage_path || r.url || '',
      });
    };
    (course?.resources || [])
      .filter((r) => (r.lessonId || r.lesson_id) === currentLesson.id)
      .forEach(addItem);
    (currentLesson?.resources || []).forEach(addItem);
    return list;
  }, [course?.resources, currentLesson]);

  const handleOpenLessonResource = async (res) => {
    const path = res?.storagePath;
    if (!path) return;
    const url = await resolveLibraryPdfUrl(path);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const showAttendanceTab = course?.trackAttendance !== false && course?.track_attendance !== false;
  const showNotesTab = currentLesson?.type !== 'assessment';

  const tabItems = useMemo(() => {
    const items = [
      {
        label: 'Overview',
        icon: <Info className="w-4 h-4" />,
      },
    ];
    if (showAttendanceTab) {
      items.push({
        label: 'Attendance',
        icon: <CalendarCheck className="w-4 h-4" />,
        badge: courseAttendance?.hasRecords ? courseAttendance.rate : undefined,
      });
    }
    items.push({
      label: 'Resources',
      icon: <FileText className="w-4 h-4" />,
      count: courseWideResources.length,
    });
    if (showNotesTab) {
      items.push({
        label: 'My Notes',
        icon: <StickyNote className="w-4 h-4" />,
      });
    }
    return items;
  }, [showAttendanceTab, showNotesTab, courseWideResources.length, courseAttendance]);

  if (isLoading) {
    return (
      <Layout fullWidth>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-12 w-3/4" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <Skeleton className="aspect-video w-full rounded-2xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
            <div className="space-y-4">
              <Skeleton className="h-96 w-full rounded-2xl" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (isSupabaseConfigured && hasSbCourseLoaded && !sbCourse) {
    return (
      <Layout>
        <div className="max-w-lg mx-auto my-16 bg-white rounded-2xl border border-sand-200 p-8 text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-sand-100 text-primary-900 flex items-center justify-center mx-auto">
            <BookOpen size={22} />
          </div>
          <h2 className="font-heading text-xl font-bold text-ink-900">Course Not Found</h2>
          <p className="text-xs sm:text-sm text-ink-500 leading-relaxed">
            This course does not exist or you are not currently enrolled in it.
          </p>
          <div className="pt-2">
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B3324] hover:bg-[#072419] text-white text-xs font-bold transition-colors"
            >
              <ChevronLeft size={14} />
              <span>Back to My Courses</span>
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout fullWidth>
      {/* ── Administrator Preview Mode Bar ── */}
      {user?.role === 'admin' && (
        <div className="bg-[#0B3324] text-sand-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-gold-600/30 sticky top-0 z-50 shadow-md">
          <div className="flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
            <span className="font-bold text-gold-300 tracking-wide uppercase text-[11px]">Administrator Preview Mode</span>
            <span className="text-sand-300 hidden md:inline">
              — You are viewing this course room and curriculum player as students see it.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={`/admin/courses/edit/${course.id}`}
              className="text-xs px-2.5 py-1 rounded-lg bg-emerald-900/90 hover:bg-emerald-800 text-gold-200 border border-gold-500/30 font-medium transition-colors"
            >
              Edit Course
            </Link>
            <Link
              to="/admin"
              className="text-xs px-3 py-1 rounded-lg bg-gold-500 hover:bg-gold-400 text-primary-950 font-bold transition-all shadow-sm flex items-center gap-1"
            >
              <span>← Return to Admin</span>
            </Link>
          </div>
        </div>
      )}

      <div className="min-h-screen bg-sand-50 pb-16">
        {/* Top Header Banner */}
        <div className="bg-white border-b border-sand-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
            <CourseHeader
              course={course}
              formatMeta={formatMeta}
              onBack={() => navigate(user?.role === 'admin' ? '/admin' : '/dashboard')}
            />
          </div>
        </div>

        {/* Main Content Area */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 transition-all duration-300 space-y-4">
          {restriction.isVideoRestricted && (
            overrideDetails?.[currentLesson?.id]?.type === 'granted' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-[#072418] text-white border border-emerald-500/40 shadow-sm animate-fadeIn text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-800/80 border border-emerald-500/50 flex items-center justify-center shrink-0 text-emerald-200">
                    <CheckCircle size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold font-heading">Special Access Active: Tuition Overdue Lock Bypassed</h4>
                    <p className="text-[11px] text-emerald-200">
                      The administration has granted you direct access to this lecture. General account lock remains active for unpaid courses.
                    </p>
                  </div>
                </div>
                {SHOW_STUDENT_ACCOUNTS && (
                  <Link
                    to="/accounts"
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-ink-950 text-[11px] font-bold shrink-0 transition-colors cursor-pointer shadow-xs"
                  >
                    <span>Pay Dues →</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-red-950 via-red-900 to-red-950 text-white border border-red-500/40 shadow-sm animate-fadeIn">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-800/80 border border-red-500/50 flex items-center justify-center shrink-0 text-red-200">
                    <Lock size={18} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold font-heading">Course Video Playback Blocked</h4>
                    <p className="text-xs text-red-200">
                      Your video lecture access is currently restricted due to overdue fee installments. Pay your overdue dues to automatically restore access.
                    </p>
                  </div>
                </div>
                {SHOW_STUDENT_ACCOUNTS && (
                  <Link
                    to="/accounts"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-ink-950 text-xs font-bold shrink-0 transition-colors cursor-pointer shadow-xs"
                  >
                    <span>View Accounts &amp; Pay Dues →</span>
                  </Link>
                )}
              </div>
            )
          )}

          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Curriculum Sidebar (handles both desktop sticky sidebar & mobile drawer) */}
            <CurriculumSidebar
              modules={course.modules}
              totalLessons={course.totalLessons}
              completedLessons={course.completedLessons}
              progress={course.progress}
              activeLessonId={currentLesson?.id}
              unlockedLessonIds={unlockedLessonIds}
              lockedLessonReasons={lockedLessonReasons}
              isAdmin={user?.role === 'admin'}
              onLessonSelect={(id) => {
                handleLessonSelect(id);
                setIsMobileDrawerOpen(false);
              }}
              onLockedLessonClick={(lesson, lockReason) => {
                handleLessonSelect(lesson);
              }}
              onToggleLessonCompletion={handleToggleLessonCompletion}
              isCollapsed={isSidebarCollapsed}
              onToggle={() => setIsSidebarCollapsed((prev) => !prev)}
              isMobileOpen={isMobileDrawerOpen}
              onMobileClose={() => setIsMobileDrawerOpen(false)}
            />

            {/* Right: Media Player & Content Panels */}
            <div className="flex-1 min-w-0 w-full space-y-4 sm:space-y-6">
              {/* 7-Day Temporary Access Banner */}
              {overrideDetails?.[currentLesson?.id]?.type === 'granted' &&
                overrideDetails?.[currentLesson?.id]?.durationType === '7_days' && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2 shadow-xs animate-fade-in">
                    <div className="flex items-center gap-2">
                      <Clock size={15} className="text-emerald-700 shrink-0" />
                      <span>
                        <strong>Special 7-Day Access:</strong> Granted by administration until{' '}
                        <strong>{overrideDetails[currentLesson.id]?.expiryDateFormatted || '7 days from grant'}</strong>.
                      </span>
                    </div>
                    <span className="text-[10px] font-bold uppercase bg-emerald-200/70 text-emerald-900 px-2 py-0.5 rounded tracking-wider shrink-0">
                      Active
                    </span>
                  </div>
                )}

              {/* Top-left Collapsed Curriculum Trigger (visible below lg when sidebar collapses) */}
              <div className="lg:hidden flex items-center justify-start">
                <button
                  type="button"
                  onClick={() => setIsMobileDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-primary-50 text-primary-900 border border-sand-200 hover:border-primary-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  <ListOrdered className="w-3.5 h-3.5 text-primary-700" />
                  <span>Curriculum</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-primary-100 text-[10px] text-primary-900 font-bold">
                    {course.completedLessons}/{course.totalLessons}
                  </span>
                </button>
              </div>

              {(() => {
                const isNonVideoLesson = ['assignment', 'assessment', 'reading'].includes(
                  activeLessonForPlayer?.type
                );
                const isVideoLesson = !isNonVideoLesson;
                const isAssessmentLesson = currentLesson?.type === 'assessment';
                const isOptionalLesson = Boolean(currentLesson?.isOptional);
                const isAdminViewer = user?.role === 'admin';
                const requireVideoWatch = Boolean(isVideoLesson && !isOptionalLesson && !isAdminViewer);

                const lessonInfoPill = (
                  <div className="bg-white rounded-xl border border-sand-200 p-3.5 sm:p-4 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center flex-wrap gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary-900 bg-sand-100 px-2 py-0.5 rounded border border-sand-200">
                          Lesson {currentLessonIndex >= 0 ? currentLessonIndex + 1 : 1} of {allLessons.length}
                        </span>
                        {isOptionalLesson && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            Optional · Skippable
                          </span>
                        )}
                        {currentLesson?.completed && (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300 inline-flex items-center gap-1">
                            <CheckCircle size={11} className="text-emerald-700" />
                            Completed
                          </span>
                        )}
                      </div>
                      <h2 className="text-base sm:text-lg font-heading font-semibold text-ink-900 leading-snug">
                        {currentLesson?.title}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end pt-2 md:pt-0 border-t md:border-t-0 border-sand-100">
                      {/* Previous Lesson Button */}
                      {prevLessonInSequence && (
                        <button
                          type="button"
                          onClick={() => handleLessonSelect(prevLessonInSequence.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-sand-100 hover:bg-sand-200 text-ink-700 transition-colors cursor-pointer border border-sand-200"
                          title={`Back to: ${prevLessonInSequence.title}`}
                        >
                          <ChevronLeft size={14} />
                          <span className="hidden sm:inline">Previous</span>
                        </button>
                      )}

                      {/* Required Video: live 90% watch progress pill instead of manual Mark as Completed */}
                      {requireVideoWatch && !currentLesson?.completed && (
                        <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-sand-100 border border-sand-200 text-xs font-semibold text-ink-700">
                          <div className="w-16 h-1.5 rounded-full bg-sand-300 overflow-hidden">
                            <div
                              className="h-full bg-primary-700 transition-all duration-300"
                              style={{ width: `${Math.min(100, Math.round((videoWatchPct / 90) * 100))}%` }}
                            />
                          </div>
                          <span>
                            Watched {videoWatchPct}% <span className="text-ink-400 font-normal">· 90% to unlock next</span>
                          </span>
                        </div>
                      )}

                      {/* Mark as Completed Button (hidden on quizzes/exams and on required videos for students) */}
                      {!isAssessmentLesson && !requireVideoWatch && (
                        <button
                          onClick={() => handleToggleLessonCompletion(currentLesson?.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-xs ${
                            currentLesson?.completed
                              ? 'bg-primary-600 text-white hover:bg-primary-700 ring-2 ring-primary-500/20'
                              : 'bg-sand-100 hover:bg-primary-50 text-ink-700 hover:text-primary-800 border border-sand-300'
                          }`}
                        >
                          <CheckCircle className={`w-4 h-4 ${currentLesson?.completed ? 'text-gold-300' : 'text-primary-600'}`} />
                          {currentLesson?.completed ? 'Completed' : 'Mark as Completed'}
                        </button>
                      )}

                      {/* Next / Skip Lesson Button — visible once unlocked (or immediately for Optional lessons) */}
                      {nextLessonInSequence && isNextLessonUnlocked && (
                        <button
                          type="button"
                          onClick={() => handleLessonSelect(nextLessonInSequence.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B3324] hover:bg-[#072419] text-white cursor-pointer transition-all shadow-xs"
                          title={`Next: ${nextLessonInSequence.title}`}
                        >
                          <span>{isOptionalLesson && !currentLesson?.completed ? 'Skip to Next' : 'Next Lesson'}</span>
                          <ArrowRight size={13} />
                        </button>
                      )}

                      {/* Final Lesson Completed Badge */}
                      {!nextLessonInSequence && currentLesson?.completed && (
                        <span className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                          <span>🎉 Course Complete</span>
                        </span>
                      )}
                    </div>
                  </div>
                );

                return (
                  <>
                    {/* For Quizzes, Exams, Assignments & Readings: place Lesson Header Bar ABOVE the content */}
                    {isNonVideoLesson && lessonInfoPill}

                    {/* Media Player */}
                    <div
                      className={clsx(
                        'rounded-xl sm:rounded-2xl shadow-elevated',
                        activeLessonForPlayer?.type === 'assessment'
                          ? 'bg-white'
                          : isNonVideoLesson
                          ? 'overflow-hidden bg-white'
                          : 'overflow-hidden bg-black'
                      )}
                    >
                      <MediaPlayer
                        currentLesson={activeLessonForPlayer}
                        courseId={course.id}
                        courseCategory={course.category}
                        isLive={false}
                        onGoToUnlockedLesson={() => setCurrentLesson(defaultLesson)}
                        onAssignmentSubmitted={(lessonId) => {
                          if (lessonId && !currentLesson?.completed) {
                            handleToggleLessonCompletion(lessonId);
                          }
                        }}
                        onQuizCompleted={(lessonId) => {
                          if (lessonId && !currentLesson?.completed) {
                            handleToggleLessonCompletion(lessonId);
                          }
                        }}
                        onVideoWatchProgress={(pct) => setVideoWatchPct(pct)}
                        onVideoWatchComplete={(lessonId) => {
                          if (lessonId && !currentLesson?.completed) {
                            handleToggleLessonCompletion(lessonId);
                          }
                        }}
                      />
                    </div>

                    {/* For Video Lectures: keep Lesson Header Bar BELOW the video player */}
                    {!isNonVideoLesson && lessonInfoPill}
                  </>
                );
              })()}

              {/* Lesson-Specific Downloadable Handouts & Reading Material (only for active lesson) */}
              {currentLessonResources.length > 0 && (
                <div className="bg-white rounded-xl border border-sand-200 p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                        <Paperclip size={14} />
                      </div>
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-ink-900">
                          Lesson Handouts &amp; Reading Material
                        </h3>
                        <p className="text-[11px] text-ink-500">
                          Attached specifically to this lesson
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sand-100 text-ink-700 border border-sand-200">
                      {currentLessonResources.length} {currentLessonResources.length === 1 ? 'File' : 'Files'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {currentLessonResources.map((res) => (
                      <div
                        key={res.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-sand-50/80 border border-sand-200 hover:border-primary-300 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-lg bg-white border border-sand-200 flex items-center justify-center text-primary-800 shrink-0">
                            <FileText size={15} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-ink-900 truncate" title={res.title}>
                              {res.title}
                            </div>
                            <div className="text-[10px] text-ink-500 uppercase">
                              {res.type} &bull; {res.size}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenLessonResource(res)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B3324] hover:bg-[#072419] text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                        >
                          <Download size={12} />
                          <span>Open</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tabbed Content Sections: Overview, Resources, Community */}
              <div className="bg-white rounded-2xl border border-sand-200 shadow-soft p-4 sm:p-6">
                <Tabs key={showNotesTab ? 'with-notes' : 'no-notes'} tabs={tabItems} defaultIndex={0}>
                  {/* Tab 1: Overview */}
                  <div className="space-y-6 pt-2">
                    <div>
                      <h3 className="font-heading text-xl font-bold text-ink-900 mb-3">
                        About this Course
                      </h3>
                      <p className="text-ink-600 leading-relaxed text-sm sm:text-base">
                        {course.description}
                      </p>
                    </div>

                    {/* Course Schedule, Duration & Campus Details */}
                    {(() => {
                      const fmtDate = (dStr) => {
                        if (!dStr) return null;
                        try {
                          const d = new Date(dStr + (dStr.includes('T') ? '' : 'T00:00:00'));
                          return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                        } catch {
                          return dStr;
                        }
                      };
                      const fStart = fmtDate(course.startDate);
                      const fEnd = fmtDate(course.endDate);
                      const isOnsiteCourse =
                        course.classCategory === 'onsite' ||
                        course.format === 'on-site' ||
                        course.format === 'onsite';
                      const campusVenue = course.campusLocation || course.venue || null;
                      if (!fStart && !course.duration && !course.schedule && !(isOnsiteCourse && campusVenue)) {
                        return null;
                      }
                      return (
                        <div className="flex flex-wrap items-center gap-2.5 text-xs text-ink-700">
                          {(fStart || course.duration) && (
                            <div className="inline-flex items-center gap-1.5 bg-sand-100/80 px-3 py-1.5 rounded-lg border border-sand-200">
                              <Calendar size={13} className="text-primary-700 shrink-0" />
                              <span>
                                <strong>Course Duration:</strong>{' '}
                                {fStart ? `${fStart}${fEnd ? ` – ${fEnd}` : ''}` : ''}
                                {course.duration ? `${fStart ? ' ' : ''}(${course.duration})` : ''}
                              </span>
                            </div>
                          )}
                          {course.schedule && (
                            <div className="inline-flex items-center gap-1.5 bg-sand-100/80 px-3 py-1.5 rounded-lg border border-sand-200">
                              <Clock size={13} className="text-primary-700 shrink-0" />
                              <span>{course.schedule}</span>
                            </div>
                          )}
                          {isOnsiteCourse && campusVenue && (
                            <div className="inline-flex items-center gap-1.5 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200 text-amber-900 font-semibold">
                              <MapPin size={13} className="text-amber-700 shrink-0" />
                              <span>{campusVenue}</span>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Learning Objectives (synced strictly from PostgreSQL public.courses.learning_objectives) */}
                    {(() => {
                      const objectives =
                        Array.isArray(course.learningObjectives) && course.learningObjectives.length > 0
                          ? course.learningObjectives
                          : Array.isArray(course.learningOutcomes) && course.learningOutcomes.length > 0
                          ? course.learningOutcomes
                          : [];
                      if (objectives.length === 0) return null;
                      return (
                        <div className="p-5 rounded-xl bg-sand-50 border border-sand-200">
                          <h4 className="font-heading text-base font-bold text-ink-900 mb-3">
                            Learning Objectives
                          </h4>
                          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-sm text-ink-700">
                            {objectives.map((outcome, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-primary-600 font-bold mt-0.5 shrink-0">✓</span>
                                <span>{outcome}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })()}

                    {/* Instructor Bio */}
                    <div className="pt-4 border-t border-sand-200">
                      <h4 className="font-heading text-base font-bold text-ink-900 mb-3">
                        Your Instructor
                      </h4>
                      <div className="flex items-start gap-4 p-4 rounded-xl bg-sand-50/60 border border-sand-200">
                        <Avatar
                          name={course.instructor.name}
                          src={course.instructor.avatar}
                          size="lg"
                          className="shrink-0"
                        />
                        <div className="space-y-1">
                          <h5 className="font-heading font-semibold text-ink-900 text-base">
                            {course.instructor.name}
                          </h5>
                          <p className="text-xs text-primary-700 font-medium">
                            {course.instructor.title}
                          </p>
                          <p className="text-xs text-ink-600 leading-relaxed pt-1">
                            {course.instructor.bio}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tab 2: Attendance Status & Roll-Call Logs (only when Live Attendance is enabled for this course) */}
                  {showAttendanceTab && (
                    <AttendanceTab
                      courseId={course.id}
                      courseTitle={course.title}
                      student={user}
                    />
                  )}

                  {/* Tab 3: Resources (Course-Wide General Resources Only) */}
                  <div className="pt-2">
                    <ResourceTab resources={courseWideResources} />
                  </div>

                  {/* Tab 4: My Study Notes (hidden on Quizzes & Exams) */}
                  {showNotesTab && (
                    <div className="pt-2">
                      <NotesTab
                        studentId={user?.id}
                        course={course}
                        currentLesson={currentLesson}
                        allLessons={allLessons}
                        onSelectLesson={(lessonId) => handleLessonSelect(lessonId)}
                      />
                    </div>
                  )}
                </Tabs>
              </div>
            </div>
          </div>
        </div>
        {/* Floating Notification Toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 bg-[#0B3324] text-white px-4 py-3 rounded-2xl shadow-xl border border-white/10 flex items-center gap-3 text-xs sm:max-w-sm pointer-events-none select-none"
            >
              {toastMessage.type === 'locked' ? (
                <div className="w-7 h-7 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                  <Lock size={13} />
                </div>
              ) : toastMessage.type === 'success' ? (
                <div className="w-7 h-7 rounded-lg bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <CheckCircle size={14} />
                </div>
              ) : null}
              <div className="min-w-0">
                {toastMessage.title && (
                  <p className="font-heading font-bold text-white text-xs leading-tight">
                    {toastMessage.title}
                  </p>
                )}
                <p className="text-[11px] text-sand-200 mt-0.5 leading-snug">
                  {toastMessage.text || (typeof toastMessage === 'string' ? toastMessage : '')}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
