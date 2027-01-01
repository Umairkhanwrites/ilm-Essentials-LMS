/**
 * AdminDashboard — Administration Portal for Ilm Essentials LMS
 *
 * Core Administrative Capabilities:
 * 1. Overview KPIs: Enrolled students, course counts, pending applications, tuition revenue.
 * 2. Course Management: Create new course modal, filter by format/category, edit status.
 * 3. Student Roster: Search, progress tracking, fee verification (Paid / Pending), attendance.
 * 4. Admissions / Applications: Review incoming student registrations.
 * 5. Class Scheduling: Live online and on-campus DHA Lahore session planner.
 *
 * @module pages/AdminDashboard
 * TODO: Connect to Admin REST API or GraphQL endpoints
 * TODO: Add RBAC (Role-Based Access Control) authentication check
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate } from "react-router-dom";
import { motion } from 'framer-motion';
import {
  Users,
  BookOpen,
  FileCheck,
  CreditCard,
  Plus,
  Search,
  Filter,
  CheckCircle,
  Clock,
  MapPin,
  Video,
  PlayCircle,
  MoreVertical,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  List,
  UserCheck,
  AlertCircle,
  Download,
  Calendar,
  X,
  LogOut,
  Trash2,
  Eye,
  Check,
  Edit3,
  Layers,
  ExternalLink,
  UserPlus,
  CheckSquare,
  Square,
  Receipt,
  DollarSign,
  CheckCircle2,
  GraduationCap,
  Printer,
  Phone,
  Mail,
  FileText,
  AlertTriangle,
  User,
  Key,
  Copy,
  EyeOff,
  Lock,
  Compass,
  Sparkles,
  Tag,
  Split,
  Percent,
  Bell,
  CalendarDays,
  Send,
  MessageSquare,
  Smartphone,
  Library,
  BookMarked,
  Quote,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Image,
  ZoomIn,
  Star,
  UploadCloud,
  ClipboardCheck,
  Award,
  ArrowLeftRight,
  History,
  UserCog,
} from 'lucide-react';

import Layout from '../components/layout/Layout';
import { useAuth } from '../context/AuthContext';
import logoWhite from '../assets/logo-white.png';
import FeeInvoiceModal from '../components/admin/FeeInvoiceModal';
import BillingDrawer from '../components/admin/BillingDrawer';
import ScheduleDrawer from '../components/admin/ScheduleDrawer';
import LectureAccessSection from '../components/admin/LectureAccessSection';
import MinimalDropdown from '../components/admin/MinimalDropdown';
import IntakeModal from '../components/admin/IntakeModal';
import YearTabbedCohortView from '../components/admin/YearTabbedCohortView';
import EnrollStudentModal from '../components/admin/EnrollStudentModal';
import BulkUploadStudentsModal from '../components/admin/BulkUploadStudentsModal';
import PaginationBar from '../components/admin/PaginationBar';
import AdminHistoryTab from '../components/admin/AdminHistoryTab';
import AdminTeamTab from '../components/admin/AdminTeamTab';
import AdminCommunicationsTab from '../components/admin/AdminCommunicationsTab';
import AdminExamResultsTab from '../components/admin/AdminExamResultsTab';
import FacultyPortalAccessModal from '../components/admin/FacultyPortalAccessModal';
import CourseMoveDuplicateModal from '../components/admin/CourseMoveDuplicateModal';
import { sendLmsEmail } from '../services/messageTemplates';
import { resolveTimezoneFromLocation } from '../utils/timezoneResolver';
import {
  useSupabaseCourses,
  deleteCourseSupabase,
  updateCourseStatusSupabase,
  moveCoursePathwaySupabase,
  duplicateCourseSupabase,
  useSupabaseStudents,
  deleteStudentSupabase,
  setStudentVideoRestrictionSupabase,
  bulkSetStudentVideoRestrictionSupabase,
  enrollStudentCoursesSupabase,
  updateEnrollmentDeliveryModeSupabase,
  removeEnrollmentSupabase,
  useSupabaseSchedule,
  saveScheduleSlotSupabase,
  deleteScheduleSlotSupabase,
  useSupabaseInvoices,
  useSupabaseBatches,
  useSupabasePathways,
  useSupabaseInstructors,
  savePathwaySupabase,
  deletePathwaySupabase,
  clonePathwayToYearSupabase,
  saveInstructorSupabase,
  deleteInstructorSupabase,
  savePathwayIntakeSupabase,
  advanceBatchSemesterSupabase,
  deletePathwayIntakeSupabase,
  useSupabaseAttendance,
  saveAttendanceSessionSupabase,
  deleteAttendanceSessionSupabase,
  useSupabaseAttendanceReviews,
  resolveAttendanceReviewSupabase,
  useSupabaseAccessOverrides,
  approveInstallmentSupabase,
  rejectInstallmentSupabase,
  voidInstallmentSupabase,
  applyDiscountSupabase,
  resolveReceiptUrl,
  useSupabaseLibrary,
  uploadLibraryFileSupabase,
  saveLibraryItemSupabase,
  toggleLibraryFeaturedSupabase,
  deleteLibraryItemSupabase,
  resolveLibraryPdfUrl,
  useSupabaseQuotes,
  saveQuoteSupabase,
  pinQuoteSupabase,
  toggleQuoteStatusSupabase,
  deleteQuoteSupabase,
  useSupabaseAdmissions,
  updateApplicationStatusSupabase,
  useSupabaseAssignments,
  notifyCourseEnrolledStudentsSupabase,
} from '../hooks/useSupabaseData';
import AdminLessonsAssignmentsManager from '../components/admin/AdminLessonsAssignmentsManager';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import {
  adminOverviewStats,
  adminStudentsList,
  courseFormats,
} from '../data/mockData';
import {
  getAllCourses,
  saveCourse,
  deleteCourse,
  updateCourseStatus,
  getAllStudents,
  saveStudent,
  deleteStudent,
  getAllInstructors,
  saveInstructor,
  deleteInstructor,
  getFeeRecords,
  saveFeeRecord,
  applyFeeDiscount,
  configureInstallmentPlan,
  recordFeePayment,
  recordMultiFeePayment,
  voidFeePayment,
  updateFeeStatus,
  getCourseEnrolledStudentIds,
  getCourseDetailById,
  updateCourseEnrollment,
  getAttendanceSessions,
  saveAttendanceSession,
  deleteAttendanceSession,
  calculateStudentAttendanceStats,
  calculateStudentProgressStats,
  parseAttendanceSheet,
  syncAllStudentsAttendance,
  generateTemporaryPassword,
  getAllPathways,
  DEFAULT_ACADEMIC_PATHWAYS,
  savePathway,
  deletePathway,
  getScheduleSlots,
  saveScheduleSlot,
  deleteScheduleSlot,
  getScheduleNotifications,
  recordScheduleNotification,
  formatSlotTimeRange,
  formatTime12h,
  timeToMinutes,
  getLibraryItems,
  saveLibraryItem,
  deleteLibraryItem,
  toggleLibraryItemFeatured,
  getDailyQuotes,
  saveDailyQuote,
  deleteDailyQuote,
  toggleQuotePinned,
  countWords,
  getTodaysQuote,
  getFeeInstallments,
  saveFeeInstallments,
  getActiveAccessOverridesCount,
  getGlobalAccountsSummary,
  getStudentVideoRestriction,
  setStudentVideoRestriction,
  restrictAllOverdueStudents,
  restoreAllRestrictedStudents,
  createInstallments,
  uploadInstallmentReceipt,
  approveInstallment,
  rejectInstallment,
} from '../services/courseStorage';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user, logout, changePassword } = useAuth();
  const [isAdminPassModalOpen, setIsAdminPassModalOpen] = useState(false);
  const [adminNewPass, setAdminNewPass] = useState('');
  const [adminConfirmPass, setAdminConfirmPass] = useState('');
  const [adminPassShow, setAdminPassShow] = useState(false);
  const [adminPassError, setAdminPassError] = useState('');
  const [adminPassSaving, setAdminPassSaving] = useState(false);

  // Tabs state + server-verified tab-level RBAC (Super Admin has allowedTabs = null => full access)
  const allowedTabsSet = useMemo(() => {
    return Array.isArray(user?.allowedTabs) && user.allowedTabs.length > 0
      ? new Set(user.allowedTabs)
      : null;
  }, [user?.allowedTabs]);
  const isTabAllowed = (tabId) => !allowedTabsSet || allowedTabsSet.has(tabId);

  const [activeTab, setActiveTab] = useState(() =>
    Array.isArray(user?.allowedTabs) && user.allowedTabs.length > 0 ? user.allowedTabs[0] : 'courses'
  ); // 'courses' | 'assignments' | 'access' | 'students' | 'applications' | 'schedules'

  useEffect(() => {
    if (allowedTabsSet && !allowedTabsSet.has(activeTab)) {
      setActiveTab(user.allowedTabs[0]);
    }
  }, [allowedTabsSet, activeTab, user?.allowedTabs]);
  const [accessToast, setAccessToast] = useState(null);
  const [quickContentCourseId, setQuickContentCourseId] = useState(null);
  const [quickContentTrigger, setQuickContentTrigger] = useState(0);
  const { assignments: sbAssignments } = useSupabaseAssignments();

  // Student search & filter
  const [studentSearch, setStudentSearch] = useState('');
  const [studentYearFilter, setStudentYearFilter] = useState('all');
  const [studentPathwayFilter, setStudentPathwayFilter] = useState('all');
  const [studentCourseFilter, setStudentCourseFilter] = useState('all');
  const [studentSemesterFilter, setStudentSemesterFilter] = useState('all');
  const [studentGroupFilter, setStudentGroupFilter] = useState('all'); // 'all' | 'online' | 'onsite' | 'unenrolled'
  const [students, setStudents] = useState(() => getAllStudents());

  // Shared pagination state across all large admin tables (default 20 rows/page)
  const [paginationMap, setPaginationMap] = useState({});
  const getPagination = (key, items = [], defaultSize = 20) => {
    const safe = Array.isArray(items) ? items : [];
    const st = paginationMap[key] || { page: 1, pageSize: defaultSize };
    const pageSize = st.pageSize || defaultSize;
    const totalItems = safe.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const page = Math.min(Math.max(1, st.page || 1), totalPages);
    const start = (page - 1) * pageSize;
    return {
      page,
      pageSize,
      totalItems,
      totalPages,
      paginatedItems: safe.slice(start, start + pageSize),
      onPageChange: (nextPage) =>
        setPaginationMap((prev) => ({ ...prev, [key]: { ...(prev[key] || { pageSize }), page: nextPage } })),
      onPageSizeChange: (nextSize) =>
        setPaginationMap((prev) => ({ ...prev, [key]: { page: 1, pageSize: nextSize } })),
    };
  };

  useEffect(() => {
    setPaginationMap((prev) =>
      prev.students ? { ...prev, students: { ...prev.students, page: 1 } } : prev
    );
  }, [studentSearch, studentYearFilter, studentPathwayFilter, studentCourseFilter, studentSemesterFilter, studentGroupFilter]);

  // Courses filter & persistent state
  const [courseCategoryFilter, setCourseCategoryFilter] = useState('all');
  const [courseYearFilter, setCourseYearFilter] = useState(() => 2026);
  const [attendanceYearFilter, setAttendanceYearFilter] = useState(() => 2026);
  const [attendancePathwayFilter, setAttendancePathwayFilter] = useState('all');
  const [attendanceCourseFilter, setAttendanceCourseFilter] = useState('all');
  const [courses, setCourses] = useState(() => getAllCourses());

  // Supabase reactive data hooks for all Admin Sections
  const { courses: sbCourses, hasLoaded: sbCoursesLoaded, refetch: refetchSbCourses } = useSupabaseCourses();
  const { students: sbStudents, hasLoaded: sbStudentsLoaded, refetch: refetchSbStudents } = useSupabaseStudents();
  const { schedule: sbSchedule, hasLoaded: sbScheduleLoaded, refetch: refetchSbSchedule } = useSupabaseSchedule(true);
  const { invoices: sbInvoices, hasLoaded: sbInvoicesLoaded, refetch: refetchSbInvoices } = useSupabaseInvoices();
  const { batches: sbBatches, hasLoaded: sbBatchesLoaded, refetch: refetchSbBatches } = useSupabaseBatches();
  const { pathways: sbPathways, hasLoaded: sbPathwaysLoaded, refetch: refetchSbPathways } = useSupabasePathways();
  const { instructors: sbInstructors, hasLoaded: sbInstructorsLoaded, refetch: refetchSbInstructors } = useSupabaseInstructors();
  const { sessions: sbAttendanceSessions, hasLoaded: sbAttendanceLoaded, refetch: refetchSbAttendance } = useSupabaseAttendance();
  const { reviews: sbAttendanceReviews, refetch: refetchSbAttendanceReviews } = useSupabaseAttendanceReviews();
  const [resolvingReviewId, setResolvingReviewId] = useState(null);
  const { activeCount: sbAccessOverridesCount, hasLoaded: sbAccessLoaded, refetch: refetchSbAccessOverrides } = useSupabaseAccessOverrides();
  const { items: sbLibraryItems, hasLoaded: sbLibraryLoaded, refetch: refetchLibrary } = useSupabaseLibrary();
  const { quotes: sbQuotes, hasLoaded: sbQuotesLoaded, refetch: refetchQuotes } = useSupabaseQuotes(true);
  const { applications: sbApplications, refetch: refetchApplications } = useSupabaseAdmissions();

  const activeLectureOverridesCount = sbAccessLoaded ? sbAccessOverridesCount : 0;

  // Sync courses strictly from PostgreSQL (even when 0 rows exist)
  useEffect(() => {
    if (sbCoursesLoaded && Array.isArray(sbCourses)) {
      setCourses(sbCourses);
    }
  }, [sbCourses, sbCoursesLoaded]);

  // Sync students strictly from PostgreSQL (role = 'student'), enriched with live enrollments, invoices, and attendance
  useEffect(() => {
    if (!sbStudentsLoaded || !Array.isArray(sbStudents)) return;

    const courseById = {};
    (Array.isArray(sbCourses) ? sbCourses : []).forEach((c) => {
      courseById[c.id] = c;
    });

    const batchById = {};
    (Array.isArray(sbBatches) ? sbBatches : []).forEach((b) => {
      batchById[b.id] = b;
    });

    const pathwayById = {};
    (Array.isArray(sbPathways) ? sbPathways : []).forEach((p) => {
      pathwayById[p.id] = p;
      if (p.slug) pathwayById[p.slug] = p;
    });

    const mappedStudents = sbStudents.map((s) => {
      const activeEnrolls = Array.isArray(s.enrollments)
        ? s.enrollments.filter((e) => e.status !== 'suspended')
        : [];
      const enrolledCourseIds = Array.from(new Set(activeEnrolls.map((e) => e.course_id).filter(Boolean)));
      const enrolledCourseObjs = enrolledCourseIds.map((cid) => courseById[cid]).filter(Boolean);

      const structuredEnrollments = activeEnrolls.map((e) => {
        const crs = courseById[e.course_id];
        const pth = pathwayById[e.pathway_id] || (crs ? pathwayById[crs.category] : null);
        const isCohort =
          pth?.type === 'cohort' ||
          pth?.programStructure === 'multi_semester' ||
          e.pathway_id === 'foundations' ||
          crs?.category === 'foundations';
        const semNum =
          Number(crs?.semester_number) ||
          parseInt(String(crs?.semester || '1').replace(/\D/g, ''), 10) ||
          1;
        return {
          id: e.id,
          courseId: e.course_id,
          courseTitle: crs?.title || e.course_id,
          pathwayId: e.pathway_id || crs?.pathway_id || crs?.category || '',
          pathwayName: pth?.name || e.pathway_id || '',
          pathwayType: isCohort ? 'cohort' : 'modular',
          semesterNumber: semNum,
          cohortId: e.cohort_id || '',
          deliveryMode: e.delivery_mode === 'onsite' ? 'onsite' : 'online',
          status: e.status || 'active',
        };
      });

      const batch = s.cohort_id ? (batchById[s.cohort_id] || null) : null;
      const distinctPathwayNames = Array.from(
        new Set(structuredEnrollments.map((e) => e.pathwayName).filter(Boolean))
      );

      let programName = 'Unenrolled';
      if (distinctPathwayNames.length > 0) {
        programName = distinctPathwayNames.join(', ');
      } else if (batch?.pathway_id && pathwayById[batch.pathway_id]) {
        programName = pathwayById[batch.pathway_id].name;
      }

      const selectedCourses = enrolledCourseObjs.map((c) => c.title);
      const semesterLabel =
        structuredEnrollments.length === 0
          ? 'Not enrolled yet'
          : (selectedCourses.join(', ') || `Semester ${batch?.semester || 1}`);

      // Real fee status from PostgreSQL invoices
      const studentInvoices = Array.isArray(sbInvoices)
        ? sbInvoices.filter((inv) => inv.studentId === s.id || inv.student_id === s.id)
        : [];
      let feeStatus = 'Paid';
      if (studentInvoices.length > 0) {
        const hasOverdue = studentInvoices.some((inv) => inv.status === 'Overdue' || inv.status === 'OVERDUE');
        const hasPending = studentInvoices.some((inv) => ['Pending', 'ISSUED', 'UNPAID'].includes(inv.status) && Number(inv.balance) > 0);
        const hasPartial = studentInvoices.some((inv) => inv.status === 'Partial' || inv.status === 'PARTIAL');
        const allWaived = studentInvoices.every((inv) => inv.status === 'Waived' || inv.status === 'WAIVED');
        if (hasOverdue) feeStatus = 'Overdue';
        else if (hasPartial) feeStatus = 'Partial';
        else if (hasPending) feeStatus = 'Pending';
        else if (allWaived) feeStatus = 'Waived';
        else feeStatus = 'Paid';
      }

      // Real attendance % from PostgreSQL attendance_sessions
      let attTotal = 0;
      let attScore = 0;
      (Array.isArray(sbAttendanceSessions) ? sbAttendanceSessions : []).forEach((sess) => {
        const st = sess.records?.[s.id];
        if (st) {
          attTotal++;
          if (st === 'present') attScore += 1;
          else if (st === 'late') attScore += 0.75;
        }
      });
      const attendanceDisplay = attTotal > 0 ? `${Math.round((attScore / attTotal) * 100)}%` : '—';

      return {
        id: s.id,
        uid: s.id,
        rollNumber: s.roll_number || '',
        roll_number: s.roll_number || '',
        name: s.name,
        email: s.email,
        phone: s.phone || '',
        gender: s.gender || '',
        city: s.city || '',
        country: s.country || '',
        timezone: s.timezone || '',
        age: s.age ?? '',
        dateOfBirth: s.date_of_birth || '',
        date_of_birth: s.date_of_birth || '',
        cnic: s.cnic || '',
        guardianName: s.guardian_name || '',
        guardian_name: s.guardian_name || '',
        guardianPhone: s.guardian_phone || '',
        guardian_phone: s.guardian_phone || '',
        notes: s.notes || '',
        cohort_id: s.cohort_id || null,
        program: programName,
        semester: semesterLabel,
        selectedCourses,
        enrolledCourseIds,
        enrollments: structuredEnrollments,
        format: s.format || null,
        progress: 0,
        feeStatus,
        attendance: attendanceDisplay,
        enrolledDate: s.created_at ? s.created_at.slice(0, 10) : '2026-01-15',
        academicYear: batch?.start_date
          ? Number(batch.start_date.slice(0, 4))
          : (s.created_at ? Number(s.created_at.slice(0, 4)) : 2026),
        isVideoRestricted: Boolean(s.is_video_restricted),
      };
    });

    setStudents(mappedStudents);
    try {
      localStorage.setItem('ilm_admin_students', JSON.stringify(mappedStudents));
    } catch (_) {}
  }, [sbStudents, sbStudentsLoaded, sbCourses, sbBatches, sbPathways, sbInvoices, sbAttendanceSessions]);

  // Sync schedule slots strictly from PostgreSQL (with real enrolled student counts)
  useEffect(() => {
    if (!sbScheduleLoaded || !Array.isArray(sbSchedule)) return;

    const courseById = {};
    (Array.isArray(sbCourses) ? sbCourses : []).forEach((c) => {
      courseById[c.id] = c;
    });
    const batchById = {};
    (Array.isArray(sbBatches) ? sbBatches : []).forEach((b) => {
      batchById[b.id] = b;
    });

    setScheduleSlots(
      sbSchedule.map((s) => {
        const matchedCourse = courseById[s.course_id];
        const matchedBatch = batchById[s.cohort_id];
        const realEnrolledCount = matchedCourse
          ? matchedCourse.enrolledCount
          : (Array.isArray(sbStudents)
              ? sbStudents.filter((st) => st.cohort_id === s.cohort_id).length
              : 0);

        const cohortLabel = matchedBatch?.name
          ? matchedBatch.name
          : s.cohort_id === 'foundations_sem1'
          ? 'Ilm Foundations • Semester 1'
          : matchedCourse?.category && matchedCourse.category !== 'foundations'
          ? 'Standalone / Intensive'
          : 'Ilm Intensives';

        const normalizedModality =
          s.modality === 'onsite' ? 'onsite_campus' : (s.modality || 'online_meet');

        return {
          id: s.id,
          courseId: s.course_id,
          courseTitle: s.course?.title || matchedCourse?.title || s.course_id,
          cohortId: s.cohort_id || 'standalone_courses',
          cohortName: cohortLabel,
          enrolledCount: realEnrolledCount,
          topic: s.topic || (s.course?.title ? `${s.course.title} Lecture` : 'Lecture Session'),
          instructorId: s.instructor_id,
          instructorName: s.instructor?.name || matchedCourse?.instructor || 'Instructor',
          dayOfWeek: s.day_of_week,
          startTime: s.start_time ? s.start_time.slice(0, 5) : '18:30',
          endTime: s.end_time ? s.end_time.slice(0, 5) : '19:30',
          durationMinutes: 60,
          scheduleType: 'recurring',
          status:
            s.status === 'cancelled'
              ? 'cancelled'
              : s.status === 'rescheduled'
              ? 'rescheduled'
              : 'scheduled',
          modality: normalizedModality,
          enableLiveMeet: s.course?.enable_live_meet !== false && matchedCourse?.enableLiveMeet !== false,
          meetLink: s.meet_link || '',
          campusRoom: s.campus_room || '',
          roomCapacity: 35,
        };
      })
    );
  }, [sbSchedule, sbScheduleLoaded, sbCourses, sbBatches, sbStudents]);

  // Enroll Student Modal State & Handlers (Course + Pathway + Online/On-site Group)
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [enrollModalStudentId, setEnrollModalStudentId] = useState('');
  const [isBulkUploadModalOpen, setIsBulkUploadModalOpen] = useState(false);

  const handleOpenEnrollModal = (studentId = '') => {
    setEnrollModalStudentId(studentId || '');
    setIsEnrollModalOpen(true);
  };

  const handleEnrollStudentSubmit = async ({ studentId, pathwayId, courseIds, cohortId, deliveryMode }) => {
    const res = await enrollStudentCoursesSupabase({
      studentId,
      pathwayId,
      courseIds,
      cohortId,
      deliveryMode,
    });
    if (res.success) {
      // Send Course / Program Enrollment Confirmation email (non-blocking)
      const targetStd = (students || []).find((s) => s.id === studentId);
      if (targetStd?.email) {
        const matchedPathway = (pathways || []).find((p) => p.id === pathwayId || p.slug === pathwayId);
        const enrolledTitles = (courseIds || [])
          .map((cid) => (courses || []).find((c) => c.id === cid)?.title)
          .filter(Boolean);
        sendLmsEmail({
          to: targetStd.email,
          templateKey: 'email_enrollment_confirmation',
          variables: {
            student_name: targetStd.name || 'Student',
            roll_number: targetStd.rollNumber || targetStd.roll_number || '',
            program_name: matchedPathway?.name || enrolledTitles[0] || 'Ilm Essentials',
            course_title: enrolledTitles.length > 0 ? enrolledTitles.join(', ') : (matchedPathway?.name || 'Course'),
            delivery_group: deliveryMode === 'onsite' ? 'On-Site Group' : 'Online Group',
            portal_url: 'https://learn.ilmessentials.pk/my-courses',
          },
        }).catch(() => {});
      }

      await Promise.all([
        refetchSbStudents ? refetchSbStudents() : Promise.resolve(),
        refetchSbCourses ? refetchSbCourses() : Promise.resolve(),
      ]);
    }
    return res;
  };

  const handleUpdateEnrollmentMode = async (enrollmentIdOrIds, nextMode) => {
    const ids = Array.isArray(enrollmentIdOrIds) ? enrollmentIdOrIds.filter(Boolean) : [enrollmentIdOrIds].filter(Boolean);
    if (ids.length === 0) return { success: false };
    const results = await Promise.all(
      ids.map((eid) => updateEnrollmentDeliveryModeSupabase(eid, nextMode))
    );
    const anySuccess = results.some((r) => r?.success);
    if (anySuccess) {
      await Promise.all([
        refetchSbStudents ? refetchSbStudents() : Promise.resolve(),
        refetchSbCourses ? refetchSbCourses() : Promise.resolve(),
      ]);
    }
    return { success: anySuccess };
  };

  const handleRemoveStudentEnrollment = async (enrollmentIdOrIds) => {
    const ids = Array.isArray(enrollmentIdOrIds) ? enrollmentIdOrIds.filter(Boolean) : [enrollmentIdOrIds].filter(Boolean);
    if (ids.length === 0) return { success: false };
    const results = await Promise.all(
      ids.map((eid) => removeEnrollmentSupabase(eid))
    );
    const anySuccess = results.some((r) => r?.success);
    if (anySuccess) {
      await Promise.all([
        refetchSbStudents ? refetchSbStudents() : Promise.resolve(),
        refetchSbCourses ? refetchSbCourses() : Promise.resolve(),
      ]);
    }
    return { success: anySuccess };
  };

  // Student Account Modal State & Handlers (Identity-Only)
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [timezoneManuallyEdited, setTimezoneManuallyEdited] = useState(false);
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [createdCredentialsModal, setCreatedCredentialsModal] = useState(null);
  const [copiedCredentials, setCopiedCredentials] = useState(false);

  const [studentFormData, setStudentFormData] = useState({
    name: '',
    rollNumber: '',
    email: '',
    phone: '',
    gender: '',
    city: '',
    country: '',
    timezone: '',
    age: '',
    dateOfBirth: '',
    cnic: '',
    guardianName: '',
    guardianPhone: '',
    notes: '',
    password: '',
    mustChangePassword: true,
    progress: 0,
    attendance: '—',
  });

  const handleOpenAddStudent = () => {
    setEditingStudent(null);
    setTimezoneManuallyEdited(false);
    setShowStudentPassword(true);
    setStudentFormData({
      name: '',
      rollNumber: '',
      email: '',
      phone: '',
      gender: '',
      city: '',
      country: '',
      timezone: '',
      age: '',
      dateOfBirth: '',
      cnic: '',
      guardianName: '',
      guardianPhone: '',
      notes: '',
      password: '',
      mustChangePassword: true,
      progress: 0,
      attendance: '—',
    });
    setIsStudentModalOpen(true);
  };

  const handleOpenEditStudent = (student) => {
    setEditingStudent(student);
    setTimezoneManuallyEdited(Boolean(student.timezone));
    setShowStudentPassword(false);

    // Auto-calculate telemetry from real logs
    const attStats = calculateStudentAttendanceStats(student.id);
    const progStats = calculateStudentProgressStats(student.id);
    const calculatedAttendance = attStats.hasRecords ? attStats.rate : (student.attendance || '—');
    const calculatedProgress = progStats.totalLessons > 0 ? progStats.progress : (student.progress ?? 0);

    setStudentFormData({
      name: student.name || '',
      rollNumber: student.rollNumber || student.roll_number || '',
      email: student.email || '',
      phone: student.phone || '',
      gender: student.gender || '',
      city: student.city || '',
      country: student.country || '',
      timezone: student.timezone || '',
      age: student.age !== undefined && student.age !== null ? String(student.age) : '',
      dateOfBirth: student.dateOfBirth || student.date_of_birth || '',
      cnic: student.cnic || '',
      guardianName: student.guardianName || student.guardian_name || '',
      guardianPhone: student.guardianPhone || student.guardian_phone || '',
      notes: student.notes || '',
      password: '',
      mustChangePassword: student.mustChangePassword !== undefined ? Boolean(student.mustChangePassword) : false,
      progress: calculatedProgress,
      attendance: calculatedAttendance,
    });
    setIsStudentModalOpen(true);
  };

  const handleGenerateNewPassword = () => {
    setStudentFormData((prev) => ({
      ...prev,
      password: generateTemporaryPassword(),
      mustChangePassword: true,
    }));
    setShowStudentPassword(true);
  };

  const handleSaveStudentForm = async (e) => {
    e.preventDefault();
    if (!studentFormData.name.trim() || !studentFormData.email.trim()) return;

    const typedPassword = studentFormData.password.trim();
    const isPasswordResetOnEdit = Boolean(editingStudent && typedPassword.length > 0);

    const chosenPassword = editingStudent
      ? typedPassword
      : (typedPassword || generateTemporaryPassword());

    const payload = {
      ...(editingStudent ? { id: editingStudent.id } : {}),
      name: studentFormData.name.trim(),
      email: studentFormData.email.trim(),
      phone: studentFormData.phone.trim(),
      gender: studentFormData.gender || null,
      city: studentFormData.city.trim() || null,
      country: studentFormData.country.trim() || null,
      timezone:
        studentFormData.timezone.trim() ||
        resolveTimezoneFromLocation(studentFormData.city, studentFormData.country) ||
        null,
      age:
        studentFormData.age !== '' && !isNaN(Number(studentFormData.age))
          ? Math.max(1, Math.min(120, Math.round(Number(studentFormData.age))))
          : null,
      date_of_birth: studentFormData.dateOfBirth || null,
      cnic: studentFormData.cnic.trim() || null,
      guardian_name: studentFormData.guardianName.trim() || null,
      guardian_phone: studentFormData.guardianPhone.trim() || null,
      notes: studentFormData.notes?.trim() || null,
      ...(chosenPassword ? { password: chosenPassword } : {}),
      mustChangePassword: studentFormData.mustChangePassword,
      feeStatus: editingStudent ? (editingStudent.feeStatus || 'Pending') : 'Pending',
      progress: editingStudent ? (Number(studentFormData.progress) || 0) : 0,
      attendance: editingStudent ? (studentFormData.attendance || '—') : '—',
    };

    const saved = await saveStudent(payload);
    if (saved?.success === false) {
      alert(saved.error || 'Could not save student account to database. Please try again.');
      return;
    }

    await Promise.all([
      refetchSbStudents ? refetchSbStudents() : Promise.resolve(),
      refetchSbCourses ? refetchSbCourses() : Promise.resolve(),
    ]);
    setIsStudentModalOpen(false);

    // Show credential distribution card + send automated welcome / password-reset email
    if (!editingStudent || isPasswordResetOnEdit) {
      const issuedPass = saved?.temporaryPassword || chosenPassword;
      const issuedRoll = saved?.rollNumber || saved?.roll_number || '';
      setCreatedCredentialsModal({
        name: payload.name,
        rollNumber: issuedRoll,
        email: payload.email,
        password: issuedPass,
        mustChange: payload.mustChangePassword,
      });
      setCopiedCredentials(false);

      if (payload.email && issuedPass) {
        sendLmsEmail({
          to: payload.email,
          templateKey: !editingStudent ? 'email_student_welcome' : 'email_password_reset',
          variables: {
            student_name: payload.name,
            roll_number: issuedRoll || 'Assigned',
            email: payload.email,
            temporary_password: issuedPass,
            program_name: 'Ilm Essentials',
            delivery_group: 'Student Portal',
            portal_url: `${window.location.origin}/login`,
          },
        }).then((emailRes) => {
          if (emailRes?.success && !emailRes.skipped) {
            setAccessToast({
              type: 'success',
              message: `${!editingStudent ? 'Welcome' : 'Password reset'} email sent to ${payload.email}.`,
            });
            setTimeout(() => setAccessToast(null), 4000);
          }
        });
      }
    }
    setEditingStudent(null);
  };

  const handleDeleteStudent = async (studentId, studentName) => {
    const targetStd = students.find((s) => s.id === studentId);
    if (window.confirm(`Are you sure you want to remove student "${studentName}"? This will permanently delete their account and enrollments from the database.`)) {
      const res = await deleteStudentSupabase(studentId, targetStd?.email || '');
      if (!res.success) {
        alert(res.error || 'Failed to delete student from database.');
        return;
      }
      deleteStudent(studentId);
      await Promise.all([
        refetchSbStudents ? refetchSbStudents() : Promise.resolve(),
        refetchSbCourses ? refetchSbCourses() : Promise.resolve(),
      ]);
    }
  };

  // Attendance Manager Modal State & Handlers
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [attendanceModalMode, setAttendanceModalMode] = useState('lessons'); // 'lessons' | 'rollcall'
  const [attendanceLessonsTab, setAttendanceLessonsTab] = useState('lessons'); // 'lessons' | 'history'
  const [editingAttendanceSessionId, setEditingAttendanceSessionId] = useState(null);
  const [attendanceCourseId, setAttendanceCourseId] = useState('');
  const [attendanceCohortId, setAttendanceCohortId] = useState('foundations_sem1');
  const [admissionsFilterStatus, setAdmissionsFilterStatus] = useState('all');
  const [isApprovingAppId, setIsApprovingAppId] = useState(null);
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [attendanceTopic, setAttendanceTopic] = useState('');
  const [isCustomTopic, setIsCustomTopic] = useState(false);
  const [attendanceDeliveryMode, setAttendanceDeliveryMode] = useState('hybrid');
  const [attendanceActiveTab, setAttendanceActiveTab] = useState('register'); // 'register' | 'upload'
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [attendanceSheetText, setAttendanceSheetText] = useState('');
  const [attendanceParseResult, setAttendanceParseResult] = useState(null);
  const [attendanceToast, setAttendanceToast] = useState('');
  const [attendanceFilterStatus, setAttendanceFilterStatus] = useState('all');
  const [attendanceFormatFilter, setAttendanceFormatFilter] = useState('all'); // 'all' | 'onsite' | 'online'
  const [attendanceSessions, setAttendanceSessions] = useState([]);
  const [attendanceSectionTab, setAttendanceSectionTab] = useState('courses'); // 'courses' | 'sessions'
  const [attendanceSectionSearch, setAttendanceSectionSearch] = useState('');
  const [attendanceSectionCourseFilter, setAttendanceSectionCourseFilter] = useState('all');
  const [attendanceSectionPathwayFilter, setAttendanceSectionPathwayFilter] = useState('all');
  const [attendanceSectionStandingFilter, setAttendanceSectionStandingFilter] = useState('all');

  // Synchronize Attendance Sessions strictly from PostgreSQL (no ghost mock sessions)
  useEffect(() => {
    if (sbAttendanceLoaded && Array.isArray(sbAttendanceSessions)) {
      setAttendanceSessions(sbAttendanceSessions);
    }
  }, [sbAttendanceSessions, sbAttendanceLoaded]);

  // Helper to resolve live course lessons & enrolled student IDs from PostgreSQL courses state
  const getCourseLessonsFromState = (courseId) => {
    if (!courseId) return [];
    const matched = courses.find((c) => c.id === courseId);
    if (matched && Array.isArray(matched.modules) && matched.modules.length > 0) {
      return matched.modules.flatMap((m) => m.lessons || []).filter(Boolean);
    }
    try {
      const detail = getCourseDetailById(courseId);
      if (detail && Array.isArray(detail.modules)) {
        return detail.modules.flatMap((m) => m.lessons || []).filter(Boolean);
      }
    } catch (_) {}
    return [];
  };

  const getCourseEnrolledIdsFromState = (course) => {
    if (!course) return [];
    if (Array.isArray(course.enrolledStudentIds)) return course.enrolledStudentIds;
    return getCourseEnrolledStudentIds(course.id, course.category);
  };

  // Enrolled students for selected course in attendance modal (enriched with course-level Online/On-site group)
  const attendanceEnrolledStudents = useMemo(() => {
    if (!attendanceCourseId) return [];
    const course = courses.find((c) => c.id === attendanceCourseId);
    if (!course) return [];
    const enrolledIds = getCourseEnrolledIdsFromState(course);
    return students
      .filter((s) => enrolledIds.includes(s.id))
      .map((s) => {
        const courseEnr = Array.isArray(s.enrollments)
          ? s.enrollments.find((e) => e.courseId === attendanceCourseId)
          : null;
        const groupMode = courseEnr?.deliveryMode || (s.format === 'onsite' ? 'onsite' : 'online');
        return {
          ...s,
          courseDeliveryMode: groupMode,
        };
      });
  }, [attendanceCourseId, courses, students]);

  // Lessons for selected course
  const availableCourseLessons = useMemo(() => {
    return getCourseLessonsFromState(attendanceCourseId);
  }, [attendanceCourseId, courses]);

  const handleOpenAttendanceModal = (courseId = null, existingSession = null, initialMode = null, initialTopic = null) => {
    if (existingSession) {
      setEditingAttendanceSessionId(existingSession.id);
      setAttendanceCourseId(existingSession.courseId);
      setAttendanceCohortId(existingSession.cohortId || existingSession.cohort_id || 'foundations_sem1');
      setAttendanceDate(existingSession.date);
      setAttendanceTopic(existingSession.topic || '');
      setAttendanceDeliveryMode(existingSession.deliveryMode || 'hybrid');
      setAttendanceRecords(existingSession.records || {});

      const lessons = getCourseLessonsFromState(existingSession.courseId);
      const matchesExisting = lessons.some((l) => l.title === existingSession.topic);
      setIsCustomTopic(!matchesExisting);
      setAttendanceModalMode('rollcall');
    } else {
      const selectedCourseId = courseId || courses[0]?.id || '';
      setEditingAttendanceSessionId(null);
      setAttendanceCourseId(selectedCourseId);

      const course = courses.find((c) => c.id === selectedCourseId);
      const defaultBatch = Array.isArray(sbBatches) ? sbBatches.find((b) => b.pathway_id === course?.category && b.status === 'active') : null;
      setAttendanceCohortId(course?.cohort_id || defaultBatch?.id || 'foundations_sem1');

      const today = new Date().toISOString().split('T')[0];
      setAttendanceDate(today);
      setAttendanceDeliveryMode(course?.classCategory || 'online');
      setIsCustomTopic(false);

      const lessons = getCourseLessonsFromState(selectedCourseId);
      setAttendanceTopic(initialTopic || lessons[0]?.title || `Lesson 1: Introduction`);

      const enrolledIds = getCourseEnrolledIdsFromState(course);
      const initialRecs = {};
      enrolledIds.forEach((id) => {
        initialRecs[id] = 'present';
      });
      setAttendanceRecords(initialRecs);
      setAttendanceModalMode(initialMode || 'lessons');
    }

    setAttendanceLessonsTab('lessons');
    setAttendanceActiveTab('register');
    setAttendanceSheetText('');
    setAttendanceParseResult(null);
    setAttendanceFilterStatus('all');
    setAttendanceFormatFilter('all');
    setActiveTab('attendance');
    setIsAttendanceModalOpen(true);
  };

  const handleStartLessonAttendance = (lesson) => {
    setEditingAttendanceSessionId(null);
    const today = new Date().toISOString().split('T')[0];
    setAttendanceDate(today);
    setAttendanceTopic(lesson.title);
    setIsCustomTopic(false);

    const course = courses.find((c) => c.id === attendanceCourseId);
    const enrolledIds = getCourseEnrolledIdsFromState(course);
    const initialRecs = {};
    enrolledIds.forEach((id) => {
      initialRecs[id] = 'present';
    });
    setAttendanceRecords(initialRecs);

    setAttendanceActiveTab('register');
    setAttendanceSheetText('');
    setAttendanceParseResult(null);
    setAttendanceFilterStatus('all');
    setAttendanceFormatFilter('all');
    setAttendanceModalMode('rollcall');
  };

  const handleViewSessionAttendance = (session) => {
    setEditingAttendanceSessionId(session.id);
    setAttendanceCourseId(session.courseId);
    setAttendanceCohortId(session.cohortId || session.cohort_id || 'foundations_sem1');
    setAttendanceDate(session.date);
    setAttendanceTopic(session.topic || '');
    setAttendanceDeliveryMode(session.deliveryMode || 'hybrid');
    setAttendanceRecords(session.records || {});

    const lessons = getCourseLessonsFromState(session.courseId);
    const matchesExisting = lessons.some((l) => l.title === session.topic);
    setIsCustomTopic(!matchesExisting);

    setAttendanceActiveTab('register');
    setAttendanceSheetText('');
    setAttendanceParseResult(null);
    setAttendanceFilterStatus('all');
    setAttendanceFormatFilter('all');
    setAttendanceModalMode('rollcall');
  };

  const handleAttendanceCourseChange = (newCourseId) => {
    setAttendanceCourseId(newCourseId);
    setAttendanceSheetText('');
    setAttendanceParseResult(null);

    if (!editingAttendanceSessionId) {
      const course = courses.find((c) => c.id === newCourseId);
      const defaultBatch = Array.isArray(sbBatches) ? sbBatches.find((b) => b.pathway_id === course?.category && b.status === 'active') : null;
      if (defaultBatch?.id) setAttendanceCohortId(defaultBatch.id);

      const lessons = getCourseLessonsFromState(newCourseId);
      setAttendanceTopic(lessons[0]?.title || `Lesson 1`);

      const enrolledIds = getCourseEnrolledIdsFromState(course);
      const initialRecs = {};
      enrolledIds.forEach((id) => {
        initialRecs[id] = 'present';
      });
      setAttendanceRecords(initialRecs);
    }
  };

  const handleSetStudentAttendance = (studentId, status) => {
    setAttendanceRecords((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const handleMarkAllAttendance = (status, formatTarget = 'all') => {
    const updated = { ...attendanceRecords };
    attendanceEnrolledStudents.forEach((std) => {
      const format = (std.courseDeliveryMode || std.format || 'online').toLowerCase();
      if (formatTarget === 'all' || format.includes(formatTarget)) {
        updated[std.id] = status;
      }
    });
    setAttendanceRecords(updated);
  };

  const handleAttendanceFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result || '';
      setAttendanceSheetText(text);
      const res = parseAttendanceSheet(text, attendanceEnrolledStudents);
      setAttendanceParseResult(res);
      setAttendanceToast('File loaded: ' + res.matched.length + ' students matched.');
      setTimeout(() => setAttendanceToast(''), 3500);
    };
    reader.readAsText(file);
  };

  const handleParseAttendanceSheet = () => {
    if (!attendanceSheetText.trim()) return;
    const res = parseAttendanceSheet(attendanceSheetText, attendanceEnrolledStudents);
    setAttendanceParseResult(res);
  };

  const handleApplyParsedAttendance = (mode = 'safe_hybrid') => {
    if (!attendanceParseResult) return;
    const updated = { ...attendanceRecords };

    // Set present for matched students from sheet
    (attendanceParseResult.presentStudentIds || []).forEach((id) => {
      updated[id] = 'present';
    });

    if (mode === 'safe_hybrid') {
      // In Simultaneous Hybrid Classes:
      // Online attendees who didn't join the Google Meet are marked absent,
      // but Onsite students (who attend in person) are PRESERVED!
      (attendanceParseResult.absentStudentIds || []).forEach((id) => {
        const std = attendanceEnrolledStudents.find((s) => s.id === id);
        const format = (std?.format || '').toLowerCase();
        if (format.includes('online')) {
          updated[id] = 'absent';
        }
      });
      setAttendanceToast(`Online attendees synced! Onsite students were preserved.`);
    } else {
      // Full override: all students not in the sheet are marked absent
      (attendanceParseResult.absentStudentIds || []).forEach((id) => {
        updated[id] = 'absent';
      });
      setAttendanceToast(`Applied full sheet: ${attendanceParseResult.matched.length} present, ${attendanceParseResult.absentStudentIds.length} absent.`);
    }

    setAttendanceRecords(updated);
    setAttendanceActiveTab('register');
    setTimeout(() => setAttendanceToast(''), 4000);
  };

  const handleSaveAttendance = async () => {
    if (!attendanceCourseId) return;
    const course = courses.find((c) => c.id === attendanceCourseId);
    const courseTitle = course ? course.title : 'Course';

    const matchedLesson = availableCourseLessons.find((l) => l.title === attendanceTopic);

    // Strictly resolve cohort_id for multi-batch foreign key integrity
    let cohortId = attendanceCohortId || course?.cohort_id || null;
    if (!cohortId && Array.isArray(sbBatches)) {
      const matchedBatch = sbBatches.find(
        (b) => b.pathway_id === course?.category && b.status === 'active'
      );
      cohortId = matchedBatch?.id || 'foundations_sem1';
    } else if (!cohortId) {
      cohortId = 'foundations_sem1';
    }

    const sessionPayload = {
      ...(editingAttendanceSessionId ? { id: editingAttendanceSessionId } : {}),
      courseId: attendanceCourseId,
      cohortId,
      courseTitle,
      lessonId: matchedLesson?.id || null,
      date: attendanceDate,
      sessionDate: attendanceDate,
      topic: attendanceTopic.trim() || `Class Session (${attendanceDate})`,
      deliveryMode: attendanceDeliveryMode,
      records: attendanceRecords,
    };

    // Direct PostgreSQL save (strictly includes cohort_id and upserts on (session_id, student_id))
    const res = await saveAttendanceSessionSupabase(sessionPayload);
    if (!res.success) {
      alert(res.error || 'Failed to save attendance session to database.');
      return;
    }
    if (refetchSbAttendance) await refetchSbAttendance();

    setAttendanceToast('Attendance saved & session logs synced successfully!');
    setTimeout(() => {
      setAttendanceToast('');
      setAttendanceModalMode('lessons');
      setEditingAttendanceSessionId(null);
    }, 900);
  };

  const handleDeleteAttendanceSession = async (sessionId) => {
    if (window.confirm('Are you sure you want to delete this attendance session? All student rates will be recalculated.')) {
      const res = await deleteAttendanceSessionSupabase(sessionId);
      if (!res.success) {
        alert(res.error || 'Failed to delete attendance session from database.');
        return;
      }
      if (refetchSbAttendance) await refetchSbAttendance();
      setAttendanceToast('Session deleted and attendance rates updated.');
      setTimeout(() => setAttendanceToast(''), 3000);
    }
  };

  const handleResolveAttendanceReview = async (review, decision) => {
    if (!review?.id || resolvingReviewId) return;
    let adminNote = '';
    if (decision === 'rejected') {
      const note = window.prompt('Optional note for student explaining why this review was declined:', '');
      if (note === null) return; // Cancelled
      adminNote = note;
    }
    setResolvingReviewId(review.id);
    const res = await resolveAttendanceReviewSupabase({
      reviewId: review.id,
      decision,
      adminName: user?.name || 'Administrator',
      adminNote,
      sessionId: review.session_id,
      studentId: review.student_id,
      requestedStatus: review.requested_status || 'present',
    });
    setResolvingReviewId(null);
    if (!res.success) {
      alert(res.error || 'Failed to resolve review request.');
      return;
    }
    await Promise.all([
      refetchSbAttendanceReviews?.(),
      refetchSbAttendance?.(),
    ]);
    setAttendanceToast(
      decision === 'approved'
        ? `Approved review for ${review.student?.name || 'student'} — marked Present.`
        : `Declined review request for ${review.student?.name || 'student'}.`
    );
    setTimeout(() => setAttendanceToast(''), 3500);
  };

  // Faculty & Instructor Management State & Handlers
  const [instructorSearch, setInstructorSearch] = useState('');
  const [instructors, setInstructors] = useState(() => getAllInstructors());

  // Synchronize instructors strictly from Supabase PostgreSQL and dynamic course assignments
  useEffect(() => {
    if (sbInstructorsLoaded && Array.isArray(sbInstructors)) {
      setInstructors(
        sbInstructors.map((inst) => {
          const assigned = courses
            .filter((c) => c.instructor_id === inst.id || c.instructor === inst.name)
            .map((c) => c.title);
          return {
            ...inst,
            assignedCourses: assigned.length > 0 ? assigned : (inst.assignedCourses || []),
          };
        })
      );
    }
  }, [sbInstructors, sbInstructorsLoaded, courses]);

  const [isInstructorModalOpen, setIsInstructorModalOpen] = useState(false);
  const [editingInstructor, setEditingInstructor] = useState(null);
  const [facultyPortalModalInst, setFacultyPortalModalInst] = useState(null);
  const [courseActionModal, setCourseActionModal] = useState({ open: false, mode: 'duplicate', course: null });

  const handleConfirmCourseMoveOrDuplicate = async ({
    mode,
    courseId,
    newTitle,
    targetPathwayId,
    targetSemester,
    targetStatus,
  }) => {
    const res =
      mode === 'duplicate'
        ? await duplicateCourseSupabase({
            sourceCourseId: courseId,
            newTitle,
            targetPathwayId,
            targetSemester,
            targetStatus,
          })
        : await moveCoursePathwaySupabase({
            courseId,
            targetPathwayId,
            targetSemester,
          });

    if (res?.success) {
      await Promise.all([
        refetchSbCourses ? refetchSbCourses() : Promise.resolve(),
        refetchSbStudents ? refetchSbStudents() : Promise.resolve(),
        refetchSbSchedule ? refetchSbSchedule() : Promise.resolve(),
      ]);
      setAccessToast({
        type: 'success',
        message:
          mode === 'duplicate'
            ? `Duplicated "${newTitle}" (${res.clonedLessonsCount || 0} lessons, ${res.clonedQuizzesCount || 0} quizzes/exams, 0 student data).`
            : `Course moved to the selected Academic Pathway.`,
      });
      setTimeout(() => setAccessToast(null), 4500);
    }
    return res;
  };
  const [isUploadingFacultyPhoto, setIsUploadingFacultyPhoto] = useState(false);
  const [facultyPhotoError, setFacultyPhotoError] = useState('');
  const [instructorFormData, setInstructorFormData] = useState({
    name: '',
    email: '',
    phone: '',
    title: 'Instructor of Islamic Sciences',
    specialization: '',
    bio: '',
    status: 'Active',
    assignedCourses: '',
    avatar: '',
  });

  const filteredInstructors = useMemo(() => {
    return instructors.filter((inst) => {
      const term = instructorSearch.toLowerCase();
      return (
        inst.name.toLowerCase().includes(term) ||
        inst.email.toLowerCase().includes(term) ||
        inst.title.toLowerCase().includes(term) ||
        (inst.specialization && inst.specialization.toLowerCase().includes(term))
      );
    });
  }, [instructors, instructorSearch]);

  const handleOpenAddInstructor = () => {
    setEditingInstructor(null);
    setInstructorFormData({
      name: '',
      email: '',
      phone: '',
      title: 'Instructor of Classical Islamic Sciences',
      specialization: '',
      bio: '',
      status: 'Active',
      assignedCourses: '',
      avatar: '',
    });
    setIsInstructorModalOpen(true);
  };

  const handleOpenEditInstructor = (inst) => {
    setEditingInstructor(inst);
    setInstructorFormData({
      name: inst.name || '',
      email: inst.email || '',
      phone: inst.phone || '',
      title: inst.title || '',
      specialization: inst.specialization || '',
      bio: inst.bio || '',
      status: inst.status || 'Active',
      assignedCourses: Array.isArray(inst.assignedCourses) ? inst.assignedCourses.join(', ') : (inst.assignedCourses || ''),
      avatar: inst.avatar || '',
    });
    setIsInstructorModalOpen(true);
  };

  const handleUploadFacultyPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFacultyPhotoError('');

    if (!file.type.startsWith('image/')) {
      setFacultyPhotoError('Please select a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFacultyPhotoError('Image must be 5 MB or smaller.');
      return;
    }

    setIsUploadingFacultyPhoto(true);
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `faculty_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('faculty_avatars')
        .upload(path, file, { cacheControl: '3600', upsert: true });

      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage.from('faculty_avatars').getPublicUrl(path);
      if (urlData?.publicUrl) {
        setInstructorFormData((prev) => ({ ...prev, avatar: urlData.publicUrl }));
      }
    } catch (err) {
      console.error('Faculty photo upload failed:', err);
      setFacultyPhotoError(err?.message || 'Failed to upload photo.');
    } finally {
      setIsUploadingFacultyPhoto(false);
    }
  };

  const handleSaveInstructorForm = async (e) => {
    e.preventDefault();
    if (!instructorFormData.name.trim() || !instructorFormData.email.trim()) return;

    const assignedArray = instructorFormData.assignedCourses
      ? instructorFormData.assignedCourses.split(',').map((c) => c.trim()).filter(Boolean)
      : [];

    const payload = {
      ...(editingInstructor ? { id: editingInstructor.id } : {}),
      name: instructorFormData.name.trim(),
      email: instructorFormData.email.trim(),
      phone: instructorFormData.phone.trim(),
      title: instructorFormData.title.trim(),
      specialization: instructorFormData.specialization.trim(),
      bio: instructorFormData.bio.trim(),
      status: instructorFormData.status,
      assignedCourses: assignedArray,
      avatar: instructorFormData.avatar.trim() || undefined,
    };

    // Sync to Supabase PostgreSQL first
    const res = await saveInstructorSupabase(payload);
    if (!res.success) {
      alert(res.error || 'Failed to save faculty member to database.');
      return;
    }
    saveInstructor(res.data || payload);
    if (refetchSbInstructors) await refetchSbInstructors();
    setIsInstructorModalOpen(false);
    setEditingInstructor(null);
  };

  const handleDeleteInstructor = async (instId, instName) => {
    if (window.confirm(`Are you sure you want to remove faculty scholar "${instName}"?`)) {
      const res = await deleteInstructorSupabase(instId);
      if (!res.success) {
        alert(res.error || 'Failed to delete faculty member from database.');
        return;
      }
      deleteInstructor(instId);
      if (refetchSbInstructors) await refetchSbInstructors();
    }
  };

  const handleToggleInstructorStatus = async (instId, currentStatus) => {
    const newStatus = currentStatus === 'Active' ? 'On Leave' : 'Active';
    const found = instructors.find((i) => i.id === instId);
    if (found) {
      const res = await saveInstructorSupabase({ ...found, status: newStatus });
      if (!res.success) {
        alert(res.error || 'Failed to update faculty status in database.');
        return;
      }
      saveInstructor({ ...found, status: newStatus });
      if (refetchSbInstructors) await refetchSbInstructors();
    }
  };

  // ========================================================
  // Accounts, Fee Installments & Video Restriction State
  // ========================================================
  const [feeInstallments, setFeeInstallments] = useState(() => getFeeInstallments());
  const [activeFeeView, setActiveFeeView] = useState('installments'); // 'installments' | 'invoices'
  const [installmentQueueTab, setInstallmentQueueTab] = useState('review'); // 'review' | 'overdue' | 'approved' | 'rejected' | 'all'
  const [installmentSearch, setInstallmentSearch] = useState('');
  const [inspectingInst, setInspectingInst] = useState(null);
  const [inspectingReceiptUrl, setInspectingReceiptUrl] = useState(null);

  // Generate on-the-fly signed URL when inspecting private receipt proof
  useEffect(() => {
    let isMounted = true;
    const raw = inspectingInst?.receiptImageUrl || inspectingInst?.receiptUrl;
    if (!raw) {
      setInspectingReceiptUrl(null);
      return;
    }
    resolveReceiptUrl(raw).then((url) => {
      if (isMounted) setInspectingReceiptUrl(url);
    });
    return () => { isMounted = false; };
  }, [inspectingInst]);

  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [isRejectingMode, setIsRejectingMode] = useState(false);
  const [showCreateInstallmentModal, setShowCreateInstallmentModal] = useState(false);
  const [showBulkRestrictModal, setShowBulkRestrictModal] = useState(false);
  const [showBulkRestoreModal, setShowBulkRestoreModal] = useState(false);
  // Installment Plan Builder Form State
  const [createPlanMode, setCreatePlanMode] = useState('plan'); // 'plan' | 'single'
  const [targetStudentMode, setTargetStudentMode] = useState('all'); // 'all' | 'program' | 'specific'
  const [selectedProgramFilter, setSelectedProgramFilter] = useState('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [studentSearchInModal, setStudentSearchInModal] = useState('');

  // Plan Generator Config
  const [planTotalFee, setPlanTotalFee] = useState(45000);
  const [planInstallmentCount, setPlanInstallmentCount] = useState(3);
  const [planIntervalDays, setPlanIntervalDays] = useState(30);

  // Dynamic Milestones List (2, 3, 4, etc.)
  const [milestones, setMilestones] = useState(() => {
    const today = Date.now();
    return [
      { id: 'm1', title: 'Installment 1 — Registration & Tuition', amount: 15000, dueDate: new Date(today + 14 * 86400000).toISOString().split('T')[0] },
      { id: 'm2', title: 'Installment 2 — Midterm Dues', amount: 15000, dueDate: new Date(today + 44 * 86400000).toISOString().split('T')[0] },
      { id: 'm3', title: 'Installment 3 — Final Dues', amount: 15000, dueDate: new Date(today + 74 * 86400000).toISOString().split('T')[0] },
    ];
  });

  // Single Installment State
  const [singleTitle, setSingleTitle] = useState('Installment 1');
  const [singleAmount, setSingleAmount] = useState(15000);
  const [singleDueDate, setSingleDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);

  const [accountsToast, setAccountsToast] = useState(null);
  const [accountProgramFilter, setAccountProgramFilter] = useState('all');

  // Today string YYYY-MM-DD
  const todayDateStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Authoritative Set of unique students with overdue unpaid milestones
  const overdueStudentIds = useMemo(() => {
    let source = feeInstallments;
    if (accountProgramFilter !== 'all') {
      source = feeInstallments.filter((i) => (i.program || '').toLowerCase().includes(accountProgramFilter.toLowerCase()));
    }
    return new Set(
      source
        .filter((inst) => inst.status !== 'APPROVED' && inst.status !== 'UNDER_REVIEW' && inst.dueDate && inst.dueDate < todayDateStr)
        .map((inst) => inst.studentId)
    );
  }, [feeInstallments, accountProgramFilter, todayDateStr]);

  // Accounts Global Ledger Summary (Reconciled from Fee Installments Single Source of Truth)
  const accountsSummary = useMemo(() => {
    let source = feeInstallments;
    if (accountProgramFilter !== 'all') {
      source = feeInstallments.filter((i) => (i.program || '').toLowerCase().includes(accountProgramFilter.toLowerCase()));
    }
    const totalReceived = source
      .filter((inst) => inst.status === 'APPROVED')
      .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    const totalReceivable = source
      .filter((inst) => ['UNPAID', 'PENDING', 'UNDER_REVIEW', 'REJECTED'].includes(inst.status))
      .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    const pendingReviewCount = source.filter((inst) => inst.status === 'UNDER_REVIEW').length;
    return {
      totalReceived,
      totalReceivable,
      totalBilled: totalReceived + totalReceivable,
      overdueCount: overdueStudentIds.size,
      pendingReviewCount,
      pendingCount: pendingReviewCount,
    };
  }, [feeInstallments, accountProgramFilter, overdueStudentIds]);

  // Filtered Installments
  const filteredInstallments = useMemo(() => {
    const q = (installmentSearch || '').toLowerCase().trim();
    return feeInstallments.filter((inst) => {
      if (!inst) return false;

      if (accountProgramFilter !== 'all') {
        const prog = (inst.program || '').toLowerCase();
        if (!prog.includes(accountProgramFilter.toLowerCase())) return false;
      }

      const matchSearch =
        !q ||
        (inst.studentName || '').toLowerCase().includes(q) ||
        (inst.studentEmail || '').toLowerCase().includes(q) ||
        (inst.title || '').toLowerCase().includes(q) ||
        (inst.challanNo || '').toLowerCase().includes(q) ||
        String(inst.amount).includes(q);

      if (!matchSearch) return false;

      if (installmentQueueTab === 'review') return inst.status === 'UNDER_REVIEW';
      if (installmentQueueTab === 'overdue') return inst.status !== 'APPROVED' && inst.status !== 'UNDER_REVIEW' && inst.dueDate < todayDateStr;
      if (installmentQueueTab === 'restricted') {
        const student = students.find((s) => s.id === inst.studentId || (inst.studentId === 'usr_001' && s.id === 'std_001'));
        return Boolean(student?.isVideoRestricted) || (inst.status !== 'APPROVED' && inst.status !== 'UNDER_REVIEW' && inst.dueDate < todayDateStr);
      }
      if (installmentQueueTab === 'approved') return inst.status === 'APPROVED';
      if (installmentQueueTab === 'rejected') return inst.status === 'REJECTED';
      return true; // 'all'
    });
  }, [feeInstallments, installmentQueueTab, installmentSearch, accountProgramFilter, students, todayDateStr]);

  // List of all currently restricted students
  const restrictedStudentsList = useMemo(() => {
    return students.filter((s) => Boolean(s.isVideoRestricted));
  }, [students]);

  // Count of students eligible for overdue bulk restriction (uses authoritative overdueStudentIds)
  const overdueEligibleStudents = useMemo(() => {
    return students.filter((s) => overdueStudentIds.has(s.id) && !s.isVideoRestricted);
  }, [students, overdueStudentIds]);

  // Approve Installment Action (with Auto-Unlock Check and Supabase Trigger A sync)
  const handleApproveInstallmentAction = async (inst) => {
    if (!inst) return;
    const adminId = user?.id || 'adm_001';
    const adminName = user?.name || 'Administrator';

    // 1. Direct Supabase mutation if live (Trigger A automatically recalculates parent invoice status & balance)
    if (isSupabaseConfigured && inst.id) {
      try {
        await approveInstallmentSupabase(inst.id, adminName);
        if (refetchSbInvoices) await refetchSbInvoices();
      } catch (sbErr) {
        console.warn('Supabase installment approval note:', sbErr);
      }
    }

    // 2. Synchronize local state
    const result = approveInstallment(inst.id, adminId, adminName);
    if (!result) return;

    // Refresh state
    setFeeInstallments(getFeeInstallments());
    setStudents(getAllStudents());
    setInspectingInst(null);
    setIsRejectingMode(false);
    setRejectionReasonInput('');

    if (result.unlockedVideo) {
      setAccountsToast({
        type: 'success',
        title: 'Payment Approved & Access Restored!',
        message: `PKR ${inst.amount.toLocaleString()} approved by ${adminName}. All overdue installments are cleared — student course video access automatically restored.`,
      });
    } else {
      setAccountsToast({
        type: 'success',
        title: 'Payment Approved',
        message: `Installment "${inst.title}" (PKR ${inst.amount.toLocaleString()}) approved and stamped by ${adminName}.`,
      });
    }
    setTimeout(() => setAccountsToast(null), 5000);
  };

  // Reject Installment Action
  const handleRejectInstallmentAction = async (inst) => {
    if (!inst) return;
    if (!rejectionReasonInput.trim()) {
      alert('Please provide a specific rejection reason for the student.');
      return;
    }
    const adminId = user?.id || 'adm_001';
    const adminName = user?.name || 'Administrator';

    // 1. Direct Supabase mutation if live
    if (isSupabaseConfigured && inst.id) {
      try {
        await rejectInstallmentSupabase(inst.id, rejectionReasonInput.trim(), adminName);
        if (refetchSbInvoices) await refetchSbInvoices();
      } catch (sbErr) {
        console.warn('Supabase installment rejection note:', sbErr);
      }
    }

    // 2. Synchronize local state
    const rejected = rejectInstallment(inst.id, rejectionReasonInput.trim(), adminId, adminName);
    if (!rejected) return;

    // Refresh state
    setFeeInstallments(getFeeInstallments());
    setStudents(getAllStudents());
    setInspectingInst(null);
    setIsRejectingMode(false);
    setRejectionReasonInput('');

    setAccountsToast({
      type: 'error',
      title: 'Payment Proof Rejected',
      message: `Installment "${inst.title}" marked as REJECTED. In-app notification sent to ${inst.studentName}.`,
    });
    setTimeout(() => setAccountsToast(null), 5000);
  };

  // Manual Toggle Individual Student Video Restriction (Synced to PostgreSQL)
  const handleToggleStudentVideo = async (studentId, studentName, currentlyRestricted) => {
    const adminName = user?.name || 'Administrator';
    const newStatus = !currentlyRestricted;
    setStudentVideoRestriction(studentId, newStatus, adminName);

    const res = await setStudentVideoRestrictionSupabase(studentId, newStatus);
    if (!res.success) {
      console.warn('Video restriction DB update warning:', res.error);
    }
    if (refetchSbStudents) await refetchSbStudents();

    setAccountsToast({
      type: newStatus ? 'warning' : 'success',
      title: newStatus ? 'Course Video Access Restricted' : 'Course Video Access Restored',
      message: newStatus
        ? `${studentName}'s course video player has been manually locked by ${adminName}.`
        : `${studentName}'s course video player access has been unlocked.`,
    });
    setTimeout(() => setAccountsToast(null), 4000);
  };

  // Bulk Restrict Overdue Students Action (Synced to PostgreSQL)
  const handleConfirmBulkRestrict = async () => {
    const adminName = user?.name || 'Administrator';
    const targetIds = overdueEligibleStudents.map((s) => s.id);
    restrictAllOverdueStudents(adminName);
    await bulkSetStudentVideoRestrictionSupabase(targetIds, true);
    if (refetchSbStudents) await refetchSbStudents();
    setShowBulkRestrictModal(false);

    setAccountsToast({
      type: 'warning',
      title: 'Bulk Video Restriction Applied',
      message: `Restricted course video access for ${targetIds.length} overdue student account(s).`,
    });
    setTimeout(() => setAccountsToast(null), 5000);
  };

  // Bulk Restore All Restricted Students Action (Synced to PostgreSQL)
  const handleConfirmBulkRestore = async () => {
    const adminName = user?.name || 'Administrator';
    const targetIds = restrictedStudentsList.map((s) => s.id);
    restoreAllRestrictedStudents(adminName);
    await bulkSetStudentVideoRestrictionSupabase(targetIds, false);
    if (refetchSbStudents) await refetchSbStudents();
    setShowBulkRestoreModal(false);

    setAccountsToast({
      type: 'success',
      title: 'Course Video Access Restored',
      message: `Restored course video access for ${targetIds.length} student account(s).`,
    });
    setTimeout(() => setAccountsToast(null), 5000);
  };

  // Target students calculation for installment plan assignment
  const targetStudentList = useMemo(() => {
    if (targetStudentMode === 'all') return students;
    if (targetStudentMode === 'program') {
      if (selectedProgramFilter === 'all') return students;
      return students.filter((s) => (s.program || '').toLowerCase().includes(selectedProgramFilter.toLowerCase()));
    }
    return students.filter((s) => selectedStudentIds.includes(s.id));
  }, [students, targetStudentMode, selectedProgramFilter, selectedStudentIds]);

  // Auto-split plan into equal installments with spaced due dates
  const handleAutoSplitPlan = (count, total = planTotalFee, intervalDays = planIntervalDays) => {
    const num = Math.max(1, Number(count) || 1);
    const tot = Math.max(0, Number(total) || 0);
    const baseAmt = Math.floor(tot / num);
    const remainder = tot - baseAmt * num;
    const now = Date.now();

    const standardTitles3 = [
      'Installment 1 — Registration & Tuition',
      'Installment 2 — Midterm Dues',
      'Installment 3 — Final Dues',
    ];
    const standardTitles2 = [
      'Installment 1 — Term 1 Tuition',
      'Installment 2 — Term 2 Tuition',
    ];
    const standardTitles4 = [
      'Installment 1 — Q1 Dues',
      'Installment 2 — Q2 Dues',
      'Installment 3 — Q3 Dues',
      'Installment 4 — Q4 Dues',
    ];

    const generated = Array.from({ length: num }, (_, idx) => {
      const partAmt = idx === num - 1 ? baseAmt + remainder : baseAmt;
      const daysOffset = 14 + idx * intervalDays;
      const dueDate = new Date(now + daysOffset * 86400000).toISOString().split('T')[0];
      let t = `Installment ${idx + 1}`;
      if (num === 3 && standardTitles3[idx]) t = standardTitles3[idx];
      else if (num === 2 && standardTitles2[idx]) t = standardTitles2[idx];
      else if (num === 4 && standardTitles4[idx]) t = standardTitles4[idx];

      return {
        id: `m_${Date.now()}_${idx}`,
        title: t,
        amount: partAmt,
        dueDate,
      };
    });

    setPlanInstallmentCount(num);
    setPlanTotalFee(tot);
    setMilestones(generated);
  };

  const handleAddMilestoneRow = () => {
    const nextIdx = milestones.length + 1;
    const lastDueDate = milestones.length > 0 ? new Date(milestones[milestones.length - 1].dueDate) : new Date();
    const nextDueDate = new Date(lastDueDate.getTime() + (planIntervalDays || 30) * 86400000).toISOString().split('T')[0];
    setMilestones((prev) => [
      ...prev,
      {
        id: `m_${Date.now()}_${nextIdx}`,
        title: `Installment ${nextIdx}`,
        amount: Math.round(planTotalFee / Math.max(1, prev.length + 1)) || 10000,
        dueDate: nextDueDate,
      },
    ]);
  };

  const handleRemoveMilestoneRow = (idxToRemove) => {
    if (milestones.length <= 1) {
      alert('You must maintain at least one installment milestone.');
      return;
    }
    setMilestones((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleUpdateMilestone = (idx, field, value) => {
    setMilestones((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  // Create Installments & Multi-Installment Plans Submit
  const handleCreateInstallmentsSubmit = (e) => {
    e.preventDefault();

    if (targetStudentList.length === 0) {
      alert('Please select at least one student.');
      return;
    }

    let payloadMilestones = [];
    if (createPlanMode === 'plan') {
      if (milestones.length === 0) {
        alert('Please add at least one installment milestone.');
        return;
      }
      for (let i = 0; i < milestones.length; i++) {
        const m = milestones[i];
        if (!m.title.trim() || !Number(m.amount) || !m.dueDate) {
          alert(`Please fill in all fields for Installment #${i + 1} (title, amount, and due date).`);
          return;
        }
      }
      payloadMilestones = milestones.map((m) => ({
        title: m.title.trim(),
        amount: Number(m.amount),
        dueDate: m.dueDate,
      }));
    } else {
      if (!singleTitle.trim() || !Number(singleAmount) || !singleDueDate) {
        alert('Please fill in title, amount, and due date.');
        return;
      }
      payloadMilestones = [{
        title: singleTitle.trim(),
        amount: Number(singleAmount),
        dueDate: singleDueDate,
      }];
    }

    const targetIds = targetStudentList.map((s) => s.id);
    const result = createInstallments({
      studentIds: targetIds,
      milestones: payloadMilestones,
    });

    setFeeInstallments(getFeeInstallments());
    setShowCreateInstallmentModal(false);

    setAccountsToast({
      type: 'success',
      title: 'Installment Plan Created & Assigned!',
      message: `Successfully created ${result.newInstallments.length} installment records (${payloadMilestones.length} milestone(s) each) across ${targetIds.length} student(s).`,
    });
    setTimeout(() => setAccountsToast(null), 5000);
  };

    // Student Fee Management State & Handlers
  const [feeRecords, setFeeRecords] = useState(() => getFeeRecords());
  const [feeSearch, setFeeSearch] = useState('');
  const [feeStatusFilter, setFeeStatusFilter] = useState('all');
  const [selectedInvoiceRecord, setSelectedInvoiceRecord] = useState(null);

  // Synchronize Supabase Invoices & Fee Installments into ledger state
  useEffect(() => {
    if (Array.isArray(sbInvoices) && sbInvoices.length > 0) {
      setFeeRecords((prev) => {
        const sbIds = new Set(sbInvoices.map((i) => i.id));
        const sbInvNos = new Set(sbInvoices.map((i) => i.invoiceNo));
        const localOnly = prev.filter((p) => !sbIds.has(p.id) && !sbInvNos.has(p.invoiceNo));
        return [...sbInvoices, ...localOnly];
      });
      const allInsts = sbInvoices.flatMap((inv) => inv.installments || []);
      if (allInsts.length > 0) {
        setFeeInstallments((prev) => {
          const sbInstIds = new Set(allInsts.map((i) => i.id));
          const localOnlyInsts = prev.filter((i) => !sbInstIds.has(i.id));
          return [...allInsts, ...localOnlyInsts];
        });
      }
    }
  }, [sbInvoices]);

  // View Mode: 'flat' (All Invoices) vs 'grouped' (Grouped by Student)
  const [tableViewMode, setTableViewMode] = useState('flat');
  const [expandedStudentKeys, setExpandedStudentKeys] = useState(() => new Set(['std_001', 'std_004']));

  const toggleExpandStudent = (key) => {
    setExpandedStudentKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Unified Slide-Over Billing Drawer State & Handlers
  const [isBillingDrawerOpen, setIsBillingDrawerOpen] = useState(false);
  const [selectedDrawerFeeId, setSelectedDrawerFeeId] = useState(null);

  const filteredFees = useMemo(() => {
    const q = (feeSearch || '').toLowerCase().trim();
    return feeRecords.filter((f) => {
      if (!f) return false;

      if (accountProgramFilter !== 'all') {
        const prog = (f.program || '').toLowerCase();
        if (!prog.includes(accountProgramFilter.toLowerCase())) return false;
      }

      const matchSearch =
        !q ||
        (f.studentName || '').toLowerCase().includes(q) ||
        (f.studentEmail || '').toLowerCase().includes(q) ||
        (f.invoiceNo || '').toLowerCase().includes(q) ||
        (f.program || '').toLowerCase().includes(q);

      const matchFilter =
        feeStatusFilter === 'all' ||
        (f.status || '').toLowerCase() === (feeStatusFilter || '').toLowerCase();
      return matchSearch && matchFilter;
    });
  }, [feeRecords, feeSearch, feeStatusFilter, accountProgramFilter]);

  // Grouped Students calculation for Grouped by Student view mode
  const groupedStudents = useMemo(() => {
    const groups = new Map();

    for (const fee of filteredFees) {
      if (!fee) continue;
      const key = fee.studentId || (fee.studentEmail ? fee.studentEmail.toLowerCase() : fee.id || 'std_unknown');
      if (!groups.has(key)) {
        groups.set(key, {
          studentKey: key,
          studentId: fee.studentId || key,
          studentName: fee.studentName || 'Student',
          studentEmail: fee.studentEmail || '',
          invoices: [],
          totalBilled: 0,
          totalPaid: 0,
          totalBalance: 0,
          programs: new Set(),
          hasOverdue: false,
          hasPartial: false,
          hasPending: false,
        });
      }
      const group = groups.get(key);
      group.invoices.push(fee);
      group.totalBilled += Number(fee.totalAmount) || 0;
      group.totalPaid += Number(fee.paidAmount) || 0;
      group.totalBalance += Number(fee.balance) || 0;
      if (fee.program) group.programs.add(fee.program);
      if (fee.status === 'Overdue') group.hasOverdue = true;
      if (fee.status === 'Partial') group.hasPartial = true;
      if (fee.status === 'Pending') group.hasPending = true;
    }

    return Array.from(groups.values()).map((g) => {
      let aggStatus = 'Paid';
      if (g.totalBalance === 0) aggStatus = 'Paid';
      else if (g.hasOverdue) aggStatus = 'Overdue';
      else if (g.totalPaid > 0) aggStatus = 'Partial';
      else aggStatus = 'Pending';

      // Earliest due date across unpaid invoices
      const unpaidInvoices = g.invoices.filter((i) => (Number(i.balance) || 0) > 0);
      const earliestDue =
        unpaidInvoices.length > 0
          ? unpaidInvoices.reduce((earliest, i) => (!earliest || (i.dueDate && i.dueDate < earliest) ? i.dueDate : earliest), '')
          : 'All Cleared';

      return {
        ...g,
        status: aggStatus,
        programList: Array.from(g.programs),
        percentPaid: g.totalBilled > 0 ? Math.min(100, Math.round((g.totalPaid / g.totalBilled) * 100)) : 100,
        earliestDue: earliestDue || 'All Cleared',
      };
    });
  }, [filteredFees]);

  const selectedDrawerFee = useMemo(() => {
    return feeRecords.find((f) => f.id === selectedDrawerFeeId) || null;
  }, [feeRecords, selectedDrawerFeeId]);

  const currentDrawerIndex = useMemo(() => {
    if (!selectedDrawerFeeId) return -1;
    return filteredFees.findIndex((f) => f.id === selectedDrawerFeeId);
  }, [filteredFees, selectedDrawerFeeId]);

  const hasPrevDrawerStudent = currentDrawerIndex > 0;
  const hasNextDrawerStudent = currentDrawerIndex >= 0 && currentDrawerIndex < filteredFees.length - 1;

  const handleOpenBillingDrawer = (feeRec) => {
    setSelectedDrawerFeeId(feeRec.id);
    setActiveTab('fees');
    setIsBillingDrawerOpen(true);
  };

  const handleCloseBillingDrawer = () => {
    setIsBillingDrawerOpen(false);
    setSelectedDrawerFeeId(null);
  };

  const handlePrevDrawerStudent = () => {
    if (hasPrevDrawerStudent) {
      setSelectedDrawerFeeId(filteredFees[currentDrawerIndex - 1].id);
    }
  };

  const handleNextDrawerStudent = () => {
    if (hasNextDrawerStudent) {
      setSelectedDrawerFeeId(filteredFees[currentDrawerIndex + 1].id);
    }
  };

  const handleDrawerSaveDiscount = async (feeId, discountData) => {
    // 1. Direct Supabase invoice concession update
    if (isSupabaseConfigured) {
      try {
        const baseFee = Number(selectedDrawerFee?.baseFee) || 30000;
        await applyDiscountSupabase({
          invoiceId: feeId,
          discountType: discountData.discountType,
          discountValue: discountData.discountValue,
          discountReason: discountData.discountReason,
          approvedBy: discountData.approvedBy || user?.name || 'Faculty Administration',
          baseFee,
        });
        if (refetchSbInvoices) await refetchSbInvoices();
      } catch (sbErr) {
        console.warn('Supabase discount application note:', sbErr);
      }
    }

    applyFeeDiscount(feeId, discountData);
    setFeeRecords(getFeeRecords());
    setStudents(getAllStudents());
  };

  const handleDrawerSaveInstallments = (feeId, planData) => {
    configureInstallmentPlan(feeId, planData);
    setFeeRecords(getFeeRecords());
  };

  const handleDrawerRecordPayment = async (feeId, paymentData) => {
    // 1. Direct Supabase payment approval (Trigger A recalculates invoice automatically)
    if (isSupabaseConfigured) {
      try {
        const adminName = user?.name || 'Administrator';
        if (paymentData.installmentId) {
          await supabase
            .from('fee_installments')
            .update({
              status: 'APPROVED',
              approved_by: adminName,
              approved_at: new Date().toISOString(),
            })
            .eq('id', paymentData.installmentId);
        }
        if (refetchSbInvoices) await refetchSbInvoices();
      } catch (sbErr) {
        console.warn('Supabase payment recording note:', sbErr);
      }
    }

    recordFeePayment(feeId, paymentData);
    setFeeRecords(getFeeRecords());
    setStudents(getAllStudents());
  };

  const handleDrawerRecordMultiPayment = async (paymentsArray) => {
    recordMultiFeePayment(paymentsArray);
    if (isSupabaseConfigured) {
      for (const p of paymentsArray) {
        try {
          if (p.installmentId) {
            await approveInstallmentSupabase(p.installmentId, user?.name || 'Administrator');
          }
        } catch (sbErr) {
          console.warn('Supabase multi-payment sync note:', sbErr);
        }
      }
      if (refetchSbInvoices) await refetchSbInvoices();
    }
    setFeeRecords(getFeeRecords());
    setStudents(getAllStudents());
  };

  const handleDrawerVoidPayment = async (feeId, paymentEntryId) => {
    const res = voidFeePayment(feeId, paymentEntryId);
    if (isSupabaseConfigured) {
      try {
        const matchingInst = (res?.installments || []).find((i) => i.id === paymentEntryId || i.status === 'UNPAID');
        if (matchingInst?.id) {
          await voidInstallmentSupabase(matchingInst.id, 'Voided via Admin Billing Drawer');
        }
        if (refetchSbInvoices) await refetchSbInvoices();
      } catch (sbErr) {
        console.warn('Supabase void payment sync note:', sbErr);
      }
    }
    setFeeRecords(getFeeRecords());
    setStudents(getAllStudents());
  };

  const feeSummary = useMemo(() => {
    const source = accountProgramFilter === 'all'
      ? feeRecords
      : feeRecords.filter((f) => (f.program || '').toLowerCase().includes(accountProgramFilter.toLowerCase()));
    const totalBilled = source.reduce((sum, f) => sum + (Number(f.totalAmount) || 0), 0);
    const totalCollected = source.reduce((sum, f) => sum + (Number(f.paidAmount) || 0), 0);
    const totalOutstanding = source.reduce((sum, f) => sum + (Number(f.balance) || 0), 0);
    const overdueCount = overdueStudentIds.size;
    const pendingCount = source.filter((f) => f.status === 'Pending' || f.status === 'Partial').length;
    return { totalBilled, totalCollected, totalOutstanding, overdueCount, pendingCount };
  }, [feeRecords, accountProgramFilter, overdueStudentIds]);

  const handleQuickFeeStatusChange = (feeId, newStatus) => {
    const updated = updateFeeStatus(feeId, newStatus);
    setFeeRecords(updated);
    setStudents(getAllStudents());
  };

  // Pathways State & Handlers
  const [pathways, setPathways] = useState(() => getAllPathways());

  // Synchronize pathways strictly from Supabase PostgreSQL (do NOT re-inject deleted default tracks)
  useEffect(() => {
    if (sbPathwaysLoaded && Array.isArray(sbPathways)) {
      setPathways(sbPathways);
    }
  }, [sbPathways, sbPathwaysLoaded]);

  const [pathwaySearch, setPathwaySearch] = useState('');
  const [isPathwayModalOpen, setIsPathwayModalOpen] = useState(false);
  const [editingPathway, setEditingPathway] = useState(null);

  // Academic Year Segregation State & Helper (capped at currentYear + 1; no free-form prompt)
  const currentCalendarYear = new Date().getFullYear();
  const nextAllowedYear = currentCalendarYear + 1;
  const [activePathwayYear, setActivePathwayYear] = useState(() => currentCalendarYear);

  const [plannedNextYear, setPlannedNextYear] = useState(() => {
    try {
      const stored = localStorage.getItem('ilm_planned_next_year');
      const parsed = stored ? parseInt(stored, 10) : null;
      return parsed === nextAllowedYear ? parsed : null;
    } catch {
      return null;
    }
  });

  const pathwayCalendarYears = useMemo(() => {
    const yearsSet = new Set([currentCalendarYear]);
    if (plannedNextYear === nextAllowedYear) {
      yearsSet.add(nextAllowedYear);
    }
    (pathways || []).forEach((p) => {
      const y = Number(p.academicYear || p.academic_year);
      if (y && y >= 2020 && y <= nextAllowedYear) yearsSet.add(y);
    });
    (courses || []).forEach((c) => {
      const y = Number(c.academic_year || c.year || (c.startDate ? new Date(c.startDate).getFullYear() : 0));
      if (y && y >= 2020 && y <= nextAllowedYear) yearsSet.add(y);
    });
    return Array.from(yearsSet).sort((a, b) => a - b);
  }, [currentCalendarYear, nextAllowedYear, plannedNextYear, pathways, courses]);

  const canAddNextYear = !pathwayCalendarYears.includes(nextAllowedYear);

  const isRemovableFutureYear = (yr) => {
    if (yr !== nextAllowedYear) return false;
    const hasPathways = (pathways || []).some(
      (p) => Number(p.academicYear || p.academic_year || 2026) === yr
    );
    const hasCourses = (courses || []).some((c) => matchesCourseYear(c, yr));
    return !hasPathways && !hasCourses;
  };

  const handleAddNextAcademicYear = (targetTab = 'pathways') => {
    if (!canAddNextYear) return;
    setPlannedNextYear(nextAllowedYear);
    try {
      localStorage.setItem('ilm_planned_next_year', String(nextAllowedYear));
    } catch {}
    if (targetTab === 'courses') {
      setCourseYearFilter(nextAllowedYear);
      setCourseCategoryFilter('all');
    } else {
      setActivePathwayYear(nextAllowedYear);
    }
  };

  const handleRemoveEmptyFutureYear = (yr) => {
    if (!isRemovableFutureYear(yr)) return;
    setPlannedNextYear(null);
    try {
      localStorage.removeItem('ilm_planned_next_year');
    } catch {}
    if (activePathwayYear === yr) setActivePathwayYear(currentCalendarYear);
    if (String(courseYearFilter) === String(yr)) {
      setCourseYearFilter(currentCalendarYear);
      setCourseCategoryFilter('all');
    }
  };

  const matchesCourseYear = (crs, targetYear) => {
    if (!targetYear || targetYear === 'all') return true;
    const y = crs?.academic_year || crs?.year;
    if (y) return Number(y) === Number(targetYear);
    if (crs?.startDate) {
      const dateYear = new Date(crs.startDate).getFullYear();
      if (!isNaN(dateYear)) return dateYear === Number(targetYear);
    }
    // Default base seed courses to 2026 so they are present in the primary session
    return Number(targetYear) === 2026;
  };

  // Shared Filter Helpers & Dropdown Options for Students & Attendance
  const courseMatchesPathway = (course, pathwayId) => {
    if (!pathwayId || pathwayId === 'all') return true;
    const activePathway = pathways.find((p) => p.id === pathwayId || p.slug === pathwayId);
    const cat = (course.category || '').toLowerCase();
    const prog = (course.program || '').toLowerCase();
    const sub = (course.subtitle || '').toLowerCase();
    const pathId = (course.pathwayId || course.pathway_id || '').toLowerCase();
    const targetId = pathwayId.toLowerCase();
    const targetSlug = (activePathway?.slug || pathwayId).toLowerCase();
    const targetName = (activePathway?.name || '').toLowerCase();

    return (
      cat === targetId ||
      cat === targetSlug ||
      pathId === targetId ||
      pathId === targetSlug ||
      (targetName && prog.includes(targetName)) ||
      (targetSlug && sub.includes(targetSlug)) ||
      (targetName && sub.includes(targetName))
    );
  };

  const sharedAcademicYearOptions = useMemo(() => [
    { value: 'all', label: 'All Years' },
    ...pathwayCalendarYears.map((yr) => ({ value: yr, label: String(yr) })),
  ], [pathwayCalendarYears]);

  const sharedPathwayOptions = useMemo(() => [
    { value: 'all', label: 'All Programs' },
    ...pathways.map((p) => ({ value: p.id, label: p.name })),
  ], [pathways]);

  const studentFilterCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchYear = studentYearFilter === 'all' || matchesCourseYear(c, studentYearFilter);
      const matchPathway = courseMatchesPathway(c, studentPathwayFilter);
      return matchYear && matchPathway;
    });
  }, [courses, studentYearFilter, studentPathwayFilter, pathways]);

  const studentCourseOptions = useMemo(() => [
    { value: 'all', label: 'All Courses' },
    ...studentFilterCourses.map((c) => ({
      value: c.id,
      label: c.title,
      sublabel: c.semester || (c.category === 'foundations' ? 'Foundations' : 'Intensive'),
    })),
  ], [studentFilterCourses]);

  const attendanceFilterCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchYear = attendanceYearFilter === 'all' || matchesCourseYear(c, attendanceYearFilter);
      const matchPathway = courseMatchesPathway(c, attendancePathwayFilter);
      return matchYear && matchPathway;
    });
  }, [courses, attendanceYearFilter, attendancePathwayFilter, pathways]);

  const attendanceCourseOptions = useMemo(() => [
    { value: 'all', label: 'All Courses' },
    ...attendanceFilterCourses.map((c) => ({
      value: c.id,
      label: c.title,
      sublabel: c.semester || (c.category === 'foundations' ? 'Foundations' : 'Intensive'),
    })),
  ], [attendanceFilterCourses]);

  useEffect(() => {
    if (studentCourseFilter !== 'all' && !studentFilterCourses.some((c) => c.id === studentCourseFilter)) {
      setStudentCourseFilter('all');
    }
  }, [studentFilterCourses, studentCourseFilter]);

  useEffect(() => {
    if (attendanceCourseFilter !== 'all' && !attendanceFilterCourses.some((c) => c.id === attendanceCourseFilter)) {
      setAttendanceCourseFilter('all');
    }
  }, [attendanceFilterCourses, attendanceCourseFilter]);

  // Filter students by Year, Program, Course, Group (Online/On-site/Unenrolled) & Search
  const filteredStudents = useMemo(() => {
    const selectedCourseObj =
      studentCourseFilter !== 'all'
        ? courses.find((c) => c.id === studentCourseFilter)
        : null;
    const enrolledInCourseSet = selectedCourseObj
      ? new Set(
          Array.isArray(selectedCourseObj.enrolledStudentIds)
            ? selectedCourseObj.enrolledStudentIds
            : getCourseEnrolledStudentIds(selectedCourseObj.id, selectedCourseObj.category)
        )
      : null;

    const activePathway =
      studentPathwayFilter !== 'all'
        ? pathways.find((p) => p.id === studentPathwayFilter || p.slug === studentPathwayFilter)
        : null;
    const isCohortFilterActive = Boolean(
      activePathway &&
        (activePathway.type === 'cohort' ||
          activePathway.programStructure === 'multi_semester' ||
          activePathway.id === 'foundations' ||
          activePathway.slug === 'foundations')
    );

    return students.filter((s) => {
      const stdEnrolls = Array.isArray(s.enrollments) ? s.enrollments : [];

      if (studentYearFilter !== 'all') {
        const targetYr = Number(studentYearFilter);
        const stdYear =
          s.academicYear ||
          s.year ||
          (s.enrolledDate && /^\d{4}/.test(s.enrolledDate) ? Number(s.enrolledDate.slice(0, 4)) : null);
        const matchesStudentYear = stdYear && Number(stdYear) === targetYr;
        const matchesEnrolledCourseYear = stdEnrolls.some((e) => {
          const enrolledCrs = courses.find((c) => c.id === (e.courseId || e.course_id));
          return enrolledCrs ? matchesCourseYear(enrolledCrs, targetYr) : false;
        });
        if (!matchesStudentYear && !matchesEnrolledCourseYear) return false;
      }

      if (studentPathwayFilter !== 'all') {
        const targetId = studentPathwayFilter.toLowerCase();
        const targetSlug = (activePathway?.slug || studentPathwayFilter).toLowerCase();
        const targetName = (activePathway?.name || '').toLowerCase();
        const matchesEnrollmentPathway = stdEnrolls.some((e) => {
          const epId = (e.pathwayId || '').toLowerCase();
          const epName = (e.pathwayName || '').toLowerCase();
          return epId === targetId || epId === targetSlug || (targetName && epName.includes(targetName));
        });
        const matchesCourseInPathway = studentFilterCourses.some((c) => {
          const cRoster = Array.isArray(c.enrolledStudentIds)
            ? c.enrolledStudentIds
            : getCourseEnrolledStudentIds(c.id, c.category);
          return cRoster.includes(s.id);
        });
        if (!matchesEnrollmentPathway && !matchesCourseInPathway) return false;
      }

      if (isCohortFilterActive) {
        if (studentSemesterFilter !== 'all') {
          const targetSem = Number(studentSemesterFilter);
          const matchesSem = stdEnrolls.some(
            (e) =>
              e.pathwayType === 'cohort' &&
              (e.pathwayId === activePathway.id || e.pathwayId === activePathway.slug) &&
              Number(e.semesterNumber) === targetSem
          );
          if (!matchesSem) return false;
        }
      } else if (enrolledInCourseSet && !enrolledInCourseSet.has(s.id)) {
        return false;
      }

      if (studentGroupFilter !== 'all') {
        if (studentGroupFilter === 'unenrolled') {
          if (stdEnrolls.length > 0) return false;
        } else {
          const scopedEnrolls =
            !isCohortFilterActive && studentCourseFilter !== 'all'
              ? stdEnrolls.filter((e) => e.courseId === studentCourseFilter)
              : isCohortFilterActive
              ? stdEnrolls.filter(
                  (e) =>
                    (e.pathwayId === activePathway.id || e.pathwayId === activePathway.slug) &&
                    (studentSemesterFilter === 'all' || Number(e.semesterNumber) === Number(studentSemesterFilter))
                )
              : stdEnrolls;
          const matchesMode = scopedEnrolls.some((e) => e.deliveryMode === studentGroupFilter);
          if (!matchesMode) return false;
        }
      }

      const term = studentSearch.toLowerCase();
      if (!term) return true;
      return (
        s.name.toLowerCase().includes(term) ||
        s.email.toLowerCase().includes(term) ||
        (s.rollNumber && s.rollNumber.toLowerCase().includes(term)) ||
        (s.phone && s.phone.toLowerCase().includes(term)) ||
        (s.program && s.program.toLowerCase().includes(term)) ||
        stdEnrolls.some((e) => (e.courseTitle || '').toLowerCase().includes(term))
      );
    });
  }, [
    students,
    studentSearch,
    studentYearFilter,
    studentPathwayFilter,
    studentCourseFilter,
    studentSemesterFilter,
    studentGroupFilter,
    courses,
    pathways,
    studentFilterCourses,
  ]);

  // Intake Management State & Handlers
  const [isIntakeModalOpen, setIsIntakeModalOpen] = useState(false);
  const [intakeModalMode, setIntakeModalMode] = useState('create'); // 'create' | 'advance'
  const [intakeModalPathway, setIntakeModalPathway] = useState(null);
  const [intakeModalDefaultSemester, setIntakeModalDefaultSemester] = useState(1);
  const [intakeModalDefaultYear, setIntakeModalDefaultYear] = useState(() => new Date().getFullYear());
  const [advancingBatch, setAdvancingBatch] = useState(null);

  const handleOpenCreateIntake = (pathway = null, defaultSemester = 1, defaultYear = null) => {
    setIntakeModalPathway(pathway);
    setIntakeModalMode('create');
    setAdvancingBatch(null);
    setIntakeModalDefaultSemester(Number(defaultSemester) || 1);
    setIntakeModalDefaultYear(defaultYear ? Number(defaultYear) : activePathwayYear);
    setIsIntakeModalOpen(true);
  };

  const handleOpenAdvanceBatch = (batch, pathway = null) => {
    setIntakeModalPathway(pathway);
    setIntakeModalMode('advance');
    setAdvancingBatch(batch);
    setIsIntakeModalOpen(true);
  };

  const handleSaveIntakeSubmit = async (intakeData) => {
    const res = await savePathwayIntakeSupabase(intakeData);
    if (res.success) {
      if (refetchSbBatches) refetchSbBatches();
    }
    return res;
  };

  const handleAdvanceSemesterSubmit = async (advanceData) => {
    const res = await advanceBatchSemesterSupabase(advanceData);
    if (res.success) {
      if (refetchSbBatches) refetchSbBatches();
      if (refetchSbStudents) refetchSbStudents();
      if (refetchSbInvoices) refetchSbInvoices();
    }
    return res;
  };

  const handleDeleteBatch = async (batchId, batchName) => {
    if (window.confirm(`Are you sure you want to remove Intake / Batch "${batchName}"? Active students will block deletion.`)) {
      const res = await deletePathwayIntakeSupabase(batchId);
      if (res.success) {
        if (refetchSbBatches) refetchSbBatches();
      } else {
        alert(res.error || 'Failed to delete intake.');
      }
    }
  };
  const [pathwayFormData, setPathwayFormData] = useState({
    name: '',
    subtitle: '',
    description: '',
    type: 'cohort',
    duration: '8 Months (2 Semesters)',
    semesters: 2,
    tuitionModel: 'bundled',
    defaultTuitionFee: 30000,
    color: 'emerald',
    icon: 'GraduationCap',
  });
  const [pathwayFormError, setPathwayFormError] = useState('');

  const handleOpenAddPathway = () => {
    setEditingPathway(null);
    setPathwayFormData({
      name: '',
      subtitle: '',
      description: '',
      type: 'cohort',
      programStructure: 'multi_semester',
      duration: '8 Months (2 Semesters)',
      semesters: 2,
      tuitionModel: 'bundled',
      defaultTuitionFee: 30000,
      semesterFee: 30000,
      academicYear: activePathwayYear,
      academic_year: activePathwayYear,
      color: 'emerald',
      icon: 'GraduationCap',
    });
    setPathwayFormError('');
    setIsPathwayModalOpen(true);
  };

  const handleOpenEditPathway = (p) => {
    setEditingPathway(p);
    const isMultiSem = p.programStructure === 'multi_semester' || p.type === 'cohort' || Number(p.semesters) > 1;
    setPathwayFormData({
      name: p.name || '',
      subtitle: p.subtitle || '',
      description: p.description || '',
      type: p.type || (isMultiSem ? 'cohort' : 'modular'),
      programStructure: p.programStructure || (isMultiSem ? 'multi_semester' : 'course_group'),
      duration: p.duration || '8 Weeks',
      semesters: p.semesters || (isMultiSem ? 2 : 0),
      tuitionModel: p.tuitionModel || (isMultiSem ? 'bundled' : 'per_course'),
      defaultTuitionFee: p.defaultTuitionFee || p.semesterFee || (isMultiSem ? 30000 : 0),
      semesterFee: p.semesterFee || p.defaultTuitionFee || (isMultiSem ? 30000 : null),
      color: p.color || 'emerald',
      icon: p.icon || 'GraduationCap',
    });
    setPathwayFormError('');
    setIsPathwayModalOpen(true);
  };

  const handleSavePathwaySubmit = async (e) => {
    e.preventDefault();
    if (!pathwayFormData.name.trim()) {
      setPathwayFormError('Pathway name is required.');
      return;
    }
    const targetYear = Number(editingPathway?.academicYear || editingPathway?.academic_year || pathwayFormData.academicYear || activePathwayYear || 2026);
    const rawSlug = pathwayFormData.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const slug = editingPathway?.slug || (targetYear === 2026 ? rawSlug : `${rawSlug}-${targetYear}`);
    const isMultiSem = pathwayFormData.programStructure === 'multi_semester' || pathwayFormData.type === 'cohort';
    const feeVal = Number(pathwayFormData.defaultTuitionFee) || Number(pathwayFormData.semesterFee) || 30000;
    const payload = {
      ...(editingPathway || {}),
      ...pathwayFormData,
      academicYear: targetYear,
      academic_year: targetYear,
      defaultTuitionFee: isMultiSem ? feeVal : (pathwayFormData.defaultTuitionFee || 0),
      semesterFee: isMultiSem ? feeVal : null,
      tuitionModel: isMultiSem ? 'bundled' : 'per_course',
      slug,
      id: editingPathway?.id || slug,
    };
    // Sync to Supabase PostgreSQL first
    const res = await savePathwaySupabase(payload);
    if (!res.success) {
      setPathwayFormError(res.error || 'Failed to save pathway to database.');
      return;
    }
    savePathway(payload);
    if (refetchSbPathways) await refetchSbPathways();
    setIsPathwayModalOpen(false);
    setEditingPathway(null);
  };

  const [cloningPathwayId, setCloningPathwayId] = useState(null);

  const handleTogglePathwayAdmissions = async (p) => {
    const nextVal = p.acceptingAdmissions === false;
    const res = await savePathwaySupabase({ ...p, acceptingAdmissions: nextVal });
    if (!res.success) {
      alert(res.error || 'Could not update admissions status.');
      return;
    }
    if (refetchSbPathways) await refetchSbPathways();
    setAccessToast({
      title: nextVal ? 'Admissions Opened' : 'Admissions Closed',
      message: `${p.name} is now ${nextVal ? 'open for public sign-ups' : 'hidden from public sign-ups'}.`,
    });
    setTimeout(() => setAccessToast(null), 3500);
  };

  const handleTogglePathwayArchive = async (p) => {
    const isArchived = (p.status || 'active').toLowerCase() === 'archived';
    const nextStatus = isArchived ? 'active' : 'archived';
    const res = await savePathwaySupabase({ ...p, status: nextStatus });
    if (!res.success) {
      alert(res.error || 'Could not update pathway status.');
      return;
    }
    if (refetchSbPathways) await refetchSbPathways();
    setAccessToast({
      title: isArchived ? 'Pathway Restored' : 'Pathway Archived',
      message: `"${p.name}" is now ${nextStatus}.`,
    });
    setTimeout(() => setAccessToast(null), 3500);
  };

  const handleClonePathwayToNextYear = async (p, pathwayCourses = []) => {
    if (cloningPathwayId) return;
    const currentYr = Number(p.academicYear || p.academic_year || activePathwayYear || 2026);
    const defaultNextYr = currentYr + 1;
    const input = window.prompt(
      `Clone "${p.name}" and its ${pathwayCourses.length} course(s) (content only, 0 student data) into which Academic Year?`,
      String(defaultNextYr)
    );
    if (!input) return;
    const targetYr = parseInt(input, 10);
    if (!targetYr || targetYr < 2024 || targetYr > 2050) {
      alert('Please enter a valid 4-digit academic year.');
      return;
    }
    setCloningPathwayId(p.id);
    const res = await clonePathwayToYearSupabase({
      sourcePathway: p,
      targetYear: targetYr,
      sourceCourses: pathwayCourses,
    });
    setCloningPathwayId(null);
    if (!res.success) {
      alert(res.error || 'Failed to clone pathway.');
      return;
    }
    await Promise.all([
      refetchSbPathways?.(),
      refetchSbCourses?.(),
      refetchSbBatches?.(),
    ]);
    setAccessToast({
      title: `Cloned to ${targetYr}`,
      message: `Created "${p.name}" (${targetYr}) with ${res.clonedCoursesCount} duplicated course(s) in Draft mode.`,
    });
    setTimeout(() => setAccessToast(null), 5000);
  };

  const handleDeletePathway = async (id, name) => {
    const targetPathway = pathways.find((p) => p.id === id);
    const pYear = Number(targetPathway?.academicYear || targetPathway?.academic_year || activePathwayYear || 2026);
    const assignedCourses = courses.filter(
      (c) => (c.category === id || c.pathway_id === id) && matchesCourseYear(c, pYear)
    );
    if (assignedCourses.length > 0) {
      setAccessToast({
        title: `Cannot Delete "${name}"`,
        message: `${assignedCourses.length} active ${assignedCourses.length === 1 ? 'course is' : 'courses are'} assigned to this ${pYear} pathway. Reassign or delete those courses first.`,
      });
      setTimeout(() => setAccessToast(null), 5000);
      return;
    }
    if (window.confirm(`Are you sure you want to remove Academic Pathway "${name}"?`)) {
      const res = await deletePathwaySupabase(id);
      if (!res.success) {
        setAccessToast({
          title: 'Delete Failed',
          message: res.error || 'Failed to delete academic pathway from database.',
        });
        setTimeout(() => setAccessToast(null), 5000);
        return;
      }
      if (refetchSbPathways) refetchSbPathways();
      const updated = deletePathway(id);
      setPathways(updated);
    }
  };

  const handleAddSemesterToPathway = async (pathway) => {
    const currentSemCount = Number(pathway.semesters) || (Array.isArray(pathway.semesterNames) ? pathway.semesterNames.length : 2);
    const newSemCount = currentSemCount + 1;
    const newSemNames = [
      ...(Array.isArray(pathway.semesterNames) && pathway.semesterNames.length > 0
        ? pathway.semesterNames
        : Array.from({ length: currentSemCount }, (_, i) => `Semester ${i + 1}`)),
      `Semester ${newSemCount}`,
    ];

    const updated = {
      ...pathway,
      programStructure: 'multi_semester',
      type: 'cohort',
      semesters: newSemCount,
      semesterNames: newSemNames,
      duration: `${newSemCount * 4} Months (${newSemCount} Semesters)`,
    };

    savePathway(updated);
    setPathways((prev) =>
      prev.map((p) => ((p.id === pathway.id || p.slug === pathway.slug) ? updated : p))
    );

    try {
      await savePathwaySupabase(updated);
      if (refetchSbPathways) refetchSbPathways();
    } catch (err) {
      console.error('Failed to sync added semester to Supabase:', err);
    }
  };

  const handleDeleteSemesterFromPathway = async (pathway, semNum, semName) => {
    const semCourses = courses.filter(
      (c) =>
        (c.category === pathway.slug || c.category === pathway.id || c.pathway_id === pathway.slug || c.pathway_id === pathway.id) &&
        (c.semester_number === semNum || c.semester === semNum || String(c.semester || '').includes(String(semNum)))
    );
    const confirmMsg = semCourses.length > 0
      ? `Are you sure you want to delete ${semName}? It currently contains ${semCourses.length} course(s).`
      : `Are you sure you want to delete ${semName}?`;
    if (!window.confirm(confirmMsg)) return;

    const currentSemCount = Number(pathway.semesters) || (Array.isArray(pathway.semesterNames) ? pathway.semesterNames.length : 2);
    const newSemCount = Math.max(1, currentSemCount - 1);
    let newSemNames = Array.isArray(pathway.semesterNames) && pathway.semesterNames.length > 0
      ? pathway.semesterNames.filter((_, idx) => idx + 1 !== semNum)
      : Array.from({ length: newSemCount }, (_, i) => `Semester ${i + 1}`);
    if (newSemNames.length === 0) newSemNames = ['Semester 1'];

    const updated = {
      ...pathway,
      semesters: newSemCount,
      semesterNames: newSemNames,
      duration: `${newSemCount * 4} Months (${newSemCount} ${newSemCount === 1 ? 'Semester' : 'Semesters'})`,
    };

    savePathway(updated);
    setPathways((prev) =>
      prev.map((p) => ((p.id === pathway.id || p.slug === pathway.slug) ? updated : p))
    );

    try {
      await savePathwaySupabase(updated);
      if (refetchSbPathways) refetchSbPathways();
    } catch (err) {
      console.error('Failed to sync deleted semester to Supabase:', err);
    }
  };

  const filteredPathways = useMemo(() => {
    return pathways.filter((p) => {
      const pYear = Number(p.academicYear || p.academic_year || 2026);
      if (pYear !== Number(activePathwayYear)) return false;
      const q = pathwaySearch.toLowerCase();
      return !q || p.name.toLowerCase().includes(q) || (p.subtitle && p.subtitle.toLowerCase().includes(q));
    });
  }, [pathways, pathwaySearch, activePathwayYear]);

  // Filter courses
  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchCat = courseCategoryFilter === 'all' || c.category === courseCategoryFilter;
      const matchYear = courseYearFilter === 'all' || matchesCourseYear(c, courseYearFilter);
      return matchCat && matchYear;
    });
  }, [courses, courseCategoryFilter, courseYearFilter]);

  // Handle fee status toggle
  const toggleFeeStatus = (studentId) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id === studentId) {
          return {
            ...s,
            feeStatus: s.feeStatus === 'Paid' ? 'Pending' : 'Paid',
          };
        }
        return s;
      })
    );
  };

  // Handle course deletion
  const handleDeleteCourse = async (courseId, courseTitle) => {
    if (window.confirm(`Are you sure you want to remove "${courseTitle}" from the course catalog?`)) {
      const res = await deleteCourseSupabase(courseId);
      if (!res.success) {
        alert(res.error || 'Failed to delete course from database.');
        return;
      }
      if (refetchSbCourses) refetchSbCourses();
      const updated = deleteCourse(courseId);
      setCourses(updated);
    }
  };

  // Handle course status toggle
  const handleToggleStatus = async (courseId, currentStatus) => {
    const nextStatus = currentStatus === 'Active' ? 'Upcoming' : currentStatus === 'Upcoming' ? 'Draft' : 'Active';
    updateCourseStatus(courseId, nextStatus);
    const res = await updateCourseStatusSupabase(courseId, nextStatus.toLowerCase());
    if (res.success && refetchSbCourses) {
      await refetchSbCourses();
    }
  };

  const getFormatIcon = (c) => {
    const cat = c.classCategory || (c.format === 'on-site' ? 'onsite' : (c.format === 'hybrid' ? 'hybrid' : 'online'));
    if (cat === 'hybrid') return Layers;
    if (cat === 'onsite') return MapPin;
    if (cat === 'online') return Video;
    return PlayCircle;
  };

  // ==========================================
  // Class Schedule Planner State & Handlers
  // ==========================================
  const [scheduleSlots, setScheduleSlots] = useState([]);
  const [scheduleNotifications, setScheduleNotifications] = useState(() =>
    getScheduleNotifications().filter((n) => !['notif_001', 'notif_002', 'notif_003'].includes(n.id))
  );
  const [isScheduleDrawerOpen, setIsScheduleDrawerOpen] = useState(false);
  const [editingScheduleSlot, setEditingScheduleSlot] = useState(null);
  const [scheduleViewMode, setScheduleViewMode] = useState('agenda'); // 'agenda' | 'weekly_grid'
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleCohortFilter, setScheduleCohortFilter] = useState('all');
  const [scheduleModalityFilter, setScheduleModalityFilter] = useState('all');
  const [scheduleInstructorFilter, setScheduleInstructorFilter] = useState('all');
  const [scheduleToast, setScheduleToast] = useState(null);
  const [isAuditLogExpanded, setIsAuditLogExpanded] = useState(false);
  const [copiedSlotId, setCopiedSlotId] = useState(null);

  const activeWeeklySlots = useMemo(
    () => scheduleSlots.filter((s) => s.status !== 'cancelled'),
    [scheduleSlots]
  );
  const onlineMeetSlotsCount = useMemo(
    () => scheduleSlots.filter((s) => s.modality === 'online_meet' && s.status !== 'cancelled').length,
    [scheduleSlots]
  );
  const onSiteCampusSlotsCount = useMemo(
    () => scheduleSlots.filter((s) => s.modality === 'onsite_campus' && s.status !== 'cancelled').length,
    [scheduleSlots]
  );

  const scheduleConflictCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < scheduleSlots.length; i++) {
      const s1 = scheduleSlots[i];
      if (s1.status === 'cancelled') continue;
      for (let j = i + 1; j < scheduleSlots.length; j++) {
        const s2 = scheduleSlots[j];
        if (s2.status === 'cancelled') continue;
        if (s1.dayOfWeek !== s2.dayOfWeek) continue;
        const start1 = timeToMinutes(s1.startTime);
        const end1 = timeToMinutes(s1.endTime);
        const start2 = timeToMinutes(s2.startTime);
        const end2 = timeToMinutes(s2.endTime);
        if (Math.max(start1, start2) < Math.min(end1, end2)) {
          if (
            (s1.instructorName && s1.instructorName === s2.instructorName) ||
            (s1.modality === 'onsite_campus' && s2.modality === 'onsite_campus' && s1.campusRoom && s1.campusRoom === s2.campusRoom) ||
            (s1.cohortId && s1.cohortId === s2.cohortId)
          ) {
            count++;
          }
        }
      }
    }
    return count;
  }, [scheduleSlots]);

  const filteredScheduleSlots = useMemo(() => {
    return scheduleSlots.filter((slot) => {
      if (scheduleSearch) {
        const q = scheduleSearch.toLowerCase();
        const matchTopic = slot.topic?.toLowerCase().includes(q);
        const matchCourse = slot.courseTitle?.toLowerCase().includes(q);
        const matchInstructor = slot.instructorName?.toLowerCase().includes(q);
        const matchRoom = slot.campusRoom?.toLowerCase().includes(q);
        if (!matchTopic && !matchCourse && !matchInstructor && !matchRoom) return false;
      }
      if (scheduleCohortFilter !== 'all' && slot.cohortId !== scheduleCohortFilter) return false;
      if (scheduleModalityFilter !== 'all' && slot.modality !== scheduleModalityFilter) return false;
      if (scheduleInstructorFilter !== 'all' && slot.instructorName !== scheduleInstructorFilter) return false;
      return true;
    });
  }, [scheduleSlots, scheduleSearch, scheduleCohortFilter, scheduleModalityFilter, scheduleInstructorFilter]);

  const handleOpenAddScheduleSlot = () => {
    setEditingScheduleSlot(null);
    setIsScheduleDrawerOpen(true);
  };

  const handleOpenEditScheduleSlot = (slot) => {
    setEditingScheduleSlot(slot);
    setIsScheduleDrawerOpen(true);
  };

  const handleSaveScheduleSlot = async (slotData, notificationData) => {
    if (isSupabaseConfigured) {
      try {
        const matchedInst = instructors.find(
          (i) =>
            (slotData.instructorId && i.id === slotData.instructorId) ||
            (slotData.instructorName && i.name.toLowerCase() === slotData.instructorName.toLowerCase())
        );
        const matchedCourse = courses.find((c) => c.id === slotData.courseId) || courses[0];
        const instId = matchedInst?.id || matchedCourse?.instructor_id || instructors[0]?.id || 'inst_001';
        const cId = matchedCourse?.id || slotData.courseId || 'crs_found_01';

        const startTime = slotData.startTime.length === 5 ? `${slotData.startTime}:00` : slotData.startTime;
        const endTime = slotData.endTime.length === 5 ? `${slotData.endTime}:00` : slotData.endTime;

        const validCohortIds = new Set((Array.isArray(sbBatches) ? sbBatches : []).map((b) => b.id));
        const resolvedCohortId =
          slotData.cohortId && slotData.cohortId !== 'standalone_courses' && validCohortIds.has(slotData.cohortId)
            ? slotData.cohortId
            : null;

        const slotPayload = {
          course_id: cId,
          instructor_id: instId,
          cohort_id: resolvedCohortId,
          day_of_week: slotData.dayOfWeek,
          start_time: startTime,
          end_time: endTime,
          topic: (slotData.topic || '').trim() || null,
          modality:
            slotData.modality === 'onsite_campus' || slotData.modality === 'onsite'
              ? 'onsite_campus'
              : slotData.modality === 'hybrid'
              ? 'hybrid'
              : 'online_meet',
          campus_room: (slotData.campusRoom || '').trim() || null,
          meet_link:
            matchedCourse?.enableLiveMeet === false
              ? null
              : (slotData.meetLink || '').trim() || null,
          status:
            slotData.status === 'cancelled'
              ? 'cancelled'
              : slotData.status === 'rescheduled'
              ? 'rescheduled'
              : 'active',
        };

        if (slotData.id && slotData.id.includes('-')) {
          slotPayload.id = slotData.id;
        }

        const saveRes = await saveScheduleSlotSupabase(slotPayload, matchedCourse?.title || slotData.courseTitle);
        if (!saveRes.success) {
          console.warn('Schedule save error:', saveRes.error);
          return { success: false, error: saveRes.error };
        }

        if (saveRes.slot?.id) {
          slotData.id = saveRes.slot.id;
        }
      } catch (err) {
        return { success: false, error: err.message };
      }
    }

    saveScheduleSlot(slotData);
    if (refetchSbSchedule) await refetchSbSchedule();

    if (notificationData) {
      const timeRange = formatSlotTimeRange(slotData.startTime, slotData.endTime);
      const notifMsg = [
        notificationData.changeSummary || `${slotData.dayOfWeek} at ${timeRange} PKT.`,
        notificationData.customNote ? `Note: ${notificationData.customNote}` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const notifRes = await notifyCourseEnrolledStudentsSupabase({
        courseId: slotData.courseId,
        type: 'schedule_update',
        templateKey: 'notif_schedule_update',
        variables: {
          course_title: slotData.courseTitle,
          session_time: `${slotData.dayOfWeek} · ${timeRange} PKT`,
        },
        title: `Schedule Update: ${slotData.courseTitle}`,
        message: notifMsg,
        link: '/schedule',
      });
      const sentCount = notifRes?.success ? Number(notifRes.count || 0) : 0;

      const { updatedNotifs } = recordScheduleNotification({
        ...notificationData,
        recipientCount: sentCount,
        channels: ['in_app'],
      });
      setScheduleNotifications(updatedNotifs.filter((n) => !['notif_001', 'notif_002', 'notif_003'].includes(n.id)));
      setScheduleToast({
        message: notifRes?.success
          ? `✓ Lecture schedule saved! Portal notification sent to ${sentCount} enrolled student(s) for "${slotData.courseTitle}".`
          : `✓ Lecture schedule saved, but notification could not be sent (${notifRes?.error || 'unknown error'}).`,
      });
    } else {
      setScheduleToast({
        message: `✓ Lecture slot "${slotData.courseTitle}" saved successfully.`,
      });
    }

    setTimeout(() => {
      setScheduleToast(null);
    }, 5000);

    return { success: true };
  };

  const handleDeleteScheduleSlotItem = async (slotId, courseTitle) => {
    if (window.confirm(`Are you sure you want to remove the lecture slot for "${courseTitle}"?`)) {
      if (isSupabaseConfigured && slotId?.includes('-')) {
        const res = await deleteScheduleSlotSupabase(slotId, courseTitle);
        if (!res.success) {
          alert(res.error || 'Failed to delete schedule slot from database.');
          return;
        }
      }
      deleteScheduleSlot(slotId);
      if (refetchSbSchedule) await refetchSbSchedule();
      setScheduleToast({
        message: `✓ Lecture slot removed from timetable.`,
      });
      setTimeout(() => setScheduleToast(null), 3000);
    }
  };

  const [remindingSlotId, setRemindingSlotId] = useState(null);

  const handleQuickRemind = async (slot) => {
    if (remindingSlotId) return;
    setRemindingSlotId(slot.id);

    const timeRange = formatSlotTimeRange(slot.startTime, slot.endTime);
    const locationLine =
      slot.modality === 'online_meet' || slot.modality === 'hybrid'
        ? 'Live Online Class (Google Meet)'
        : `Campus Room: ${slot.campusRoom || 'Lahore DHA Phase 6 Campus'}`;

    const res = await notifyCourseEnrolledStudentsSupabase({
      courseId: slot.courseId,
      type: 'schedule_update',
      templateKey: 'notif_schedule_update',
      variables: {
        course_title: slot.courseTitle,
        session_time: `${slot.dayOfWeek} · ${timeRange} PKT`,
      },
      title: `Class Reminder: ${slot.courseTitle}`,
      message: `${slot.dayOfWeek}, ${timeRange} PKT with ${slot.instructorName}. ${locationLine}.`,
      link: '/schedule',
    });

    const sentCount = res?.success ? Number(res.count || 0) : 0;

    if (!res?.success) {
      setScheduleToast({
        message: `Could not send notification: ${res?.error || 'Please try again.'}`,
      });
      setRemindingSlotId(null);
      setTimeout(() => setScheduleToast(null), 4500);
      return;
    }

    const broadcastData = {
      slotId: slot.id,
      courseTitle: slot.courseTitle,
      cohortName: slot.cohortName,
      recipientCount: sentCount,
      type: 'manual_reminder',
      changeSummary: `Portal reminder notification sent to ${sentCount} enrolled student(s): "${slot.courseTitle}" on ${slot.dayOfWeek} at ${timeRange} PKT`,
      channels: ['in_app'],
      customNote: locationLine,
    };
    const { updatedNotifs } = recordScheduleNotification(broadcastData);
    setScheduleNotifications(updatedNotifs.filter((n) => !['notif_001', 'notif_002', 'notif_003'].includes(n.id)));

    setScheduleToast({
      message:
        sentCount === 0
          ? `No enrolled students found for "${slot.courseTitle}" to notify.`
          : `✓ Class reminder notification sent to ${sentCount} enrolled student(s) for "${slot.courseTitle}".`,
    });
    setRemindingSlotId(null);
    setTimeout(() => {
      setScheduleToast(null);
    }, 4500);
  };

  const handleCopyMeetLink = (slotId, url) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedSlotId(slotId);
    setTimeout(() => setCopiedSlotId(null), 2000);
  };


  // ==========================================
  // E-LIBRARY MANAGEMENT STATE & HANDLERS
  // ==========================================
  const [libraryList, setLibraryList] = useState([]);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryCategoryFilter, setLibraryCategoryFilter] = useState('all');
  const [libraryTypeFilter, setLibraryTypeFilter] = useState('all');
  const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);
  const [editingLibraryItem, setEditingLibraryItem] = useState(null);
  const [isLibraryDeleteModalOpen, setIsLibraryDeleteModalOpen] = useState(false);
  const [libraryItemToDelete, setLibraryItemToDelete] = useState(null);
  const [libraryFormError, setLibraryFormError] = useState('');
  const [isUploadingLibraryPdf, setIsUploadingLibraryPdf] = useState(false);

  const initialLibraryForm = {
    title: '',
    author: '',
    category: 'Tafsir',
    type: 'reference',
    pages: '',
    fileSize: '',
    fileSizeBytes: 0,
    language: 'Arabic / English',
    description: '',
    featured: false,
    downloadUrl: '',
    externalUrl: '',
    status: 'published',
  };
  const [libraryFormData, setLibraryFormData] = useState(initialLibraryForm);

  // Synchronize library items strictly from Supabase PostgreSQL (even when 0 rows exist)
  useEffect(() => {
    if (sbLibraryLoaded && Array.isArray(sbLibraryItems)) {
      const mapped = sbLibraryItems.map((sb) => ({
        id: sb.id,
        title: sb.title,
        titleArabic: sb.title_arabic,
        author: sb.author,
        category: sb.category,
        type: sb.type,
        language: sb.language,
        pages: sb.pages,
        downloadUrl: sb.storage_path,
        externalUrl: sb.storage_path,
        storagePath: sb.storage_path,
        fileSize: sb.file_size_bytes ? `${(sb.file_size_bytes / (1024 * 1024)).toFixed(1)} MB` : '',
        fileSizeBytes: Number(sb.file_size_bytes) || 0,
        isDownloadAllowed: sb.is_download_allowed,
        featured: Boolean(sb.featured),
        status: sb.status || 'published',
        description: sb.title_arabic || '',
      }));
      setLibraryList(mapped);
    }
  }, [sbLibraryItems, sbLibraryLoaded]);

  const handleOpenAddLibraryModal = () => {
    setEditingLibraryItem(null);
    setLibraryFormData(initialLibraryForm);
    setLibraryFormError('');
    setIsLibraryModalOpen(true);
  };

  const handleOpenEditLibraryModal = (item) => {
    setEditingLibraryItem(item);
    setLibraryFormData({
      title: item.title || '',
      author: item.author || '',
      category: item.category || 'Tafsir',
      type: item.type || 'reference',
      pages: item.pages ?? '',
      fileSize: item.fileSize || '',
      fileSizeBytes: item.fileSizeBytes || 0,
      language: item.language || 'Arabic / English',
      description: item.description || item.titleArabic || '',
      featured: Boolean(item.featured),
      downloadUrl: item.downloadUrl || item.storagePath || '',
      externalUrl: item.externalUrl && item.externalUrl.startsWith('http') ? item.externalUrl : '',
      status: item.status || 'published',
    });
    setLibraryFormError('');
    setIsLibraryModalOpen(true);
  };

  const handleLibraryPdfFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLibraryPdf(true);
    setLibraryFormError('');
    const res = await uploadLibraryFileSupabase(file);
    setIsUploadingLibraryPdf(false);
    if (!res.success) {
      setLibraryFormError(`PDF upload failed: ${res.error}`);
      return;
    }
    setLibraryFormData((prev) => ({
      ...prev,
      title: prev.title.trim() ? prev.title : file.name.replace(/\.[^/.]+$/, ''),
      downloadUrl: res.storagePath,
      fileSize: res.formattedSize,
      fileSizeBytes: res.fileSizeBytes,
    }));
  };

  const handleOpenLibraryLink = async (pathOrUrl) => {
    if (!pathOrUrl) return;
    const resolved = await resolveLibraryPdfUrl(pathOrUrl);
    if (resolved) {
      window.open(resolved, '_blank', 'noopener,noreferrer');
    }
  };

  const handleSaveLibrarySubmit = async (e) => {
    e.preventDefault();
    if (!libraryFormData.title.trim()) {
      setLibraryFormError('Please enter a title for the library resource.');
      return;
    }

    try {
      const res = await saveLibraryItemSupabase({
        ...(editingLibraryItem ? { id: editingLibraryItem.id } : {}),
        ...libraryFormData,
        storage_path: libraryFormData.downloadUrl || libraryFormData.externalUrl || libraryFormData.storagePath || '',
      });
      if (!res.success) {
        setLibraryFormError('Failed to save library resource: ' + (res.error || 'Database error'));
        return;
      }
      if (refetchLibrary) await refetchLibrary();
      setIsLibraryModalOpen(false);
      setEditingLibraryItem(null);
    } catch (err) {
      setLibraryFormError('Failed to save library resource: ' + (err?.message || 'Unknown error'));
    }
  };

  const handleToggleLibraryFeatured = async (id, currentFeatured) => {
    const res = await toggleLibraryFeaturedSupabase(id, currentFeatured);
    if (!res.success) {
      alert(res.error || 'Failed to update featured flag in database.');
      return;
    }
    if (refetchLibrary) await refetchLibrary();
  };

  const handleOpenDeleteLibraryModal = (item) => {
    setLibraryItemToDelete(item);
    setIsLibraryDeleteModalOpen(true);
  };

  const handleConfirmDeleteLibrary = async () => {
    if (libraryItemToDelete) {
      const res = await deleteLibraryItemSupabase(libraryItemToDelete.id);
      if (!res.success) {
        alert(res.error || 'Failed to delete library resource from database.');
        return;
      }
      if (refetchLibrary) await refetchLibrary();
      setIsLibraryDeleteModalOpen(false);
      setLibraryItemToDelete(null);
    }
  };

  // Filtered library items
  const filteredLibraryItems = useMemo(() => {
    return libraryList.filter((item) => {
      const q = librarySearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.author?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q);

      const matchesCategory =
        libraryCategoryFilter === 'all' || item.category === libraryCategoryFilter;

      const matchesType =
        libraryTypeFilter === 'all' || item.type === libraryTypeFilter;

      return matchesSearch && matchesCategory && matchesType;
    });
  }, [libraryList, librarySearch, libraryCategoryFilter, libraryTypeFilter]);

  const libraryCategories = useMemo(() => {
    const defaultCats = ['Tafsir', 'Hadith', 'Fiqh', 'Seerah', 'Arabic', 'Tazkiyah', 'Aqeedah', 'General'];
    const activeCats = libraryList.map((i) => i.category).filter(Boolean);
    return Array.from(new Set([...defaultCats, ...activeCats]));
  }, [libraryList]);

  // ==========================================
  // DAILY REFLECTIONS & QUOTES STATE & ACTIONS
  // ==========================================
  const [quotesList, setQuotesList] = useState([]);
  const [quoteSearch, setQuoteSearch] = useState('');
  const [quoteTypeFilter, setQuoteTypeFilter] = useState('all');
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState(null);
  const [isQuoteDeleteModalOpen, setIsQuoteDeleteModalOpen] = useState(false);
  const [quoteToDelete, setQuoteToDelete] = useState(null);
  const [quoteFormError, setQuoteFormError] = useState('');

  const initialQuoteForm = {
    text: '',
    source: '',
    type: 'hadith',
    active: true,
    pinned: false,
  };
  const [quoteFormData, setQuoteFormData] = useState(initialQuoteForm);

  // Sync quotes strictly from Supabase PostgreSQL (even when 0 rows exist)
  useEffect(() => {
    if (sbQuotesLoaded && Array.isArray(sbQuotes)) {
      setQuotesList(sbQuotes);
    }
  }, [sbQuotes, sbQuotesLoaded]);

  const handleOpenAddQuoteModal = () => {
    setEditingQuote(null);
    setQuoteFormData(initialQuoteForm);
    setQuoteFormError('');
    setIsQuoteModalOpen(true);
  };

  const handleOpenEditQuoteModal = (quote) => {
    setEditingQuote(quote);
    setQuoteFormData({
      text: quote.text || '',
      source: quote.source || '',
      type: quote.type === 'scholarly' ? 'scholar' : (quote.type || 'hadith'),
      active: quote.active !== false,
      pinned: Boolean(quote.pinned),
    });
    setQuoteFormError('');
    setIsQuoteModalOpen(true);
  };

  const handleSaveQuoteSubmit = async (e) => {
    e.preventDefault();
    setQuoteFormError('');

    const textWords = countWords(quoteFormData.text);
    if (textWords > 40) {
      setQuoteFormError(`Quote text exceeds the 40-word limit (current: ${textWords} words). Please shorten.`);
      return;
    }

    const sourceWords = countWords(quoteFormData.source);
    if (sourceWords > 8) {
      setQuoteFormError(`Citation reference exceeds the 8-word limit (current: ${sourceWords} words).`);
      return;
    }

    try {
      const res = await saveQuoteSupabase({
        ...(editingQuote ? { id: editingQuote.id } : {}),
        ...quoteFormData,
      });
      if (!res.success) {
        setQuoteFormError(res.error || 'Failed to save quote to database.');
        return;
      }
      if (refetchQuotes) await refetchQuotes();
      setIsQuoteModalOpen(false);
      setEditingQuote(null);
    } catch (err) {
      setQuoteFormError(err.message || 'Failed to save quote.');
    }
  };

  const handleToggleQuotePinned = async (id, currentPinned) => {
    const res = await pinQuoteSupabase(id, !Boolean(currentPinned));
    if (!res.success) {
      alert(res.error || 'Failed to update pinned quote in database.');
      return;
    }
    if (refetchQuotes) await refetchQuotes();
  };

  const handleToggleQuoteStatus = async (id, currentActive) => {
    const res = await toggleQuoteStatusSupabase(id, Boolean(currentActive));
    if (!res.success) {
      alert(res.error || 'Failed to toggle quote status in database.');
      return;
    }
    if (refetchQuotes) await refetchQuotes();
  };

  const handleOpenDeleteQuoteModal = (quote) => {
    setQuoteToDelete(quote);
    setIsQuoteDeleteModalOpen(true);
  };

  const handleConfirmDeleteQuote = async () => {
    if (quoteToDelete) {
      const res = await deleteQuoteSupabase(quoteToDelete.id);
      if (!res.success) {
        alert(res.error || 'Failed to delete quote from database.');
        return;
      }
      if (refetchQuotes) await refetchQuotes();
      setIsQuoteDeleteModalOpen(false);
      setQuoteToDelete(null);
    }
  };

  // Filtered quotes list
  const filteredQuotes = useMemo(() => {
    return quotesList.filter((q) => {
      const query = quoteSearch.trim().toLowerCase();
      const matchesSearch =
        !query ||
        q.text?.toLowerCase().includes(query) ||
        q.source?.toLowerCase().includes(query);

      const matchesType =
        quoteTypeFilter === 'all' ||
        q.type === quoteTypeFilter ||
        (quoteTypeFilter === 'scholar' && (q.type === 'scholarly' || q.type === 'wisdom'));
      return matchesSearch && matchesType;
    });
  }, [quotesList, quoteSearch, quoteTypeFilter]);

  // ==========================================
  // ADMISSIONS PIPELINE STATE & HANDLERS
  // ==========================================
  const handleUpdateAppStatus = async (appId, newStatus) => {
    try {
      if (isSupabaseConfigured) {
        await updateApplicationStatusSupabase(appId, newStatus);
        if (refetchApplications) await refetchApplications();
      }
      setAccountsToast({
        type: 'success',
        title: 'Status Updated',
        message: `Application marked as ${newStatus.replace('_', ' ')}.`,
      });
    } catch (err) {
      setAccountsToast({
        type: 'error',
        title: 'Update Error',
        message: err.message || 'Failed to update status.',
      });
    }
  };

  const handleApproveApplication = async (app) => {
    setIsApprovingAppId(app.id);
    try {
      const studentName = app.applicant_name || app.name;
      const studentEmail = app.applicant_email || app.email;
      const studentPhone = app.applicant_phone || app.phone;
      const studentAge = app.age ?? null;
      const studentCity = app.city || '';
      const studentCountry = app.country || '';
      const resolvedTimezone = resolveTimezoneFromLocation(studentCity, studentCountry);
      const pathwayId = app.applied_pathway_id || 'foundations';
      const cohortId = app.applied_cohort_id || 'foundations_sem1';
      const appliedCourseId = app.applied_course_id || null;
      const format = app.preferred_format || 'online';
      const deliveryMode = format === 'onsite' ? 'onsite' : 'online';

      // 1. Provision student account with age, city, country & auto-detected timezone
      const provisioned = await saveStudent({
        name: studentName,
        email: studentEmail,
        phone: studentPhone,
        age: studentAge,
        city: studentCity,
        country: studentCountry,
        timezone: resolvedTimezone,
        format,
        cohort_id: cohortId,
        program: pathwayId === 'foundations' ? 'Ilm Foundations' : 'Ilm Intensives',
      });

      if (provisioned?.provisionError) {
        throw new Error(provisioned.provisionError);
      }
      const studentId = provisioned?.id;

      // 2. Create enrollments & invoice in Supabase
      if (isSupabaseConfigured && studentId) {
        try {
          const relevantCourses = appliedCourseId
            ? courses.filter((c) => c.id === appliedCourseId)
            : courses.filter((c) => c.category === pathwayId || c.pathway_id === pathwayId);
          const enrollmentsData = relevantCourses.map((c) => ({
            student_id: studentId,
            course_id: c.id,
            pathway_id: pathwayId,
            cohort_id: cohortId,
            delivery_mode: deliveryMode,
            status: 'active',
          }));
          if (enrollmentsData.length > 0) {
            await supabase.from('enrollments').upsert(enrollmentsData, { onConflict: 'student_id,course_id,cohort_id' });
          }

          const batch = (sbBatches || []).find((b) => b.id === cohortId);
          const chosenCourse = appliedCourseId ? courses.find((c) => c.id === appliedCourseId) : null;
          const tuitionFee = chosenCourse?.tuition_fee || batch?.tuition_fee || 30000;
          const invoiceNo = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
          const { data: invData } = await supabase.from('invoices').insert({
            invoice_no: invoiceNo,
            student_id: studentId,
            pathway_id: pathwayId,
            cohort_id: cohortId,
            base_fee: tuitionFee,
            discount_amount: 0,
            net_payable: tuitionFee,
            status: 'ISSUED',
          }).select().single();

          if (invData?.id) {
            const installmentAmount = Math.round(tuitionFee / 3);
            const now = new Date();
            const installments = [
              { invoice_id: invData.id, installment_no: 1, amount: installmentAmount, due_date: new Date(now.getTime() + 7 * 86400000).toISOString().split('T')[0], status: 'PENDING' },
              { invoice_id: invData.id, installment_no: 2, amount: installmentAmount, due_date: new Date(now.getTime() + 37 * 86400000).toISOString().split('T')[0], status: 'PENDING' },
              { invoice_id: invData.id, installment_no: 3, amount: tuitionFee - (installmentAmount * 2), due_date: new Date(now.getTime() + 67 * 86400000).toISOString().split('T')[0], status: 'PENDING' },
            ];
            await supabase.from('fee_installments').insert(installments);
          }
        } catch (enrollErr) {
          console.warn('Admissions enrollment / invoice setup note:', enrollErr);
        }
      }

      // 3. Mark application APPROVED, link converted student ID & send Welcome Credentials email
      if (isSupabaseConfigured && app.id) {
        await updateApplicationStatusSupabase(app.id, 'APPROVED', studentId);
        if (studentEmail && provisioned?.tempPassword) {
          sendLmsEmail({
            to: studentEmail,
            templateKey: 'email_student_welcome',
            variables: {
              student_name: studentName,
              roll_number: provisioned?.rollNumber || provisioned?.roll_number || '',
              email: studentEmail,
              temporary_password: provisioned.tempPassword,
              program_name: pathwayId === 'foundations' ? 'Ilm Foundations' : 'Ilm Intensives',
              portal_url: 'https://learn.ilmessentials.pk/login',
            },
          }).catch(() => {});
        }
        if (refetchApplications) await refetchApplications();
        if (refetchSbStudents) await refetchSbStudents();
      }

      setAccountsToast({
        type: 'success',
        title: 'Application Approved & Enrolled',
        message: `Applicant ${studentName} successfully enrolled into ${cohortId}. Student account and invoice issued.`,
      });
    } catch (err) {
      setAccountsToast({
        type: 'error',
        title: 'Approval Failed',
        message: err.message || 'Could not provision student account.',
      });
    } finally {
      setIsApprovingAppId(null);
    }
  };

  const quotesMetrics = useMemo(() => {
    const total = quotesList.length;
    const active = quotesList.filter((q) => q.active !== false).length;
    const pinnedQuote = quotesList.find((q) => q.pinned);
    return { total, active, pinnedQuote };
  }, [quotesList]);

  const activeTodayQuote = useMemo(() => {
    return quotesMetrics.pinnedQuote || quotesList.find((q) => q.active !== false) || quotesList[0];
  }, [quotesMetrics, quotesList]);

  const handleAdminLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <Layout fullWidth hideNav>
      <div className="min-h-screen bg-sand-50 pb-20">
        {/* Dedicated Admin Header */}
        <header className="bg-primary-950 text-white border-b border-primary-900 sticky top-0 z-40 shadow-sm">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Link to="/admin" className="shrink-0 hover:opacity-90 transition-opacity">
                  <img src={logoWhite} alt="ilm essentials" className="h-7 w-auto object-contain" />
                </Link>
              </div>

              {/* Admin Actions & Profile */}
              <div className="flex items-center gap-2.5">
                <button
                  onClick={handleAdminLogout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 hover:text-white text-xs font-medium border border-white/10 transition-colors cursor-pointer"
                  title="Log out of administrator session"
                >
                  <LogOut size={14} />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Main Admin Content */}
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
          {/* Two-Column Admin Layout: Left Navigation Sidebar + Right Workspace */}
          <div className="flex flex-col lg:flex-row items-start gap-6">
            {/* Left Vertical Navigation Sidebar */}
            <aside className="w-full lg:w-60 xl:w-64 shrink-0 lg:sticky lg:top-24 space-y-4">
              <div className="bg-white rounded-2xl border border-sand-200 p-3 shadow-xs">
                <div className="px-3 py-2.5 mb-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">
                    Admin Portal Menu
                  </p>
                </div>
                <nav className="space-y-1">
                  {(() => {
                    // Attention-required badge counts ONLY (hidden when 0)
                    const recordedLessonIds = new Set(
                      (attendanceSessions || []).map((s) => s.lessonId || s.lesson_id).filter(Boolean)
                    );
                    const recordedTopics = new Set(
                      (attendanceSessions || [])
                        .map((s) => `${s.courseId || ''}::${String(s.topic || '').trim().toLowerCase()}`)
                        .filter((k) => !k.endsWith('::'))
                    );
                    const pendingAttendanceCount = (courses || []).reduce((acc, c) => {
                      const hasStudents = Array.isArray(c.enrolledStudentIds) && c.enrolledStudentIds.length > 0;
                      if (!hasStudents) return acc;
                      const courseLessons = (c.modules || []).flatMap((m) => m.lessons || []);
                      const unmarked = courseLessons.filter((les) => {
                        if (!les) return false;
                        if (recordedLessonIds.has(les.id)) return false;
                        const topicKey = `${c.id}::${String(les.title || '').trim().toLowerCase()}`;
                        if (recordedTopics.has(topicKey)) return false;
                        return true;
                      }).length;
                      return acc + unmarked;
                    }, 0);

                    const pendingAdmissionsCount = Array.isArray(sbApplications)
                      ? sbApplications.filter((a) => a.status === 'SUBMITTED' || a.status === 'UNDER_REVIEW').length
                      : 0;

                    return [
                      { id: 'pathways', label: 'Academic Pathways', icon: Compass },
                      { id: 'courses', label: 'Course Management', icon: BookOpen },
                      { id: 'assignments', label: 'Lessons', icon: FileText },
                      { id: 'students', label: 'Students', icon: Users },
                      { id: 'access', label: 'Lecture Access', icon: ShieldCheck },
                      {
                        id: 'attendance',
                        label: 'Attendance',
                        icon: ClipboardCheck,
                        attentionCount: pendingAttendanceCount,
                        attentionTitle: `${pendingAttendanceCount} lesson(s) pending attendance`,
                      },
                      { id: 'exam_results', label: 'Exam Results', icon: Award },
                      {
                        id: 'fees',
                        label: 'Accounts',
                        icon: CreditCard,
                        attentionCount: accountsSummary.pendingCount || 0,
                        attentionTitle: `${accountsSummary.pendingCount || 0} pending fee record(s)`,
                      },
                      { id: 'schedules', label: 'Schedule', icon: Calendar },
                      { id: 'instructors', label: 'Faculty', icon: GraduationCap },
                      {
                        id: 'applications',
                        label: 'Admissions',
                        icon: FileCheck,
                        attentionCount: pendingAdmissionsCount,
                        attentionTitle: `${pendingAdmissionsCount} admission application(s) awaiting review`,
                      },
                      { id: 'quotes', label: 'Quotes', icon: Quote },
                      { id: 'library', label: 'e-Library', icon: Library },
                      { id: 'communications', label: 'Communications', icon: Mail },
                      { id: 'history', label: 'History', icon: History },
                      ...(!allowedTabsSet ? [{ id: 'team', label: 'Admin Team', icon: UserCog }] : []),
                    ];
                  })()
                    .filter((tab) => isTabAllowed(tab.id))
                    .map((tab) => {
                    const IconComp = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setActiveTab(tab.id);
                          if (tab.id === 'attendance') setIsAttendanceModalOpen(false);
                          if (tab.id === 'fees') setIsBillingDrawerOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left ${
                          isActive
                            ? 'bg-primary-900 text-white shadow-sm'
                            : 'text-ink-600 hover:text-ink-950 hover:bg-sand-100/80'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <IconComp
                            size={17}
                            className={`shrink-0 ${
                              isActive ? 'text-gold-400' : 'text-ink-400'
                            }`}
                          />
                          <span className="truncate">{tab.label}</span>
                        </div>
                        {tab.attentionCount > 0 && (
                          <span
                            title={tab.attentionTitle}
                            className={`shrink-0 ml-2 text-[11px] px-2 py-0.5 rounded-full font-bold ${
                              isActive
                                ? 'bg-gold-500 text-primary-950'
                                : 'bg-amber-100 text-amber-900 border border-amber-200/80'
                            }`}
                          >
                            {tab.attentionCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </aside>

            {/* Right Main Content Panel */}
            <main className="flex-1 min-w-0 w-full space-y-6">
              {/* Tab 1: Course Management */}
              {activeTab === 'courses' && isTabAllowed('courses') && (
                <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-6 shadow-xs">
                  {/* Header & Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-sand-200/80">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                        Course Management
                      </h2>
                      <p className="text-xs text-ink-500 mt-1">
                        Manage semester courses, instructor assignments, delivery modes, and student rosters.
                      </p>
                    </div>

                    <Link
                      to={`/admin/courses/new${courseYearFilter !== 'all' ? `?year=${courseYearFilter}` : ''}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-semibold shadow-xs transition-colors shrink-0 cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Create Course</span>
                    </Link>
                  </div>

                  {/* Academic Year Switcher Menu */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-3 border-b border-sand-200/80">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-ink-500 uppercase tracking-wider mr-1 flex items-center gap-1.5">
                        <Calendar size={13} className="text-primary-800" />
                        Academic Year:
                      </span>
                      <button
                        type="button"
                        onClick={() => setCourseYearFilter('all')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                          courseYearFilter === 'all'
                            ? 'bg-primary-950 text-white shadow-xs'
                            : 'bg-sand-100/90 text-ink-700 hover:bg-sand-200/80 hover:text-ink-900'
                        }`}
                      >
                        <span>All Years</span>
                      </button>
                      {pathwayCalendarYears.map((yr) => {
                        const isSelected = String(courseYearFilter) === String(yr);
                        const removable = isRemovableFutureYear(yr);
                        return (
                          <div
                            key={yr}
                            className={`inline-flex items-center rounded-xl text-xs font-bold transition-all ${
                              isSelected
                                ? 'bg-primary-950 text-white shadow-xs'
                                : 'bg-sand-100/90 text-ink-700 hover:bg-sand-200/80 hover:text-ink-900'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setCourseYearFilter(yr);
                                setCourseCategoryFilter('all');
                              }}
                              className={`py-1.5 cursor-pointer ${removable ? 'pl-3.5 pr-1.5' : 'px-3.5'}`}
                            >
                              {yr}
                            </button>
                            {removable && (
                              <button
                                type="button"
                                onClick={() => handleRemoveEmptyFutureYear(yr)}
                                title={`Remove empty ${yr} year`}
                                className={`pr-2 pl-0.5 py-1.5 cursor-pointer opacity-70 hover:opacity-100 ${
                                  isSelected ? 'text-white' : 'text-ink-500 hover:text-red-700'
                                }`}
                              >
                                <X size={11} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {canAddNextYear && (
                        <button
                          type="button"
                          onClick={() => handleAddNextAcademicYear('courses')}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-dashed border-sand-300 hover:border-primary-600 text-ink-600 hover:text-primary-950 hover:bg-sand-50 transition-all flex items-center gap-1 cursor-pointer"
                          title={`Plan next academic year (${nextAllowedYear})`}
                        >
                          <Plus size={12} />
                          <span>Add {nextAllowedYear}</span>
                        </button>
                      )}
                    </div>
                    <div className="text-xs text-ink-500 font-medium">
                      Curriculum for{' '}
                      <strong className="text-ink-900">
                        {courseYearFilter === 'all' ? 'All Years' : `${courseYearFilter}`}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setCourseCategoryFilter('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                          courseCategoryFilter === 'all'
                            ? 'bg-primary-900 text-white'
                            : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                        }`}
                      >
                        All Pathways ({courses.filter((c) => courseYearFilter === 'all' || matchesCourseYear(c, courseYearFilter)).length})
                      </button>
                      {pathways
                        .filter((p) => {
                          if (courseYearFilter === 'all') return true;
                          const pYear = Number(p.academicYear || p.academic_year || 2026);
                          if (pYear === Number(courseYearFilter)) return true;
                          // Also include if any course in this year explicitly belongs to this pathway
                          return courses.some(
                            (c) =>
                              (c.category === p.slug || c.category === p.id || c.pathway_id === p.slug || c.pathway_id === p.id) &&
                              matchesCourseYear(c, courseYearFilter)
                          );
                        })
                        .map((p) => {
                        const count = courses.filter(
                          (c) =>
                            (c.category === p.slug || c.category === p.id || c.pathway_id === p.slug || c.pathway_id === p.id) &&
                            (courseYearFilter === 'all' || matchesCourseYear(c, courseYearFilter))
                        ).length;
                        return (
                          <button
                            key={p.id || p.slug}
                            onClick={() => setCourseCategoryFilter(p.slug || p.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              courseCategoryFilter === (p.slug || p.id)
                                ? 'bg-primary-900 text-white'
                                : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                            }`}
                          >
                            {p.name} ({count})
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-xs text-ink-500">
                      Showing <strong className="text-ink-800">{filteredCourses.length}</strong> active programs {courseYearFilter !== 'all' ? `for ${courseYearFilter}` : ''}
                    </div>
                  </div>

                  {/* Course Table */}
                  {filteredCourses.length === 0 ? (
                    <div className="py-12 text-center text-xs text-ink-500 border border-dashed border-sand-300 rounded-xl">
                      No courses found for {courseYearFilter === 'all' ? 'this pathway' : `${courseYearFilter}`}.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-sand-200">
                <table className="w-full text-left text-sm min-w-[760px]">
                  <thead className="bg-sand-100/70 text-ink-700 text-xs font-semibold uppercase tracking-wider border-b border-sand-200">
                    <tr>
                      <th className="py-3 px-4 min-w-[170px]">Program &amp; Title</th>
                      <th className="py-3 px-3 whitespace-nowrap">Instructor</th>
                      <th className="py-3 px-3 whitespace-nowrap">Format</th>
                      <th className="py-3 px-3 whitespace-nowrap">Enrollment</th>
                      <th className="py-3 px-3 whitespace-nowrap">Tuition Fee</th>
                      <th className="py-3 px-3 whitespace-nowrap">Status</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100 text-ink-800">
                    {getPagination('courses', filteredCourses, 20).paginatedItems.map((c) => {
                      const FormatIcon = getFormatIcon(c);
                      const isOnline = c.classCategory === 'online' || c.format === 'live-online' || c.format === 'online';
                      const isOnsite = c.classCategory === 'onsite' || c.format === 'on-site' || c.format === 'onsite';
                      const isHybrid = c.classCategory === 'hybrid' || c.format === 'hybrid';

                      const formatLabel = isHybrid
                        ? 'Online & Onsite'
                        : isOnsite
                        ? 'Onsite'
                        : 'Online';

                      const formatColor = isHybrid
                        ? 'bg-gold-100/90 text-gold-900 border-gold-300'
                        : isOnsite
                        ? 'bg-amber-100 text-amber-900 border-amber-200'
                        : 'bg-emerald-100 text-emerald-900 border-emerald-200';

                      return (
                        <tr key={c.id} className="hover:bg-sand-50/70 transition-colors">
                          <td className="py-3.5 px-4 min-w-[170px]">
                            <div className="font-bold text-ink-900 text-sm">{c.title}</div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="font-medium text-xs text-ink-800">{c.instructor}</div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-md font-semibold border ${formatColor}`}>
                              <FormatIcon size={12} />
                              {formatLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="text-xs font-semibold text-ink-800">
                              {c.enrolledCount} / {c.capacity} students
                            </div>
                            <div className="w-20 h-1.5 bg-sand-200 rounded-full mt-1.5 overflow-hidden">
                              <div
                                className="h-full bg-primary-600 rounded-full"
                                style={{ width: `${Math.min(100, (c.enrolledCount / c.capacity) * 100)}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="font-semibold text-xs text-ink-900">
                              {(() => {
                                const isFoundations =
                                  c.category === 'foundations' ||
                                  c.fee === 'Included in Ilm Foundations Program' ||
                                  c.fee === 'Ilm Foundations';

                                const feeTitle = isFoundations
                                  ? 'Ilm Foundations'
                                  : (c.fee && c.fee !== 'Included in Ilm Foundations Program' ? c.fee : 'PKR 12,000');

                                const semesterSubtitle = c.semester
                                  ? (typeof c.semester === 'number'
                                      ? `Semester ${c.semester}`
                                      : (String(c.semester).trim().toLowerCase().startsWith('semester')
                                          ? String(c.semester).trim()
                                          : `Semester ${c.semester}`))
                                  : (isFoundations
                                      ? (c.subtitle && c.subtitle.toLowerCase().includes('semester 2') ? 'Semester 2' : 'Semester 1')
                                      : 'Per Course');

                                return (
                                  <>
                                    <div>{feeTitle}</div>
                                    <div className={`text-[10px] font-normal ${isFoundations ? 'text-emerald-700' : 'text-ink-500'}`}>
                                      {semesterSubtitle}
                                    </div>
                                  </>
                                );
                              })()}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(c.id, c.status)}
                              title="Click to cycle status: Active / Upcoming / Draft"
                              className={`text-[11px] px-2.5 py-1 rounded-full font-bold transition-all cursor-pointer ${
                                c.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : c.status === 'Upcoming'
                                  ? 'bg-gold-100 text-gold-800 hover:bg-gold-200'
                                  : 'bg-sand-200 text-ink-600 hover:bg-sand-300'
                              }`}
                            >
                              {c.status}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                to={`/admin/courses/edit/${c.id}`}
                                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-sand-100 hover:bg-gold-100 text-gold-950 font-semibold border border-sand-200 transition-colors"
                                title="Edit course curriculum & schedule"
                              >
                                <Edit3 size={12} />
                                <span>Edit</span>
                              </Link>
                              <Link
                                to={`/course/${c.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg text-ink-500 hover:text-primary-800 hover:bg-sand-100 transition-colors"
                                title="Preview course room as student (Opens in new tab)"
                              >
                                <Eye size={14} />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setCourseActionModal({ open: true, mode: 'duplicate', course: c })}
                                className="p-1.5 rounded-lg text-ink-500 hover:text-primary-800 hover:bg-sand-100 transition-colors cursor-pointer"
                                title="Duplicate course content (no student data)"
                              >
                                <Copy size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setCourseActionModal({ open: true, mode: 'move', course: c })}
                                className="p-1.5 rounded-lg text-ink-500 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                                title="Move course to another Academic Pathway"
                              >
                                <ArrowLeftRight size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCourse(c.id, c.title)}
                                className="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                title="Delete course"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {filteredCourses.length > 0 && (() => {
              const pg = getPagination('courses', filteredCourses, 20);
              return (
                <PaginationBar
                  page={pg.page}
                  pageSize={pg.pageSize}
                  totalItems={pg.totalItems}
                  totalPages={pg.totalPages}
                  onPageChange={pg.onPageChange}
                  onPageSizeChange={pg.onPageSizeChange}
                  itemLabel="courses"
                />
              );
            })()}
          </div>
        )}

        {/* Tab: Lessons & Assignments Hub */}
        {activeTab === 'assignments' && (
          <div className="bg-white rounded-2xl border border-sand-200 p-6 shadow-xs">
            <AdminLessonsAssignmentsManager
              courses={courses}
              adminName={user?.name || 'Faculty Administrator'}
              initialCourseId={quickContentCourseId}
              autoOpenTrigger={quickContentTrigger}
              onContentChanged={refetchSbCourses}
            />
          </div>
        )}

        {/* Tab: Lecture Access Control */}
        {activeTab === 'access' && (
          <LectureAccessSection
            initialAcademicYear={courseYearFilter || 2026}
            availableYears={pathwayCalendarYears}
            coursesProp={courses}
            studentsProp={students}
            pathwaysProp={pathways}
            adminName={user?.name || 'Administrator'}
            onOverridesChanged={refetchSbAccessOverrides}
            onShowToast={(msg, isError = false) => {
              setAccessToast({
                title: isError ? 'Access Update Failed' : 'Access Updated',
                message: msg,
                type: isError ? 'error' : 'success',
              });
              setTimeout(() => setAccessToast(null), isError ? 5500 : 4000);
            }}
          />
        )}

          {/* Tab 2: Academic Pathways */}
          {activeTab === 'pathways' && isTabAllowed('pathways') && (
            <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-6 shadow-xs">
              {/* Header & Search / Add Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                    Academic Pathways
                  </h2>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="relative w-56 sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-400" />
                    <input
                      type="text"
                      value={pathwaySearch}
                      onChange={(e) => setPathwaySearch(e.target.value)}
                      placeholder="Search pathways..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenAddPathway}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0a3528] hover:bg-primary-900 text-white text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap"
                  >
                    <Plus size={14} />
                    Create New Pathway
                  </button>
                </div>
              </div>

              {/* Academic Year Switcher Menu */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-3 border-b border-sand-200/80">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-ink-500 uppercase tracking-wider mr-1 flex items-center gap-1.5">
                    <Calendar size={13} className="text-primary-800" />
                    Academic Year:
                  </span>
                  {pathwayCalendarYears.map((yr) => {
                    const isSelected = activePathwayYear === yr;
                    const removable = isRemovableFutureYear(yr);
                    return (
                      <div
                        key={yr}
                        className={`inline-flex items-center rounded-xl text-xs font-bold transition-all ${
                          isSelected
                            ? 'bg-primary-950 text-white shadow-xs'
                            : 'bg-sand-100/90 text-ink-700 hover:bg-sand-200/80 hover:text-ink-900'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActivePathwayYear(yr)}
                          className={`py-1.5 cursor-pointer ${removable ? 'pl-3.5 pr-1.5' : 'px-3.5'}`}
                        >
                          {yr}
                        </button>
                        {removable && (
                          <button
                            type="button"
                            onClick={() => handleRemoveEmptyFutureYear(yr)}
                            title={`Remove empty ${yr} year`}
                            className={`pr-2 pl-0.5 py-1.5 cursor-pointer opacity-70 hover:opacity-100 ${
                              isSelected ? 'text-white' : 'text-ink-500 hover:text-red-700'
                            }`}
                          >
                            <X size={11} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {canAddNextYear && (
                    <button
                      type="button"
                      onClick={() => handleAddNextAcademicYear('pathways')}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-dashed border-sand-300 hover:border-primary-600 text-ink-600 hover:text-primary-950 hover:bg-sand-50 transition-all flex items-center gap-1 cursor-pointer"
                      title={`Plan next academic year (${nextAllowedYear})`}
                    >
                      <Plus size={12} />
                      <span>Add {nextAllowedYear}</span>
                    </button>
                  )}
                </div>
                <div className="text-xs text-ink-500 font-medium">
                  Curriculum & Pathways for <strong className="text-ink-900">{activePathwayYear}</strong>
                </div>
              </div>

              {/* Grid of Pathway Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[...filteredPathways]
                  .sort((a, b) => {
                    const aMulti = a.programStructure === 'multi_semester' || a.type === 'cohort' || Number(a.semesters) > 1;
                    const bMulti = b.programStructure === 'multi_semester' || b.type === 'cohort' || Number(b.semesters) > 1;
                    if (aMulti && !bMulti) return -1;
                    if (!aMulti && bMulti) return 1;
                    return 0;
                  })
                  .map((p) => {
                    const pathwayCourses = courses.filter((c) => (c.category === p.slug || c.category === p.id || c.pathway_id === p.slug || c.pathway_id === p.id) && matchesCourseYear(c, activePathwayYear));
                    const isMultiSemester = p.programStructure === 'multi_semester' || p.type === 'cohort' || Number(p.semesters) > 1;

                    const getCourseSemester = (crs) => {
                      if (crs.semester_number != null) return Number(crs.semester_number);
                      if (typeof crs.semester === 'number') return crs.semester;
                      if (crs.semester) {
                        const match = String(crs.semester).match(/\d+/);
                        if (match) return Number(match[0]);
                      }
                      return 1;
                    };

                    const semesterCount = Math.max(
                      Number(p.semesters) || 2,
                      Array.isArray(p.semesterNames) ? p.semesterNames.length : 2
                    );
                    const semestersList = Array.from({ length: semesterCount }, (_, i) => {
                      const semNum = i + 1;
                      const semName = (Array.isArray(p.semesterNames) && p.semesterNames[i]) || `Semester ${semNum}`;
                      const semCourses = pathwayCourses.filter((c) => getCourseSemester(c) === semNum);
                      return { semNum, semName, semCourses };
                    });

                    return (
                      <div
                        key={p.id || p.slug}
                        className="rounded-2xl border border-sand-200 bg-white p-5 flex flex-col justify-between hover:shadow-card transition-all"
                      >
                        <div className="space-y-4">
                          {/* Pathway Header Row: Icon + Title + Count + Quick Actions */}
                          <div className="flex items-start justify-between gap-2 pb-3 border-b border-sand-100">
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className="h-10 w-10 rounded-xl bg-primary-50 border border-primary-200/70 flex items-center justify-center text-primary-900 shrink-0 shadow-2xs">
                                <Compass size={18} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h3 className="font-heading font-bold text-ink-900 text-sm sm:text-base leading-snug tracking-tight" title={p.name}>
                                  {p.name}
                                </h3>
                                <span className="text-xs text-ink-500 font-medium mt-0.5 block">
                                  {pathwayCourses.length} {pathwayCourses.length === 1 ? 'Course' : 'Courses'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0 pt-0.5">
                              <button
                                type="button"
                                onClick={() => handleTogglePathwayAdmissions(p)}
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                                  p.acceptingAdmissions !== false
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-sand-100 text-ink-500 border-sand-200 hover:bg-sand-200'
                                }`}
                                title="Toggle whether this pathway appears on the public /signup page"
                              >
                                {p.acceptingAdmissions !== false ? 'Admissions Open' : 'Admissions Closed'}
                              </button>
                              <button
                                type="button"
                                disabled={cloningPathwayId === p.id}
                                onClick={() => handleClonePathwayToNextYear(p, pathwayCourses)}
                                className="p-1.5 rounded-lg text-ink-400 hover:text-primary-900 hover:bg-primary-50 transition-colors cursor-pointer disabled:opacity-40"
                                title="Clone pathway & all its courses to next academic year (content only)"
                              >
                                <Copy size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTogglePathwayArchive(p)}
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg border transition-colors cursor-pointer ${
                                  (p.status || 'active').toLowerCase() === 'archived'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                    : 'bg-white text-ink-500 border-sand-200 hover:bg-sand-100'
                                }`}
                                title={(p.status || 'active').toLowerCase() === 'archived' ? 'Restore archived pathway' : 'Archive pathway'}
                              >
                                {(p.status || 'active').toLowerCase() === 'archived' ? 'Restore' : 'Archive'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditPathway(p)}
                                className="p-1.5 rounded-lg text-ink-400 hover:text-ink-900 hover:bg-sand-100 transition-colors cursor-pointer"
                                title="Edit pathway"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePathway(p.id || p.slug, p.name)}
                                className="p-1.5 rounded-lg text-ink-300 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                title="Delete pathway"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Multi-Semester Track with Dynamic Semesters and + Add Semester Option */}
                          {isMultiSemester ? (
                            <div className="space-y-4">
                              {semestersList.map(({ semNum, semName, semCourses }) => (
                                <div key={semNum} className="space-y-1.5 p-3 rounded-xl bg-sand-50/70 border border-sand-200/80">
                                  <div className="flex items-center justify-between gap-1">
                                    <div className="text-xs font-bold text-ink-800 truncate">
                                      {semName} <span className="font-normal text-ink-500">({semCourses.length} {semCourses.length === 1 ? 'course' : 'courses'})</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <Link
                                        to={`/admin/courses/new?category=${p.id || p.slug}&semester=${semNum}&year=${activePathwayYear}`}
                                        className="text-[11px] font-bold text-primary-900 hover:text-primary-950 inline-flex items-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap"
                                      >
                                        <Plus size={11} />
                                        <span>Add Course</span>
                                      </Link>
                                      {semestersList.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteSemesterFromPathway(p, semNum, semName)}
                                          className="p-1 rounded text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                                          title={`Delete ${semName}`}
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  {semCourses.length > 0 ? (
                                    <ol className="space-y-1.5 pt-1">
                                      {semCourses.map((crs, cIdx) => (
                                        <li
                                          key={crs.id}
                                          className="group flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-sand-200/90 text-xs font-medium text-ink-900 shadow-2xs hover:border-sand-300 transition-colors"
                                        >
                                          <div className="flex items-center gap-2 min-w-0 flex-1">
                                            <span className="w-5 h-5 rounded-full bg-sand-200 text-ink-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                                              {cIdx + 1}
                                            </span>
                                            <span className="truncate font-semibold" title={crs.title}>
                                              {crs.title}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity shrink-0">
                                            <Link
                                              to={`/admin/courses/edit/${crs.id}`}
                                              className="p-1 rounded text-ink-400 hover:text-ink-800 hover:bg-sand-100 transition-colors"
                                              title="Edit course"
                                            >
                                              <Edit3 size={11} />
                                            </Link>
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteCourse(crs.id, crs.title)}
                                              className="p-1 rounded text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                              title="Delete course"
                                            >
                                              <Trash2 size={11} />
                                            </button>
                                          </div>
                                        </li>
                                      ))}
                                    </ol>
                                  ) : (
                                    <div className="text-xs text-ink-400 italic py-1">No courses in {semName} for {activePathwayYear} yet</div>
                                  )}
                                </div>
                              ))}

                              {/* Option to Add New Semester to this Pathway */}
                              <button
                                type="button"
                                onClick={() => handleAddSemesterToPathway(p)}
                                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-primary-300 hover:border-primary-600 bg-primary-50/40 hover:bg-primary-50/80 text-primary-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                              >
                                <Plus size={13} />
                                <span>Add Semester {semestersList.length + 1}</span>
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {pathwayCourses.length > 0 ? (
                                <ol className="space-y-1.5">
                                  {pathwayCourses.map((crs, cIdx) => (
                                    <li
                                      key={crs.id}
                                      className="group flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-sand-50/90 border border-sand-200/90 text-xs font-medium text-ink-900 shadow-2xs hover:border-sand-300 transition-colors"
                                    >
                                      <div className="flex items-center gap-2 min-w-0 flex-1">
                                        <span className="w-5 h-5 rounded-full bg-sand-200 text-ink-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                                          {cIdx + 1}
                                        </span>
                                        <span className="truncate font-semibold" title={crs.title}>
                                          {crs.title}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity shrink-0">
                                        <Link
                                          to={`/admin/courses/edit/${crs.id}`}
                                          className="p-1 rounded text-ink-400 hover:text-ink-800 hover:bg-sand-200/70 transition-colors"
                                          title="Edit course"
                                        >
                                          <Edit3 size={11} />
                                        </Link>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteCourse(crs.id, crs.title)}
                                          className="p-1 rounded text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                          title="Delete course"
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                      </div>
                                    </li>
                                  ))}
                                </ol>
                              ) : (
                                <div className="text-xs text-ink-400 italic py-1">No courses in this track for {activePathwayYear} yet</div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Card Footer Actions: Add Course to curriculum */}
                        <div className="pt-3 mt-3 border-t border-sand-100 flex items-center">
                          <Link
                            to={`/admin/courses/new?category=${p.id || p.slug}&year=${activePathwayYear}`}
                            className="text-xs font-bold text-primary-900 hover:text-primary-950 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Plus size={14} />
                            <span>Add Course</span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}

                {filteredPathways.length === 0 && (
                  <div className="col-span-full py-12 text-center space-y-3 border border-dashed border-sand-300 rounded-2xl bg-sand-50/40">
                    <p className="text-xs text-ink-500">
                      {pathwaySearch
                        ? `No academic pathways found matching "${pathwaySearch}" for ${activePathwayYear}.`
                        : `No academic pathways created for ${activePathwayYear} yet.`}
                    </p>
                    {!pathwaySearch && (
                      <button
                        type="button"
                        onClick={handleOpenAddPathway}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0a3528] hover:bg-primary-900 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                      >
                        <Plus size={14} />
                        Create New Pathway for {activePathwayYear}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Students */}
          {activeTab === 'students' && isBulkUploadModalOpen && (
            <BulkUploadStudentsModal
              isOpen={true}
              onClose={() => setIsBulkUploadModalOpen(false)}
              existingStudents={students}
              pathways={pathways}
              courses={courses}
              batches={sbBatches}
              academicYears={pathwayCalendarYears}
              onEnrollStudent={enrollStudentCoursesSupabase}
              onComplete={async () => {
                await Promise.all([
                  refetchSbStudents ? refetchSbStudents() : Promise.resolve(),
                  refetchSbCourses ? refetchSbCourses() : Promise.resolve(),
                ]);
              }}
            />
          )}

          {activeTab === 'students' && !isBulkUploadModalOpen && (
            <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-4 shadow-xs">
              {/* Row 1: Header & Primary Action Buttons */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-sand-200/80">
                <div className="flex items-center gap-3.5">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200/70 flex items-center justify-center shrink-0">
                    <Users size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                        Students
                      </h2>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sand-100 text-ink-700 border border-sand-200">
                        {students.length.toLocaleString()} Total
                      </span>
                    </div>
                    <p className="text-xs text-ink-500 mt-0.5">
                      Showing <strong className="text-ink-800">{filteredStudents.length}</strong> of {students.length} students ·{' '}
                      <span className="text-emerald-700 font-medium">
                        {students.filter((s) => !s.isVideoRestricted).length} active accounts
                      </span>
                    </p>
                  </div>
                </div>

                {/* All 3 Action Buttons cleanly on one line */}
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsBulkUploadModalOpen(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white hover:bg-sand-100 text-primary-900 border border-sand-300 text-xs font-bold transition-all shadow-2xs cursor-pointer whitespace-nowrap"
                    title="Download CSV template & bulk import/enroll students"
                  >
                    <UploadCloud size={14} />
                    Bulk Upload CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEnrollModal('')}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <GraduationCap size={14} />
                    Enroll Student
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenAddStudent}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus size={14} />
                    Create New Student
                  </button>
                </div>
              </div>

              {/* Row 2: Unified Filters & Search Bar */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 p-2.5 rounded-xl bg-sand-50/80 border border-sand-200/80">
                <div className="flex items-center gap-2 flex-wrap">
                  <MinimalDropdown
                    value={studentYearFilter}
                    onChange={setStudentYearFilter}
                    options={sharedAcademicYearOptions}
                    placeholder="Year"
                    className="w-24 shrink-0"
                    menuWidth="w-32"
                    title="Filter by Academic Year"
                  />
                  <MinimalDropdown
                    value={studentPathwayFilter}
                    onChange={(val) => {
                      setStudentPathwayFilter(val);
                      setStudentCourseFilter('all');
                      setStudentSemesterFilter('all');
                    }}
                    options={sharedPathwayOptions}
                    placeholder="All Programs"
                    className="w-36 shrink-0"
                    menuWidth="w-52"
                    title="Filter by Academic Pathway / Program"
                  />
                  {(() => {
                    const activeP =
                      studentPathwayFilter !== 'all'
                        ? pathways.find((p) => p.id === studentPathwayFilter || p.slug === studentPathwayFilter)
                        : null;
                    const isCohortP = Boolean(
                      activeP &&
                        (activeP.type === 'cohort' ||
                          activeP.programStructure === 'multi_semester' ||
                          activeP.id === 'foundations' ||
                          activeP.slug === 'foundations')
                    );
                    if (isCohortP) {
                      const semCount = Math.max(
                        Number(activeP.semesters) || 1,
                        ...studentFilterCourses.map((c) => Number(c.semester_number) || 1)
                      );
                      const semOptions = [
                        { value: 'all', label: 'All Semesters' },
                        ...Array.from({ length: semCount }, (_, i) => ({
                          value: String(i + 1),
                          label: `Semester ${i + 1}`,
                        })),
                      ];
                      return (
                        <MinimalDropdown
                          value={studentSemesterFilter}
                          onChange={setStudentSemesterFilter}
                          options={semOptions}
                          placeholder="All Semesters"
                          className="w-36 shrink-0"
                          menuWidth="w-44"
                          title="Filter by Semester"
                        />
                      );
                    }
                    return (
                      <MinimalDropdown
                        value={studentCourseFilter}
                        onChange={setStudentCourseFilter}
                        options={studentCourseOptions}
                        placeholder="All Courses"
                        className="w-40 shrink-0"
                        menuWidth="w-64"
                        title="Filter by Course"
                      />
                    );
                  })()}
                  <MinimalDropdown
                    value={studentGroupFilter}
                    onChange={setStudentGroupFilter}
                    options={[
                      { value: 'all', label: 'All Groups' },
                      { value: 'online', label: 'Online Group' },
                      { value: 'onsite', label: 'On-site Group' },
                      { value: 'unenrolled', label: 'Unenrolled' },
                    ]}
                    placeholder="All Groups"
                    className="w-32 shrink-0"
                    menuWidth="w-44"
                    title="Filter by Course Delivery Group (Online / On-site)"
                  />
                </div>

                <div className="relative w-full xl:w-64 shrink-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search name, roll #, email..."
                    className="w-full h-9 pl-9 pr-4 py-2 rounded-xl border border-sand-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                </div>
              </div>

              {/* Students Table */}
              <div className="overflow-x-auto rounded-xl border border-sand-200">
                <table className="w-full text-left text-sm min-w-[680px]">
                  <thead className="bg-sand-100/70 text-ink-700 text-[11px] font-bold uppercase tracking-wider border-b border-sand-200">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">Student</th>
                      <th className="py-3 px-3 whitespace-nowrap">Enrollments</th>
                      <th className="py-3 px-3 whitespace-nowrap">Fee</th>
                      <th className="py-3 px-3 whitespace-nowrap">Access</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100 text-ink-800">
                    {getPagination('students', filteredStudents, 20).paginatedItems.map((std) => {
                      const stdEnrolls = Array.isArray(std.enrollments) ? std.enrollments : [];
                      const enrolledPathways = Array.from(
                        new Set(stdEnrolls.map((e) => e.pathwayName || e.pathwayId).filter(Boolean))
                      );

                      return (
                      <tr key={std.id} className="group hover:bg-sand-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEnrollModal(std.id)}
                              className="mt-0.5 p-1.5 rounded-lg bg-emerald-50/70 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100 border border-emerald-200/70 transition-colors cursor-pointer shrink-0"
                              title="Enroll student in course / manage groups"
                            >
                              <GraduationCap size={14} />
                            </button>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-sm text-ink-900 whitespace-nowrap">{std.name}</span>
                                {std.rollNumber && (
                                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-sand-100 text-ink-700 border border-sand-200 whitespace-nowrap">
                                    {std.rollNumber}
                                  </span>
                                )}
                                {std.gender && (
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap ${
                                      std.gender === 'female'
                                        ? 'bg-purple-50 text-purple-800 border border-purple-200'
                                        : 'bg-sky-50 text-sky-800 border border-sky-200'
                                    }`}
                                  >
                                    {std.gender === 'female' ? 'Sister' : 'Brother'}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-ink-500 mt-0.5">{std.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 max-w-[260px]">
                          {enrolledPathways.length === 0 ? (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sand-100 text-ink-500 border border-sand-200">
                                Not enrolled
                              </span>
                              <button
                                type="button"
                                onClick={() => handleOpenEnrollModal(std.id)}
                                className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                              >
                                + Enroll
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {enrolledPathways.map((pName) => (
                                <span
                                  key={pName}
                                  className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-sand-100/90 text-ink-800 border border-sand-200 text-xs font-semibold whitespace-nowrap"
                                >
                                  {pName}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                              std.feeStatus === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : std.feeStatus === 'Partial'
                                ? 'bg-amber-100 text-amber-800'
                                : std.feeStatus === 'Waived'
                                ? 'bg-sand-200 text-ink-700 border border-sand-300'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {std.feeStatus || 'Paid'}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {std.isVideoRestricted ? (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
                                <Lock size={10} className="text-red-600" />
                                <span>Restricted</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleStudentVideo(std.id, std.name, true)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-all cursor-pointer"
                                title={`Restricted by ${std.restrictedByAdminName || 'Admin'}. Click to restore video access.`}
                              >
                                <Unlock size={10} />
                                <span>Restore</span>
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 size={10} className="text-emerald-600" />
                                <span>Active</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleStudentVideo(std.id, std.name, false)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium text-ink-500 hover:text-red-700 hover:bg-red-50 border border-sand-200 transition-all cursor-pointer"
                                title="Video access is active. Click to restrict video access."
                              >
                                <Lock size={10} />
                                <span>Restrict</span>
                              </button>
                            </div>
                          )}
                          {std.isVideoRestricted && std.restrictedByAdminName && (
                            <div className="text-[9px] text-ink-400 mt-0.5">by {std.restrictedByAdminName}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditStudent(std)}
                              className="p-1.5 rounded-lg text-ink-600 hover:text-ink-950 hover:bg-sand-100 transition-colors cursor-pointer"
                              title="Edit student account"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudent(std.id, std.name)}
                              className="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Remove student account"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                    })}
                    {filteredStudents.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-ink-500">
                          No student accounts found matching your filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {(() => {
                const pg = getPagination('students', filteredStudents, 20);
                return (
                  <PaginationBar
                    page={pg.page}
                    pageSize={pg.pageSize}
                    totalItems={pg.totalItems}
                    totalPages={pg.totalPages}
                    onPageChange={pg.onPageChange}
                    onPageSizeChange={pg.onPageSizeChange}
                    itemLabel="students"
                  />
                );
              })()}
            </div>
          )}

          {/* Dedicated Attendance Management Section (Minimal) */}
          {activeTab === 'attendance' && (() => {
            // Only courses with Live Roll-Call Attendance enabled appear in Admin -> Attendance
            const attendanceYearCourses = courses.filter((c) => {
              if (c.trackAttendance === false || c.track_attendance === false) return false;
              const matchYear = attendanceYearFilter === 'all' || matchesCourseYear(c, attendanceYearFilter);
              const matchPathway = courseMatchesPathway(c, attendancePathwayFilter);
              const matchCourse = attendanceCourseFilter === 'all' || c.id === attendanceCourseFilter;
              return matchYear && matchPathway && matchCourse;
            });

            const filteredAttendanceCourses = attendanceYearCourses.filter((c) => {
              return (
                (c.title || '').toLowerCase().includes(attendanceSectionSearch.toLowerCase()) ||
                (c.instructor || '').toLowerCase().includes(attendanceSectionSearch.toLowerCase())
              );
            });

            const filteredAttendanceSessionsList = attendanceSessions.filter((sess) => {
              const matchSearch =
                (sess.topic || '').toLowerCase().includes(attendanceSectionSearch.toLowerCase()) ||
                (sess.courseTitle || '').toLowerCase().includes(attendanceSectionSearch.toLowerCase()) ||
                (sess.date || '').includes(attendanceSectionSearch);
              if (!matchSearch) return false;

              const course = courses.find((c) => c.id === sess.courseId);

              if (attendanceCourseFilter !== 'all' && sess.courseId !== attendanceCourseFilter) {
                return false;
              }
              if (attendancePathwayFilter !== 'all') {
                if (!course || !courseMatchesPathway(course, attendancePathwayFilter)) {
                  return false;
                }
              }

              if (attendanceYearFilter === 'all') return true;
              if (sess.date && sess.date.startsWith(String(attendanceYearFilter))) return true;
              if (course) return matchesCourseYear(course, attendanceYearFilter);
              return false;
            });

            // Pending Attendance Lessons (lessons in active courses with enrolled students that have no recorded attendance yet)
            const recordedLessonIds = new Set(
              (attendanceSessions || []).map((s) => s.lessonId || s.lesson_id).filter(Boolean)
            );
            const recordedTopics = new Set(
              (attendanceSessions || [])
                .map((s) => `${s.courseId || ''}::${String(s.topic || '').trim().toLowerCase()}`)
                .filter((k) => !k.endsWith('::'))
            );
            const pendingAttendanceLessons = [];
            attendanceYearCourses.forEach((c) => {
              const enrolledCount = Array.isArray(c.enrolledStudentIds) ? c.enrolledStudentIds.length : 0;
              if (enrolledCount === 0) return;
              (c.modules || []).forEach((mod) => {
                (mod.lessons || []).forEach((les) => {
                  if (!les) return;
                  // Exclude quizzes, midterm/final exams, and reading handouts from Pending Roll-Call Attendance
                  if (les.type && les.type !== 'video') return;
                  if (recordedLessonIds.has(les.id)) return;
                  const topicKey = `${c.id}::${String(les.title || '').trim().toLowerCase()}`;
                  if (recordedTopics.has(topicKey)) return;
                  pendingAttendanceLessons.push({
                    id: `${c.id}::${les.id}`,
                    lessonId: les.id,
                    lessonNumber: les.lessonNumber,
                    lessonTitle: les.title,
                    duration: les.duration || '',
                    moduleTitle: mod.title || '',
                    courseId: c.id,
                    courseTitle: c.title,
                    instructor: c.instructor || '—',
                    enrolledCount,
                    createdAt: les.created_at || les.createdAt || les.updated_at || c.created_at || null,
                    sortOrder: Number(les.sort_order ?? les.lessonNumber ?? 0),
                  });
                });
              });
            });

            // Sort most recent lesson first (descending by timestamp, tie-break by higher lesson/sort order)
            pendingAttendanceLessons.sort((a, b) => {
              const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
              const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
              if (tB !== tA) return tB - tA;
              return (b.sortOrder || 0) - (a.sortOrder || 0);
            });

            const filteredPendingLessons = pendingAttendanceLessons.filter((item) => {
              const q = attendanceSectionSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                (item.lessonTitle || '').toLowerCase().includes(q) ||
                (item.courseTitle || '').toLowerCase().includes(q) ||
                (item.moduleTitle || '').toLowerCase().includes(q) ||
                (item.instructor || '').toLowerCase().includes(q)
              );
            });

            const filteredReviewRequests = (sbAttendanceReviews || []).filter((rev) => {
              const course = courses.find((c) => c.id === rev.course_id);
              if (attendanceCourseFilter !== 'all' && rev.course_id !== attendanceCourseFilter) return false;
              if (attendancePathwayFilter !== 'all' && (!course || !courseMatchesPathway(course, attendancePathwayFilter))) {
                return false;
              }
              const q = attendanceSectionSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                (rev.student?.name || '').toLowerCase().includes(q) ||
                (rev.student?.email || '').toLowerCase().includes(q) ||
                (rev.course?.title || '').toLowerCase().includes(q) ||
                (rev.session?.topic || '').toLowerCase().includes(q) ||
                (rev.reason || '').toLowerCase().includes(q)
              );
            });
            const pendingReviewRequestsCount = filteredReviewRequests.filter((r) => r.status === 'pending').length;

            if (isAttendanceModalOpen) {
              const currentCourse = courses.find((c) => c.id === attendanceCourseId) || courses[0];
              const totalEnrolled = attendanceEnrolledStudents.length;
              const onsiteEnrolled = attendanceEnrolledStudents.filter((s) => (s.courseDeliveryMode || 'online') === 'onsite').length;
              const onlineEnrolled = attendanceEnrolledStudents.filter((s) => (s.courseDeliveryMode || 'online') === 'online').length;
              const presentCount = attendanceEnrolledStudents.filter((s) => (attendanceRecords[s.id] || 'present') === 'present').length;
              const lateCount = attendanceEnrolledStudents.filter((s) => attendanceRecords[s.id] === 'late').length;
              const absentCount = attendanceEnrolledStudents.filter((s) => attendanceRecords[s.id] === 'absent').length;
              const currentRatePct = totalEnrolled > 0 ? Math.round(((presentCount + lateCount * 0.75) / totalEnrolled) * 100) : 0;

              const filteredAttendanceStudents = attendanceEnrolledStudents.filter((s) => {
                const fmt = (s.courseDeliveryMode || 'online').toLowerCase();
                if (attendanceFormatFilter === 'all') return true;
                return fmt === attendanceFormatFilter;
              });

              const thisCourseSessions = attendanceSessions.filter((s) => s.courseId === attendanceCourseId);

              let courseAvgRate = null;
              if (thisCourseSessions.length > 0) {
                let sum = 0;
                thisCourseSessions.forEach((sess) => {
                  let p = 0, l = 0, a = 0;
                  if (sess.records) {
                    Object.values(sess.records).forEach((st) => {
                      if (st === 'present') p++;
                      else if (st === 'late') l++;
                      else if (st === 'absent') a++;
                    });
                  }
                  const tot = p + l + a;
                  sum += tot > 0 ? ((p + l * 0.75) / tot) * 100 : 100;
                });
                courseAvgRate = Math.round(sum / thisCourseSessions.length);
              }

              const unmatchedSessions = thisCourseSessions.filter((s) => {
                if (!s.topic) return true;
                const sTopic = s.topic.trim().toLowerCase();
                return !availableCourseLessons.some((l) => {
                  const lTitle = (l.title || '').trim().toLowerCase();
                  return sTopic === lTitle || sTopic.includes(lTitle) || lTitle.includes(sTopic);
                });
              });

              const pendingLessonsCount = availableCourseLessons.filter((l) => {
                const lTitle = (l.title || '').trim().toLowerCase();
                return !thisCourseSessions.some((s) => {
                  const sTopic = (s.topic || '').trim().toLowerCase();
                  return sTopic === lTitle || sTopic.includes(lTitle) || lTitle.includes(sTopic);
                });
              }).length;

              return (
                <div className="bg-white rounded-2xl border border-sand-200 shadow-xs overflow-hidden flex flex-col animate-in fade-in duration-200">
                  {/* FULL PAGE VIEW 1: COURSE LESSONS & ATTENDANCE HISTORY */}
                  {attendanceModalMode === 'lessons' && (
                    <>
                      <div className="px-6 py-4 bg-sand-50/90 border-b border-sand-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setIsAttendanceModalOpen(false)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-700 hover:text-ink-950 bg-white hover:bg-sand-100 border border-sand-300 px-3 py-1.5 rounded-xl transition-colors cursor-pointer shrink-0 shadow-2xs"
                            title="Back to Attendance Overview"
                          >
                            <ArrowLeft size={13} />
                            <span>Back</span>
                          </button>
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-900 to-primary-950 text-gold-300 border border-primary-800/80 flex items-center justify-center shadow-xs shrink-0">
                            <BookOpen size={18} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h2 className="text-base sm:text-lg font-heading font-bold text-ink-900">
                                {currentCourse?.title || 'Course Attendance'}
                              </h2>
                              <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-gold-50 text-gold-900 border border-gold-200/90 shadow-2xs">
                                {currentCourse?.category || 'Course'}
                              </span>
                            </div>
                            <p className="text-[11px] text-ink-500 mt-0.5">
                              Instructor: <strong className="font-semibold text-ink-800">{currentCourse?.instructor || 'Faculty Scholar'}</strong> • <span className="font-medium text-ink-700">{totalEnrolled} Enrolled</span> • Mode: <span className="capitalize font-semibold text-primary-900">{currentCourse?.format || 'Hybrid'}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <div className="relative">
                            <select
                              value={attendanceCourseId}
                              onChange={(e) => handleAttendanceCourseChange(e.target.value)}
                              className="appearance-none pl-3 pr-8 py-2 text-xs border border-sand-300 rounded-xl bg-white font-bold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 cursor-pointer max-w-[240px] truncate shadow-2xs"
                            >
                              {courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      <div className="px-6 py-3.5 bg-sand-50/40 border-b border-sand-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-white p-3 rounded-xl border border-sand-200/90 shadow-2xs">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500 flex items-center gap-1.5">
                            <BookOpen size={11} className="text-primary-800" />
                            Curriculum
                          </div>
                          <div className="text-sm font-bold text-ink-900 mt-1">{availableCourseLessons.length} Lessons</div>
                        </div>
                        <div className="bg-primary-50/50 p-3 rounded-xl border border-primary-200/70 shadow-2xs">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-primary-950 flex items-center gap-1.5">
                            <Check size={11} className="text-primary-800" />
                            Sessions Logged
                          </div>
                          <div className="text-sm font-bold text-primary-950 mt-1">{thisCourseSessions.length} Recorded</div>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-sand-200/90 shadow-2xs">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500 flex items-center gap-1.5">
                            <Clock size={11} className="text-ink-400" />
                            Unrecorded
                          </div>
                          <div className="text-sm font-bold text-ink-700 mt-1">{pendingLessonsCount} Pending</div>
                        </div>
                        <div className="bg-gold-50/60 p-3 rounded-xl border border-gold-200/80 shadow-2xs">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-gold-900 flex items-center gap-1.5">
                            <ShieldCheck size={11} className="text-gold-700" />
                            Attendance Rate
                          </div>
                          <div className={`text-sm font-bold mt-1 ${courseAvgRate !== null && courseAvgRate >= 85 ? 'text-primary-950' : 'text-gold-900'}`}>
                            {courseAvgRate !== null ? `${courseAvgRate}% Avg` : '—'}
                          </div>
                        </div>
                      </div>

                      <div className="px-6 border-b border-sand-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-5">
                          <button
                            type="button"
                            onClick={() => setAttendanceLessonsTab('lessons')}
                            className={`py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                              attendanceLessonsTab === 'lessons'
                                ? 'border-primary-900 text-primary-950'
                                : 'border-transparent text-ink-400 hover:text-ink-700'
                            }`}
                          >
                            Course Lessons ({availableCourseLessons.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttendanceLessonsTab('history')}
                            className={`py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                              attendanceLessonsTab === 'history'
                                ? 'border-primary-900 text-primary-950'
                                : 'border-transparent text-ink-400 hover:text-ink-700'
                            }`}
                          >
                            Session History ({thisCourseSessions.length})
                          </button>
                        </div>

                        <div className="flex items-center gap-2 py-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomTopic(true);
                              setAttendanceTopic('');
                              setEditingAttendanceSessionId(null);
                              setAttendanceModalMode('rollcall');
                              setAttendanceActiveTab('register');
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary-950 bg-primary-50/80 hover:bg-primary-100 border border-primary-200/80 px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-2xs"
                          >
                            <Plus size={12} />
                            <span>Custom Session</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAttendanceSessionId(null);
                              setAttendanceModalMode('rollcall');
                              setAttendanceActiveTab('upload');
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-700 bg-sand-100/90 hover:bg-sand-200/90 border border-sand-200 px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-2xs"
                          >
                            <UploadCloud size={12} />
                            <span>Upload Sheet</span>
                          </button>
                        </div>
                      </div>

                      <div className="p-6 space-y-4">
                        {attendanceLessonsTab === 'lessons' && (
                          <div className="space-y-3">
                            {availableCourseLessons.length === 0 ? (
                              <div className="p-8 text-center bg-sand-50 rounded-xl border border-sand-200 space-y-2">
                                <p className="text-xs text-ink-600 font-medium">
                                  No pre-configured syllabus lessons found for this course.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsCustomTopic(true);
                                    setAttendanceTopic('');
                                    setEditingAttendanceSessionId(null);
                                    setAttendanceModalMode('rollcall');
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold cursor-pointer"
                                >
                                  <Plus size={13} />
                                  Take Custom Roll Call
                                </button>
                              </div>
                            ) : (
                              availableCourseLessons.map((les, idx) => {
                                const matchedSessions = thisCourseSessions.filter((s) => {
                                  if (s.lessonId && les.id && s.lessonId === les.id) return true;
                                  if (!s.topic) return false;
                                  const sTopic = s.topic.trim().toLowerCase();
                                  const lTitle = (les.title || '').trim().toLowerCase();
                                  return sTopic === lTitle || sTopic.includes(lTitle) || lTitle.includes(sTopic);
                                });
                                const hasRecorded = matchedSessions.length > 0;
                                const latest = hasRecorded ? matchedSessions[matchedSessions.length - 1] : null;

                                let presentTotal = 0;
                                let lateTotal = 0;
                                let absentTotal = 0;
                                if (latest && latest.records) {
                                  Object.values(latest.records).forEach((st) => {
                                    if (st === 'present') presentTotal++;
                                    else if (st === 'late') lateTotal++;
                                    else if (st === 'absent') absentTotal++;
                                  });
                                }
                                const sessionRate = (presentTotal + lateTotal + absentTotal) > 0
                                  ? Math.round(((presentTotal + lateTotal * 0.75) / (presentTotal + lateTotal + absentTotal)) * 100)
                                  : null;

                                return (
                                  <div
                                    key={les.id || idx}
                                    className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                                      hasRecorded
                                        ? 'bg-primary-50/20 border-primary-200/80 hover:border-primary-300'
                                        : 'bg-white border-sand-200/90 hover:border-sand-300'
                                    }`}
                                  >
                                    <div className="flex items-start gap-3 min-w-0">
                                      <div
                                        className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                                          hasRecorded
                                            ? 'bg-primary-100 text-primary-950 border border-primary-200'
                                            : 'bg-sand-100 text-ink-600 border border-sand-200/90'
                                        }`}
                                      >
                                        {idx + 1}
                                      </div>
                                      <div className="min-w-0">
                                        <h4 className="text-xs sm:text-sm font-bold text-ink-900 truncate sm:whitespace-normal">
                                          {les.title}
                                        </h4>
                                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-ink-500">
                                          {les.duration && <span>{les.duration}</span>}
                                          {hasRecorded ? (
                                            <>
                                              <span>•</span>
                                              <span className="font-semibold text-primary-900">
                                                Recorded on {latest.date} ({latest.deliveryMode || 'hybrid'})
                                              </span>
                                              <span>•</span>
                                              <span className="font-bold text-ink-700">
                                                {presentTotal} Present • {absentTotal} Absent ({sessionRate}%)
                                              </span>
                                            </>
                                          ) : (
                                            <>
                                              <span>•</span>
                                              <span className="text-ink-400 italic">Not yet recorded</span>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                      {hasRecorded ? (
                                        <>
                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-100/90 text-primary-950 border border-primary-200/80 font-bold text-[10px]">
                                            <Check size={11} />
                                            Recorded
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleViewSessionAttendance(latest)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sand-300 bg-white hover:bg-sand-50 text-ink-800 hover:text-ink-950 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                                            title="View & inspect recorded student roll call for this lesson"
                                          >
                                            <Eye size={13} />
                                            View Attendance
                                          </button>
                                        </>
                                      ) : (
                                        <>
                                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-sand-100 text-ink-600 border border-sand-200/80 font-semibold text-[10px]">
                                            Pending
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleStartLessonAttendance(les)}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold transition-all shadow-xs hover:shadow cursor-pointer"
                                            title="Mark attendance for this lesson"
                                          >
                                            <ClipboardCheck size={13} />
                                            Mark Attendance
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                );
                              })
                            )}

                            {unmatchedSessions.length > 0 && (
                              <div className="pt-4 border-t border-sand-200 space-y-2.5 mt-4">
                                <div className="flex items-center justify-between">
                                  <h5 className="text-[11px] font-bold uppercase tracking-wider text-ink-600">
                                    Additional Recorded Sessions ({unmatchedSessions.length})
                                  </h5>
                                  <span className="text-[11px] text-ink-400">
                                    Custom or historical lectures recorded for this course
                                  </span>
                                </div>
                                {unmatchedSessions.map((sess) => {
                                  let presentTotal = 0;
                                  let absentTotal = 0;
                                  let lateTotal = 0;
                                  if (sess.records) {
                                    Object.values(sess.records).forEach((st) => {
                                      if (st === 'present') presentTotal++;
                                      else if (st === 'late') lateTotal++;
                                      else if (st === 'absent') absentTotal++;
                                    });
                                  }
                                  const sRate = (presentTotal + lateTotal + absentTotal) > 0
                                    ? Math.round(((presentTotal + lateTotal * 0.75) / (presentTotal + lateTotal + absentTotal)) * 100)
                                    : null;

                                  return (
                                    <div
                                      key={sess.id}
                                      className="p-4 bg-primary-50/20 rounded-xl border border-primary-200/70 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="p-2 rounded-xl bg-primary-100 text-primary-950 border border-primary-200 shrink-0">
                                          <Calendar size={14} />
                                        </div>
                                        <div className="truncate">
                                          <div className="font-bold text-ink-900 truncate">{sess.topic}</div>
                                          <div className="text-[11px] text-ink-500 mt-0.5">
                                            {sess.date} • {sess.deliveryMode || 'hybrid'} • {presentTotal} Present, {absentTotal} Absent ({sRate}%)
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-100/90 text-primary-950 border border-primary-200/80 font-bold text-[10px]">
                                          <Check size={11} />
                                          Recorded
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleViewSessionAttendance(sess)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sand-300 bg-white hover:bg-sand-50 text-ink-800 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                                        >
                                          <Eye size={12} />
                                          View Attendance
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            {(() => {
                              const pg = getPagination('attendanceRegister', filteredAttendanceStudents, 20);
                              return (
                                <PaginationBar
                                  page={pg.page}
                                  pageSize={pg.pageSize}
                                  totalItems={pg.totalItems}
                                  totalPages={pg.totalPages}
                                  onPageChange={pg.onPageChange}
                                  onPageSizeChange={pg.onPageSizeChange}
                                  itemLabel="students"
                                />
                              );
                            })()}
                          </div>
                        )}

                        {attendanceLessonsTab === 'history' && (
                          <div className="space-y-3">
                            {thisCourseSessions.length === 0 ? (
                              <div className="py-10 text-center text-xs text-ink-500">
                                No attendance sessions logged yet for this course. Click "Mark Attendance" on any lesson to record your first roll call.
                              </div>
                            ) : (
                              <div className="overflow-x-auto rounded-xl border border-sand-200">
                                <table className="w-full text-left text-sm min-w-[620px]">
                                  <thead className="bg-sand-100/70 text-ink-700 text-xs font-semibold uppercase tracking-wider border-b border-sand-200">
                                    <tr>
                                      <th className="py-2.5 px-3">Date</th>
                                      <th className="py-2.5 px-3">Lesson / Topic</th>
                                      <th className="py-2.5 px-3">Mode</th>
                                      <th className="py-2.5 px-3">Present / Absent</th>
                                      <th className="py-2.5 px-3">Rate</th>
                                      <th className="py-2.5 px-3 text-right">Actions</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-sand-200 text-xs">
                                    {thisCourseSessions.map((sess) => {
                                      let pCount = 0;
                                      let lCount = 0;
                                      let aCount = 0;
                                      if (sess.records) {
                                        Object.values(sess.records).forEach((st) => {
                                          if (st === 'present') pCount++;
                                          else if (st === 'late') lCount++;
                                          else if (st === 'absent') aCount++;
                                        });
                                      }
                                      const totalLogged = pCount + lCount + aCount;
                                      const rate = totalLogged > 0 ? Math.round(((pCount + lCount * 0.75) / totalLogged) * 100) : 0;

                                      return (
                                        <tr key={sess.id} className="hover:bg-sand-50/60 transition-colors">
                                          <td className="py-2.5 px-3 font-semibold text-ink-900 whitespace-nowrap">
                                            {sess.date}
                                          </td>
                                          <td className="py-2.5 px-3 text-ink-900 font-medium max-w-xs truncate">
                                            {sess.topic}
                                          </td>
                                          <td className="py-2.5 px-3 uppercase text-[10px] font-bold text-ink-600 whitespace-nowrap">
                                            {sess.deliveryMode || 'hybrid'}
                                          </td>
                                          <td className="py-2.5 px-3 text-ink-700 whitespace-nowrap">
                                            <span className="font-semibold text-emerald-800">{pCount} Present</span>
                                            {lCount > 0 && <span className="ml-1 text-amber-700 font-semibold">• {lCount} Late</span>}
                                            {aCount > 0 && <span className="ml-1 text-rose-700 font-semibold">• {aCount} Absent</span>}
                                          </td>
                                          <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                                            <span className={rate >= 85 ? 'text-emerald-800' : 'text-amber-800'}>
                                              {rate}%
                                            </span>
                                          </td>
                                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                            <div className="flex items-center justify-end gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => handleViewSessionAttendance(sess)}
                                                className="px-2.5 py-1 rounded-md bg-sand-100 hover:bg-sand-200 text-ink-800 font-bold text-[11px] transition-colors cursor-pointer"
                                              >
                                                View / Edit
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleDeleteAttendanceSession(sess.id)}
                                                className="p-1 rounded-md text-ink-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                                                title="Delete session"
                                              >
                                                <Trash2 size={13} />
                                              </button>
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
                      </div>

                      {attendanceToast && (
                        <div className="px-6 py-3 bg-primary-50/70 border-t border-primary-200 text-xs font-bold text-primary-900">
                          • {attendanceToast}
                        </div>
                      )}
                    </>
                  )}

                  {/* FULL PAGE VIEW 2: DAILY ROLL CALL / ATTENDANCE REGISTER */}
                  {attendanceModalMode === 'rollcall' && (
                    <>
                      <div className="px-6 py-4 bg-sand-50 border-b border-sand-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setAttendanceModalMode('lessons');
                              setEditingAttendanceSessionId(null);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-700 hover:text-ink-900 bg-white hover:bg-sand-100 border border-sand-300 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                            title="Return to course lessons list"
                          >
                            <ArrowLeft size={13} />
                            Back to Lessons
                          </button>
                          <div>
                            <h2 className="text-base font-heading font-bold text-ink-900">
                              {editingAttendanceSessionId ? 'View / Edit Lesson Attendance' : 'Mark Lesson Attendance'}
                            </h2>
                            <p className="text-[11px] text-ink-500">
                              {currentCourse?.title} • {attendanceTopic || 'Selected Lesson'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setIsAttendanceModalOpen(false);
                            setEditingAttendanceSessionId(null);
                          }}
                          className="text-xs font-semibold text-ink-600 hover:text-ink-900 px-3 py-1.5 rounded-lg hover:bg-sand-200/70 transition-colors cursor-pointer"
                        >
                          All Courses Overview
                        </button>
                      </div>

                      <div className="p-5 bg-sand-50/40 border-b border-sand-200 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-500 block mb-1">
                              Course
                            </label>
                            <select
                              value={attendanceCourseId}
                              onChange={(e) => handleAttendanceCourseChange(e.target.value)}
                              className="w-full px-2.5 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                            >
                              {courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-500 block mb-1">
                              Batch / Intake
                            </label>
                            <select
                              value={attendanceCohortId}
                              onChange={(e) => setAttendanceCohortId(e.target.value)}
                              className="w-full px-2.5 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                            >
                              {Array.isArray(sbBatches) && sbBatches.filter((b) => b.status !== 'archived').map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                              {(!sbBatches || sbBatches.length === 0) && (
                                <>
                                  <option value="foundations_sem1">Ilm Foundations • Fall 2026</option>
                                  <option value="cohort_2026">General Cohort 2026</option>
                                </>
                              )}
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-500 block mb-1">
                              Date
                            </label>
                            <input
                              type="date"
                              value={attendanceDate}
                              onChange={(e) => setAttendanceDate(e.target.value)}
                              className="w-full px-2.5 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 cursor-pointer"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-500 block mb-1">
                              Delivery Mode
                            </label>
                            <select
                              value={attendanceDeliveryMode}
                              onChange={(e) => setAttendanceDeliveryMode(e.target.value)}
                              className="w-full px-2.5 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                            >
                              <option value="hybrid">Hybrid (Both)</option>
                              <option value="onsite">Onsite (DHA)</option>
                              <option value="online">Online (Meet)</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-ink-500">
                              Lecture / Topic
                            </label>
                            {availableCourseLessons.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = !isCustomTopic;
                                  setIsCustomTopic(next);
                                  if (next) {
                                    setAttendanceTopic('');
                                  } else if (availableCourseLessons[0]) {
                                    setAttendanceTopic(availableCourseLessons[0].title);
                                  }
                                }}
                                className="text-[10px] text-primary-800 hover:underline font-semibold cursor-pointer"
                              >
                                {isCustomTopic ? '← Select from Course Lessons' : '+ Custom Topic'}
                              </button>
                            )}
                          </div>

                          {!isCustomTopic && availableCourseLessons.length > 0 ? (
                            <select
                              value={attendanceTopic}
                              onChange={(e) => setAttendanceTopic(e.target.value)}
                              className="w-full px-2.5 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                            >
                              {availableCourseLessons.map((l, i) => (
                                <option key={l.id || i} value={l.title}>
                                  {l.title}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={attendanceTopic}
                              onChange={(e) => setAttendanceTopic(e.target.value)}
                              className="w-full px-2.5 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                            />
                          )}
                        </div>
                      </div>

                      <div className="px-6 border-b border-sand-200 bg-white flex items-center justify-between">
                        <div className="flex items-center gap-5">
                          <button
                            type="button"
                            onClick={() => setAttendanceActiveTab('register')}
                            className={`py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                              attendanceActiveTab === 'register'
                                ? 'border-primary-900 text-primary-950'
                                : 'border-transparent text-ink-400 hover:text-ink-700'
                            }`}
                          >
                            Roll Call ({totalEnrolled})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttendanceActiveTab('upload')}
                            className={`py-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
                              attendanceActiveTab === 'upload'
                                ? 'border-primary-900 text-primary-950'
                                : 'border-transparent text-ink-400 hover:text-ink-700'
                            }`}
                          >
                            Upload Sheet
                            {attendanceParseResult && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="p-6 space-y-4">
                        {attendanceActiveTab === 'register' && (
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                              <div className="flex items-center gap-1 bg-sand-100 p-0.5 rounded-lg">
                                <button
                                  type="button"
                                  onClick={() => setAttendanceFormatFilter('all')}
                                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                                    attendanceFormatFilter === 'all'
                                      ? 'bg-white text-ink-900 shadow-xs font-bold'
                                      : 'text-ink-600 hover:text-ink-900'
                                  }`}
                                >
                                  All ({totalEnrolled})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAttendanceFormatFilter('onsite')}
                                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                                    attendanceFormatFilter === 'onsite'
                                      ? 'bg-white text-ink-900 shadow-xs font-bold'
                                      : 'text-ink-600 hover:text-ink-900'
                                  }`}
                                >
                                  Onsite ({onsiteEnrolled})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAttendanceFormatFilter('online')}
                                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                                    attendanceFormatFilter === 'online'
                                      ? 'bg-white text-ink-900 shadow-xs font-bold'
                                      : 'text-ink-600 hover:text-ink-900'
                                  }`}
                                >
                                  Online ({onlineEnrolled})
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleMarkAllAttendance('present', 'all')}
                                  className="text-[11px] font-bold text-primary-900 hover:text-primary-950 px-2.5 py-1 rounded-lg bg-primary-50/80 hover:bg-primary-100 border border-primary-200/70 transition-colors cursor-pointer"
                                >
                                  Mark All Present
                                </button>
                                <span className="text-sand-300">•</span>
                                <button
                                  type="button"
                                  onClick={() => handleMarkAllAttendance('absent', 'all')}
                                  className="text-[11px] font-bold text-rose-700 hover:text-rose-900 px-2.5 py-1 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  Mark All Absent
                                </button>
                              </div>
                            </div>

                            {totalEnrolled === 0 ? (
                              <div className="p-6 text-center text-xs text-ink-500 bg-sand-50 rounded-xl">
                                No students enrolled in this course.
                              </div>
                            ) : (
                              <div className="divide-y divide-sand-100 rounded-xl border border-sand-200 overflow-hidden">
                                {getPagination('attendanceRegister', filteredAttendanceStudents, 20).paginatedItems.map((std) => {
                                  const status = attendanceRecords[std.id] || 'present';
                                  const initial = (std.name || 'S').charAt(0).toUpperCase();

                                  return (
                                    <div
                                      key={std.id}
                                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-sand-50/50 transition-colors"
                                    >
                                      <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-8 h-8 rounded-full bg-sand-200 text-ink-800 font-bold flex items-center justify-center text-xs shrink-0">
                                          {initial}
                                        </div>
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-xs font-bold text-ink-900 truncate">{std.name}</span>
                                            <span
                                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                                std.courseDeliveryMode === 'onsite'
                                                  ? 'bg-amber-100 text-amber-900'
                                                  : 'bg-sky-100 text-sky-900'
                                              }`}
                                            >
                                              {std.courseDeliveryMode === 'onsite' ? 'On-site' : 'Online'}
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-ink-400 truncate">{std.email}</div>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => handleSetStudentAttendance(std.id, 'present')}
                                          className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                            status === 'present'
                                              ? 'bg-primary-900 text-white font-bold shadow-xs'
                                              : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                                          }`}
                                        >
                                          Present
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleSetStudentAttendance(std.id, 'late')}
                                          className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                            status === 'late'
                                              ? 'bg-gold-500 text-white font-bold shadow-xs'
                                              : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                                          }`}
                                        >
                                          Late
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleSetStudentAttendance(std.id, 'absent')}
                                          className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                            status === 'absent'
                                              ? 'bg-rose-600 text-white font-bold shadow-xs'
                                              : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                                          }`}
                                        >
                                          Absent
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            {(() => {
                              const pg = getPagination('attendanceRegister', filteredAttendanceStudents, 20);
                              return (
                                <PaginationBar
                                  page={pg.page}
                                  pageSize={pg.pageSize}
                                  totalItems={pg.totalItems}
                                  totalPages={pg.totalPages}
                                  onPageChange={pg.onPageChange}
                                  onPageSizeChange={pg.onPageSizeChange}
                                  itemLabel="students"
                                />
                              );
                            })()}
                          </div>
                        )}

                        {attendanceActiveTab === 'upload' && (
                          <div className="space-y-3.5 text-xs">
                            <div className="p-3 bg-sand-50 rounded-xl border border-sand-200 text-ink-600">
                              Upload or paste Google Meet CSV attendance. Attendees will automatically match by email/name.
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <label className="p-4 rounded-xl border-2 border-dashed border-sand-300 hover:border-sand-400 flex flex-col items-center justify-center text-center cursor-pointer space-y-1.5 transition-colors">
                                <UploadCloud size={20} className="text-ink-400" />
                                <span className="font-semibold text-ink-800">Upload CSV file</span>
                                <span className="text-[10px] text-ink-400">Google Meet or Roll-call CSV</span>
                                <input
                                  type="file"
                                  accept=".csv,.tsv,.txt"
                                  onChange={handleAttendanceFileUpload}
                                  className="hidden"
                                />
                              </label>

                              <div className="space-y-1.5">
                                <textarea
                                  rows={4}
                                  value={attendanceSheetText}
                                  onChange={(e) => setAttendanceSheetText(e.target.value)}
                                  placeholder="Or paste attendee emails or CSV rows here..."
                                  className="w-full p-2.5 text-xs font-mono border border-sand-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                />
                                <button
                                  type="button"
                                  onClick={handleParseAttendanceSheet}
                                  disabled={!attendanceSheetText.trim()}
                                  className="w-full py-1.5 px-3 text-xs font-bold rounded-lg bg-sand-200 hover:bg-sand-300 text-ink-800 transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  Parse Pasted Text
                                </button>
                              </div>
                            </div>

                            {attendanceParseResult && (
                              <div className="p-3.5 bg-sand-50 rounded-xl border border-sand-200 space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-xs text-ink-900">
                                    Matched: {attendanceParseResult.matched.length} of {totalEnrolled} enrolled
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleApplyParsedAttendance('safe_hybrid')}
                                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
                                    >
                                      Sync Online (Keep Onsite)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleApplyParsedAttendance('all')}
                                      className="px-2.5 py-1 rounded-lg bg-sand-200 hover:bg-sand-300 text-ink-800 font-semibold text-xs transition-colors cursor-pointer"
                                    >
                                      Full Override
                                    </button>
                                  </div>
                                </div>

                                {attendanceParseResult.unmatchedRows?.length > 0 && (
                                  <div className="pt-2.5 border-t border-sand-200 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-1.5">
                                        <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                                        <span className="text-xs font-bold text-amber-900">
                                          {attendanceParseResult.unmatchedRows.length} Unmatched {attendanceParseResult.unmatchedRows.length === 1 ? 'Attendee' : 'Attendees'} (Not in Course Roster)
                                        </span>
                                      </div>
                                      <span className="text-[11px] text-ink-500">
                                        Ask in class to identify students who joined with alternate emails
                                      </span>
                                    </div>
                                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                                      {attendanceParseResult.unmatchedRows.map((unmatched, uIdx) => (
                                        <div
                                          key={uIdx}
                                          className="flex items-center justify-between px-2.5 py-1.5 bg-white border border-sand-200 rounded-lg text-xs"
                                        >
                                          <div className="flex items-center gap-2 min-w-0">
                                            <div className="w-5 h-5 rounded-full bg-sand-100 text-ink-600 font-bold text-[10px] flex items-center justify-center shrink-0">
                                              {(unmatched.detectedName?.[0] || unmatched.detectedEmail?.[0] || '?').toUpperCase()}
                                            </div>
                                            <div className="truncate">
                                              <span className="font-semibold text-ink-900">
                                                {unmatched.detectedName || 'Unknown Name'}
                                              </span>
                                              {unmatched.detectedEmail && (
                                                <span className="ml-1.5 text-ink-500 font-mono text-[11px]">
                                                  &lt;{unmatched.detectedEmail}&gt;
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setAttendanceActiveTab('register');
                                              setAttendanceToast(`Check roster for: ${unmatched.detectedName || unmatched.detectedEmail}`);
                                              setTimeout(() => setAttendanceToast(''), 4000);
                                            }}
                                            className="ml-2 px-2 py-0.5 text-[11px] font-semibold text-primary-900 bg-sand-100 hover:bg-sand-200 rounded transition-colors shrink-0 cursor-pointer"
                                          >
                                            Mark in Roll Call &rarr;
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="px-6 py-3.5 bg-sand-50 border-t border-sand-200 flex items-center justify-between">
                        <div className="text-xs text-ink-600 font-medium">
                          {presentCount} of {totalEnrolled} Present ({currentRatePct}%)
                          {attendanceToast && (
                            <span className="ml-2 font-bold text-emerald-800">
                              • {attendanceToast}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAttendanceModalMode('lessons');
                              setEditingAttendanceSessionId(null);
                            }}
                            className="px-3.5 py-1.5 rounded-lg text-ink-600 hover:bg-sand-200/80 text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Back to Lessons
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveAttendance}
                            className="px-5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs hover:shadow transition-all cursor-pointer"
                          >
                            {editingAttendanceSessionId ? 'Save & Update Session' : 'Save Attendance'}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            }

            return (
              <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-5 shadow-xs animate-in fade-in duration-200">
                {/* Header Toolbar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-sand-200/80">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                      Attendance
                    </h2>
                    <p className="text-xs text-ink-500 mt-0.5">
                      Record daily roll calls and track student attendance rates.
                    </p>
                  </div>
                </div>

                {/* Minimal Year, Program & Course Filter Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-3 border-b border-sand-200/80">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <MinimalDropdown
                      value={attendanceYearFilter}
                      onChange={setAttendanceYearFilter}
                      options={sharedAcademicYearOptions}
                      placeholder="Academic Year"
                      className="w-28 shrink-0"
                      menuWidth="w-36"
                      title="Filter by Academic Year"
                    />
                    <MinimalDropdown
                      value={attendancePathwayFilter}
                      onChange={setAttendancePathwayFilter}
                      options={sharedPathwayOptions}
                      placeholder="All Programs"
                      className="w-36 shrink-0"
                      menuWidth="w-52"
                      title="Filter by Academic Pathway / Program"
                    />
                    <MinimalDropdown
                      value={attendanceCourseFilter}
                      onChange={setAttendanceCourseFilter}
                      options={attendanceCourseOptions}
                      placeholder="All Courses"
                      className="w-44 shrink-0"
                      menuWidth="w-64"
                      title="Filter by Course"
                    />
                  </div>
                  <div className="text-xs text-ink-500 font-medium shrink-0 whitespace-nowrap">
                    Attendance for{' '}
                    <strong className="text-ink-900">
                      {attendanceYearFilter === 'all' ? 'All Years' : `${attendanceYearFilter}`}
                    </strong>
                  </div>
                </div>

                {/* Minimal Tab Switcher & Filter Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {/* Clean Tab Pills */}
                  <div className="flex items-center gap-1 bg-sand-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setAttendanceSectionTab('courses');
                        setAttendanceSectionSearch('');
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        attendanceSectionTab === 'courses'
                          ? 'bg-white text-ink-900 shadow-xs font-bold'
                          : 'text-ink-600 hover:text-ink-900'
                      }`}
                    >
                      By Course ({attendanceYearCourses.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttendanceSectionTab('pending');
                        setAttendanceSectionSearch('');
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        attendanceSectionTab === 'pending'
                          ? 'bg-white text-ink-900 shadow-xs font-bold'
                          : 'text-ink-600 hover:text-ink-900'
                      }`}
                    >
                      <span>Pending</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                          pendingAttendanceLessons.length > 0
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-sand-200 text-ink-600'
                        }`}
                      >
                        {pendingAttendanceLessons.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttendanceSectionTab('sessions');
                        setAttendanceSectionSearch('');
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        attendanceSectionTab === 'sessions'
                          ? 'bg-white text-ink-900 shadow-xs font-bold'
                          : 'text-ink-600 hover:text-ink-900'
                      }`}
                    >
                      Sessions Log ({filteredAttendanceSessionsList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttendanceSectionTab('reviews');
                        setAttendanceSectionSearch('');
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        attendanceSectionTab === 'reviews'
                          ? 'bg-white text-ink-900 shadow-xs font-bold'
                          : 'text-ink-600 hover:text-ink-900'
                      }`}
                    >
                      <span>Review Requests</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                          pendingReviewRequestsCount > 0
                            ? 'bg-rose-100 text-rose-900'
                            : 'bg-sand-200 text-ink-600'
                        }`}
                      >
                        {pendingReviewRequestsCount}
                      </span>
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-400" />
                    <input
                      type="text"
                      value={attendanceSectionSearch}
                      onChange={(e) => setAttendanceSectionSearch(e.target.value)}
                      placeholder={
                        attendanceSectionTab === 'courses'
                          ? 'Search courses or faculty...'
                          : attendanceSectionTab === 'pending'
                          ? 'Search pending lessons or courses...'
                          : attendanceSectionTab === 'reviews'
                          ? 'Search student, course, or reason...'
                          : 'Search sessions by topic or date...'
                      }
                      className="w-full pl-9 pr-4 py-1.5 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                {/* TAB 1: COURSES TABLE */}
                {attendanceSectionTab === 'courses' && (
                  <div className="overflow-x-auto rounded-xl border border-sand-200">
                    <table className="w-full text-left text-sm min-w-[720px]">
                      <thead className="bg-sand-100/70 text-ink-700 text-xs font-semibold uppercase tracking-wider border-b border-sand-200">
                        <tr>
                          <th className="py-3 px-4">Course</th>
                          <th className="py-3 px-4">Instructor</th>
                          <th className="py-3 px-4">Format</th>
                          <th className="py-3 px-4">Enrolled</th>
                          <th className="py-3 px-4">Sessions</th>
                          <th className="py-3 px-4">Attendance Rate</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-200">
                        {filteredAttendanceCourses.map((c) => {
                          const enrolledIds = getCourseEnrolledIdsFromState(c);
                          const courseSessions = attendanceSessions.filter((s) => s.courseId === c.id);

                          let courseAvg = null;
                          if (courseSessions.length > 0) {
                            let totalPresent = 0;
                            let totalPossible = 0;
                            courseSessions.forEach((sess) => {
                              const recs = sess.records || {};
                              Object.values(recs).forEach((val) => {
                                totalPossible += 1;
                                if (val === 'present') totalPresent += 1;
                                else if (val === 'late') totalPresent += 0.75;
                              });
                            });
                            if (totalPossible > 0) {
                              courseAvg = Math.round((totalPresent / totalPossible) * 100);
                            }
                          }

                          return (
                            <tr key={c.id} className="hover:bg-sand-50/60 transition-colors">
                              <td className="py-3 px-4">
                                <div className="text-xs font-bold text-ink-900">{c.title}</div>
                                <span className="text-[10px] text-ink-400 capitalize">{c.category || 'Course'}</span>
                              </td>
                              <td className="py-3 px-4 text-xs text-ink-600">
                                {c.instructor || 'Faculty'}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-sand-100 text-ink-700 border border-sand-200">
                                  {c.classCategory === 'onsite' ? 'Onsite' : c.classCategory === 'hybrid' ? 'Hybrid' : 'Online'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs font-semibold text-ink-800 whitespace-nowrap">
                                {enrolledIds.length === 1 ? '1 Student' : `${enrolledIds.length} Students`}
                              </td>
                              <td className="py-3 px-4 text-xs text-ink-600 whitespace-nowrap">
                                {courseSessions.length === 1 ? '1 Session' : `${courseSessions.length} Sessions`}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                {courseAvg !== null ? (
                                  <span
                                    className={`text-xs font-bold ${
                                      courseAvg >= 85
                                        ? 'text-emerald-800'
                                        : courseAvg >= 75
                                        ? 'text-amber-700'
                                        : 'text-rose-700'
                                    }`}
                                  >
                                    {courseAvg}%
                                  </span>
                                ) : (
                                  <span className="text-xs text-ink-400 font-normal">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleOpenAttendanceModal(c.id)}
                                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-primary-900 hover:bg-primary-800 text-white transition-colors cursor-pointer"
                                >
                                  Mark Attendance
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                        {filteredAttendanceCourses.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-xs text-ink-500">
                              No courses found for {attendanceYearFilter === 'all' ? 'attendance tracking' : `${attendanceYearFilter}`}.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* TAB 2: PENDING ATTENDANCE LESSONS */}
                {attendanceSectionTab === 'pending' && (
                  <>
                    <div className="overflow-x-auto rounded-xl border border-sand-200">
                      <table className="w-full text-left text-sm min-w-[700px]">
                        <thead className="bg-sand-100/70 text-ink-700 text-xs font-semibold uppercase tracking-wider border-b border-sand-200">
                          <tr>
                            <th className="py-3 px-4">Lesson</th>
                            <th className="py-3 px-4">Course</th>
                            <th className="py-3 px-4">Faculty</th>
                            <th className="py-3 px-4 text-center">Enrolled</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sand-200">
                          {getPagination('attendancePending', filteredPendingLessons, 20).paginatedItems.map((item) => (
                            <tr key={item.id} className="hover:bg-sand-50/60 transition-colors">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-xs text-ink-900">
                                  {item.lessonNumber ? `Lesson ${item.lessonNumber}: ` : ''}
                                  {item.lessonTitle}
                                </div>
                                <div className="text-[11px] text-ink-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                                  {item.moduleTitle && <span>{item.moduleTitle}</span>}
                                  {item.createdAt && (
                                    <span>
                                      {item.moduleTitle ? '· ' : ''}
                                      {new Date(item.createdAt).toLocaleDateString('en-GB', {
                                        day: 'numeric',
                                        month: 'short',
                                        year: 'numeric',
                                      })}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs font-semibold text-ink-800 whitespace-nowrap">
                                {item.courseTitle}
                              </td>
                              <td className="py-3 px-4 text-xs text-ink-600 whitespace-nowrap">
                                {item.instructor}
                              </td>
                              <td className="py-3 px-4 text-xs text-center font-bold text-ink-700 whitespace-nowrap">
                                {item.enrolledCount}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOpenAttendanceModal(item.courseId, null, 'rollcall', item.lessonTitle)
                                  }
                                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-primary-900 hover:bg-primary-800 text-white transition-colors cursor-pointer"
                                >
                                  Mark Attendance
                                </button>
                              </td>
                            </tr>
                          ))}
                          {filteredPendingLessons.length === 0 && (
                            <tr>
                              <td colSpan={5} className="py-10 text-center text-xs text-ink-500">
                                <CheckCircle2 size={20} className="mx-auto mb-1.5 text-emerald-600" />
                                All lessons have attendance marked.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    {(() => {
                      const pg = getPagination('attendancePending', filteredPendingLessons, 20);
                      return (
                        <PaginationBar
                          page={pg.page}
                          pageSize={pg.pageSize}
                          totalItems={pg.totalItems}
                          totalPages={pg.totalPages}
                          onPageChange={pg.onPageChange}
                          onPageSizeChange={pg.onPageSizeChange}
                          itemLabel="pending lessons"
                        />
                      );
                    })()}
                  </>
                )}

                {/* TAB 3: SESSIONS LOG */}
                {attendanceSectionTab === 'sessions' && (
                  <div className="overflow-x-auto rounded-xl border border-sand-200">
                    <table className="w-full text-left text-sm min-w-[720px]">
                      <thead className="bg-sand-100/70 text-ink-700 text-xs font-semibold uppercase tracking-wider border-b border-sand-200">
                        <tr>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Course</th>
                          <th className="py-3 px-4">Topic / Lesson</th>
                          <th className="py-3 px-4">Mode</th>
                          <th className="py-3 px-4">Present / Absent</th>
                          <th className="py-3 px-4">Rate</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-200">
                        {getPagination('attendanceSessions', filteredAttendanceSessionsList, 20).paginatedItems.map((sess) => {
                          const recs = sess.records || {};
                          const sTotal = Object.keys(recs).length;
                          const sPresent = Object.values(recs).filter((r) => r === 'present').length;
                          const sLate = Object.values(recs).filter((r) => r === 'late').length;
                          const sRate = sTotal > 0 ? Math.round(((sPresent + sLate * 0.75) / sTotal) * 100) : 0;

                          return (
                            <tr key={sess.id} className="hover:bg-sand-50/60 transition-colors">
                              <td className="py-3 px-4 text-xs font-mono font-bold text-ink-900 whitespace-nowrap">
                                {sess.date}
                              </td>
                              <td className="py-3 px-4 text-xs font-bold text-ink-900 whitespace-nowrap">
                                {sess.courseTitle}
                              </td>
                              <td className="py-3 px-4 text-xs text-ink-600">
                                {sess.topic}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-sand-100 text-ink-700 border border-sand-200 uppercase">
                                  {sess.deliveryMode || 'hybrid'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs text-ink-600 whitespace-nowrap">
                                <strong className="text-ink-900">{sPresent}</strong> Present
                                {sLate > 0 && (
                                  <> • <strong className="text-ink-900">{sLate}</strong> Late</>
                                )}
                                {' • '}
                                <strong className="text-ink-900">{Math.max(0, sTotal - sPresent - sLate)}</strong> Absent
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="text-xs font-bold text-emerald-800">
                                  {sRate}%
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAttendanceModal(sess.courseId, sess)}
                                    className="px-2.5 py-1 text-xs font-semibold text-primary-900 bg-sand-100 hover:bg-sand-200 rounded-lg transition-colors cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAttendanceSession(sess.id)}
                                    className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="Delete Session"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {filteredAttendanceSessionsList.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-xs text-ink-500">
                              No attendance sessions found for {attendanceYearFilter === 'all' ? 'any course' : `${attendanceYearFilter}`}.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
                {attendanceSectionTab === 'sessions' && filteredAttendanceSessionsList.length > 0 ? (() => {
                  const pg = getPagination('attendanceSessions', filteredAttendanceSessionsList, 20);
                  return (
                    <PaginationBar
                      page={pg.page}
                      pageSize={pg.pageSize}
                      totalItems={pg.totalItems}
                      totalPages={pg.totalPages}
                      onPageChange={pg.onPageChange}
                      onPageSizeChange={pg.onPageSizeChange}
                      itemLabel="sessions"
                    />
                  );
                })() : null}

                {/* TAB 4: STUDENT ATTENDANCE REVIEW REQUESTS */}
                {attendanceSectionTab === 'reviews' && (
                  <div className="overflow-x-auto rounded-xl border border-sand-200">
                    <table className="w-full text-left text-sm min-w-[760px]">
                      <thead>
                        <tr className="bg-sand-50 border-b border-sand-200 text-xs font-semibold text-ink-500 uppercase tracking-wider">
                          <th className="py-3 px-4">Student</th>
                          <th className="py-3 px-4">Course &amp; Session</th>
                          <th className="py-3 px-4">Marked</th>
                          <th className="py-3 px-4">Student Reason</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-100">
                        {filteredReviewRequests.map((rev) => (
                          <tr key={rev.id} className="hover:bg-sand-50/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-ink-900 text-xs">
                                {rev.student?.name || 'Student'}
                              </div>
                              <div className="text-[11px] text-ink-500">
                                {rev.student?.roll_number ? `${rev.student.roll_number} • ` : ''}
                                {rev.student?.email || ''}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-ink-900 text-xs">
                                {rev.course?.title || rev.course_id}
                              </div>
                              <div className="text-[11px] text-ink-500">
                                {rev.session?.topic || 'Session'} • {rev.session?.session_date || ''}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                                  rev.current_status === 'late'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-rose-50 text-rose-800 border-rose-200'
                                }`}
                              >
                                {rev.current_status}
                              </span>
                            </td>
                            <td className="py-3 px-4 max-w-xs">
                              <p className="text-xs text-ink-700 leading-relaxed">{rev.reason}</p>
                              {rev.admin_note && (
                                <p className="text-[11px] text-ink-500 mt-1 italic">
                                  Admin note: {rev.admin_note}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              {rev.status === 'pending' ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                  Pending
                                </span>
                              ) : rev.status === 'approved' ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  Approved ({rev.resolved_by || 'Admin'})
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                  Declined ({rev.resolved_by || 'Admin'})
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {rev.status === 'pending' ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={resolvingReviewId === rev.id}
                                    onClick={() => handleResolveAttendanceReview(rev, 'approved')}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-primary-900 hover:bg-primary-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    Approve (Present)
                                  </button>
                                  <button
                                    type="button"
                                    disabled={resolvingReviewId === rev.id}
                                    onClick={() => handleResolveAttendanceReview(rev, 'rejected')}
                                    className="px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    Decline
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-ink-400">Resolved</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {filteredReviewRequests.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-xs text-ink-500">
                              No student attendance review requests found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}


          {/* Tab 3: Faculty */}
          {activeTab === 'instructors' && (
            <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-6 shadow-xs">
              {/* Header Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                    Faculty
                  </h2>
                  <p className="text-xs text-ink-500 mt-0.5">
                    Showing <strong className="text-ink-800">{filteredInstructors.length}</strong> faculty scholars
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative w-64 sm:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-400" />
                    <input
                      type="text"
                      value={instructorSearch}
                      onChange={(e) => setInstructorSearch(e.target.value)}
                      placeholder="Search faculty..."
                      className="w-full pl-9 pr-4 py-2 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenAddInstructor}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <Plus size={14} />
                    Add Faculty Member
                  </button>
                </div>
              </div>

              {/* Instructors Table */}
              <div className="overflow-x-auto rounded-xl border border-sand-200">
                <table className="w-full text-left text-sm min-w-[860px]">
                  <thead className="bg-sand-100/70 text-ink-700 text-xs font-semibold uppercase tracking-wider border-b border-sand-200">
                    <tr>
                      <th className="py-3 px-3.5">Scholar / Faculty Member</th>
                      <th className="py-3 px-3">Academic Specialization</th>
                      <th className="py-3 px-3">Contact Details</th>
                      <th className="py-3 px-3">Assigned Courses</th>
                      <th className="py-3 px-3">Faculty Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100 text-ink-800">
                    {filteredInstructors.map((inst) => (
                      <tr key={inst.id} className="group hover:bg-sand-50/70 transition-colors">
                        <td className="py-3.5 px-3.5">
                          <div className="flex items-center gap-3">
                            {inst.avatar ? (
                              <img
                                src={inst.avatar}
                                alt={inst.name}
                                className="h-9 w-9 rounded-full object-cover border border-sand-300 shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-full bg-primary-900/10 text-primary-900 border border-primary-900/20 flex items-center justify-center font-bold text-xs shrink-0">
                                {(inst.name || 'F')
                                  .split(/\s+/)
                                  .filter(Boolean)
                                  .slice(0, 2)
                                  .map((w) => w[0]?.toUpperCase())
                                  .join('')}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-ink-900">{inst.name}</div>
                              <div className="text-xs text-primary-800 font-medium">{inst.title}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-ink-600">
                          {inst.specialization || 'Classical Islamic Sciences'}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="text-xs font-medium text-ink-800">{inst.email}</div>
                          {inst.phone && (
                            <div className="text-[11px] text-ink-500">{inst.phone}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {(inst.assignedCourses || []).map((crs, i) => (
                              <span
                                key={i}
                                className="text-[11px] px-2 py-0.5 rounded-md bg-sand-100 text-ink-700 font-medium"
                              >
                                {crs}
                              </span>
                            ))}
                            {(!inst.assignedCourses || inst.assignedCourses.length === 0) && (
                              <span className="text-xs text-ink-400 italic">No courses assigned</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleInstructorStatus(inst.id, inst.status)}
                            className={`text-xs px-2.5 py-0.5 rounded-full font-bold cursor-pointer transition-colors ${
                              inst.status === 'Active'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-sand-200 text-ink-600 hover:bg-sand-300'
                            }`}
                            title="Click to toggle status"
                          >
                            {inst.status || 'Active'}
                          </button>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setFacultyPortalModalInst(inst)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                                inst.auth_user_id
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-sand-50 text-ink-700 border-sand-200 hover:bg-sand-100'
                              }`}
                              title={
                                inst.auth_user_id
                                  ? 'Faculty Portal login is active — click to reset password or revoke'
                                  : 'Create Faculty Portal login for this scholar'
                              }
                            >
                              <Key size={12} />
                              <span>{inst.auth_user_id ? 'Portal Active' : 'Create Login'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditInstructor(inst)}
                              className="p-1.5 rounded-lg text-ink-600 hover:text-ink-950 hover:bg-sand-100 transition-colors cursor-pointer"
                              title="Edit instructor details"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInstructor(inst.id, inst.name)}
                              className="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Remove faculty member"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredInstructors.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-ink-500">
                          No faculty members found matching your search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 4: Student Tuition & Fee Management */}
                    {/* Tab 4: Accounts, Fee Installments & Video Access Management */}
          {activeTab === 'fees' && (
            isBillingDrawerOpen && selectedDrawerFee ? (
              <BillingDrawer
                feeRecord={selectedDrawerFee}
                allStudentInvoices={
                  selectedDrawerFee
                    ? feeRecords.filter(
                        (f) =>
                          (f.studentId && f.studentId === selectedDrawerFee.studentId) ||
                          f.studentEmail?.toLowerCase() === selectedDrawerFee.studentEmail?.toLowerCase()
                      )
                    : []
                }
                onSelectStudentInvoice={(inv) => setSelectedDrawerFeeId(inv.id)}
                isOpen={isBillingDrawerOpen}
                onClose={handleCloseBillingDrawer}
                onPrevStudent={handlePrevDrawerStudent}
                onNextStudent={handleNextDrawerStudent}
                hasPrevStudent={hasPrevDrawerStudent}
                hasNextStudent={hasNextDrawerStudent}
                onSaveDiscount={handleDrawerSaveDiscount}
                onSaveInstallments={handleDrawerSaveInstallments}
                onRecordPayment={handleDrawerRecordPayment}
                onRecordMultiPayment={handleDrawerRecordMultiPayment}
                onVoidPayment={handleDrawerVoidPayment}
                onOpenOfficialReceipt={(rec) => setSelectedInvoiceRecord(rec)}
              />
            ) : (
            <div className="space-y-6">
              {/* Minimal Clean Header & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-sand-200/80">
                <div>
                  <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                    Accounts
                  </h2>
                  <p className="text-xs text-ink-500 mt-0.5">
                    Manage student fee installments, verify receipts, and monitor tuition collection.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  {overdueEligibleStudents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowBulkRestrictModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 text-xs font-semibold border border-red-200 transition-all cursor-pointer"
                      title="Restrict course video access for overdue students"
                    >
                      <ShieldAlert size={13} className="text-red-600" />
                      <span>Restrict Overdue ({overdueEligibleStudents.length})</span>
                    </button>
                  )}

                  {restrictedStudentsList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowBulkRestoreModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-300 transition-all cursor-pointer"
                    >
                      <Unlock size={13} className="text-emerald-700" />
                      <span>Restore Access ({restrictedStudentsList.length})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowCreateInstallmentModal(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <Plus size={14} />
                    <span>Create Installment Plan</span>
                  </button>
                </div>
              </div>

              {/* Minimal Clean Tab Switcher & Cohort / Batch Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1 bg-sand-100 p-1 rounded-xl w-fit">
                  <button
                    type="button"
                    onClick={() => setActiveFeeView('installments')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activeFeeView === 'installments'
                        ? 'bg-white text-ink-900 font-bold shadow-xs'
                        : 'text-ink-600 hover:text-ink-900'
                    }`}
                  >
                    <Receipt size={13} />
                    <span>Fee Installments</span>
                    {accountsSummary.pendingCount > 0 && (
                      <span className="px-1.5 py-0.2 text-[10px] rounded-full font-bold bg-amber-100 text-amber-900">
                        {accountsSummary.pendingCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveFeeView('invoices')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activeFeeView === 'invoices'
                        ? 'bg-white text-ink-900 font-bold shadow-xs'
                        : 'text-ink-600 hover:text-ink-900'
                    }`}
                  >
                    <CreditCard size={13} />
                    <span>Course Invoices</span>
                  </button>
                </div>

                {/* Cohort / Batch Filter */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-ink-500">Cohort:</span>
                  <MinimalDropdown
                    value={accountProgramFilter}
                    onChange={setAccountProgramFilter}
                    options={[
                      { value: 'all', label: 'All Cohorts & Programs' },
                      { value: 'Ilm Foundations', label: 'Ilm Foundations (Batch 1)' },
                      { value: 'Ilm Intensives', label: 'Ilm Intensives (Weekend)' },
                      { value: 'Ilm Essentials', label: 'Ilm Essentials (Evening)' },
                    ]}
                    placeholder="All Cohorts & Programs"
                    className="w-48 shrink-0"
                    menuWidth="w-56"
                    align="right"
                    title="Filter by Cohort / Program"
                  />
                </div>
              </div>

              {/* VIEW 1: FEE INSTALLMENTS & VERIFICATION QUEUE */}
              {activeFeeView === 'installments' && (
                <div className="space-y-6">
                  {/* Minimal KPI Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-sand-50 border border-sand-200">
                      <span className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider block">Total Received</span>
                      <div className="text-lg font-bold text-ink-900 font-heading mt-0.5">
                        PKR {accountsSummary.totalReceived.toLocaleString()}
                      </div>
                      <span className="text-[10px] text-ink-400">Approved payments</span>
                    </div>

                    <div className="p-3 rounded-xl bg-sand-50 border border-sand-200">
                      <span className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider block">Total Receivable</span>
                      <div className="text-lg font-bold text-ink-900 font-heading mt-0.5">
                        PKR {accountsSummary.totalReceivable.toLocaleString()}
                      </div>
                      <span className="text-[10px] text-ink-400">Pending & under review</span>
                    </div>

                    <div className="p-3 rounded-xl bg-sand-50 border border-sand-200">
                      <span className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider block">Pending Review</span>
                      <div className="text-lg font-bold text-amber-900 font-heading mt-0.5">
                        {accountsSummary.pendingCount} {accountsSummary.pendingCount === 1 ? 'Receipt' : 'Receipts'}
                      </div>
                      <span className="text-[10px] text-ink-400">Needs admin approval</span>
                    </div>

                    <div className="p-3 rounded-xl bg-sand-50 border border-sand-200">
                      <span className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider block">Overdue Accounts</span>
                      <div className="text-lg font-bold text-red-700 font-heading mt-0.5">
                        {accountsSummary.overdueCount} {accountsSummary.overdueCount === 1 ? 'Account' : 'Accounts'}
                      </div>
                      <span className="text-[10px] text-ink-400">Due date passed</span>
                    </div>
                  </div>

                  {/* Filter Tabs & Search Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: 'review', label: 'Pending Review', count: feeInstallments.filter((i) => i.status === 'UNDER_REVIEW').length, badgeColor: 'bg-amber-100 text-amber-900 border-amber-300' },
                        { id: 'overdue', label: 'Overdue / Unpaid', count: feeInstallments.filter((i) => i.status !== 'APPROVED' && i.dueDate <= todayDateStr).length, badgeColor: 'bg-red-100 text-red-900 border-red-200' },
                        { id: 'restricted', label: 'Restricted Students', count: restrictedStudentsList.length, badgeColor: 'bg-rose-100 text-rose-900 border-rose-200' },
                        { id: 'approved', label: 'Approved', count: feeInstallments.filter((i) => i.status === 'APPROVED').length, badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
                        { id: 'rejected', label: 'Rejected', count: feeInstallments.filter((i) => i.status === 'REJECTED').length, badgeColor: 'bg-rose-100 text-rose-900 border-rose-200' },
                        { id: 'all', label: 'All Installments', count: feeInstallments.length, badgeColor: 'bg-sand-200 text-ink-800' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setInstallmentQueueTab(tab.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            installmentQueueTab === tab.id
                              ? 'bg-primary-900 text-white shadow-2xs'
                              : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                          }`}
                        >
                          <span>{tab.label}</span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                            installmentQueueTab === tab.id ? 'bg-white/20 text-white' : tab.badgeColor
                          }`}>
                            {tab.count}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-72">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-400" />
                      <input
                        type="text"
                        value={installmentSearch}
                        onChange={(e) => setInstallmentSearch(e.target.value)}
                        placeholder="Search student, email, title..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      />
                    </div>
                  </div>

                  {/* Installments Table */}
                  <div className="overflow-x-auto rounded-xl border border-sand-200 bg-white">
                    <table className="w-full text-left text-sm min-w-[880px]">
                      <thead className="bg-sand-100/70 text-ink-700 text-xs font-semibold uppercase tracking-wider border-b border-sand-200">
                        <tr>
                          <th className="py-3 px-3.5">Student</th>
                          <th className="py-3 px-3">Milestone</th>
                          <th className="py-3 px-3">Amount</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3">Receipt</th>
                          <th className="py-3 px-3">Video Access</th>
                          <th className="py-3 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-100 text-ink-800">
                        {getPagination('feeInstallments', filteredInstallments, 20).paginatedItems.map((inst) => {
                          const student = students.find((s) => s.id === inst.studentId);
                          const isManuallySuspended = !!(student?.isVideoRestricted);
                          const isFinanciallyOverdue = inst.status !== 'APPROVED' && inst.status !== 'UNDER_REVIEW' && inst.dueDate < todayDateStr;
                          const isEffectiveRestricted = isManuallySuspended || isFinanciallyOverdue;

                          return (
                            <tr key={inst.id} className="hover:bg-sand-50/70 transition-colors">
                              <td className="py-3 px-3.5">
                                <div className="font-semibold text-ink-900 text-xs">{inst.studentName || student?.name || 'Student'}</div>
                                <div className="text-[11px] text-ink-500">{inst.studentEmail || student?.email || inst.studentId}</div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="font-medium text-ink-800 text-xs">
                                  {inst.title}
                                </div>
                                <div className={`text-[11px] ${isFinanciallyOverdue ? 'text-red-600 font-semibold' : 'text-ink-500'}`}>
                                  Due: {inst.dueDate} {isFinanciallyOverdue && '(Overdue)'}
                                </div>
                              </td>

                              <td className="py-3 px-3 text-xs">
                                <span className="font-bold text-ink-900 font-heading">
                                  PKR {inst.amount?.toLocaleString()}
                                </span>
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                {inst.status === 'APPROVED' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    Approved
                                  </span>
                                )}

                                {inst.status === 'UNDER_REVIEW' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                    Pending Review
                                  </span>
                                )}

                                {inst.status === 'REJECTED' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                                    Rejected
                                  </span>
                                )}

                                {inst.status === 'UNPAID' && (
                                  <span className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                    isFinanciallyOverdue
                                      ? 'bg-red-50 text-red-800 border-red-200'
                                      : 'bg-sand-100 text-ink-600 border-sand-200'
                                  }`}>
                                    {isFinanciallyOverdue ? 'Overdue' : 'Unpaid'}
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-3">
                                {inst.receiptImageUrl ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInspectingInst(inst);
                                      setIsRejectingMode(false);
                                      setRejectionReasonInput('');
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary-900 hover:text-primary-700 underline underline-offset-2 cursor-pointer"
                                  >
                                    <Eye size={12} />
                                    <span>Receipt</span>
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-ink-400">—</span>
                                )}
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStudentVideo(inst.studentId, inst.studentName, isManuallySuspended)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                                    isEffectiveRestricted
                                      ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  }`}
                                  title={
                                    isManuallySuspended
                                      ? 'Manually suspended by administrator. Click to restore access.'
                                      : isFinanciallyOverdue
                                      ? 'Restricted automatically by accessEngine due to overdue fee. Click to apply manual override.'
                                      : 'Active video playback. Click to apply manual administrative suspension.'
                                  }
                                >
                                  {isEffectiveRestricted ? <Lock size={10} className="text-red-600" /> : <Unlock size={10} className="text-emerald-600" />}
                                  <span>{isManuallySuspended ? 'Suspended (Manual)' : isFinanciallyOverdue ? 'Restricted (Overdue)' : 'Active'}</span>
                                </button>
                              </td>

                              <td className="py-3 px-3 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1.5">
                                  {inst.status === 'UNDER_REVIEW' ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setInspectingInst(inst);
                                        setIsRejectingMode(false);
                                        setRejectionReasonInput('');
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-900 hover:bg-primary-800 text-white text-xs font-semibold transition-all cursor-pointer shadow-xs"
                                    >
                                      <span>Verify</span>
                                    </button>
                                  ) : inst.receiptImageUrl ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setInspectingInst(inst);
                                        setIsRejectingMode(false);
                                        setRejectionReasonInput('');
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sand-100 hover:bg-sand-200 text-ink-700 text-xs font-medium transition-colors cursor-pointer"
                                    >
                                      <span>Inspect</span>
                                    </button>
                                  ) : (
                                    <span className="text-[11px] text-ink-400">—</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {filteredInstallments.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-10 text-center">
                              <Receipt className="mx-auto h-8 w-8 text-ink-300 mb-2" />
                              <p className="text-xs font-bold text-ink-700">No installments found</p>
                              <p className="text-[11px] text-ink-500">There are no installment records matching your current filter.</p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {(() => {
                    const pg = getPagination('feeInstallments', filteredInstallments, 20);
                    return (
                      <PaginationBar
                        page={pg.page}
                        pageSize={pg.pageSize}
                        totalItems={pg.totalItems}
                        totalPages={pg.totalPages}
                        onPageChange={pg.onPageChange}
                        onPageSizeChange={pg.onPageSizeChange}
                        itemLabel="installments"
                      />
                    );
                  })()}
                </div>
              )}

              {/* VIEW 2: COURSE INVOICES & TUITION (LEGACY) */}
              {activeFeeView === 'invoices' && (
                <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-6 shadow-xs">
              {/* Fee KPI Cards - Minimal Brand Theme */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-2xl bg-sand-50/70 border border-sand-200/90">
                  <span className="text-[11px] text-ink-500 font-semibold uppercase tracking-wider block">Total Billed Tuition</span>
                  <div className="text-xl font-bold font-heading text-ink-900 mt-1">
                    PKR {feeSummary.totalBilled.toLocaleString()}
                  </div>
                  <span className="text-[10px] text-ink-400">Across all enrolled tracks</span>
                </div>

                <div className="p-4 rounded-2xl bg-sand-50/70 border border-sand-200/90">
                  <span className="text-[11px] text-ink-500 font-semibold uppercase tracking-wider block">Revenue Collected</span>
                  <div className="text-xl font-bold font-heading text-[#0B3324] mt-1">
                    PKR {feeSummary.totalCollected.toLocaleString()}
                  </div>
                  <span className="text-[10px] text-emerald-800 font-medium">Cleared &amp; verified</span>
                </div>

                <div className="p-4 rounded-2xl bg-sand-50/70 border border-sand-200/90">
                  <span className="text-[11px] text-ink-500 font-semibold uppercase tracking-wider block">Outstanding Receivables</span>
                  <div className="text-xl font-bold font-heading text-ink-900 mt-1">
                    PKR {feeSummary.totalOutstanding.toLocaleString()}
                  </div>
                  <span className="text-[10px] text-amber-800 font-medium">Pending &amp; installment balances</span>
                </div>

                <div className="p-4 rounded-2xl bg-sand-50/70 border border-sand-200/90">
                  <span className="text-[11px] text-ink-500 font-semibold uppercase tracking-wider block">Overdue Accounts</span>
                  <div className="text-xl font-bold font-heading text-red-700 mt-1">
                    {feeSummary.overdueCount} {feeSummary.overdueCount === 1 ? 'Account' : 'Accounts'}
                  </div>
                  <span className="text-[10px] text-red-600 font-medium">Requires follow-up</span>
                </div>
              </div>

              {/* Minimal Filters, Search Bar & View Mode Toggle */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-400" />
                  <input
                    type="text"
                    value={feeSearch}
                    onChange={(e) => setFeeSearch(e.target.value)}
                    placeholder="Search student, email, invoice #..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-sand-200 bg-sand-50/50 text-xs text-ink-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-sand-300 transition-colors"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Refined Segmented Status Filters */}
                  <div className="flex items-center gap-0.5 bg-sand-100/80 p-0.5 rounded-xl border border-sand-200/60 overflow-x-auto">
                    {['all', 'Paid', 'Partial', 'Pending', 'Overdue', 'Waived'].map((status) => (
                      <button
                        key={status}
                        onClick={() => setFeeStatusFilter(status)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                          feeStatusFilter === status
                            ? 'bg-white text-ink-900 font-bold shadow-2xs'
                            : 'text-ink-600 hover:text-ink-900'
                        }`}
                      >
                        {status === 'all' ? 'All' : status}
                      </button>
                    ))}
                  </div>

                  {/* Refined View Mode Toggle */}
                  <div className="flex items-center gap-0.5 p-0.5 bg-sand-100/80 rounded-xl border border-sand-200/60 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTableViewMode('flat')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        tableViewMode === 'flat'
                          ? 'bg-white text-[#0B3324] font-bold shadow-2xs'
                          : 'text-ink-600 hover:text-ink-900'
                      }`}
                    >
                      <List size={12} />
                      <span>Flat</span>
                      <span className="text-[10px] opacity-70 font-normal">({filteredFees.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTableViewMode('grouped')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        tableViewMode === 'grouped'
                          ? 'bg-white text-[#0B3324] font-bold shadow-2xs'
                          : 'text-ink-600 hover:text-ink-900'
                      }`}
                    >
                      <Users size={12} />
                      <span>Grouped</span>
                      <span className="text-[10px] opacity-70 font-normal">({groupedStudents.length})</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Fee Ledger Table */}
              <div className="overflow-x-auto rounded-xl border border-sand-200 shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-sand-100/70 text-ink-700 text-[11px] font-semibold uppercase tracking-wider border-b border-sand-200">
                    <tr>
                      <th className="py-2.5 px-2.5">
                        {tableViewMode === 'grouped' ? 'Student & Enrolled Tracks' : 'Student & Invoice No'}
                      </th>
                      <th className="py-2.5 px-2">Program &amp; Cohort</th>
                      <th className="py-2.5 px-2">Tuition &amp; Discount</th>
                      <th className="py-2.5 px-2">Payment Plan</th>
                      <th className="py-2.5 px-2">Paid / Balance &amp; Due</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100 text-ink-800">
                    {/* ==================================================== */}
                    {/* MODE 1: ALL INVOICES (FLAT VIEW)                     */}
                    {/* ==================================================== */}
                    {tableViewMode === 'flat' &&
                      getPagination('feeFlat', filteredFees, 20).paginatedItems.map((fee) => {
                        const isSemester = fee.isSemesterWise ?? (
                          fee.program?.toLowerCase().includes('foundation') ||
                          fee.semester?.toLowerCase().includes('semester')
                        );
                        const baseFee = fee.baseFee || fee.totalAmount || 0;
                        const hasDiscount = (Number(fee.discountAmount) || 0) > 0 || fee.discountType === 'waiver';
                        const hasInstallments = isSemester && fee.paymentPlan?.startsWith('installments') && Array.isArray(fee.installments) && fee.installments.length > 0;
                        const paidInstallmentsCount = hasInstallments ? fee.installments.filter(i => i.status === 'Paid' || i.status === 'APPROVED').length : 0;
                        const percentPaid = fee.totalAmount > 0 ? Math.min(100, Math.round(((fee.paidAmount || 0) / fee.totalAmount) * 100)) : 100;
                        const isOverdue = fee.status === 'Overdue';
                        const isRowActive = selectedDrawerFeeId === fee.id && isBillingDrawerOpen;

                        // Check if student has multiple course enrollments
                        const studentCourseCount = feeRecords.filter(
                          (f) => (f.studentId && f.studentId === fee.studentId) || f.studentEmail === fee.studentEmail
                        ).length;

                        return (
                          <tr
                            key={fee.id}
                            onClick={() => handleOpenBillingDrawer(fee)}
                            className={`group transition-all cursor-pointer ${
                              isRowActive
                                ? 'bg-emerald-50/80 border-l-4 border-[#0B3324] shadow-2xs'
                                : 'hover:bg-sand-50/70'
                            }`}
                          >
                            <td className="py-2.5 px-2.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-ink-900 group-hover:text-[#0B3324] transition-colors">
                                  {fee.studentName}
                                </span>
                                {studentCourseCount > 1 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const key = fee.studentId || (fee.studentEmail ? fee.studentEmail.toLowerCase() : fee.id);
                                      if (key) {
                                        setExpandedStudentKeys((prev) => new Set([...(prev || []), key]));
                                      }
                                      setFeeSearch('');
                                      setTableViewMode('grouped');
                                    }}
                                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-primary-900 bg-primary-50 hover:bg-primary-100 px-1.5 py-0.2 rounded-full border border-primary-200 transition-colors cursor-pointer"
                                    title="Click to view all courses enrolled by this student"
                                  >
                                    <Layers size={9} />
                                    <span>{studentCourseCount} Courses</span>
                                  </button>
                                )}
                              </div>
                              <div className="text-[11px] text-ink-500">{fee.studentEmail}</div>
                              <div className="text-[10px] text-[#0B3324] font-semibold">{fee.invoiceNo}</div>
                            </td>

                            <td className="py-2.5 px-2 text-xs">
                              <div className="font-semibold text-ink-900">{fee.program}</div>
                              <div className="text-[11px] text-ink-500">
                                {fee.semester || (isSemester ? 'Semester 1' : 'Modular Course')}
                              </div>
                            </td>

                            <td className="py-2.5 px-2 text-xs">
                              <div className="font-bold text-ink-900">
                                PKR {fee.totalAmount?.toLocaleString()}
                              </div>
                              {hasDiscount && (
                                <div className="mt-1 flex flex-col gap-0.5">
                                  <span className="text-[10px] text-ink-400 line-through">
                                    Base: PKR {baseFee.toLocaleString()}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary-900 bg-primary-50 px-1.5 py-0.5 rounded border border-primary-200 w-fit">
                                    <Tag size={9} />
                                    {fee.discountType === 'waiver'
                                      ? '100% Scholarship'
                                      : fee.discountType === 'percentage'
                                      ? `-${fee.discountValue}% Off`
                                      : `-PKR ${fee.discountAmount?.toLocaleString()}`}
                                  </span>
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-2 text-xs">
                              {hasInstallments ? (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 bg-sky-50 px-1.5 py-0.5 rounded-md border border-sky-200/60">
                                    <Split size={10} />
                                    {fee.installments.length} Installments
                                  </span>
                                  <div className="text-[10px] text-ink-500">
                                    {paidInstallmentsCount} of {fee.installments.length} paid
                                  </div>
                                </div>
                              ) : isSemester ? (
                                <span className="text-[11px] text-ink-600 bg-sand-100 px-1.5 py-0.5 rounded-md">
                                  Lump Sum
                                </span>
                              ) : (
                                <span className="text-[11px] text-ink-500 bg-sand-100 px-1.5 py-0.5 rounded-md">
                                  Upfront (Course)
                                </span>
                              )}
                            </td>

                            {/* Explicit PAID / BALANCE figures & stacked Due Date */}
                            <td className="py-2.5 px-2 text-xs">
                              <div className="flex items-center gap-1 text-[11px] mb-1 whitespace-nowrap">
                                <span className="text-primary-900 font-bold">
                                  PKR {fee.paidAmount?.toLocaleString()} Paid
                                </span>
                                <span className="text-ink-300 font-sans">&bull;</span>
                                <span
                                  className={`font-bold ${
                                    fee.balance === 0
                                      ? 'text-primary-800'
                                      : isOverdue
                                      ? 'text-red-600'
                                      : 'text-ink-800'
                                  }`}
                                >
                                  PKR {fee.balance?.toLocaleString()} Due
                                </span>
                              </div>
                              <div className="w-24 bg-sand-200 h-1.5 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    percentPaid >= 100
                                      ? 'bg-primary-800'
                                      : percentPaid > 0
                                      ? 'bg-primary-600'
                                      : 'bg-sand-400'
                                  }`}
                                  style={{ width: `${percentPaid}%` }}
                                />
                              </div>
                              <div className="text-[10px] text-ink-500 mt-1 whitespace-nowrap">
                                Due: <span className={isOverdue ? 'font-bold text-red-600' : 'font-medium text-ink-600'}>{fee.dueDate}</span>
                              </div>
                            </td>

                            <td className="py-2.5 px-2 whitespace-nowrap">
                              <span
                                className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                                  fee.status === 'Paid'
                                    ? 'bg-primary-50 text-primary-900 border border-primary-200'
                                    : fee.status === 'Partial'
                                    ? 'bg-amber-100 text-amber-800'
                                    : fee.status === 'Pending'
                                    ? 'bg-gold-100 text-gold-800'
                                    : fee.status === 'Waived'
                                    ? 'bg-sand-200 text-ink-700 border border-sand-300'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {fee.status}
                              </span>
                            </td>

                            {/* De-cluttered Single Contextual Button */}
                            <td className="py-2.5 px-2 text-right whitespace-nowrap">
                              {fee.status === 'Paid' || fee.balance === 0 ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenBillingDrawer(fee);
                                  }}
                                  className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-white hover:bg-sand-100 text-ink-700 border border-sand-300 font-semibold transition-colors cursor-pointer shadow-2xs"
                                  title="View payment ledger & receipt"
                                >
                                  <span>View Ledger</span>
                                  <span className="text-ink-400 font-bold">&rarr;</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenBillingDrawer(fee);
                                  }}
                                  className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-[#0B3324] hover:bg-[#072419] text-white font-semibold transition-all cursor-pointer shadow-xs"
                                  title="Open unified billing drawer"
                                >
                                  <span>Manage Billing</span>
                                  <span className="text-emerald-300 font-bold">&rarr;</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}

                    {/* ==================================================== */}
                    {/* MODE 2: GROUPED BY STUDENT VIEW                      */}
                    {/* ==================================================== */}
                    {tableViewMode === 'grouped' &&
                      getPagination('feeGrouped', groupedStudents, 20).paginatedItems.map((group) => {
                        const isExpanded = expandedStudentKeys.has(group.studentKey);
                        const isSettled = group.totalBalance === 0;
                        const isGroupActive =
                          selectedDrawerFee &&
                          (selectedDrawerFee.studentId === group.studentId ||
                            selectedDrawerFee.studentEmail === group.studentEmail) &&
                          isBillingDrawerOpen;

                        // Target invoice for primary action: first unpaid invoice, or first invoice
                        const targetInvoice =
                          group.invoices.find((i) => (Number(i.balance) || 0) > 0) || group.invoices[0];

                        return (
                          <React.Fragment key={group.studentKey}>
                            {/* Parent Student Row */}
                            <tr
                              onClick={() => toggleExpandStudent(group.studentKey)}
                              className={`group transition-all cursor-pointer font-medium ${
                                isGroupActive
                                  ? 'bg-emerald-50/90 border-l-4 border-[#0B3324]'
                                  : 'hover:bg-sand-50/80 bg-white'
                              }`}
                            >
                              <td className="py-3.5 px-3.5">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleExpandStudent(group.studentKey);
                                    }}
                                    className="p-1 rounded text-ink-500 hover:text-[#0B3324] hover:bg-sand-200 transition-colors"
                                  >
                                    <ChevronRight
                                      size={15}
                                      className={`transition-transform duration-200 ${
                                        isExpanded ? 'rotate-90 text-[#0B3324]' : 'text-ink-400'
                                      }`}
                                    />
                                  </button>
                                  <div>
                                    <div className="font-bold text-ink-900 group-hover:text-[#0B3324] transition-colors flex items-center gap-2">
                                      <span>{group.studentName}</span>
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary-900 bg-primary-100/80 px-2 py-0.5 rounded-full border border-primary-200">
                                        <Layers size={9} />
                                        {group.invoices.length} Active {group.invoices.length === 1 ? 'Course' : 'Courses'}
                                      </span>
                                    </div>
                                    <div className="text-xs text-ink-500">{group.studentEmail}</div>
                                  </div>
                                </div>
                              </td>

                              {/* Stacked Program Pills */}
                              <td className="py-3.5 px-3 text-xs">
                                <div className="flex flex-wrap gap-1 max-w-xs">
                                  {group.programList.map((prog) => (
                                    <span
                                      key={prog}
                                      className="inline-block text-[10px] font-bold bg-sand-100 text-ink-800 px-2 py-0.5 rounded border border-sand-200"
                                    >
                                      {prog}
                                    </span>
                                  ))}
                                </div>
                              </td>

                              {/* Aggregated Total Billed */}
                              <td className="py-3.5 px-3 text-xs">
                                <div className="font-bold text-ink-900">
                                  PKR {group.totalBilled.toLocaleString()}
                                </div>
                                <span className="text-[10px] text-ink-400">
                                  Total ({group.invoices.length} {group.invoices.length === 1 ? 'invoice' : 'invoices'})
                                </span>
                              </td>

                              {/* Aggregated Payment Plan */}
                              <td className="py-3.5 px-3 text-xs">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-700 bg-sand-100 px-2 py-0.5 rounded-md">
                                  {group.invoices.length} {group.invoices.length === 1 ? 'Invoice' : 'Invoices'}
                                </span>
                              </td>

                              {/* Aggregated Paid / Balance & Earliest Due */}
                              <td className="py-3 px-2.5 text-xs">
                                <div className="flex items-center gap-1.5 text-[11px] mb-1 whitespace-nowrap">
                                  <span className="text-primary-900 font-bold">
                                    PKR {group.totalPaid.toLocaleString()} Paid
                                  </span>
                                  <span className="text-ink-300 font-sans">&bull;</span>
                                  <span
                                    className={`font-bold ${
                                      isSettled
                                        ? 'text-primary-800'
                                        : group.hasOverdue
                                        ? 'text-red-600'
                                        : 'text-ink-900'
                                    }`}
                                  >
                                    PKR {group.totalBalance.toLocaleString()} Due
                                  </span>
                                </div>
                                <div className="w-28 bg-sand-200 h-1.5 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${
                                      group.percentPaid >= 100
                                        ? 'bg-primary-800'
                                        : group.percentPaid > 0
                                        ? 'bg-primary-600'
                                        : 'bg-sand-400'
                                    }`}
                                    style={{ width: `${group.percentPaid}%` }}
                                  />
                                </div>
                                <div className="text-[10px] text-ink-500 mt-1 whitespace-nowrap">
                                  Earliest Due: <span className={group.hasOverdue ? 'font-bold text-red-600' : 'font-medium text-ink-600'}>{group.earliestDue}</span>
                                </div>
                              </td>

                              {/* Aggregated Status */}
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span
                                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                                    group.status === 'Paid'
                                      ? 'bg-primary-50 text-primary-900 border border-primary-200'
                                      : group.status === 'Partial'
                                      ? 'bg-amber-100 text-amber-800'
                                      : group.status === 'Pending'
                                      ? 'bg-gold-100 text-gold-800'
                                      : 'bg-red-100 text-red-800'
                                  }`}
                                >
                                  {group.status}
                                </span>
                              </td>

                              {/* Parent Row Contextual Action */}
                              <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                {isSettled ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenBillingDrawer(targetInvoice);
                                    }}
                                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-white hover:bg-sand-100 text-ink-700 border border-sand-300 font-semibold transition-colors cursor-pointer shadow-2xs"
                                  >
                                    <span>View Ledgers</span>
                                    <span className="text-ink-400 font-bold">&rarr;</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenBillingDrawer(targetInvoice);
                                    }}
                                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-[#0B3324] hover:bg-[#072419] text-white font-semibold transition-all cursor-pointer shadow-xs"
                                  >
                                    <span>Manage Billing</span>
                                    <span className="text-emerald-300 font-bold">&rarr;</span>
                                  </button>
                                )}
                              </td>
                            </tr>

                            {/* Nested Sub-Rows (Expanded Course Invoices) */}
                            {isExpanded &&
                              group.invoices.map((inv) => {
                                const isSubSemester = inv.isSemesterWise ?? (
                                  inv.program?.toLowerCase().includes('foundation') ||
                                  inv.semester?.toLowerCase().includes('semester')
                                );
                                const invBaseFee = inv.baseFee || inv.totalAmount || 0;
                                const invHasDiscount = (Number(inv.discountAmount) || 0) > 0 || inv.discountType === 'waiver';
                                const invPercentPaid = inv.totalAmount > 0 ? Math.min(100, Math.round(((inv.paidAmount || 0) / inv.totalAmount) * 100)) : 100;
                                const isSubRowActive = selectedDrawerFeeId === inv.id && isBillingDrawerOpen;

                                return (
                                  <tr
                                    key={inv.id}
                                    onClick={() => handleOpenBillingDrawer(inv)}
                                    className={`text-xs transition-colors cursor-pointer border-t border-sand-100 ${
                                      isSubRowActive
                                        ? 'bg-emerald-50/70 border-l-4 border-emerald-700'
                                        : 'bg-sand-50/50 hover:bg-sand-100/70'
                                    }`}
                                  >
                                    <td className="py-2.5 pl-9 pr-3">
                                      <div className="flex items-center gap-1.5 text-ink-600">
                                        <span className="text-sand-400">↳</span>
                                        <span className="text-[#0B3324] font-bold whitespace-nowrap">
                                          {inv.invoiceNo}
                                        </span>
                                        <span className="text-ink-400">&bull;</span>
                                        <span className="text-ink-700 font-medium truncate max-w-[160px]">
                                          {inv.semester || 'Modular Course'}
                                        </span>
                                      </div>
                                    </td>

                                    <td className="py-2.5 px-3">
                                      <span className="font-semibold text-ink-800">{inv.program}</span>
                                      <span className="text-[10px] text-ink-400 block">
                                        {isSubSemester ? 'Semester Program' : 'Modular Track'}
                                      </span>
                                    </td>

                                    <td className="py-2.5 px-3">
                                      <span className="font-bold text-ink-900">
                                        PKR {inv.totalAmount?.toLocaleString()}
                                      </span>
                                      {invHasDiscount && (
                                        <span className="text-[10px] text-primary-900 bg-primary-50 px-1 rounded block w-fit font-bold border border-primary-200">
                                          Concession Applied
                                        </span>
                                      )}
                                    </td>

                                    <td className="py-2.5 px-3">
                                      <span className="text-[10px] text-ink-600 bg-white px-2 py-0.5 rounded border border-sand-200">
                                        {inv.paymentPlan?.startsWith('installments')
                                          ? `${inv.installments?.length || 2} Parts`
                                          : 'Lump Sum'}
                                      </span>
                                    </td>

                                    <td className="py-2 px-2.5">
                                      <div className="flex items-center gap-1 text-[10px]">
                                        <span className="text-primary-900 font-bold">
                                          PKR {inv.paidAmount?.toLocaleString()}
                                        </span>
                                        <span className="text-ink-300">/</span>
                                        <span
                                          className={`font-bold ${
                                            inv.balance === 0 ? 'text-primary-800' : 'text-ink-900'
                                          }`}
                                        >
                                          PKR {inv.balance?.toLocaleString()}
                                        </span>
                                      </div>
                                      <div className="w-24 bg-sand-200 h-1 rounded-full overflow-hidden mt-0.5">
                                        <div
                                          className="h-full bg-primary-800 rounded-full"
                                          style={{ width: `${invPercentPaid}%` }}
                                        />
                                      </div>
                                      <div className="text-[9px] text-ink-400 mt-0.5">
                                        Due: {inv.dueDate}
                                      </div>
                                    </td>

                                    <td className="py-2.5 px-3">
                                      <span
                                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                          inv.status === 'Paid'
                                            ? 'bg-primary-50 text-primary-900 border border-primary-200'
                                            : inv.status === 'Partial'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-gold-100 text-gold-800'
                                        }`}
                                      >
                                        {inv.status}
                                      </span>
                                    </td>

                                    <td className="py-2.5 px-3 text-right">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleOpenBillingDrawer(inv);
                                        }}
                                        className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-white hover:bg-sand-100 text-ink-700 border border-sand-300 font-semibold transition-colors cursor-pointer"
                                      >
                                        <span>Open Course</span>
                                        <ArrowRight size={10} />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                          </React.Fragment>
                        );
                      })}

                    {filteredFees.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-xs text-ink-500">
                          No fee records found matching your filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {(() => {
                const pg =
                  tableViewMode === 'grouped'
                    ? getPagination('feeGrouped', groupedStudents, 20)
                    : getPagination('feeFlat', filteredFees, 20);
                return (
                  <PaginationBar
                    page={pg.page}
                    pageSize={pg.pageSize}
                    totalItems={pg.totalItems}
                    totalPages={pg.totalPages}
                    onPageChange={pg.onPageChange}
                    onPageSizeChange={pg.onPageSizeChange}
                    itemLabel={tableViewMode === 'grouped' ? 'students' : 'invoices'}
                  />
                );
              })()}
            </div>
            )}
          </div>
            )
        )}

          {/* Tab 5: Admissions */}
          {activeTab === 'applications' && (() => {
            const appList = Array.isArray(sbApplications) ? sbApplications : [];
            const pendingCount = appList.filter((a) => a.status === 'SUBMITTED' || a.status === 'UNDER_REVIEW').length;
            const interviewCount = appList.filter((a) => a.status === 'INTERVIEW_SCHEDULED').length;
            const approvedCount = appList.filter((a) => a.status === 'APPROVED').length;

            const filteredApps = appList.filter((a) => {
              if (admissionsFilterStatus === 'all') return true;
              return a.status === admissionsFilterStatus;
            });

            return (
              <div className="bg-white rounded-2xl border border-sand-200 p-6 space-y-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-sand-200/80">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                      Admissions Pipeline
                    </h2>
                    <p className="text-xs text-ink-500 mt-1">
                      Direct intake applications submitted via public registration portal and batch enrollments.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="bg-amber-50 border border-amber-200/80 rounded-xl px-4 py-2 flex items-center gap-3 shrink-0">
                      <div className="h-8 w-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                        <FileCheck size={16} />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-900">Pending Review</div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-bold text-ink-900 font-heading">{pendingCount}</span>
                          <span className="text-[11px] text-amber-800 font-semibold">Requires action</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl px-4 py-2 flex items-center gap-3 shrink-0">
                      <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                        <UserCheck size={16} />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-900">Enrolled Students</div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-bold text-ink-900 font-heading">{approvedCount}</span>
                          <span className="text-[11px] text-emerald-800 font-semibold">Approved</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Filter Status Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  {[
                    { id: 'all', label: `All Applications (${appList.length})` },
                    { id: 'SUBMITTED', label: 'Submitted' },
                    { id: 'UNDER_REVIEW', label: 'Under Review' },
                    { id: 'INTERVIEW_SCHEDULED', label: `Interview Scheduled (${interviewCount})` },
                    { id: 'APPROVED', label: `Approved & Enrolled (${approvedCount})` },
                    { id: 'REJECTED', label: 'Rejected' },
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setAdmissionsFilterStatus(filter.id)}
                      className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap ${
                        admissionsFilterStatus === filter.id
                          ? 'bg-primary-900 text-white font-semibold shadow-xs'
                          : 'bg-sand-100 hover:bg-sand-200 text-ink-700'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                {/* Applications Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {getPagination('admissions', filteredApps, 20).paginatedItems.map((app) => {
                    const statusColors = {
                      SUBMITTED: 'bg-amber-100 text-amber-900 border-amber-300',
                      UNDER_REVIEW: 'bg-blue-100 text-blue-900 border-blue-300',
                      INTERVIEW_SCHEDULED: 'bg-purple-100 text-purple-900 border-purple-300',
                      APPROVED: 'bg-emerald-100 text-emerald-900 border-emerald-300',
                      REJECTED: 'bg-rose-100 text-rose-900 border-rose-300',
                    };

                    const batchName = app.batch?.name || app.applied_cohort_id || 'Ilm Foundations';
                    const appliedDate = app.created_at
                      ? new Date(app.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                      : 'Recently';

                    return (
                      <div
                        key={app.id}
                        className="border border-sand-200 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-sand-300 transition-colors bg-white shadow-xs"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-semibold text-sm text-ink-900">{app.applicant_name}</h4>
                              <p className="text-xs text-primary-800 font-semibold mt-0.5">
                                {batchName} • <span className="capitalize">{app.preferred_format || 'online'}</span>
                              </p>
                            </div>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold border uppercase shrink-0 ${
                                statusColors[app.status] || 'bg-sand-100 text-ink-700 border-sand-300'
                              }`}
                            >
                              {(app.status || 'SUBMITTED').replace('_', ' ')}
                            </span>
                          </div>

                          <div className="mt-2.5 space-y-1 text-xs text-ink-600 bg-sand-50/60 p-2.5 rounded-lg border border-sand-200/60">
                            <div>
                              <span className="text-ink-400">Email:</span> <span className="font-mono text-ink-800">{app.applicant_email}</span>
                            </div>
                            <div>
                              <span className="text-ink-400">Phone / WhatsApp:</span> <span className="font-medium text-ink-800">{app.applicant_phone}</span>
                            </div>
                            {app.prior_islamic_education && (
                              <div className="pt-1 border-t border-sand-200/50">
                                <span className="text-ink-400">Education:</span> <span className="text-ink-700">{app.prior_islamic_education}</span>
                              </div>
                            )}
                            {app.statement_of_intent && (
                              <div>
                                <span className="text-ink-400">Goal:</span> <span className="text-ink-700 italic">&ldquo;{app.statement_of_intent}&rdquo;</span>
                              </div>
                            )}
                          </div>

                          <div className="mt-2 flex items-center justify-between text-[11px] text-ink-400">
                            <span>Applied: {appliedDate}</span>
                            {app.converted_student_id && (
                              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                <Check size={12} /> Student Account Linked
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-sand-100 flex-wrap">
                          {app.status !== 'APPROVED' && app.status !== 'INTERVIEW_SCHEDULED' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateAppStatus(app.id, 'INTERVIEW_SCHEDULED')}
                              className="px-2.5 py-1 rounded-lg bg-sand-100 hover:bg-sand-200 text-xs font-semibold text-ink-700 transition-colors cursor-pointer"
                            >
                              Schedule Interview
                            </button>
                          )}

                          {app.status === 'SUBMITTED' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateAppStatus(app.id, 'UNDER_REVIEW')}
                              className="px-2.5 py-1 rounded-lg bg-sand-100 hover:bg-sand-200 text-xs font-semibold text-ink-700 transition-colors cursor-pointer"
                            >
                              Mark Under Review
                            </button>
                          )}

                          {app.status !== 'APPROVED' && app.status !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateAppStatus(app.id, 'REJECTED')}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition-colors cursor-pointer"
                            >
                              Reject
                            </button>
                          )}

                          {app.status !== 'APPROVED' ? (
                            <button
                              type="button"
                              disabled={isApprovingAppId === app.id}
                              onClick={() => handleApproveApplication(app)}
                              className="px-3 py-1.5 rounded-lg bg-primary-900 hover:bg-primary-800 text-xs font-bold text-white transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                            >
                              {isApprovingAppId === app.id ? (
                                <span>Provisioning...</span>
                              ) : (
                                <span>Approve &amp; Enroll &rarr;</span>
                              )}
                            </button>
                          ) : (
                            <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-lg flex items-center gap-1">
                              <CheckCircle size={13} /> Enrolled
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {filteredApps.length === 0 && (
                    <div className="col-span-2 py-12 text-center text-xs text-ink-500 bg-sand-50/50 rounded-xl border border-sand-200">
                      No applications found matching the selected filter.
                    </div>
                  )}
                </div>
                {(() => {
                  const pg = getPagination('admissions', filteredApps, 20);
                  return (
                    <PaginationBar
                      page={pg.page}
                      pageSize={pg.pageSize}
                      totalItems={pg.totalItems}
                      totalPages={pg.totalPages}
                      onPageChange={pg.onPageChange}
                      onPageSizeChange={pg.onPageSizeChange}
                      itemLabel="applications"
                    />
                  );
                })()}
              </div>
            );
          })()}

          {/* Tab 6: Schedules Planner */}
          {activeTab === 'schedules' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Minimal Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                    Schedule
                  </h2>
                  <p className="text-xs text-ink-500 mt-0.5">
                    Weekly timetable across Google Meet and Lahore DHA Phase 6 campus with student broadcasts.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleOpenAddScheduleSlot}
                  title="Schedule a makeup class, revision, or extra session"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap self-start sm:self-auto"
                >
                  <Plus size={14} />
                  <span>Add Extra Session</span>
                </button>
              </div>

              {/* Minimal 4-Metric Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-white p-3 rounded-xl border border-sand-200">
                  <span className="text-[10px] text-ink-500 font-bold uppercase tracking-wider block">Total Weekly</span>
                  <div className="text-sm font-bold text-ink-900 mt-0.5">{activeWeeklySlots.length} Slots</div>
                </div>

                <div className="bg-white p-3 rounded-xl border border-sand-200">
                  <span className="text-[10px] text-emerald-900 font-bold uppercase tracking-wider block">Google Meet</span>
                  <div className="text-sm font-bold text-emerald-900 mt-0.5">{onlineMeetSlotsCount} Slots</div>
                </div>

                <div className="bg-white p-3 rounded-xl border border-sand-200">
                  <span className="text-[10px] text-ink-500 font-bold uppercase tracking-wider block">DHA Phase 6</span>
                  <div className="text-sm font-bold text-ink-800 mt-0.5">{onSiteCampusSlotsCount} Slots</div>
                </div>

                <div className="bg-white p-3 rounded-xl border border-sand-200">
                  <span className="text-[10px] text-ink-500 font-bold uppercase tracking-wider block">Schedule Status</span>
                  <div className="text-xs font-bold text-emerald-800 mt-0.5 flex items-center gap-1">
                    <CheckCircle2 size={12} />
                    {scheduleConflictCount === 0 ? 'Synced • 0 Conflicts' : `${scheduleConflictCount} Conflict(s)`}
                  </div>
                </div>
              </div>

              {/* Minimal Filter & View Bar */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
                {/* Search Input */}
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-400" />
                  <input
                    type="text"
                    value={scheduleSearch}
                    onChange={(e) => setScheduleSearch(e.target.value)}
                    placeholder="Search lecture topic, course, faculty..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-sand-200 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                {/* Filter Selectors & View Toggle */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={scheduleCohortFilter}
                    onChange={(e) => setScheduleCohortFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-xl border border-sand-200 bg-white font-medium text-ink-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  >
                    <option value="all">All Cohorts</option>
                    <option value="foundations_sem1">Foundations • Sem 1</option>
                    <option value="foundations_sem2">Foundations • Sem 2</option>
                    <option value="intensives_modular">Intensives • Modular</option>
                  </select>

                  <select
                    value={scheduleModalityFilter}
                    onChange={(e) => setScheduleModalityFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-xl border border-sand-200 bg-white font-medium text-ink-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  >
                    <option value="all">All Modalities</option>
                    <option value="online_meet">Google Meet</option>
                    <option value="onsite_campus">DHA On-Site</option>
                  </select>

                  <select
                    value={scheduleInstructorFilter}
                    onChange={(e) => setScheduleInstructorFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-xl border border-sand-200 bg-white font-medium text-ink-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  >
                    <option value="all">All Faculty</option>
                    {Array.from(new Set(scheduleSlots.map((s) => s.instructorName))).filter(Boolean).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>

                  {/* View Switcher Toggle */}
                  <div className="flex items-center p-0.5 rounded-xl bg-sand-100 border border-sand-200">
                    <button
                      type="button"
                      onClick={() => setScheduleViewMode('agenda')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                        scheduleViewMode === 'agenda'
                          ? 'bg-white text-ink-900 shadow-xs font-bold'
                          : 'text-ink-600 hover:text-ink-950'
                      }`}
                    >
                      <List size={12} />
                      <span>Agenda</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setScheduleViewMode('weekly_grid')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                        scheduleViewMode === 'weekly_grid'
                          ? 'bg-white text-ink-900 shadow-xs font-bold'
                          : 'text-ink-600 hover:text-ink-950'
                      }`}
                    >
                      <CalendarDays size={12} />
                      <span>Weekly Grid</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* VIEW 1: AGENDA LIST VIEW */}
              {scheduleViewMode === 'agenda' && (
                <div className="space-y-4">
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => {
                    const daySlots = filteredScheduleSlots
                      .filter((s) => s.dayOfWeek === day)
                      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

                    if (daySlots.length === 0) return null;

                    return (
                      <div key={day} className="space-y-2">
                        {/* Day Header */}
                        <div className="flex items-center gap-2 pb-1 border-b border-sand-200">
                          <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-ink-900">
                            {day}
                          </h4>
                          <span className="text-[10px] font-semibold text-ink-600 bg-sand-100 px-1.5 py-0.2 rounded">
                            {daySlots.length} {daySlots.length === 1 ? 'Lecture' : 'Lectures'}
                          </span>
                        </div>

                        {/* Minimal cards under this day */}
                        <div className="grid grid-cols-1 gap-2">
                          {daySlots.map((slot) => {
                            const isOnline = slot.modality === 'online_meet';
                            const isCancelled = slot.status === 'cancelled';
                            const isRescheduled = slot.status === 'rescheduled';

                            return (
                              <div
                                key={slot.id}
                                className={`rounded-xl border bg-white p-3 sm:p-3.5 transition-all shadow-2xs hover:border-sand-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                  isCancelled
                                    ? 'border-red-200 bg-red-50/20 opacity-80'
                                    : isRescheduled
                                    ? 'border-amber-200 bg-amber-50/10'
                                    : 'border-sand-200'
                                }`}
                              >
                                {/* Left Content */}
                                <div className="flex items-start gap-3 min-w-0">
                                  {/* Time block */}
                                  <div className="text-left sm:text-center shrink-0 min-w-[95px]">
                                    <span className="block text-xs font-bold text-ink-900 whitespace-nowrap">
                                      {formatSlotTimeRange(slot.startTime, slot.endTime)}
                                    </span>
                                    <span className="text-[10px] text-ink-400 font-medium">PKT</span>
                                  </div>

                                  <div className="h-8 w-px bg-sand-200 shrink-0 hidden sm:block" />

                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                      <span className="text-[10px] font-bold text-primary-900 uppercase tracking-wide">
                                        {slot.courseTitle}
                                      </span>
                                      {slot.modality === 'hybrid' ? (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-primary-50 text-primary-900 border border-primary-200 inline-flex items-center gap-1">
                                          <Video size={10} />
                                          Hybrid (Online + Campus)
                                        </span>
                                      ) : isOnline && slot.enableLiveMeet !== false ? (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-primary-50 text-primary-900 border border-primary-200 inline-flex items-center gap-1">
                                          <Video size={10} />
                                          Google Meet
                                        </span>
                                      ) : !isOnline ? (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-sand-100 text-ink-700 border border-sand-200 inline-flex items-center gap-1">
                                          <MapPin size={10} />
                                          DHA Phase 6
                                        </span>
                                      ) : (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-sand-100 text-ink-600 border border-sand-200">
                                          No Live Meet
                                        </span>
                                      )}
                                      <span className="text-[10px] text-ink-400">
                                        • {slot.cohortName} ({slot.enrolledCount} enrolled)
                                      </span>
                                      {isRescheduled && (
                                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300">
                                          Rescheduled
                                        </span>
                                      )}
                                      {isCancelled && (
                                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-red-100 text-red-800 border border-red-300">
                                          Cancelled
                                        </span>
                                      )}
                                    </div>

                                    <h4 className="font-bold text-xs sm:text-sm text-ink-900 truncate">
                                      {slot.topic || `${slot.courseTitle} — Regular Lecture Session`}
                                    </h4>

                                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-ink-500">
                                      <span>Faculty: <strong className="text-ink-800 font-semibold">{slot.instructorName}</strong></span>
                                      {(isOnline || slot.modality === 'hybrid') && slot.enableLiveMeet !== false && slot.meetLink && (
                                        <>
                                          <span>•</span>
                                          <a
                                            href={/^https?:\/\//i.test(slot.meetLink) ? slot.meetLink : `https://${slot.meetLink}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-primary-900 font-semibold hover:underline inline-flex items-center gap-0.5"
                                          >
                                            Launch Meet <ExternalLink size={10} />
                                          </a>
                                          <button
                                            type="button"
                                            onClick={() => handleCopyMeetLink(slot.id, slot.meetLink)}
                                            className="text-[10px] text-ink-400 hover:text-ink-700 cursor-pointer"
                                          >
                                            {copiedSlotId === slot.id ? 'Copied!' : 'Copy'}
                                          </button>
                                        </>
                                      )}
                                      {(!isOnline || slot.modality === 'hybrid') && slot.campusRoom && (
                                        <>
                                          <span>•</span>
                                          <span>{slot.campusRoom}</span>
                                        </>
                                      )}
                                      <span>•</span>
                                      <span className="text-ink-500">{slot.enrolledCount} enrolled</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Right Actions */}
                                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                                  <button
                                    type="button"
                                    disabled={remindingSlotId === slot.id}
                                    onClick={() => handleQuickRemind(slot)}
                                    className="px-2.5 py-1 rounded-lg text-xs font-semibold text-primary-900 bg-primary-50 hover:bg-primary-100 disabled:opacity-50 border border-primary-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                    title="Send in-app class reminder notification to enrolled students"
                                  >
                                    <Bell size={12} />
                                    <span>{remindingSlotId === slot.id ? 'Sending...' : 'Remind'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditScheduleSlot(slot)}
                                    className="px-2.5 py-1 rounded-lg text-xs font-semibold text-ink-700 bg-sand-100 hover:bg-sand-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Edit3 size={12} />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteScheduleSlotItem(slot.id, slot.courseTitle)}
                                    className="p-1 rounded-lg text-ink-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="Delete slot"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {filteredScheduleSlots.length === 0 && (
                    <div className="py-12 text-center bg-white rounded-2xl border border-sand-200 p-8 space-y-3">
                      <Calendar className="w-10 h-10 text-ink-300 mx-auto" />
                      <h4 className="text-sm font-bold text-ink-800">No lecture slots found</h4>
                      <p className="text-xs text-ink-500 max-w-sm mx-auto">
                        No schedule entries match your current search and filter criteria. Adjust your filters or add a new lecture slot.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setScheduleSearch('');
                          setScheduleCohortFilter('all');
                          setScheduleModalityFilter('all');
                          setScheduleInstructorFilter('all');
                        }}
                        className="px-4 py-2 text-xs font-bold text-primary-900 bg-primary-50 hover:bg-primary-100 rounded-xl transition-colors cursor-pointer"
                      >
                        Reset All Filters
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* VIEW 2: WEEKLY GRID VIEW (7-Column Timetable) */}
              {scheduleViewMode === 'weekly_grid' && (
                <div className="bg-white rounded-2xl border border-sand-200 p-5 shadow-xs overflow-x-auto">
                  <div className="min-w-[900px]">
                    <div className="grid grid-cols-7 gap-3">
                      {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => {
                        const daySlots = filteredScheduleSlots
                          .filter((s) => s.dayOfWeek === day)
                          .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

                        return (
                          <div key={day} className="flex flex-col rounded-xl bg-sand-50/70 border border-sand-200/80 p-2.5 min-h-[460px]">
                            {/* Column Header */}
                            <div className="flex items-center justify-between pb-2 mb-2 border-b border-sand-200 text-center">
                              <span className="font-heading font-bold text-xs uppercase tracking-wider text-ink-900">
                                {day.slice(0, 3)}
                              </span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-ink-600 border border-sand-200">
                                {daySlots.length}
                              </span>
                            </div>

                            {/* Column Cards */}
                            <div className="space-y-2 flex-1">
                              {daySlots.map((slot) => {
                                const isOnline = slot.modality === 'online_meet';
                                const isCancelled = slot.status === 'cancelled';

                                return (
                                  <div
                                    key={slot.id}
                                    onClick={() => handleOpenEditScheduleSlot(slot)}
                                    className={`p-2.5 rounded-xl border bg-white cursor-pointer transition-all hover:shadow-sm hover:scale-[1.01] ${
                                      isCancelled
                                        ? 'border-red-300 border-dashed opacity-75'
                                        : isOnline
                                        ? 'border-l-4 border-l-primary-800 border-sand-200'
                                        : 'border-l-4 border-l-gold-500 border-sand-200'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between text-[10px] text-ink-500 mb-1">
                                      <span className="font-bold text-ink-800">
                                        {formatTime12h(slot.startTime)}
                                      </span>
                                      <span>{slot.durationMinutes}m</span>
                                    </div>

                                    <h5 className="font-heading font-bold text-xs text-ink-900 line-clamp-1" title={slot.courseTitle}>
                                      {slot.courseTitle}
                                    </h5>
                                    <p className="text-[10px] text-ink-500 line-clamp-1 mt-0.5" title={slot.topic}>
                                      {slot.topic || 'Regular Lecture'}
                                    </p>

                                    <div className="mt-2 pt-1.5 border-t border-sand-100 flex items-center justify-between text-[9px]">
                                      <span className="truncate max-w-[80px] font-medium text-ink-600" title={slot.instructorName}>
                                        {slot.instructorName.split(' ')[0]}
                                      </span>
                                      {isOnline ? (
                                        <span className="text-primary-800 font-bold flex items-center gap-0.5">
                                          <Video size={10} />
                                          Online
                                        </span>
                                      ) : (
                                        <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                                          <MapPin size={10} />
                                          DHA
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}

                              {daySlots.length === 0 && (
                                <div className="py-8 text-center text-[11px] text-ink-300 italic">
                                  No classes
                                </div>
                              )}
                            </div>

                            {/* Quick Add Button */}
                            <button
                              type="button"
                              onClick={() => {
                                const firstCrs = courses[0] || { id: 'crs_found_01', title: "Qur'ānic Arabic", instructor: 'Dr. Mutee Ur Rehman', enrolledCount: 0 };
                                setEditingScheduleSlot({
                                  dayOfWeek: day,
                                  startTime: '18:00',
                                  endTime: '19:30',
                                  cohortId: 'foundations_sem1',
                                  cohortName: 'Ilm Foundations • Semester 1',
                                  enrolledCount: firstCrs.enrolledCount || 0,
                                  courseId: firstCrs.id,
                                  courseTitle: firstCrs.title,
                                  instructorId: firstCrs.instructor_id,
                                  instructorName: firstCrs.instructor,
                                  modality: 'online_meet',
                                  meetLink: 'https://meet.google.com/cbh-ywhg-upu',
                                  campusRoom: 'Room 204 • Main Academic Block',
                                  roomCapacity: 35,
                                });
                                setIsScheduleDrawerOpen(true);
                              }}
                              className="mt-2 w-full py-1.5 rounded-lg border border-dashed border-sand-300 hover:border-primary-600 hover:bg-white text-[10px] font-bold text-ink-500 hover:text-primary-900 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Plus size={11} />
                              <span>Add Slot</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* AUDIT LOG: Recent Schedule Notifications Broadcast Log */}
              <div className="bg-white rounded-2xl border border-sand-200 overflow-hidden shadow-2xs">
                <button
                  type="button"
                  onClick={() => setIsAuditLogExpanded(!isAuditLogExpanded)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-sand-50/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Bell size={16} className="text-emerald-800" />
                    <div>
                      <h4 className="font-heading font-bold text-sm text-ink-900">
                        Recent Schedule Notifications Broadcast Log
                      </h4>
                      <p className="text-[11px] text-ink-500">
                        Timestamped audit trail of broadcast alerts dispatched to students and faculty
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-sand-100 text-ink-700">
                      {scheduleNotifications.length} Broadcasts
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-ink-400 transition-transform ${isAuditLogExpanded ? 'rotate-180' : ''}`}
                    />
                  </div>
                </button>

                {isAuditLogExpanded && (
                  <div className="border-t border-sand-200 p-6 overflow-x-auto animate-fadeIn">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="border-b border-sand-200 text-[10px] font-bold uppercase tracking-wider text-ink-400">
                          <th className="py-2.5 px-3">Target Cohort &amp; Course</th>
                          <th className="py-2.5 px-3">Change Broadcast Summary</th>
                          <th className="py-2.5 px-3">Channels</th>
                          <th className="py-2.5 px-3">Recipients</th>
                          <th className="py-2.5 px-3">Dispatched At</th>
                          <th className="py-2.5 px-3 text-right">Dispatcher</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-100 text-xs">
                        {scheduleNotifications.map((notif) => (
                          <tr key={notif.id} className="hover:bg-sand-50/60 transition-colors">
                            <td className="py-3 px-3">
                              <span className="font-bold text-ink-900 block">{notif.courseTitle}</span>
                              <span className="text-[10px] text-ink-500">{notif.cohortName}</span>
                            </td>
                            <td className="py-3 px-3">
                              <span className="font-medium text-ink-800 block">{notif.changeSummary}</span>
                              {notif.customNote && (
                                <span className="text-[10px] text-ink-500 italic block mt-0.5">
                                  Note: "{notif.customNote}"
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex flex-wrap gap-1">
                                {(notif.channels || ['in_app']).map((ch) => (
                                  <span
                                    key={ch}
                                    className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary-50 text-primary-900 border border-primary-200"
                                  >
                                    {ch === 'in_app' ? 'Portal' : ch}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-ink-700 font-semibold">
                              👥 {notif.recipientCount} Students
                            </td>
                            <td className="py-3 px-3 text-ink-500 text-[11px]">
                              {new Date(notif.sentAt).toLocaleString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-3 px-3 text-right text-[11px] text-ink-600 font-medium">
                              {notif.senderAdmin}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
            
          {/* ==================================================== */}
          {/* TAB: E-LIBRARY RESOURCE MANAGEMENT                  */}
          {/* ==================================================== */}
          {activeTab === 'library' && (
            <div className="space-y-6 animate-fadeIn">
              {/* Header Banner & Action Button */}
              <div className="bg-white rounded-2xl border border-sand-200 p-5 sm:p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                    e-Library
                  </h2>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Link
                    to="/library"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-sand-300 text-xs font-semibold text-ink-700 hover:bg-sand-100 transition-colors cursor-pointer"
                  >
                    <ExternalLink size={14} />
                    <span>View Student Library</span>
                  </Link>
                  <button
                    onClick={handleOpenAddLibraryModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-900 text-white text-xs font-semibold hover:bg-primary-800 transition-all shadow-sm cursor-pointer"
                  >
                    <Plus size={16} />
                    <span>Add Resource</span>
                  </button>
                </div>
              </div>

              {/* Filter & Search Controls */}
              <div className="bg-white rounded-2xl border border-sand-200 p-4 shadow-xs space-y-3">
                <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                  {/* Search input */}
                  <div className="relative flex-1">
                    <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                    <input
                      type="text"
                      value={librarySearch}
                      onChange={(e) => setLibrarySearch(e.target.value)}
                      placeholder="Search by title, author, scholar, or content keywords..."
                      className="w-full pl-9 pr-4 py-2 text-xs border border-sand-300 rounded-xl bg-sand-50/50 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 transition-all"
                    />
                    {librarySearch && (
                      <button
                        onClick={() => setLibrarySearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 text-xs"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  {/* Type Filter */}
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-ink-500 shrink-0">Type:</label>
                    <select
                      value={libraryTypeFilter}
                      onChange={(e) => setLibraryTypeFilter(e.target.value)}
                      className="text-xs border border-sand-300 rounded-xl px-3 py-2 bg-white text-ink-700 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    >
                      <option value="all">All Resource Types</option>
                      <option value="reference">Reference Works</option>
                      <option value="textbook">Course Textbooks</option>
                      <option value="workbook">Study Materials / Workbooks</option>
                      <option value="primary_source">Primary Classical Sources</option>
                    </select>
                  </div>
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 scrollbar-none border-t border-sand-100">
                  <span className="text-[11px] font-bold uppercase text-ink-400 mr-1 shrink-0">Category:</span>
                  <button
                    onClick={() => setLibraryCategoryFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                      libraryCategoryFilter === 'all'
                        ? 'bg-primary-900 text-white'
                        : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                    }`}
                  >
                    All ({libraryList.length})
                  </button>
                  {libraryCategories.map((cat) => {
                    const count = libraryList.filter((i) => i.category === cat).length;
                    return (
                      <button
                        key={cat}
                        onClick={() => setLibraryCategoryFilter(cat)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                          libraryCategoryFilter === cat
                            ? 'bg-primary-900 text-white'
                            : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                        }`}
                      >
                        {cat} {count > 0 && `(${count})`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Resource Table / Catalog Listing */}
              <div className="bg-white rounded-2xl border border-sand-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-sand-50/80 border-b border-sand-200 text-ink-500 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-3.5 px-4">Title & Details</th>
                        <th className="py-3.5 px-3">Pages & Size</th>
                        <th className="py-3.5 px-3 text-center">Featured</th>
                        <th className="py-3.5 px-3">Access Links</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-100">
                      {filteredLibraryItems.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-ink-400">
                            <div className="w-12 h-12 rounded-2xl bg-sand-100 flex items-center justify-center mx-auto mb-3 text-ink-400">
                              <BookOpen size={22} />
                            </div>
                            <p className="text-sm font-semibold text-ink-700">No library resources found</p>
                            <p className="text-xs text-ink-500 mt-1">Try adjusting your search criteria or add a new resource.</p>
                            <button
                              onClick={handleOpenAddLibraryModal}
                              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-900 text-white text-xs font-medium hover:bg-primary-800 transition-colors cursor-pointer"
                            >
                              <Plus size={14} /> Add First Resource
                            </button>
                          </td>
                        </tr>
                      ) : (
                        getPagination('library', filteredLibraryItems, 20).paginatedItems.map((item) => {
                          const isFeatured = Boolean(item.featured);
                          const typeLabel =
                            item.type === 'reference'
                              ? 'Reference'
                              : item.type === 'textbook'
                              ? 'Textbook'
                              : 'Study Material';

                          return (
                            <tr key={item.id} className="hover:bg-sand-50/60 transition-colors">
                              {/* Title & Author */}
                              <td className="py-3.5 px-4 max-w-xs">
                                <div className="flex items-start gap-3">
                                  <div className="w-8 h-8 rounded-xl bg-sand-100 text-primary-900 flex items-center justify-center shrink-0 mt-0.5">
                                    <BookMarked size={16} />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-heading font-bold text-ink-900 text-xs truncate">
                                      {item.title}
                                    </p>
                                    <p className="text-[11px] text-ink-500 truncate mt-0.5">
                                      {item.author || 'Author unspecified'}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* Pages & Size */}
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <p className="font-semibold text-ink-900 text-xs">
                                  {item.pages > 0 ? `${item.pages} pgs` : '—'}
                                </p>
                                <p className="text-[10px] text-ink-400">
                                  {item.fileSize || item.language || 'Digital'}
                                </p>
                              </td>

                              {/* Featured Toggle */}
                              <td className="py-3.5 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleToggleLibraryFeatured(item.id, isFeatured)}
                                  title={isFeatured ? 'Featured on e-Library — click to unfeature' : 'Click to feature on e-Library home'}
                                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    isFeatured
                                      ? 'text-amber-500 hover:bg-amber-50'
                                      : 'text-ink-300 hover:text-amber-500 hover:bg-sand-100'
                                  }`}
                                >
                                  <Star
                                    size={16}
                                    className={isFeatured ? 'fill-amber-400 text-amber-500' : ''}
                                  />
                                </button>
                              </td>

                              {/* Access Links */}
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  {item.storagePath || item.downloadUrl ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenLibraryLink(item.storagePath || item.downloadUrl)}
                                        className="p-1 rounded-md text-primary-700 hover:bg-primary-50 transition-colors cursor-pointer"
                                        title="Download / Open PDF from Storage"
                                      >
                                        <Download size={14} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenLibraryLink(item.storagePath || item.externalUrl)}
                                        className="p-1 rounded-md text-ink-500 hover:bg-sand-100 transition-colors cursor-pointer"
                                        title="Open Resource in New Tab"
                                      >
                                        <ExternalLink size={14} />
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-[10px] text-ink-300">No link</span>
                                  )}
                                </div>
                              </td>

                              {/* Action Buttons */}
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => handleOpenEditLibraryModal(item)}
                                    className="p-1.5 rounded-lg text-ink-600 hover:text-primary-900 hover:bg-sand-100 transition-colors cursor-pointer"
                                    title="Edit Resource"
                                  >
                                    <Edit3 size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleOpenDeleteLibraryModal(item)}
                                    className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                    title="Delete Resource"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {(() => {
                  const pg = getPagination('library', filteredLibraryItems, 20);
                  return (
                    <PaginationBar
                      page={pg.page}
                      pageSize={pg.pageSize}
                      totalItems={pg.totalItems}
                      totalPages={pg.totalPages}
                      onPageChange={pg.onPageChange}
                      onPageSizeChange={pg.onPageSizeChange}
                      itemLabel="resources"
                    />
                  );
                })()}
              </div>
            </div>
          )}

            
          {/* ==================================================== */}
          {/* TAB: DAILY REFLECTIONS & QUOTES MANAGEMENT          */}
          {/* ==================================================== */}
          {activeTab === 'quotes' && (
            <div className="space-y-6 animate-fadeIn">
              {/* Header Banner & Action Button */}
              <div className="bg-white rounded-2xl border border-sand-200 p-5 sm:p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                    Quotes
                  </h2>
                  <p className="text-xs text-ink-500 mt-1 max-w-2xl">
                    Authentic Hadith, Quranic ayahs, and scholarly reflections displayed on the student dashboard hero card.
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Link
                    to="/dashboard"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sand-300 text-xs font-semibold text-ink-700 hover:bg-sand-100 transition-colors cursor-pointer"
                  >
                    <ExternalLink size={13} />
                    <span>View Student Dashboard</span>
                  </Link>
                  <button
                    onClick={handleOpenAddQuoteModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-900 text-white text-xs font-semibold hover:bg-primary-800 transition-all shadow-2xs cursor-pointer"
                  >
                    <Plus size={15} />
                    <span>Add Quote</span>
                  </button>
                </div>
              </div>

              {/* Top Row: KPIs and Live Student Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* 2 Cols: KPIs */}
                <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="bg-white rounded-2xl border border-sand-200/80 p-4 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Total Quotes</span>
                      <div className="w-7 h-7 rounded-lg bg-sand-100 text-primary-900 flex items-center justify-center">
                        <Quote size={14} />
                      </div>
                    </div>
                    <p className="text-2xl font-heading font-bold text-ink-900">{quotesMetrics.total}</p>
                    <p className="text-[11px] text-ink-400 mt-1">In platform database</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-sand-200/80 p-4 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Active Pool</span>
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                        <CheckCircle2 size={14} />
                      </div>
                    </div>
                    <p className="text-2xl font-heading font-bold text-emerald-800">{quotesMetrics.active}</p>
                    <p className="text-[11px] text-ink-400 mt-1">Rotating daily</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-sand-200/80 p-4 shadow-2xs col-span-2 sm:col-span-1">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Today's Display</span>
                      <div className="w-7 h-7 rounded-lg bg-gold-50 text-gold-700 flex items-center justify-center">
                        <Star size={14} className={quotesMetrics.pinnedQuote ? 'fill-gold-500 text-gold-600' : 'text-gold-600'} />
                      </div>
                    </div>
                    <p className="text-sm font-heading font-bold text-ink-900 truncate">
                      {quotesMetrics.pinnedQuote ? quotesMetrics.pinnedQuote.source : 'Daily Rotation'}
                    </p>
                    <p className="text-[11px] text-ink-400 mt-1">
                      {quotesMetrics.pinnedQuote ? 'Admin Pinned' : 'Automated Calendar'}
                    </p>
                  </div>
                </div>

                {/* 1 Col: Live Student Preview Card */}
                <div className="bg-gradient-to-br from-[#0B3324] via-[#0F422F] to-[#072318] rounded-2xl p-5 border border-primary-900 shadow-md text-white flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                      <Eye size={12} />
                      Live Student Card Preview
                    </span>
                    <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full text-sand-200">
                      Hero Banner
                    </span>
                  </div>

                  {/* Exact Visual Replica */}
                  <div className="relative rounded-xl border-l-4 border-gold-500 bg-white/5 backdrop-blur-sm p-4 border border-white/10 my-auto">
                    <Quote className="absolute top-2.5 right-2.5 h-5 w-5 text-gold-400/20" />
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gold-500/20">
                        <BookOpen className="h-3.5 w-3.5 text-gold-400" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs leading-relaxed text-sand-100 italic line-clamp-4">
                          &ldquo;{activeTodayQuote?.text || 'The seeking of knowledge is obligatory for every Muslim.'}&rdquo;
                        </p>
                        <p className="text-[11px] font-semibold text-gold-400">
                          — {activeTodayQuote?.source || 'Sunan Ibn Majah 224'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-[10px] text-sand-300 mt-3 text-right">
                    {activeTodayQuote?.pinned ? '★ Currently pinned for all students' : 'Rotating dynamically'}
                  </p>
                </div>
              </div>

              {/* Filters & Search */}
              <div className="bg-white rounded-2xl border border-sand-200 p-4 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                  <div className="relative flex-1">
                    <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                    <input
                      type="text"
                      value={quoteSearch}
                      onChange={(e) => setQuoteSearch(e.target.value)}
                      placeholder="Search by quote text, book citation, or keywords..."
                      className="w-full pl-9 pr-4 py-2 text-xs border border-sand-300 rounded-xl bg-sand-50/50 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 transition-all"
                    />
                    {quoteSearch && (
                      <button
                        onClick={() => setQuoteSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 text-xs"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  {/* Type Filter */}
                  <div className="flex items-center gap-1.5">
                    {[
                      { id: 'all', label: 'All Quotes' },
                      { id: 'hadith', label: 'Hadith' },
                      { id: 'quran', label: 'Quran' },
                      { id: 'scholar', label: 'Scholarly' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setQuoteTypeFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          quoteTypeFilter === tab.id
                            ? 'bg-primary-900 text-white'
                            : 'bg-sand-100 text-ink-600 hover:bg-sand-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quotes Listing Table */}
              <div className="bg-white rounded-2xl border border-sand-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-sand-50/80 border-b border-sand-200 text-ink-500 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-3.5 px-4">Quote Text & Word Count</th>
                        <th className="py-3.5 px-3">Reference / Citation</th>
                        <th className="py-3.5 px-3">Category</th>
                        <th className="py-3.5 px-3 text-center">Pin Today</th>
                        <th className="py-3.5 px-3">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-100">
                      {filteredQuotes.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-ink-400">
                            <div className="w-12 h-12 rounded-2xl bg-sand-100 flex items-center justify-center mx-auto mb-3 text-ink-400">
                              <Quote size={22} />
                            </div>
                            <p className="text-sm font-semibold text-ink-700">No quotes match your filter</p>
                            <p className="text-xs text-ink-500 mt-1">Add a new quote or adjust your search.</p>
                            <button
                              onClick={handleOpenAddQuoteModal}
                              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-900 text-white text-xs font-medium hover:bg-primary-800 transition-colors cursor-pointer"
                            >
                              <Plus size={14} /> Add First Quote
                            </button>
                          </td>
                        </tr>
                      ) : (
                        filteredQuotes.map((q) => {
                          const wCount = countWords(q.text);
                          const isPinned = Boolean(q.pinned);
                          return (
                            <tr key={q.id} className="hover:bg-sand-50/60 transition-colors">
                              {/* Text & Word count */}
                              <td className="py-3.5 px-4 max-w-md">
                                <p className="font-medium text-ink-900 text-xs italic leading-relaxed">
                                  &ldquo;{q.text}&rdquo;
                                </p>
                                <span className="inline-block mt-1 text-[10px] text-ink-400 font-medium">
                                  {wCount}/40 words
                                </span>
                              </td>

                              {/* Source */}
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span className="font-heading font-bold text-ink-800 text-xs">
                                  {q.source}
                                </span>
                              </td>

                              {/* Type */}
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                  q.type === 'quran'
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : q.type === 'hadith'
                                    ? 'bg-gold-100 text-gold-900 border border-gold-300'
                                    : 'bg-sand-100 text-ink-700 border border-sand-300'
                                }`}>
                                  {q.type}
                                </span>
                              </td>

                              {/* Pin Toggle */}
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleQuotePinned(q.id, isPinned)}
                                  title={isPinned ? "Currently pinned today — click to unpin" : "Pin as today's active quote for all students"}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    isPinned
                                      ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-xs'
                                      : 'text-ink-400 hover:text-amber-600 hover:bg-sand-100'
                                  }`}
                                >
                                  <Star size={14} className={isPinned ? 'fill-amber-500 text-amber-600' : ''} />
                                  <span>{isPinned ? 'Pinned' : 'Pin'}</span>
                                </button>
                              </td>

                              {/* Status */}
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleQuoteStatus(q.id, q.active !== false)}
                                  title="Click to toggle Active / Archived rotation status"
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${
                                    q.active !== false
                                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                      : 'bg-sand-200 text-ink-600 hover:bg-sand-300'
                                  }`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${q.active !== false ? 'bg-emerald-500' : 'bg-ink-400'}`} />
                                  {q.active !== false ? 'Active' : 'Archived'}
                                </button>
                              </td>

                              {/* Actions */}
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => handleOpenEditQuoteModal(q)}
                                    className="p-1.5 rounded-lg text-ink-600 hover:text-primary-900 hover:bg-sand-100 transition-colors cursor-pointer"
                                    title="Edit Quote"
                                  >
                                    <Edit3 size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleOpenDeleteQuoteModal(q)}
                                    className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                    title="Delete Quote"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {(() => {
                  const pg = getPagination('library', filteredLibraryItems, 20);
                  return (
                    <PaginationBar
                      page={pg.page}
                      pageSize={pg.pageSize}
                      totalItems={pg.totalItems}
                      totalPages={pg.totalPages}
                      onPageChange={pg.onPageChange}
                      onPageSizeChange={pg.onPageSizeChange}
                      itemLabel="resources"
                    />
                  );
                })()}
              </div>
            </div>
          )}

          {/* Tab: Exam & Quiz Results */}
          {activeTab === 'exam_results' && isTabAllowed('exam_results') && (
            <AdminExamResultsTab courses={courses} pathways={pathways} />
          )}

          {/* Tab: Communications & Templates (Emails + Student Notifications) */}
          {activeTab === 'communications' && isTabAllowed('communications') && (
            <AdminCommunicationsTab
              adminName={user?.name || 'Administrator'}
              students={students}
              courses={courses}
              pathways={pathways}
              onShowToast={(toast) => {
                setAccessToast(toast);
                setTimeout(() => setAccessToast(null), 3500);
              }}
            />
          )}

          {/* Tab: Activity History & Revert (Super Admin) */}
          {activeTab === 'history' && isTabAllowed('history') && (
            <AdminHistoryTab
              onAfterRevert={async () => {
                await Promise.all([
                  refetchSbCourses?.(),
                  refetchSbStudents?.(),
                  refetchSbPathways?.(),
                  refetchSbBatches?.(),
                  refetchSbAttendance?.(),
                  refetchSbInvoices?.(),
                  refetchSbSchedule?.(),
                  refetchSbInstructors?.(),
                  refetchLibrary?.(),
                  refetchQuotes?.(),
                  refetchSbAccessOverrides?.(),
                ]);
              }}
            />
          )}

          {/* Tab: Admin Team & Access Control (Super Admin Only) */}
          {activeTab === 'team' && !allowedTabsSet && (
            <AdminTeamTab
              currentUser={user}
              onChangeOwnPassword={changePassword}
              onShowToast={(toast) => {
                setAccessToast(toast);
                setTimeout(() => setAccessToast(null), 3500);
              }}
            />
          )}

            </main>
          </div>
        </div>

        {/* ENROLL STUDENT IN COURSE & PATHWAY MODAL */}
        <FacultyPortalAccessModal
          isOpen={Boolean(facultyPortalModalInst)}
          instructor={facultyPortalModalInst}
          onClose={() => setFacultyPortalModalInst(null)}
          onUpdated={async () => {
            if (refetchSbInstructors) await refetchSbInstructors();
          }}
        />

        <CourseMoveDuplicateModal
          isOpen={courseActionModal.open}
          mode={courseActionModal.mode}
          course={courseActionModal.course}
          pathways={pathways}
          onClose={() => setCourseActionModal({ open: false, mode: 'duplicate', course: null })}
          onConfirm={handleConfirmCourseMoveOrDuplicate}
        />

        <EnrollStudentModal
          isOpen={isEnrollModalOpen}
          onClose={() => setIsEnrollModalOpen(false)}
          students={students}
          pathways={pathways}
          courses={courses}
          batches={sbBatches}
          initialStudentId={enrollModalStudentId}
          onEnrollSubmit={handleEnrollStudentSubmit}
          onUpdateDeliveryMode={handleUpdateEnrollmentMode}
          onRemoveEnrollment={handleRemoveStudentEnrollment}
        />

        {/* ADD / EDIT STUDENT MODAL (Identity & Profile Only) */}
        {isStudentModalOpen && (
          <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[92vh] flex flex-col border border-sand-200 overflow-hidden">
              <div className="px-6 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-primary-100 text-primary-900">
                    <UserPlus size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-ink-900">
                      {editingStudent ? 'Edit Student Account' : 'Create New Student Account'}
                    </h3>
                    <p className="text-[11px] text-ink-500">
                      Student identity &amp; contact profile. Enroll in courses and Online/On-site groups separately.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsStudentModalOpen(false)}
                  className="p-1 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-200/60 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveStudentForm} className="p-6 overflow-y-auto space-y-4 flex-1">
                {/* Auto-Generated Roll Number Banner */}
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-sand-50 border border-sand-200 text-xs">
                  <span className="font-semibold text-ink-600">Roll Number / Student ID</span>
                  <span className="font-mono font-bold text-primary-900 bg-white px-2.5 py-0.5 rounded-md border border-sand-200">
                    {editingStudent
                      ? (studentFormData.rollNumber || 'Assigned on sync')
                      : 'Auto-generated'}
                  </span>
                </div>

                {/* Core Identity Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={studentFormData.name}
                      onChange={(e) => setStudentFormData({ ...studentFormData, name: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={studentFormData.email}
                      onChange={(e) => setStudentFormData({ ...studentFormData, email: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      WhatsApp / Mobile Number
                    </label>
                    <input
                      type="text"
                      value={studentFormData.phone}
                      onChange={(e) => setStudentFormData({ ...studentFormData, phone: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Gender <span className="font-normal text-ink-400">(Optional — Brothers / Sisters)</span>
                    </label>
                    <select
                      value={studentFormData.gender}
                      onChange={(e) => setStudentFormData({ ...studentFormData, gender: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    >
                      <option value="">Not specified</option>
                      <option value="male">Brother (Male)</option>
                      <option value="female">Sister (Female)</option>
                    </select>
                  </div>
                </div>

                {/* Optional Demographic & ID Details */}
                <div className="pt-2 border-t border-sand-200 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                    Optional Profile Details
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-ink-700 block mb-1">City</label>
                      <input
                        type="text"
                        value={studentFormData.city}
                        onChange={(e) => {
                          const nextCity = e.target.value;
                          const detectedTz = resolveTimezoneFromLocation(nextCity, studentFormData.country);
                          setStudentFormData((prev) => ({
                            ...prev,
                            city: nextCity,
                            timezone: !timezoneManuallyEdited && detectedTz ? detectedTz : prev.timezone,
                          }));
                        }}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700 block mb-1">Country</label>
                      <input
                        type="text"
                        value={studentFormData.country}
                        onChange={(e) => {
                          const nextCountry = e.target.value;
                          const detectedTz = resolveTimezoneFromLocation(studentFormData.city, nextCountry);
                          setStudentFormData((prev) => ({
                            ...prev,
                            country: nextCountry,
                            timezone: !timezoneManuallyEdited && detectedTz ? detectedTz : prev.timezone,
                          }));
                        }}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-ink-700 block">Timezone</label>
                        {!timezoneManuallyEdited && studentFormData.timezone && (
                          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                            Auto
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={studentFormData.timezone}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTimezoneManuallyEdited(val.trim().length > 0);
                          setStudentFormData({ ...studentFormData, timezone: val });
                        }}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-ink-700 block mb-1">Age</label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={studentFormData.age ?? ''}
                        onChange={(e) => setStudentFormData({ ...studentFormData, age: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700 block mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={studentFormData.dateOfBirth}
                        onChange={(e) => setStudentFormData({ ...studentFormData, dateOfBirth: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700 block mb-1">CNIC / National ID</label>
                      <input
                        type="text"
                        value={studentFormData.cnic}
                        onChange={(e) => setStudentFormData({ ...studentFormData, cnic: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-ink-700 block mb-1">
                        Guardian / Emergency Contact Name
                      </label>
                      <input
                        type="text"
                        value={studentFormData.guardianName}
                        onChange={(e) => setStudentFormData({ ...studentFormData, guardianName: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700 block mb-1">
                        Guardian / Emergency Phone
                      </label>
                      <input
                        type="text"
                        value={studentFormData.guardianPhone}
                        onChange={(e) => setStudentFormData({ ...studentFormData, guardianPhone: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>

                  {/* Additional Notes & Extra Imported Sheet Details */}
                  <div>
                    <label className="text-xs font-semibold text-ink-700 block mb-1">
                      Student Notes (Additional Details)
                    </label>
                    <textarea
                      rows={3}
                      value={studentFormData.notes || ''}
                      onChange={(e) => setStudentFormData({ ...studentFormData, notes: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 leading-relaxed"
                    />
                  </div>
                </div>

                {/* Account Security & Password */}
                <div className="pt-2 border-t border-sand-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-ink-900 flex items-center gap-1.5">
                      <Lock size={13} className="text-primary-800" />
                      {editingStudent ? 'Reset Password (Optional)' : 'Password'}
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateNewPassword}
                      className="text-[11px] font-bold text-primary-800 hover:text-primary-950 inline-flex items-center gap-1 cursor-pointer hover:underline"
                    >
                      <Key size={11} />
                      Generate Random Password
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type={showStudentPassword ? 'text' : 'password'}
                      value={studentFormData.password}
                      onChange={(e) => setStudentFormData({ ...studentFormData, password: e.target.value })}
                      placeholder={
                        editingStudent
                          ? 'Leave blank to keep current password'
                          : 'Leave blank to auto-generate password'
                      }
                      className="w-full pl-3.5 pr-10 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-semibold text-ink-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStudentPassword(!showStudentPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 cursor-pointer"
                    >
                      {showStudentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={studentFormData.mustChangePassword}
                      onChange={(e) => setStudentFormData({ ...studentFormData, mustChangePassword: e.target.checked })}
                      className="w-3.5 h-3.5 rounded text-primary-700 focus:ring-primary-500 cursor-pointer accent-primary-700"
                    />
                    <span className="text-[11px] text-ink-600 font-medium">
                      Require student to choose personal password upon first login
                    </span>
                  </label>
                </div>

                <div className="pt-3 border-t border-sand-200 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsStudentModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-ink-600 hover:text-ink-900 bg-sand-100 hover:bg-sand-200 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-bold text-white bg-primary-900 hover:bg-primary-800 rounded-xl shadow-sm transition-all cursor-pointer"
                  >
                    {editingStudent ? 'Save Changes' : 'Create Student Account'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* CREATED CREDENTIALS CARD MODAL */}
        {createdCredentialsModal && (
          <div className="fixed inset-0 bg-primary-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-sand-200 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                    <CheckCircle2 size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-ink-900">
                      Student Account Created
                    </h3>
                    <p className="text-[11px] text-ink-500">Share login credentials with student</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCreatedCredentialsModal(null)}
                  className="p-1 rounded-lg text-ink-400 hover:text-ink-700"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-4 rounded-xl bg-sand-50 border border-sand-200 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-500">Student Name:</span>
                  <span className="font-bold text-ink-900">{createdCredentialsModal.name}</span>
                </div>
                {createdCredentialsModal.rollNumber && (
                  <div className="flex justify-between">
                    <span className="text-ink-500">Roll Number:</span>
                    <span className="font-mono font-bold text-primary-900">{createdCredentialsModal.rollNumber}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-ink-500">Login Email:</span>
                  <span className="font-bold text-ink-900">{createdCredentialsModal.email}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ink-500">Temporary Password:</span>
                  <span className="font-bold text-primary-900 bg-white px-2 py-0.5 rounded border border-sand-300">
                    {createdCredentialsModal.password}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-500">Login Portal:</span>
                  <span className="text-ink-700 font-semibold">ilmessentials.pk/login</span>
                </div>
                {createdCredentialsModal.mustChange && (
                  <div className="pt-2 border-t border-sand-200 text-[11px] text-emerald-800 font-medium">
                    ✓ Student will be prompted to set their permanent password upon first login.
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const text = `Assalamu Alaikum ${createdCredentialsModal.name},\n\nYour student account for Ilm Essentials LMS has been activated.\n\nPortal: ${window.location.origin}/login\nEmail: ${createdCredentialsModal.email}\nTemporary Password: ${createdCredentialsModal.password}\n\nPlease log in and update your password when prompted.\n\nBarakAllahu Feekum,\nIlm Essentials Administration`;
                    navigator.clipboard.writeText(text);
                    setCopiedCredentials(true);
                    setTimeout(() => setCopiedCredentials(false), 3000);
                  }}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    copiedCredentials
                      ? 'bg-emerald-600 text-white'
                      : 'bg-primary-900 hover:bg-primary-800 text-white shadow-sm'
                  }`}
                >
                  <Copy size={13} />
                  {copiedCredentials ? 'Credentials Copied!' : 'Copy Credentials'}
                </button>
                <button
                  type="button"
                  onClick={() => setCreatedCredentialsModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-sand-100 hover:bg-sand-200 text-ink-700 text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}


        {/* ADD / EDIT INSTRUCTOR MODAL */}
        {isInstructorModalOpen && (
          <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-sand-200 overflow-hidden">
              <div className="px-6 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-gold-100 text-gold-900">
                    <GraduationCap size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-ink-900">
                      {editingInstructor ? 'Edit Faculty Scholar Profile' : 'Add New Faculty Member'}
                    </h3>
                    <p className="text-[11px] text-ink-500">Scholar designation, courses taught, and contact details.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsInstructorModalOpen(false)}
                  className="p-1 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-200/60"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveInstructorForm} className="p-6 space-y-3.5">
                {/* Faculty Profile Photo Upload */}
                <div className="flex items-center gap-4 p-3 rounded-xl bg-sand-50/80 border border-sand-200">
                  <div className="h-14 w-14 rounded-full overflow-hidden border-2 border-white shadow-xs bg-primary-100 text-primary-900 flex items-center justify-center shrink-0">
                    {instructorFormData.avatar ? (
                      <img
                        src={instructorFormData.avatar}
                        alt={instructorFormData.name || 'Faculty'}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User size={22} className="text-primary-700" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-ink-900">Faculty Profile Picture</div>
                    <div className="text-[11px] text-ink-500 mt-0.5">
                      Upload a clear headshot (JPG, PNG, or WebP · max 5 MB).
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-primary-900 text-primary-900 hover:text-white border border-sand-300 text-[11px] font-bold transition-colors cursor-pointer">
                        <UploadCloud size={12} />
                        <span>{isUploadingFacultyPhoto ? 'Uploading...' : instructorFormData.avatar ? 'Change Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={isUploadingFacultyPhoto}
                          onChange={handleUploadFacultyPhoto}
                          className="hidden"
                        />
                      </label>
                      {instructorFormData.avatar && (
                        <button
                          type="button"
                          disabled={isUploadingFacultyPhoto}
                          onClick={() => setInstructorFormData((prev) => ({ ...prev, avatar: '' }))}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {facultyPhotoError && (
                      <div className="text-[11px] text-red-600 font-medium mt-1">{facultyPhotoError}</div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Faculty / Scholar Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={instructorFormData.name}
                      onChange={(e) => setInstructorFormData({ ...instructorFormData, name: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Academic Designation / Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={instructorFormData.title}
                      onChange={(e) => setInstructorFormData({ ...instructorFormData, title: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      readOnly={Boolean(editingInstructor?.auth_user_id)}
                      value={instructorFormData.email}
                      onChange={(e) => setInstructorFormData({ ...instructorFormData, email: e.target.value })}
                      placeholder=""
                      className={`w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 ${
                        editingInstructor?.auth_user_id ? 'bg-sand-100 text-ink-600 cursor-not-allowed' : ''
                      }`}
                    />
                    {editingInstructor?.auth_user_id && (
                      <p className="text-[10px] text-amber-800 mt-1">
                        Linked to active Faculty Portal login. To change sign-in email, revoke &amp; recreate access via Portal Active.
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={instructorFormData.phone}
                      onChange={(e) => setInstructorFormData({ ...instructorFormData, phone: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-ink-700 block mb-1">
                    Academic Specialization
                  </label>
                  <input
                    type="text"
                    value={instructorFormData.specialization}
                    onChange={(e) => setInstructorFormData({ ...instructorFormData, specialization: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                {editingInstructor && (
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Assigned Courses (Live from Database)
                    </label>
                    <div className="p-2.5 rounded-xl bg-sand-50 border border-sand-200 flex flex-wrap gap-1.5">
                      {(editingInstructor.assignedCourses || []).length > 0 ? (
                        editingInstructor.assignedCourses.map((crs, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-sand-200 text-ink-800 font-medium"
                          >
                            {crs}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-ink-400 italic">No courses assigned yet</span>
                      )}
                    </div>
                    <p className="text-[10px] text-ink-500 mt-1">
                      Course assignments are managed directly in Course Builder / Course Management.
                    </p>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-ink-700 block mb-1">
                    Scholar Biography
                  </label>
                  <textarea
                    rows={2}
                    value={instructorFormData.bio}
                    onChange={(e) => setInstructorFormData({ ...instructorFormData, bio: e.target.value })}
                    placeholder="Brief background, university pedigree, and scholarly credentials..."
                    className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Faculty Status
                    </label>
                    <select
                      value={instructorFormData.status}
                      onChange={(e) => setInstructorFormData({ ...instructorFormData, status: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    >
                      <option value="Active">Active Faculty</option>
                      <option value="On Leave">On Leave / Sabbatical</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink-700 block mb-1">
                      Photo Avatar URL
                    </label>
                    <input
                      type="url"
                      value={instructorFormData.avatar}
                      onChange={(e) => setInstructorFormData({ ...instructorFormData, avatar: e.target.value })}
                      placeholder=""
                      className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-sand-200 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsInstructorModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-ink-600 hover:text-ink-900 bg-sand-100 hover:bg-sand-200 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-bold text-primary-950 bg-gold-500 hover:bg-gold-400 rounded-xl shadow-sm transition-all cursor-pointer"
                  >
                    {editingInstructor ? 'Save Faculty Profile' : 'Add Faculty Member'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* PRINTABLE OFFICIAL FEE INVOICE / RECEIPT MODAL */}
        {selectedInvoiceRecord && (
          <FeeInvoiceModal
            feeRecord={selectedInvoiceRecord}
            onClose={() => setSelectedInvoiceRecord(null)}
          />
        )}

        {/* CREATE / EDIT ACADEMIC PATHWAY MODAL */}
        {isPathwayModalOpen && (
          <div className="fixed inset-0 bg-primary-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full overflow-hidden border border-sand-200 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-5 py-4 border-b border-sand-100 flex items-center justify-between">
                <h3 className="font-heading font-bold text-ink-900 text-sm">
                  {editingPathway ? 'Edit Pathway' : 'New Academic Pathway'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsPathwayModalOpen(false)}
                  className="p-1 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-100 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSavePathwaySubmit} className="p-5 space-y-4">
                {pathwayFormError && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                    {pathwayFormError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-ink-600 mb-1">
                    Pathway Name
                  </label>
                  <input
                    type="text"
                    value={pathwayFormData.name}
                    onChange={(e) => setPathwayFormData({ ...pathwayFormData, name: e.target.value })}
                    required
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 font-medium text-ink-900 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-600 mb-1.5">
                    Structure
                  </label>
                  <div className="grid grid-cols-2 p-1 bg-sand-100/90 rounded-xl border border-sand-200/80">
                    <button
                      type="button"
                      onClick={() =>
                        setPathwayFormData({
                          ...pathwayFormData,
                          programStructure: 'multi_semester',
                          type: 'cohort',
                          semesters: pathwayFormData.semesters || 2,
                        })
                      }
                      className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        pathwayFormData.programStructure === 'multi_semester' || pathwayFormData.type === 'cohort'
                          ? 'bg-white text-ink-900 shadow-2xs font-bold'
                          : 'text-ink-500 hover:text-ink-800'
                      }`}
                    >
                      Multi-Semester
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPathwayFormData({
                          ...pathwayFormData,
                          programStructure: 'course_group',
                          type: 'modular',
                          semesters: 0,
                        })
                      }
                      className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        pathwayFormData.programStructure !== 'multi_semester' && pathwayFormData.type !== 'cohort'
                          ? 'bg-white text-ink-900 shadow-2xs font-bold'
                          : 'text-ink-500 hover:text-ink-800'
                      }`}
                    >
                      Modular Track
                    </button>
                  </div>
                </div>

                {(pathwayFormData.programStructure === 'multi_semester' || pathwayFormData.type === 'cohort') && (
                  <div className="space-y-2.5 p-3 rounded-xl bg-sand-50/80 border border-sand-200/70">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-700">Number of Semesters</span>
                      <input
                        type="number"
                        min="1"
                        max="8"
                        value={pathwayFormData.semesters || 2}
                        onChange={(e) =>
                          setPathwayFormData({
                            ...pathwayFormData,
                            semesters: Math.max(1, Math.min(8, Number(e.target.value) || 2)),
                          })
                        }
                        className="w-16 px-2.5 py-1 text-center text-xs font-bold border border-sand-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-sand-200/60">
                      <div>
                        <span className="text-xs font-semibold text-ink-700 block">Semester Fee (PKR)</span>
                        <span className="text-[10px] text-ink-400">Fixed for all courses in this track</span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-ink-400">
                          PKR
                        </span>
                        <input
                          type="number"
                          step="1000"
                          min="0"
                          value={pathwayFormData.defaultTuitionFee ?? 30000}
                          onChange={(e) =>
                            setPathwayFormData({
                              ...pathwayFormData,
                              defaultTuitionFee: Number(e.target.value) || 0,
                              semesterFee: Number(e.target.value) || 0,
                            })
                          }
                          placeholder=""
                          className="w-28 pl-10 pr-2.5 py-1 text-right text-xs font-bold border border-sand-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-sand-100">
                  <button
                    type="button"
                    onClick={() => setIsPathwayModalOpen(false)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-ink-600 hover:bg-sand-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                  >
                    {editingPathway ? 'Update Pathway' : 'Create Pathway'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* ACADEMIC INTAKE / BATCH MANAGEMENT & ROLLOVER MODAL       */}
        {/* ======================================================== */}
        <IntakeModal
          isOpen={isIntakeModalOpen}
          onClose={() => setIsIntakeModalOpen(false)}
          initialPathway={intakeModalPathway}
          defaultSemester={intakeModalDefaultSemester}
          defaultYear={intakeModalDefaultYear}
          mode={intakeModalMode}
          advancingBatch={advancingBatch}
          pathways={pathways}
          courses={courses}
          instructors={instructors}
          existingBatches={sbBatches || []}
          students={students}
          onSaveIntake={handleSaveIntakeSubmit}
          onAdvanceSemester={handleAdvanceSemesterSubmit}
        />

        {/* ======================================================== */}
        {/* E-LIBRARY ADD / EDIT RESOURCE MODAL                     */}
        {/* ======================================================== */}
        {isLibraryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/60 backdrop-blur-xs">
            <div className="bg-white rounded-2xl border border-sand-200 shadow-2xl w-full max-w-xl overflow-hidden animate-scaleIn max-h-[90vh] flex flex-col">
              <div className="p-5 border-b border-sand-200 flex items-center justify-between bg-sand-50/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary-100 text-primary-900 flex items-center justify-center">
                    <Library size={16} />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-base text-ink-900">
                      {editingLibraryItem ? 'Edit Library Resource' : 'Add New Library Resource'}
                    </h3>
                    <p className="text-xs text-ink-500">
                      Publish reference texts, course textbooks, or downloadable materials
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLibraryModalOpen(false)}
                  className="text-ink-400 hover:text-ink-700 p-1.5 rounded-lg hover:bg-sand-100 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveLibrarySubmit} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                {libraryFormError && (
                  <div className="p-3 rounded-xl bg-red-50 text-red-800 border border-red-200 text-xs flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>{libraryFormError}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="font-semibold text-ink-700">Resource Title *</label>
                  <input
                    type="text"
                    required
                    value={libraryFormData.title}
                    onChange={(e) => setLibraryFormData({ ...libraryFormData, title: e.target.value })}
                    className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-ink-700">Author / Scholar</label>
                    <input
                      type="text"
                      value={libraryFormData.author}
                      onChange={(e) => setLibraryFormData({ ...libraryFormData, author: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-ink-700">Subject / Category</label>
                    <input
                      type="text"
                      value={libraryFormData.category}
                      onChange={(e) => setLibraryFormData({ ...libraryFormData, category: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-ink-700">Resource Type</label>
                    <select
                      value={libraryFormData.type}
                      onChange={(e) => setLibraryFormData({ ...libraryFormData, type: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-700 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    >
                      <option value="reference">Reference Work</option>
                      <option value="textbook">Textbook</option>
                      <option value="workbook">Study Material / Workbook</option>
                      <option value="primary_source">Primary Classical Source</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-ink-700">Pages</label>
                    <input
                      type="number"
                      value={libraryFormData.pages}
                      onChange={(e) => setLibraryFormData({ ...libraryFormData, pages: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-ink-700">Status</label>
                    <select
                      value={libraryFormData.status}
                      onChange={(e) => setLibraryFormData({ ...libraryFormData, status: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-700 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-ink-700">File Size</label>
                    <input
                      type="text"
                      value={libraryFormData.fileSize}
                      onChange={(e) => setLibraryFormData({ ...libraryFormData, fileSize: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-ink-700">Language</label>
                    <input
                      type="text"
                      value={libraryFormData.language}
                      onChange={(e) => setLibraryFormData({ ...libraryFormData, language: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-ink-700">PDF Storage Path or URL</label>
                    <label className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-900 hover:underline cursor-pointer">
                      <UploadCloud size={12} />
                      <span>{isUploadingLibraryPdf ? 'Uploading PDF...' : 'Upload PDF to Storage'}</span>
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={handleLibraryPdfFileUpload}
                        disabled={isUploadingLibraryPdf}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={libraryFormData.downloadUrl}
                    onChange={(e) => setLibraryFormData({ ...libraryFormData, downloadUrl: e.target.value })}
                    placeholder=""
                    className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-ink-700">Online Reading URL (Optional)</label>
                  <input
                    type="url"
                    value={libraryFormData.externalUrl}
                    onChange={(e) => setLibraryFormData({ ...libraryFormData, externalUrl: e.target.value })}
                    placeholder=""
                    className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-ink-700">Description</label>
                  <textarea
                    rows={3}
                    value={libraryFormData.description}
                    onChange={(e) => setLibraryFormData({ ...libraryFormData, description: e.target.value })}
                    placeholder="Brief summary or curriculum note for students..."
                    className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 resize-none"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="lib_featured"
                    checked={libraryFormData.featured}
                    onChange={(e) => setLibraryFormData({ ...libraryFormData, featured: e.target.checked })}
                    className="w-4 h-4 text-primary-900 rounded border-sand-300 focus:ring-primary-500 cursor-pointer"
                  />
                  <label htmlFor="lib_featured" className="text-xs font-semibold text-ink-800 cursor-pointer">
                    Feature this resource on the e-Library homepage
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-sand-200">
                  <button
                    type="button"
                    onClick={() => setIsLibraryModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-ink-600 hover:bg-sand-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    {editingLibraryItem ? 'Update Resource' : 'Save Resource'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* E-LIBRARY DELETE CONFIRMATION MODAL */}
        {isLibraryDeleteModalOpen && libraryItemToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/60 backdrop-blur-xs">
            <div className="bg-white rounded-2xl border border-sand-200 shadow-2xl w-full max-w-sm overflow-hidden p-5 space-y-4 animate-scaleIn">
              <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <Trash2 size={20} />
              </div>
              <div className="text-center space-y-1">
                <h3 className="font-heading font-bold text-base text-ink-900">Delete Library Resource</h3>
                <p className="text-xs text-ink-500">
                  Are you sure you want to remove <strong className="text-ink-800">{libraryItemToDelete.title}</strong> from the catalog? This action cannot be undone.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsLibraryDeleteModalOpen(false);
                    setLibraryItemToDelete(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-ink-600 hover:bg-sand-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteLibrary}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Delete Resource
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* DAILY QUOTE ADD / EDIT MODAL                            */}
        {/* ======================================================== */}
        {isQuoteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/60 backdrop-blur-xs">
            <div className="bg-white rounded-2xl border border-sand-200 shadow-2xl w-full max-w-lg overflow-hidden animate-scaleIn max-h-[90vh] flex flex-col">
              <div className="p-5 border-b border-sand-200 flex items-center justify-between bg-sand-50/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-gold-100 text-gold-800 flex items-center justify-center">
                    <Quote size={16} />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-base text-ink-900">
                      {editingQuote ? 'Edit Wisdom Quote' : 'Add New Daily Inscription'}
                    </h3>
                    <p className="text-xs text-ink-500">
                      Displayed on student dashboard hero banner (Max 40 words)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQuoteModalOpen(false)}
                  className="text-ink-400 hover:text-ink-700 p-1.5 rounded-lg hover:bg-sand-100 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveQuoteSubmit} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                {quoteFormError && (
                  <div className="p-3 rounded-xl bg-red-50 text-red-800 border border-red-200 text-xs flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>{quoteFormError}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-ink-700">Quote Text *</label>
                    <span className={`text-[10px] font-bold ${countWords(quoteFormData.text) > 40 ? 'text-red-600' : 'text-ink-400'}`}>
                      {countWords(quoteFormData.text)} / 40 words
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={quoteFormData.text}
                    onChange={(e) => setQuoteFormData({ ...quoteFormData, text: e.target.value })}
                    className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 resize-none text-xs leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-ink-700">Reference / Citation *</label>
                      <span className={`text-[10px] font-bold ${countWords(quoteFormData.source) > 8 ? 'text-red-600' : 'text-ink-400'}`}>
                        {countWords(quoteFormData.source)} / 8 words
                      </span>
                    </div>
                    <input
                      type="text"
                      required
                      value={quoteFormData.source}
                      onChange={(e) => setQuoteFormData({ ...quoteFormData, source: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-ink-700">Category / Classification</label>
                    <select
                      value={quoteFormData.type}
                      onChange={(e) => setQuoteFormData({ ...quoteFormData, type: e.target.value })}
                      className="w-full px-3 py-2 border border-sand-300 rounded-xl bg-white text-ink-700 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    >
                      <option value="hadith">Hadith</option>
                      <option value="quran">Quran Ayah</option>
                      <option value="scholar">Scholarly Wisdom</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-sand-100">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="quote_pinned"
                      checked={quoteFormData.pinned}
                      onChange={(e) => setQuoteFormData({ ...quoteFormData, pinned: e.target.checked })}
                      className="w-4 h-4 text-primary-900 rounded border-sand-300 focus:ring-primary-500 cursor-pointer"
                    />
                    <label htmlFor="quote_pinned" className="text-xs font-semibold text-ink-800 cursor-pointer">
                      Pin as today's active wisdom on student hero banner
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="quote_active"
                      checked={quoteFormData.active}
                      onChange={(e) => setQuoteFormData({ ...quoteFormData, active: e.target.checked })}
                      className="w-4 h-4 text-primary-900 rounded border-sand-300 focus:ring-primary-500 cursor-pointer"
                    />
                    <label htmlFor="quote_active" className="text-xs font-semibold text-ink-800 cursor-pointer">
                      Include in daily automated rotation pool
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-sand-200">
                  <button
                    type="button"
                    onClick={() => setIsQuoteModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-ink-600 hover:bg-sand-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    {editingQuote ? 'Update Quote' : 'Save Quote'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DAILY QUOTE DELETE CONFIRMATION MODAL */}
        {isQuoteDeleteModalOpen && quoteToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/60 backdrop-blur-xs">
            <div className="bg-white rounded-2xl border border-sand-200 shadow-2xl w-full max-w-sm overflow-hidden p-5 space-y-4 animate-scaleIn">
              <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <Trash2 size={20} />
              </div>
              <div className="text-center space-y-1">
                <h3 className="font-heading font-bold text-base text-ink-900">Delete Wisdom Quote</h3>
                <p className="text-xs text-ink-500">
                  Are you sure you want to remove this quote from the database?
                </p>
                <p className="text-[11px] text-ink-700 italic border-l-2 border-sand-300 pl-2 mt-2">
                  "{quoteToDelete.text}"
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsQuoteDeleteModalOpen(false);
                    setQuoteToDelete(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-ink-600 hover:bg-sand-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteQuote}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Delete Quote
                </button>
              </div>
            </div>
          </div>
        )}

        {/* INTERACTIVE CLASS SCHEDULE PLANNER DRAWER */}
        <ScheduleDrawer
          isOpen={isScheduleDrawerOpen}
          onClose={() => setIsScheduleDrawerOpen(false)}
          initialSlot={editingScheduleSlot}
          allSlots={scheduleSlots}
          onSaveSlot={handleSaveScheduleSlot}
          courses={courses}
          instructors={instructors}
          batches={sbBatches}
          students={students}
        />

        {/* PRINTABLE OFFICIAL FEE INVOICE / RECEIPT MODAL */}
        {selectedInvoiceRecord && (
          <FeeInvoiceModal
            feeRecord={selectedInvoiceRecord}
            onClose={() => setSelectedInvoiceRecord(null)}
          />
        )}

        {/* FLOATING NOTIFICATION BROADCAST TOAST */}
        {scheduleToast && (
          <div className="fixed bottom-6 right-6 z-50 max-w-md bg-primary-950 text-white p-4 rounded-2xl shadow-2xl border border-primary-800 flex items-start gap-3 animate-slideIn">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 size={18} />
            </div>
            <div className="flex-1 text-xs leading-relaxed">
              <span className="font-bold text-emerald-300 block mb-0.5">Notification Dispatched</span>
              <p className="text-sand-100">{scheduleToast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setScheduleToast(null)}
              className="text-primary-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* ======================================================== */}
        {/* 1. RECEIPT INSPECTION & VERIFICATION MODAL               */}
        {/* ======================================================== */}
        {inspectingInst && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-2xl w-full border border-sand-300 shadow-2xl overflow-hidden my-8">
              {/* Modal Header */}
              <div className="px-6 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between">
                <div>
                  <h3 className="font-heading text-lg font-bold text-ink-900">
                    Verify Payment Proof Receipt
                  </h3>
                  <p className="text-xs text-ink-500">
                    Review uploaded transfer screenshot, verify amount, and update access permissions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInspectingInst(null);
                    setIsRejectingMode(false);
                    setRejectionReasonInput('');
                  }}
                  className="p-1.5 rounded-lg text-ink-400 hover:text-ink-900 hover:bg-sand-200 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                {/* Student & Milestone Details Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-sand-50/70 border border-sand-200 text-xs">
                  <div>
                    <span className="text-ink-400 block text-[10px] uppercase font-bold">Student</span>
                    <span className="font-bold text-ink-900 block truncate">{inspectingInst.studentName}</span>
                    <span className="text-[10px] text-ink-500 block truncate">{inspectingInst.studentEmail}</span>
                  </div>
                  <div>
                    <span className="text-ink-400 block text-[10px] uppercase font-bold">Milestone</span>
                    <span className="font-bold text-ink-900 block">{inspectingInst.title}</span>
                    <span className="text-[10px] text-ink-500 block">Due: {inspectingInst.dueDate}</span>
                  </div>
                  <div>
                    <span className="text-ink-400 block text-[10px] uppercase font-bold">Fixed Amount</span>
                    <span className="font-bold text-emerald-800 font-heading text-sm block">
                      PKR {inspectingInst.amount?.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-ink-500 block">Full Installment</span>
                  </div>
                  <div>
                    <span className="text-ink-400 block text-[10px] uppercase font-bold">Status</span>
                    <span
                      className={`inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        inspectingInst.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : inspectingInst.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                      }`}
                    >
                      {inspectingInst.status}
                    </span>
                  </div>
                </div>

                {/* Auto-Unlock Information Callout */}
                <div className="p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                  <div className="text-emerald-900 leading-relaxed text-[11px]">
                    <strong className="block font-bold">Automatic Video Access Unlock:</strong>
                    Approving this receipt checks whether all installments due up to today for this student are now cleared. If no overdue dues remain, course video playback is <strong>automatically restored</strong>.
                  </div>
                </div>

                {/* Course Video Access Permission & Instant Unlock */}
                {(() => {
                  const targetStudent = students.find((s) => s.id === inspectingInst.studentId || (inspectingInst.studentId === 'usr_001' && s.id === 'std_001'));
                  const isRestricted = Boolean(targetStudent?.isVideoRestricted);
                  return (
                    <div className="p-3.5 rounded-xl bg-sand-50/80 border border-sand-200 text-xs flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isRestricted ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'}`}>
                          {isRestricted ? <Lock size={15} /> : <Unlock size={15} />}
                        </div>
                        <div>
                          <div className="font-bold text-ink-900 text-[12px] flex items-center gap-1.5">
                            <span>Course Video Access:</span>
                            <span className={`px-2 py-0.2 rounded-full text-[10px] font-extrabold ${isRestricted ? 'bg-red-100 text-red-800 border border-red-200' : 'bg-emerald-100 text-emerald-800 border border-emerald-200'}`}>
                              {isRestricted ? 'Restricted' : 'Active'}
                            </span>
                          </div>
                          <p className="text-[10px] text-ink-500 mt-0.5">
                            {isRestricted
                              ? `Student course video player is currently locked${targetStudent?.restrictedByAdminName ? ` by ${targetStudent.restrictedByAdminName}` : ''}.`
                              : 'Student currently has full video playback access.'}
                          </p>
                        </div>
                      </div>
                      {(inspectingInst.status !== 'APPROVED' || isRestricted) && (
                        <button
                          type="button"
                          onClick={() => handleToggleStudentVideo(inspectingInst.studentId, inspectingInst.studentName, isRestricted)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer inline-flex items-center gap-1.5 ${
                            isRestricted
                              ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                              : 'bg-white hover:bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {isRestricted ? (
                            <>
                              <Unlock size={12} />
                              <span>Restore Access Now</span>
                            </>
                          ) : (
                            <>
                              <Lock size={12} />
                              <span>Restrict Video</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Admin Audit Stamp (if approved) */}
                {inspectingInst.approvedByName && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>
                      Audit Record: Verified &amp; Approved by <strong>{inspectingInst.approvedByName}</strong>
                      {inspectingInst.approvedAt && ` on ${new Date(inspectingInst.approvedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`}
                    </span>
                  </div>
                )}

                {/* Receipt Image Display */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-ink-800 flex items-center gap-1.5">
                      <Image size={14} className="text-ink-500" />
                      Uploaded Payment Screenshot
                    </span>
                    {(inspectingReceiptUrl || inspectingInst.receiptImageUrl) && (
                      <a
                        href={inspectingReceiptUrl || inspectingInst.receiptImageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-[#0B3324] font-bold hover:underline inline-flex items-center gap-1"
                      >
                        <ZoomIn size={12} />
                        Open High-Resolution Original
                      </a>
                    )}
                  </div>

                  {(inspectingReceiptUrl || inspectingInst.receiptImageUrl) ? (
                    <div className="rounded-xl border border-sand-300 bg-sand-100 overflow-hidden flex items-center justify-center p-2 max-h-[380px]">
                      <img
                        src={inspectingReceiptUrl || inspectingInst.receiptImageUrl}
                        alt="Receipt preview"
                        className="max-h-[360px] w-auto object-contain rounded-lg shadow-xs"
                      />
                    </div>
                  ) : (
                    <div className="p-8 text-center rounded-xl border border-dashed border-sand-300 bg-sand-50 text-xs text-ink-500">
                      No receipt screenshot attached.
                    </div>
                  )}
                </div>

                {/* Rejection Form Drawer (if admin clicks Reject) */}
                {isRejectingMode && (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                        <AlertTriangle size={14} className="text-rose-600" />
                        Specify Rejection Reason (Required)
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsRejectingMode(false)}
                        className="text-[11px] text-rose-700 hover:text-rose-900 underline"
                      >
                        Cancel
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={rejectionReasonInput}
                      onChange={(e) => setRejectionReasonInput(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-rose-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/30 text-ink-900 placeholder:text-ink-400"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRejectInstallmentAction(inspectingInst)}
                        className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                      >
                        Confirm Rejection &amp; Notify Student
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer Actions */}
              <div className="px-6 py-4 bg-sand-50 border-t border-sand-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setInspectingInst(null);
                    setIsRejectingMode(false);
                    setRejectionReasonInput('');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-ink-600 hover:text-ink-900 hover:bg-sand-200 transition-colors"
                >
                  Close
                </button>

                {inspectingInst.status === 'APPROVED' ? (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                    <CheckCircle2 size={14} className="text-emerald-600" />
                    <span>Verified &amp; Approved</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-2.5">
                    {!isRejectingMode && (
                      <button
                        type="button"
                        onClick={() => setIsRejectingMode(true)}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        Reject Payment Proof
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleApproveInstallmentAction(inspectingInst)}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0B3324] hover:bg-[#072419] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <CheckCircle2 size={15} className="text-emerald-300" />
                      <span>Approve Payment &amp; Verify</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 2. CREATE FEE INSTALLMENTS & PAYMENT PLANS MODAL         */}
        {/* ======================================================== */}
        {showCreateInstallmentModal && (() => {
          const totalMilestoneSum = milestones.reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
          const uniquePrograms = Array.from(new Set(students.map((s) => s.program).filter(Boolean)));
          const filteredStudentsForModal = students.filter((std) => {
            if (!studentSearchInModal) return true;
            const q = studentSearchInModal.toLowerCase();
            return (std.name || '').toLowerCase().includes(q) || (std.email || '').toLowerCase().includes(q) || (std.program || '').toLowerCase().includes(q);
          });
          const totalChallansToCreate = targetStudentList.length * (createPlanMode === 'plan' ? milestones.length : 1);

          return (
            <div className="fixed inset-0 z-50 bg-ink-950/40 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn">
              <div className="bg-white rounded-2xl max-w-2xl w-full border border-sand-200 shadow-xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
                {/* Modal Header */}
                <div className="px-5 py-4 bg-white border-b border-sand-200 flex items-center justify-between shrink-0">
                  <div>
                    <h3 className="font-heading text-base font-bold text-ink-900">
                      Create Fee Installments
                    </h3>
                    <p className="text-xs text-ink-500 mt-0.5">
                      Configure installment schedules and assign payment milestones to students.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateInstallmentModal(false)}
                    className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-100 transition-colors cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleCreateInstallmentsSubmit} className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
                  {/* Mode Toggle: Multi-Installment vs Single Milestone */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-sand-100 border border-sand-200">
                    <button
                      type="button"
                      onClick={() => setCreatePlanMode('plan')}
                      className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        createPlanMode === 'plan'
                          ? 'bg-white text-ink-900 shadow-2xs font-bold'
                          : 'text-ink-600 hover:text-ink-900'
                      }`}
                    >
                      <Split size={13} />
                      <span>Multi-Installment Plan</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCreatePlanMode('single')}
                      className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        createPlanMode === 'single'
                          ? 'bg-white text-ink-900 shadow-2xs font-bold'
                          : 'text-ink-600 hover:text-ink-900'
                      }`}
                    >
                      <Receipt size={13} />
                      <span>Single Milestone</span>
                    </button>
                  </div>

                  {/* Target Student Assignment */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-ink-400 uppercase tracking-wider">
                        Target Students
                      </span>
                      <span className="text-[11px] font-semibold text-ink-500">
                        {targetStudentList.length} Selected
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setTargetStudentMode('all')}
                        className={`py-1.5 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                          targetStudentMode === 'all'
                            ? 'bg-primary-900 text-white border-primary-900 shadow-2xs font-bold'
                            : 'bg-white border-sand-200 text-ink-700 hover:bg-sand-50'
                        }`}
                      >
                        All ({students.length})
                      </button>

                      <button
                        type="button"
                        onClick={() => setTargetStudentMode('program')}
                        className={`py-1.5 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                          targetStudentMode === 'program'
                            ? 'bg-primary-900 text-white border-primary-900 shadow-2xs font-bold'
                            : 'bg-white border-sand-200 text-ink-700 hover:bg-sand-50'
                        }`}
                      >
                        By Program
                      </button>

                      <button
                        type="button"
                        onClick={() => setTargetStudentMode('specific')}
                        className={`py-1.5 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                          targetStudentMode === 'specific'
                            ? 'bg-primary-900 text-white border-primary-900 shadow-2xs font-bold'
                            : 'bg-white border-sand-200 text-ink-700 hover:bg-sand-50'
                        }`}
                      >
                        Specific ({selectedStudentIds.length})
                      </button>
                    </div>

                    {/* Program dropdown if 'program' mode */}
                    {targetStudentMode === 'program' && (
                      <div className="pt-1 flex items-center gap-2">
                        <select
                          value={selectedProgramFilter}
                          onChange={(e) => setSelectedProgramFilter(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl border border-sand-200 bg-white text-xs font-medium text-ink-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                        >
                          <option value="all">All Programs ({students.length} students)</option>
                          {uniquePrograms.map((prog) => {
                            const count = students.filter((s) => (s.program || '').toLowerCase() === prog.toLowerCase()).length;
                            return (
                              <option key={prog} value={prog}>
                                {prog} ({count} student{count !== 1 ? 's' : ''})
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}

                    {/* Specific students checklist if 'specific' mode */}
                    {targetStudentMode === 'specific' && (
                      <div className="pt-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="relative flex-1">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-ink-400" />
                            <input
                              type="text"
                              value={studentSearchInModal}
                              onChange={(e) => setStudentSearchInModal(e.target.value)}
                              placeholder="Search by name or email..."
                              className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-sand-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                            />
                          </div>
                          <div className="flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setSelectedStudentIds(students.map((s) => s.id))}
                              className="font-semibold text-primary-900 hover:underline cursor-pointer"
                            >
                              All
                            </button>
                            <span className="text-sand-300">•</span>
                            <button
                              type="button"
                              onClick={() => setSelectedStudentIds([])}
                              className="font-semibold text-ink-500 hover:underline cursor-pointer"
                            >
                              None
                            </button>
                          </div>
                        </div>

                        <div className="max-h-36 overflow-y-auto border border-sand-200 rounded-xl bg-white p-1 divide-y divide-sand-100">
                          {filteredStudentsForModal.map((std) => {
                            const isChecked = selectedStudentIds.includes(std.id);
                            return (
                              <label key={std.id} className="flex items-center justify-between py-1 px-2 hover:bg-sand-50 rounded-lg cursor-pointer">
                                <div className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) => {
                                      const next = e.target.checked
                                        ? [...selectedStudentIds, std.id]
                                        : selectedStudentIds.filter((id) => id !== std.id);
                                      setSelectedStudentIds(next);
                                    }}
                                    className="rounded text-primary-900 focus:ring-primary-500 accent-primary-900"
                                  />
                                  <div className="min-w-0">
                                    <span className="text-xs font-semibold text-ink-900 block truncate">{std.name}</span>
                                    <span className="text-[10px] text-ink-500 block truncate">{std.email}</span>
                                  </div>
                                </div>
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-sand-100 text-ink-600 font-medium shrink-0 ml-2">
                                  {std.program || 'Unenrolled'}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-sand-200" />

                  {/* Step 3: Multi-Installment Plan Builder Form */}
                  {createPlanMode === 'plan' ? (
                    <div className="space-y-3">
                      {/* Quick Presets Pills */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[11px] font-bold text-ink-400 uppercase tracking-wider">
                            Quick Presets
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAutoSplitPlan(3, 45000, 30)}
                            className="px-2.5 py-1 rounded-lg border border-sand-200 bg-sand-50 hover:bg-white text-ink-800 text-xs font-medium transition-colors cursor-pointer"
                          >
                            3-Stage Semester <span className="text-[10px] text-ink-500">(PKR 15k × 3)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleAutoSplitPlan(2, 45000, 45)}
                            className="px-2.5 py-1 rounded-lg border border-sand-200 bg-sand-50 hover:bg-white text-ink-800 text-xs font-medium transition-colors cursor-pointer"
                          >
                            2-Stage Semi-Annual <span className="text-[10px] text-ink-500">(PKR 22.5k × 2)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleAutoSplitPlan(4, 45000, 30)}
                            className="px-2.5 py-1 rounded-lg border border-sand-200 bg-sand-50 hover:bg-white text-ink-800 text-xs font-medium transition-colors cursor-pointer"
                          >
                            4-Stage Quarterly <span className="text-[10px] text-ink-500">(PKR 11.25k × 4)</span>
                          </button>
                        </div>
                      </div>

                      {/* Generator Controls */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="text-[11px] font-medium text-ink-700 block mb-1">
                            Total Tuition (PKR)
                          </label>
                          <input
                            type="number"
                            min="1000"
                            step="500"
                            value={planTotalFee}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setPlanTotalFee(val);
                              handleAutoSplitPlan(planInstallmentCount, val, planIntervalDays);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-sand-200 bg-white text-xs font-bold text-ink-900 font-mono focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-medium text-ink-700 block mb-1">
                            Installments
                          </label>
                          <div className="grid grid-cols-4 gap-1">
                            {[2, 3, 4, 5].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => handleAutoSplitPlan(cnt, planTotalFee, planIntervalDays)}
                                className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                  milestones.length === cnt
                                    ? 'bg-primary-900 text-white shadow-2xs'
                                    : 'bg-sand-50 border border-sand-200 text-ink-700 hover:bg-sand-100'
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] font-medium text-ink-700 block mb-1">
                            Interval
                          </label>
                          <select
                            value={planIntervalDays}
                            onChange={(e) => {
                              const days = Number(e.target.value);
                              setPlanIntervalDays(days);
                              handleAutoSplitPlan(milestones.length, planTotalFee, days);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-sand-200 bg-white text-xs font-medium text-ink-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                          >
                            <option value={30}>Every 30 Days (Monthly)</option>
                            <option value={45}>Every 45 Days</option>
                            <option value={60}>Every 60 Days (Bi-Monthly)</option>
                          </select>
                        </div>
                      </div>

                      {/* Milestone Table */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-ink-400 uppercase tracking-wider">
                            Milestones ({milestones.length})
                          </span>
                          <button
                            type="button"
                            onClick={handleAddMilestoneRow}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-900 hover:underline cursor-pointer"
                          >
                            <Plus size={12} />
                            <span>Add Milestone</span>
                          </button>
                        </div>

                        <div className="border border-sand-200 rounded-xl overflow-hidden bg-white">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-sand-50/80 border-b border-sand-200 text-ink-600 font-semibold text-[10px] uppercase tracking-wider">
                              <tr>
                                <th className="py-2 px-3 w-8">#</th>
                                <th className="py-2 px-3">Title</th>
                                <th className="py-2 px-3 w-28">Amount (PKR)</th>
                                <th className="py-2 px-3 w-32">Due Date</th>
                                <th className="py-2 px-2 w-8 text-center"></th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-sand-100">
                              {milestones.map((m, idx) => (
                                <tr key={m.id || idx} className="hover:bg-sand-50/40">
                                <td className="py-1.5 px-3 font-semibold text-ink-400">
                                  {idx + 1}
                                </td>
                                <td className="py-1.5 px-3">
                                  <input
                                    type="text"
                                    required
                                    value={m.title}
                                    onChange={(e) => handleUpdateMilestone(idx, 'title', e.target.value)}
                                    placeholder={`Installment ${idx + 1}`}
                                    className="w-full px-2 py-1 rounded-lg border border-sand-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                  />
                                </td>
                                <td className="py-1.5 px-3">
                                  <input
                                    type="number"
                                    min="1"
                                    required
                                    value={m.amount}
                                    onChange={(e) => handleUpdateMilestone(idx, 'amount', Number(e.target.value))}
                                    className="w-full px-2 py-1 rounded-lg border border-sand-200 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                  />
                                </td>
                                <td className="py-1.5 px-3">
                                  <input
                                    type="date"
                                    required
                                    value={m.dueDate}
                                    onChange={(e) => handleUpdateMilestone(idx, 'dueDate', e.target.value)}
                                    className="w-full px-2 py-1 rounded-lg border border-sand-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                  />
                                </td>
                                <td className="py-1.5 px-2 text-center">
                                  <button
                                    type="button"
                                    disabled={milestones.length <= 1}
                                    onClick={() => handleRemoveMilestoneRow(idx)}
                                    className="p-1 rounded text-ink-400 hover:text-rose-600 disabled:opacity-20 cursor-pointer"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <div className="px-3 py-2 bg-sand-50/60 border-t border-sand-200 flex items-center justify-between text-xs">
                          <span className="text-[11px] font-medium text-ink-500">
                            Total: <strong className="text-ink-900 font-mono">PKR {totalMilestoneSum.toLocaleString()}</strong>
                          </span>
                          {totalMilestoneSum === planTotalFee ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <Check size={10} /> Balanced
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                              Target: PKR {planTotalFee.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Single Milestone Form */
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-medium text-ink-700 block mb-1">
                        Installment Title
                      </label>
                      <input
                        type="text"
                        required
                        value={singleTitle}
                        onChange={(e) => setSingleTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-ink-700 block mb-1">
                          Amount (PKR)
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={singleAmount}
                          onChange={(e) => setSingleAmount(Number(e.target.value))}
                          placeholder=""
                          className="w-full px-3 py-2 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-mono font-bold"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-medium text-ink-700 block mb-1">
                          Due Date
                        </label>
                        <input
                          type="date"
                          required
                          value={singleDueDate}
                          onChange={(e) => setSingleDueDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-sand-200 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-medium"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Summary Info Strip */}
                <div className="p-2.5 rounded-xl bg-sand-50 border border-sand-200 text-xs flex items-center justify-between text-ink-600">
                  <span>
                    Assigning <strong className="text-ink-900">{totalChallansToCreate} challans</strong> to <strong className="text-ink-900">{targetStudentList.length} students</strong>
                  </span>
                  <span className="font-mono font-bold text-ink-900">
                    PKR {(targetStudentList.length * (createPlanMode === 'plan' ? totalMilestoneSum : Number(singleAmount))).toLocaleString()}
                  </span>
                </div>

                {/* Modal Footer */}
                <div className="pt-2 border-t border-sand-200 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateInstallmentModal(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-ink-600 hover:text-ink-900 hover:bg-sand-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={targetStudentList.length === 0}
                    className="px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Plus size={13} />
                    <span>Generate &amp; Assign Plan</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
          );
        })()}

        {/* ======================================================== */}
        {/* 3. BULK RESTRICT OVERDUE CONFIRMATION MODAL             */}
        {/* ======================================================== */}
        {showBulkRestrictModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-md w-full border border-sand-300 shadow-2xl overflow-hidden my-8 p-6 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center mx-auto border border-red-200">
                <ShieldAlert size={26} />
              </div>

              <div className="text-center space-y-1">
                <h3 className="font-heading text-lg font-bold text-ink-900">
                  Restrict Course Video Access?
                </h3>
                <p className="text-xs text-ink-600 leading-relaxed">
                  This action will immediately restrict course video playback for all students with pending overdue installments (due date on or before today).
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-red-50/80 border border-red-200 text-xs space-y-2">
                <div className="font-bold text-red-900 flex items-center justify-between">
                  <span>Eligible Overdue Accounts:</span>
                  <span className="px-2 py-0.5 rounded-full bg-red-600 text-white font-extrabold text-[11px]">
                    {overdueEligibleStudents.length} Students
                  </span>
                </div>
                {overdueEligibleStudents.length > 0 ? (
                  <ul className="divide-y divide-red-200/60 max-h-32 overflow-y-auto text-[11px] text-red-800">
                    {overdueEligibleStudents.map((s) => (
                      <li key={s.id} className="py-1 flex items-center justify-between">
                        <span className="font-semibold">{s.name}</span>
                        <span className="text-[10px] text-red-600 font-mono">{s.id}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-red-700 italic">No unrestricted overdue accounts found.</p>
                )}
              </div>

              <div className="text-[11px] text-ink-500 leading-relaxed">
                <em>Note: Approving a student's overdue fee receipt in the future will automatically unlock their video access.</em>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBulkRestrictModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-ink-600 hover:text-ink-900 hover:bg-sand-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBulkRestrict}
                  disabled={overdueEligibleStudents.length === 0}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                >
                  Confirm &amp; Restrict Access
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 3B. BULK RESTORE COURSE VIDEO ACCESS MODAL              */}
        {/* ======================================================== */}
        {showBulkRestoreModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-md w-full border border-sand-300 shadow-2xl overflow-hidden my-8 p-6 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto border border-emerald-300">
                <Unlock size={26} />
              </div>

              <div className="text-center space-y-1">
                <h3 className="font-heading text-lg font-bold text-ink-900">
                  Restore Course Video Access?
                </h3>
                <p className="text-xs text-ink-600 leading-relaxed">
                  This action will immediately unlock and restore course video lecture playback for all currently restricted student accounts.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs space-y-2">
                <div className="font-bold text-emerald-900 flex items-center justify-between">
                  <span>Currently Restricted Accounts:</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white font-extrabold text-[11px]">
                    {restrictedStudentsList.length} Students
                  </span>
                </div>
                {restrictedStudentsList.length > 0 ? (
                  <ul className="divide-y divide-emerald-200/60 max-h-36 overflow-y-auto text-[11px] text-emerald-900">
                    {restrictedStudentsList.map((s) => (
                      <li key={s.id} className="py-1.5 flex items-center justify-between">
                        <div>
                          <span className="font-semibold block">{s.name}</span>
                          <span className="text-[10px] text-ink-500 font-mono">{s.email || s.id}</span>
                        </div>
                        <span className="text-[10px] text-rose-700 bg-rose-100 px-2 py-0.5 rounded font-bold">
                          Restricted
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-emerald-700 italic">No restricted student accounts found.</p>
                )}
              </div>

              <div className="text-[11px] text-ink-500 leading-relaxed">
                <em>Students will immediately regain full access to their enrolled video lectures and receive in-app notification of the access restoration.</em>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBulkRestoreModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-ink-600 hover:text-ink-900 hover:bg-sand-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBulkRestore}
                  disabled={restrictedStudentsList.length === 0}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                >
                  Confirm &amp; Restore Access
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 4. ACCOUNTS FLOATING TOAST NOTIFICATION                 */}
        {/* ======================================================== */}
        {accountsToast && (
          <div className="fixed bottom-6 right-6 z-50 max-w-md bg-[#0B3324] text-white p-4 rounded-2xl shadow-2xl border border-emerald-800 flex items-start gap-3 animate-slideIn">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
              {accountsToast.type === 'error' ? (
                <AlertTriangle size={18} className="text-rose-400" />
              ) : (
                <CheckCircle2 size={18} className="text-emerald-400" />
              )}
            </div>
            <div className="flex-1 text-xs leading-relaxed">
              <span className="font-bold text-emerald-300 block mb-0.5">{accountsToast.title}</span>
              <p className="text-sand-100">{accountsToast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setAccountsToast(null)}
              className="text-primary-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* 6. ADMIN SELF PASSWORD UPDATE MODAL */}
        {isAdminPassModalOpen && (
          <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-sand-200 overflow-hidden">
              <div className="px-6 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-primary-100 text-primary-900">
                    <Key size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-heading font-bold text-ink-900">Change Admin Password</h3>
                    <p className="text-[11px] text-ink-500">{user?.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAdminPassModalOpen(false)}
                  className="p-1 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-200/60 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAdminPassError('');
                  if (adminNewPass.trim().length < 8) {
                    setAdminPassError('Administrator password must be at least 8 characters.');
                    return;
                  }
                  if (adminNewPass !== adminConfirmPass) {
                    setAdminPassError('Passwords do not match.');
                    return;
                  }
                  setAdminPassSaving(true);
                  const res = await changePassword(adminNewPass);
                  setAdminPassSaving(false);
                  if (!res?.success) {
                    setAdminPassError(res?.error || 'Could not update password.');
                    return;
                  }
                  setIsAdminPassModalOpen(false);
                  setAccessToast({
                    title: 'Password Updated',
                    message: 'Your administrator password has been updated securely.',
                  });
                  setTimeout(() => setAccessToast(null), 4000);
                }}
                className="p-6 space-y-4"
              >
                {adminPassError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                    {adminPassError}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-ink-800 mb-1.5">New Password *</label>
                  <div className="relative">
                    <input
                      type={adminPassShow ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={adminNewPass}
                      onChange={(e) => setAdminNewPass(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full pl-3.5 pr-10 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setAdminPassShow(!adminPassShow)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 cursor-pointer"
                    >
                      {adminPassShow ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-800 mb-1.5">Confirm New Password *</label>
                  <input
                    type={adminPassShow ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={adminConfirmPass}
                    onChange={(e) => setAdminConfirmPass(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-3.5 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>
                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAdminPassModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-ink-600 bg-sand-100 hover:bg-sand-200 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={adminPassSaving}
                    className="px-5 py-2 text-xs font-bold text-white bg-primary-900 hover:bg-primary-800 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {adminPassSaving ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 5. LECTURE ACCESS FLOATING TOAST NOTIFICATION */}
        {accessToast && (
          <div className="fixed bottom-6 right-6 z-50 max-w-md bg-[#0B3324] text-white p-4 rounded-2xl shadow-2xl border border-emerald-800 flex items-start gap-3 animate-slideIn">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck size={18} className="text-emerald-300" />
            </div>
            <div className="flex-1 text-xs leading-relaxed">
              <span className="font-bold text-emerald-300 block mb-0.5">{accessToast.title}</span>
              <p className="text-sand-100">{accessToast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setAccessToast(null)}
              className="text-primary-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>
    </Layout>
  );
}
