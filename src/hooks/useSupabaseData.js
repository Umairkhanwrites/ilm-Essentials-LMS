/**
 * useSupabaseData — Production React Data Hooks for Supabase PostgreSQL
 *
 * Implements real-time queries, caching, and state synchronization
 * for the Ilm Essentials LMS platform.
 */

import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabase.js';
import { compressReceiptImage, sanitizeNoBase64 } from '../utils/imageCompression.js';
import {
  logAdminActivity,
  captureRowSnapshot,
  captureCourseSnapshot,
  captureLessonSnapshot,
  capturePathwaySnapshot,
  captureStudentSnapshot,
  captureAttendanceSessionSnapshot,
  captureInstallmentAndInvoiceSnapshot,
} from '../services/activityHistory.js';
import { sendLmsEmail, sendTemplatedNotification } from '../services/messageTemplates.js';

/**
 * Helper: Extract Bunny Stream Library ID & Video GUID from an embed/play URL
 */
export function extractBunnyFromUrl(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return { libraryId: null, videoGuid: null };
  const match = urlStr.match(/(?:embed|play)\/(\d+)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  if (match) {
    return { libraryId: match[1], videoGuid: match[2] };
  }
  return { libraryId: null, videoGuid: null };
}

/**
 * Normalize a Supabase course row (with nested instructor, pathway, modules->lessons->quizzes, enrollments)
 */
export function normalizeSupabaseCourse(c) {
  if (!c) return null;
  const activeEnrollments = Array.isArray(c.enrollments)
    ? c.enrollments.filter((e) => e.status !== 'suspended')
    : [];
  const enrolledStudentIds = Array.from(new Set(activeEnrollments.map((e) => e.student_id).filter(Boolean)));
  const isFoundations = (c.pathway_id || 'foundations') === 'foundations';
  const semNum = Number(c.semester) || 1;
  const rawFormat = (c.format || 'online').toLowerCase();
  const classCategory = rawFormat === 'onsite' ? 'onsite' : rawFormat === 'hybrid' ? 'hybrid' : 'online';
  const uiFormat = classCategory === 'onsite' ? 'on-site' : classCategory === 'hybrid' ? 'hybrid' : 'live-online';
  const uiStatus = c.status === 'upcoming' ? 'Upcoming' : c.status === 'draft' ? 'Draft' : 'Active';
  const academicYear = Number(c.pathway?.academic_year || 2026);

  const sortedModules = [...(Array.isArray(c.modules) ? c.modules : [])]
    .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0))
    .map((mod) => {
      const sortedLessons = [...(Array.isArray(mod.lessons) ? mod.lessons : [])]
        .filter((les) => !les.deleted_at)
        .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0))
        .map((les) => {
          const videoUrl =
            les.bunny_library_id && les.bunny_video_guid
              ? `https://iframe.mediadelivery.net/embed/${les.bunny_library_id}/${les.bunny_video_guid}`
              : '';
          const quizRow = Array.isArray(les.quizzes) ? les.quizzes[0] : les.quizzes;
          const quizQuestions = Array.isArray(quizRow?.questions)
            ? [...quizRow.questions]
                .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0))
                .map((q) => ({
                  id: q.id,
                  question: q.question_text,
                  options: Array.isArray(q.options) ? q.options : [],
                  correctIndex: Number(q.correct_option_index) || 0,
                  explanation: q.explanation || '',
                }))
            : [];
          const assignmentRow = Array.isArray(les.assignment) ? les.assignment[0] : les.assignment;
          const inferredType =
            assignmentRow
              ? 'assignment'
              : quizQuestions.length > 0 && !videoUrl
              ? 'assessment'
              : !videoUrl && les.reading_notes
              ? 'reading'
              : 'video';

          return {
            ...les,
            id: les.id,
            title: les.title,
            type: inferredType,
            duration: les.duration_minutes ? `${les.duration_minutes} min` : (inferredType === 'assignment' ? 'Assignment' : '45 min'),
            duration_minutes: Number(les.duration_minutes) || 0,
            videoUrl,
            bunnyLibraryId: les.bunny_library_id || null,
            bunnyVideoGuid: les.bunny_video_guid || null,
            readingNotes: les.reading_notes || '',
            lectureNotes: les.reading_notes || '',
            content: inferredType === 'reading' ? (les.reading_notes || '') : '',
            passingScore: quizRow?.passing_score_percentage ? `${quizRow.passing_score_percentage}%` : '70%',
            passingScoreNum: Number(quizRow?.passing_score_percentage) || 70,
            quizId: quizRow?.id || null,
            assessmentType: quizRow?.assessment_type || 'quiz',
            maxAttempts: quizRow?.max_attempts ? Number(quizRow.max_attempts) : null,
            timeLimitMinutes: quizRow?.time_limit_minutes ? Number(quizRow.time_limit_minutes) : null,
            examDate: quizRow?.exam_date || null,
            isOptional: Boolean(les.is_optional) || Boolean(quizRow?.is_optional),
            quizQuestions,
            assignmentId: assignmentRow?.id || null,
            assignmentDueDate: assignmentRow?.due_date ? String(assignmentRow.due_date).slice(0, 10) : '',
            assignmentMaxPoints: Number(assignmentRow?.max_points) || 100,
            assignmentInstructions: assignmentRow?.instructions || (inferredType === 'assignment' ? (les.reading_notes || '') : ''),
            assignmentAttachmentUrl: assignmentRow?.attachment_url || null,
            assignmentAttachmentName: assignmentRow?.attachment_name || null,
            assignmentSubmissionMode: assignmentRow?.submission_mode || 'both',
            assignmentMaxFileSizeMb: Number(assignmentRow?.max_file_size_mb) || 5,
            resources: Array.isArray(les.resources)
              ? les.resources.map((r) => ({
                  id: r.id,
                  title: r.title,
                  type: r.file_type || 'pdf',
                  fileType: r.file_type || 'pdf',
                  storagePath: r.storage_path,
                  storage_path: r.storage_path,
                  size: r.file_size_bytes
                    ? r.file_size_bytes >= 1024 * 1024
                      ? `${(r.file_size_bytes / (1024 * 1024)).toFixed(1)} MB`
                      : `${Math.max(1, Math.round(r.file_size_bytes / 1024))} KB`
                    : 'Download',
                  fileSizeBytes: Number(r.file_size_bytes) || 0,
                  lessonId: r.lesson_id,
                }))
              : [],
          };
        });

      return {
        ...mod,
        id: mod.id,
        title: mod.title,
        lessons: sortedLessons,
      };
    });

  return {
    ...c,
    id: c.id,
    title: c.title,
    subtitle: c.subtitle || '',
    description: c.description || '',
    category: c.pathway_id || 'foundations',
    pathway_id: c.pathway_id || 'foundations',
    program: c.pathway?.name || (isFoundations ? 'Ilm Foundations' : 'Ilm Intensives'),
    instructor_id: c.instructor_id,
    instructor: c.instructor?.name || 'Faculty Scholar',
    instructorObj: c.instructor || null,
    format: uiFormat,
    rawFormat,
    classCategory,
    level: c.level || 'Beginner',
    enrolledStudentIds,
    enrolledCount: enrolledStudentIds.length,
    capacity: Number(c.capacity) || (isFoundations ? 150 : 100),
    color: c.color || '#0B4A3F',
    startDate: c.start_date || '',
    endDate: c.end_date || '',
    duration: c.duration || '',
    schedule: c.schedule_notes || '',
    meetingLink: c.meeting_link || '',
    meetingPlatform: c.meeting_platform || 'Google Meet',
    meetingPasscode: c.meeting_passcode || '',
    meetingInstructions: c.meeting_instructions || '',
    campusLocation: c.campus_location || '',
    campusRoom: c.campus_room || '',
    tuition_fee: Number(c.tuition_fee) || 0,
    fee:
      isFoundations && (!c.tuition_fee || Number(c.tuition_fee) === 0)
        ? 'Ilm Foundations'
        : `PKR ${(Number(c.tuition_fee) || 0).toLocaleString()}`,
    semester_number: semNum,
    semester: `Semester ${semNum}`,
    academic_year: academicYear,
    academicYear: academicYear,
    year: academicYear,
    status: uiStatus,
    rawStatus: c.status || 'active',
    track_attendance: c.track_attendance !== false,
    trackAttendance: c.track_attendance !== false,
    allow_manual_completion: Boolean(c.allow_manual_completion),
    allowManualCompletion: Boolean(c.allow_manual_completion),
    enable_live_meet: c.enable_live_meet !== false,
    enableLiveMeet: c.enable_live_meet !== false,
    meet_visibility: c.meet_visibility === 'all_students' ? 'all_students' : 'online_only',
    meetVisibility: c.meet_visibility === 'all_students' ? 'all_students' : 'online_only',
    learningObjectives: Array.isArray(c.learning_objectives) ? c.learning_objectives : [],
    learningOutcomes: Array.isArray(c.learning_objectives) ? c.learning_objectives : [],
    courseResources: Array.isArray(c.courseResources)
      ? c.courseResources.map((r) => ({
          id: r.id,
          courseId: r.course_id,
          lessonId: r.lesson_id || null,
          title: r.title,
          sectionName: r.section_name || 'General Resources',
          section_name: r.section_name || 'General Resources',
          fileType: r.file_type || 'pdf',
          storagePath: r.storage_path,
          fileSizeBytes: Number(r.file_size_bytes) || 0,
          createdAt: r.created_at,
        }))
      : [],
    modules: sortedModules,
  };
}

/**
 * Hook to retrieve all academic courses with instructor, pathway, curriculum modules/lessons & enrollments
 */
export function useSupabaseCourses() {
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchCourses = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error: fetchErr } = await supabase
        .from('courses')
        .select(`
          *,
          instructor:instructors(*),
          pathway:pathways(*),
          modules(
            *,
            lessons(
              *,
              assignment:assignments(*),
              resources:lesson_resources(*),
              quizzes:lesson_quizzes(
                *,
                questions:quiz_questions(*)
              )
            )
          ),
          enrollments(id, student_id, cohort_id, pathway_id, status, delivery_mode),
          courseResources:lesson_resources(*)
        `)
        .is('deleted_at', null)
        .order('id', { ascending: true });

      if (fetchErr) throw fetchErr;
      const normalized = (data || []).map(normalizeSupabaseCourse);
      setCourses(normalized);
      setHasLoaded(true);

      // Keep localStorage caches synchronized with live PostgreSQL truth
      try {
        localStorage.setItem('ilm_admin_courses', JSON.stringify(normalized));
        const rawDetails = localStorage.getItem('ilm_course_details_map');
        const detailsMap = rawDetails ? JSON.parse(rawDetails) : {};
        const enrollmentsMap = {};
        normalized.forEach((crs) => {
          enrollmentsMap[crs.id] = crs.enrolledStudentIds;
          detailsMap[crs.id] = {
            ...(detailsMap[crs.id] || {}),
            id: crs.id,
            title: crs.title,
            subtitle: crs.subtitle,
            description: crs.description,
            category: crs.category,
            semester: crs.semester,
            academic_year: crs.academic_year,
            format: crs.format,
            classCategory: crs.classCategory,
            level: crs.level,
            fee: crs.fee,
            capacity: crs.capacity,
            status: crs.status,
            instructor: crs.instructorObj || {
              id: crs.instructor_id,
              name: crs.instructor,
              title: 'Instructor of Islamic Sciences',
            },
            modules: crs.modules,
          };
        });
        localStorage.setItem('ilm_course_details_map', JSON.stringify(detailsMap));
        localStorage.setItem('ilm_course_enrollments_map', JSON.stringify(enrollmentsMap));
      } catch (_) {}

      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase courses:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  return { courses, isLoading, hasLoaded, error, refetch: fetchCourses };
}

/**
 * Hook to retrieve student profiles (strictly role = 'student', excluding admin/instructor staff)
 */
export function useSupabaseStudents() {
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchStudents = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error: fetchErr } = await supabase
        .from('students')
        .select(`
          *,
          enrollments(id, course_id, pathway_id, cohort_id, status, delivery_mode)
        `)
        .eq('role', 'student')
        .is('deleted_at', null)
        .order('name', { ascending: true });

      if (fetchErr) throw fetchErr;
      setStudents(data || []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase students:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  return { students, isLoading, hasLoaded, error, refetch: fetchStudents };
}

/**
 * Normalize a Supabase invoice record with its nested student and installments
 * to match LMS component expectations (camelCase + snake_case compatibility).
 */
export function normalizeInvoice(inv) {
  if (!inv) return null;
  const student = inv.student || {};
  const rawInsts = Array.isArray(inv.installments) ? [...inv.installments] : [];
  // Sort installments chronologically by installment number or due date
  rawInsts.sort((a, b) => {
    if (a.installment_number && b.installment_number) return a.installment_number - b.installment_number;
    return new Date(a.due_date || 0) - new Date(b.due_date || 0);
  });

  const installments = rawInsts.map((inst, idx) => ({
    ...inst,
    id: inst.id,
    invoiceId: inv.id,
    invoiceNo: inv.invoice_no,
    installmentNumber: inst.installment_number || idx + 1,
    title: inst.title,
    amount: Number(inst.amount) || 0,
    dueDate: inst.due_date,
    status: inst.status,
    paidAmount: inst.status === 'APPROVED' ? Number(inst.amount) : (Number(inst.paid_amount) || 0),
    paidDate: inst.paid_date || inst.approved_at?.split('T')[0] || null,
    paymentMethod: inst.payment_method || 'Bank Transfer',
    transactionRef: inst.transaction_ref || inst.challan_no || 'TRX-DEFAULT',
    challanNo: inst.challan_no || '23528335',
    receiptUrl: inst.receipt_image_url || inst.receipt_url,
    receiptImageUrl: inst.receipt_image_url || inst.receipt_url,
    reviewNotes: inst.review_notes || inst.rejection_reason,
    rejectionReason: inst.rejection_reason || inst.review_notes,
    approvedBy: inst.approved_by,
    approvedAt: inst.approved_at,
    studentId: inv.student_id,
    studentName: student.name || 'Student',
    studentEmail: student.email || '',
    studentAvatar: student.avatar_url || '',
  }));

  const baseFee = Number(inv.base_fee) || 0;
  const discountAmount = Number(inv.discount_amount) || 0;
  const netPayable = Number(inv.net_payable) || Math.max(0, baseFee - discountAmount);
  const paidAmount = Number(inv.paid_amount) || 0;
  const balance = Number(inv.balance) ?? Math.max(0, netPayable - paidAmount);

  return {
    ...inv,
    id: inv.id,
    invoiceNo: inv.invoice_no,
    studentId: inv.student_id,
    studentName: student.name || 'Student',
    studentEmail: student.email || '',
    studentAvatar: student.avatar_url || '',
    program: inv.pathway_id || inv.course_id || student.cohort_id || 'Islamic Studies',
    courseId: inv.course_id,
    pathwayId: inv.pathway_id,
    cohortId: inv.cohort_id,
    baseFee,
    discountType: inv.discount_type || (discountAmount > 0 ? 'fixed' : 'none'),
    discountValue: Number(inv.discount_value) || discountAmount,
    discountAmount,
    discountReason: inv.discount_reason || '',
    discountApprovedBy: inv.discount_approved_by || '',
    netPayable,
    totalAmount: netPayable,
    paidAmount,
    balance,
    status: inv.status,
    dueDate: inv.due_date,
    paymentPlan: installments.length > 1 ? `installments_${installments.length}` : 'lump_sum',
    installments,
    paymentHistory: installments
      .filter((i) => i.status === 'APPROVED' || i.paidAmount > 0)
      .map((i) => ({
        id: `pay_${i.id}`,
        amount: i.paidAmount || i.amount,
        paidDate: i.paidDate || i.dueDate,
        paymentMethod: i.paymentMethod || 'Bank Transfer',
        transactionRef: i.transactionRef || 'TRX-DEFAULT',
        installmentId: i.id,
        notes: i.title,
      })),
  };
}

/**
 * Hook to retrieve financial ledger (Invoices with linked Fee Installments)
 */
export function useSupabaseInvoices(studentId = null) {
  const [invoices, setInvoices] = useState([]);
  const [rawInvoices, setRawInvoices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchInvoices = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      let query = supabase
        .from('invoices')
        .select(`
          *,
          student:students(*),
          installments:fee_installments(*)
        `)
        .order('created_at', { ascending: false });

      if (studentId) {
        query = query.eq('student_id', studentId);
      }

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;

      const normalized = (data || []).map(normalizeInvoice);
      setInvoices(normalized);
      setRawInvoices(data || []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase invoices:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  return { invoices, rawInvoices, isLoading, hasLoaded, error, refetch: fetchInvoices };
}

/**
 * Hook to retrieve weekly timetable schedule slots
 */
export function useSupabaseSchedule(includeCancelled = false) {
  const [schedule, setSchedule] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchSchedule = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      let query = supabase
        .from('schedule_slots')
        .select(`
          *,
          course:courses(id, title, format, pathway_id, enable_live_meet, meet_visibility),
          instructor:instructors(id, name, avatar_url)
        `)
        .order('start_time', { ascending: true });

      if (!includeCancelled) {
        query = query.in('status', ['active', 'rescheduled']);
      }

      const { data, error: fetchErr } = await query;

      if (fetchErr) throw fetchErr;
      setSchedule(data || []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase schedule:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [includeCancelled]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  return { schedule, isLoading, hasLoaded, error, refetch: fetchSchedule };
}

/**
 * Mutation: Save / Upsert a Schedule Slot in public.schedule_slots with 401 JWT retry & Admin History log
 */
export async function saveScheduleSlotSupabase(slotPayload, courseTitle = '') {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const isUpdate = Boolean(slotPayload?.id && UUID_REGEX.test(String(slotPayload.id)));
  const execute = async () => {
    const beforeSnap = isUpdate ? await captureRowSnapshot('schedule_slots', slotPayload.id) : null;
    const { data, error } = await supabase
      .from('schedule_slots')
      .upsert(slotPayload)
      .select()
      .single();
    if (error) throw error;

    if (data?.id) {
      await logAdminActivity({
        category: 'schedule',
        actionType: isUpdate ? 'update' : 'create',
        entityType: 'schedule_slot',
        entityId: data.id,
        summary: `${isUpdate ? 'Updated' : 'Created'} schedule slot for "${courseTitle || data.course_id}" (${data.day_of_week} ${String(data.start_time || '').slice(0, 5)}–${String(data.end_time || '').slice(0, 5)})`,
        beforeSnapshot: beforeSnap,
        afterSnapshot: data,
      });
    }
    return { success: true, slot: data };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    return { success: false, error: err.message || 'Failed to save schedule slot.' };
  }
}

/**
 * Mutation: Delete a Schedule Slot from public.schedule_slots with 401 JWT retry & Admin History log
 */
export async function deleteScheduleSlotSupabase(slotId, courseTitle = '') {
  if (!isSupabaseConfigured || !slotId) return { success: false, error: 'Invalid slot ID' };

  const execute = async () => {
    const { data: beforeSnap } = await supabase
      .from('schedule_slots')
      .select('*')
      .eq('id', slotId)
      .maybeSingle();

    const { error } = await supabase.from('schedule_slots').delete().eq('id', slotId);
    if (error) throw error;

    await logAdminActivity({
      category: 'schedule',
      actionType: 'delete',
      entityType: 'schedule_slot',
      entityId: slotId,
      summary: `Deleted schedule slot for "${courseTitle || beforeSnap?.course_id || slotId}"${beforeSnap?.day_of_week ? ` (${beforeSnap.day_of_week})` : ''}`,
      beforeSnapshot: beforeSnap || null,
    });
    return { success: true };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    return { success: false, error: err.message || 'Failed to delete schedule slot.' };
  }
}

/**
 * Mutation Hook: Student submits payment receipt proof via secure RPC & Supabase Storage
 */
export function useSubmitReceiptProof() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const submitProof = useCallback(async (installmentId, receiptUrlOrFile, studentId = null) => {
    setIsSubmitting(true);
    setError(null);
    try {
      let finalReceiptUrl = typeof receiptUrlOrFile === 'string' ? receiptUrlOrFile : '';

      // If a File object is provided and Supabase is configured, compress and upload to storage
      if (typeof File !== 'undefined' && receiptUrlOrFile instanceof File && isSupabaseConfigured) {
        // 1. Client-Side Image Compression (< 150 KB WebP, max 1000px, 10MB limit)
        let fileToUpload = receiptUrlOrFile;
        try {
          fileToUpload = await compressReceiptImage(receiptUrlOrFile);
        } catch (compErr) {
          console.warn('Image compression note:', compErr.message);
        }

        const fileExt = fileToUpload.name.split('.').pop() || (fileToUpload.type === 'image/webp' ? 'webp' : 'png');
        const uid = studentId || (await supabase.auth.getUser()).data.user?.id || 'anonymous';
        const filePath = `${uid}/${Date.now()}_receipt.${fileExt}`;

        // 2. Fetch existing installment to detect and delete orphaned prior slips
        let oldStoragePath = null;
        try {
          const { data: instData } = await supabase
            .from('fee_installments')
            .select('receipt_image_url')
            .eq('id', installmentId)
            .maybeSingle();

          const existingUrl = instData?.receipt_image_url;
          if (
            existingUrl &&
            !existingUrl.startsWith('http://') &&
            !existingUrl.startsWith('https://') &&
            !existingUrl.startsWith('data:') &&
            existingUrl !== filePath
          ) {
            oldStoragePath = existingUrl;
          }
        } catch (fetchOldErr) {
          console.warn('Failed to inspect existing receipt path:', fetchOldErr.message);
        }

        // 3. Upload compressed receipt
        const { error: uploadErr } = await supabase.storage
          .from('receipts')
          .upload(filePath, fileToUpload, { upsert: true });

        if (uploadErr) {
          console.warn('Storage upload warning:', uploadErr.message);
        } else {
          // Store ONLY the relative storage path to prevent expired temporary signed links
          finalReceiptUrl = filePath;

          // 4. Auto-delete orphaned previous slip to stay within 1 GB Free Tier quota
          if (oldStoragePath) {
            try {
              await supabase.storage.from('receipts').remove([oldStoragePath]);
            } catch (removeErr) {
              console.warn('Failed to remove old receipt slip:', removeErr.message);
            }
          }
        }
      }

      if (!finalReceiptUrl && typeof receiptUrlOrFile === 'string') {
        finalReceiptUrl = receiptUrlOrFile;
      }

      const { data, error: rpcErr } = await supabase.rpc('submit_receipt_proof', {
        p_installment_id: installmentId,
        p_receipt_url: finalReceiptUrl,
      });

      if (rpcErr) throw rpcErr;
      return { success: true, data, receiptUrl: finalReceiptUrl };
    } catch (err) {
      console.error('Failed to submit receipt proof:', err);
      setError(err.message);
      return { success: false, error: err.message };
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  return { submitProof, isSubmitting, error };
}

/**
 * On-the-fly Signed URL Resolver for Private Storage Objects (e.g. receipts)
 * If the path is relative, generates a fresh short-lived signed URL (defaults to 3600s / 1 hour).
 * If the value is already an HTTP URL or Base64 data string, passes it through directly.
 */
export async function resolveReceiptUrl(pathOrUrl, expiresIn = 3600) {
  if (!pathOrUrl) return null;
  const str = String(pathOrUrl).trim();
  if (str.startsWith('http://') || str.startsWith('https://') || str.startsWith('data:')) {
    return str;
  }
  if (!isSupabaseConfigured) return str;
  try {
    const { data, error } = await supabase.storage.from('receipts').createSignedUrl(str, expiresIn);
    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }
  } catch (err) {
    console.warn('Receipt signed URL resolution warning:', err);
  }
  return str;
}

/**
 * Admin Financial Actions (Direct Supabase mutations with Trigger A real-time sync)
 */
export async function approveInstallmentSupabase(installmentId, adminName = 'Administrator') {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const beforeSnap = await captureInstallmentAndInvoiceSnapshot(installmentId);
    const { data, error } = await supabase
      .from('fee_installments')
      .update({
        status: 'APPROVED',
        approved_by: adminName,
        approved_at: new Date().toISOString(),
      })
      .eq('id', installmentId)
      .select();

    if (error) throw error;
    await logAdminActivity({
      category: 'accounts',
      actionType: 'update',
      entityType: 'installment',
      entityId: installmentId,
      summary: `Approved fee installment ${beforeSnap?.installment?.title || beforeSnap?.installment?.challan_no || installmentId}`,
      beforeSnapshot: beforeSnap,
      afterSnapshot: data?.[0] || null,
    });

    // Fire automated Fee Approved Email + In-App Notification (non-blocking)
    try {
      const inv = beforeSnap?.invoice;
      const instRow = data?.[0] || beforeSnap?.installment;
      const targetStudentId = inv?.student_id || instRow?.student_id;
      if (targetStudentId) {
        const { data: std } = await supabase
          .from('students')
          .select('name, email, roll_number')
          .eq('id', targetStudentId)
          .maybeSingle();
        const amountStr = instRow?.amount ? `PKR ${Number(instRow.amount).toLocaleString()}` : 'Approved';
        const vars = {
          student_name: std?.name || 'Student',
          roll_number: std?.roll_number || '',
          amount: amountStr,
          fee_status: 'Approved',
          portal_url: 'https://learn.ilmessentials.pk/accounts',
        };
        sendTemplatedNotification({
          studentIds: [targetStudentId],
          templateKey: 'notif_fee_status',
          type: 'announcement',
          variables: vars,
          fallbackTitle: 'Fee Payment Approved',
          fallbackMessage: `Your fee payment (${amountStr}) has been approved by administration.`,
          link: '/accounts',
        }).catch(() => {});
        if (std?.email) {
          sendLmsEmail({
            to: std.email,
            templateKey: 'email_fee_approved',
            variables: vars,
          }).catch(() => {});
        }
      }
    } catch (_) {}

    return { success: true, data };
  } catch (err) {
    console.error('Failed to approve installment in Supabase:', err);
    return { success: false, error: err.message };
  }
}

export async function rejectInstallmentSupabase(installmentId, reason, adminName = 'Administrator') {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const beforeSnap = await captureInstallmentAndInvoiceSnapshot(installmentId);
    const { data, error } = await supabase
      .from('fee_installments')
      .update({
        status: 'REJECTED',
        rejection_reason: reason,
        approved_by: adminName,
        approved_at: new Date().toISOString(),
      })
      .eq('id', installmentId)
      .select();

    if (error) throw error;
    await logAdminActivity({
      category: 'accounts',
      actionType: 'update',
      entityType: 'installment',
      entityId: installmentId,
      summary: `Rejected fee installment ${beforeSnap?.installment?.title || beforeSnap?.installment?.challan_no || installmentId}`,
      metadata: { reason },
      beforeSnapshot: beforeSnap,
      afterSnapshot: data?.[0] || null,
    });

    // Fire automated In-App Fee Status Notification (non-blocking)
    try {
      const inv = beforeSnap?.invoice;
      const instRow = data?.[0] || beforeSnap?.installment;
      const targetStudentId = inv?.student_id || instRow?.student_id;
      if (targetStudentId) {
        const amountStr = instRow?.amount ? `PKR ${Number(instRow.amount).toLocaleString()}` : '';
        sendTemplatedNotification({
          studentIds: [targetStudentId],
          templateKey: 'notif_fee_status',
          type: 'announcement',
          variables: {
            amount: amountStr,
            fee_status: 'Rejected',
          },
          fallbackTitle: 'Fee Receipt Needs Attention',
          fallbackMessage: `Your fee receipt${amountStr ? ` (${amountStr})` : ''} was declined${reason ? `: ${reason}` : '.'}`,
          link: '/accounts',
        }).catch(() => {});
      }
    } catch (_) {}

    return { success: true, data };
  } catch (err) {
    console.error('Failed to reject installment in Supabase:', err);
    return { success: false, error: err.message };
  }
}

export async function voidInstallmentSupabase(installmentId, auditNote = 'Voided by administration') {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const beforeSnap = await captureInstallmentAndInvoiceSnapshot(installmentId);
    const { data, error } = await supabase
      .from('fee_installments')
      .update({
        status: 'UNPAID',
        receipt_image_url: null,
        rejection_reason: `Payment voided: ${auditNote}`,
        approved_by: null,
        approved_at: null,
      })
      .eq('id', installmentId)
      .select();

    if (error) throw error;
    await logAdminActivity({
      category: 'accounts',
      actionType: 'update',
      entityType: 'installment',
      entityId: installmentId,
      summary: `Voided payment for installment ${beforeSnap?.installment?.title || beforeSnap?.installment?.challan_no || installmentId}`,
      metadata: { auditNote },
      beforeSnapshot: beforeSnap,
      afterSnapshot: data?.[0] || null,
    });
    return { success: true, data };
  } catch (err) {
    console.error('Failed to void installment in Supabase:', err);
    return { success: false, error: err.message };
  }
}

export async function applyDiscountSupabase({ invoiceId, discountType, discountValue, discountReason, approvedBy, baseFee = 30000 }) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const beforeInv = await captureRowSnapshot('invoices', invoiceId);
    const base = Number(baseFee) || 30000;
    const val = Number(discountValue) || 0;
    let discAmt = 0;
    if (discountType === 'fixed') discAmt = Math.min(base, val);
    else if (discountType === 'percentage') discAmt = Math.round((base * Math.min(100, Math.max(0, val))) / 100);
    else if (discountType === 'waiver') discAmt = base;

    const net = Math.max(0, base - discAmt);
    const updatePayload = {
      discount_amount: discAmt,
      net_payable: net,
      discount_reason: discountReason || null,
      ...(net === 0 ? { status: 'Waived' } : {}),
    };

    const { data, error } = await supabase
      .from('invoices')
      .update(updatePayload)
      .eq('id', invoiceId)
      .select();

    if (error) throw error;
    await logAdminActivity({
      category: 'accounts',
      actionType: 'update',
      entityType: 'invoice',
      entityId: invoiceId,
      summary: `Applied PKR ${discAmt.toLocaleString()} discount on invoice ${beforeInv?.invoice_no || invoiceId}`,
      metadata: { discountType, discountValue, discountReason },
      beforeSnapshot: beforeInv,
      afterSnapshot: data?.[0] || null,
    });
    return { success: true, data };
  } catch (err) {
    console.error('Failed to apply discount in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Hook to retrieve all academic batches / intakes with pathway and course instructor assignments
 */
export function useSupabaseBatches() {
  const [batches, setBatches] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchBatches = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error: fetchErr } = await supabase
        .from('batches')
        .select(`
          *,
          pathway:pathways(*),
          course:courses(id, title, category:pathway_id),
          course_instructors:batch_course_instructors(
            id,
            course_id,
            instructor_id,
            instructor:instructors(*)
          )
        `)
        .order('start_date', { ascending: false });

      if (fetchErr) throw fetchErr;
      setBatches(data || []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase batches:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  return { batches, isLoading, hasLoaded, error, refetch: fetchBatches };
}

/**
 * UUID syntax validation regex
 */
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * RFC4122 v4 UUID generator (works in browser and Node)
 */
export function generateUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Helper to resolve student UUID from email, roster ID, or raw UUID
 */
export async function resolveStudentUuid(studentIdentifier) {
  if (!studentIdentifier || !isSupabaseConfigured) return null;
  const str = String(studentIdentifier).trim();
  if (UUID_REGEX.test(str)) return str;

  try {
    if (str.includes('@')) {
      const { data } = await supabase.from('students').select('id').eq('email', str.toLowerCase()).maybeSingle();
      if (data?.id) return data.id;
    }

    const { data: allStds } = await supabase.from('students').select('id, name, email');
    if (Array.isArray(allStds)) {
      const match = allStds.find(
        (s) => (s.id && s.id === str) ||
               (s.email && s.email.toLowerCase() === str.toLowerCase()) ||
               (s.name && s.name.toLowerCase() === str.toLowerCase())
      );
      if (match?.id) return match.id;
    }
  } catch (err) {
    console.warn('Student UUID resolution warning:', err);
  }
  return null;
}

/**
 * Helper to resolve lesson UUID from lesson ID or title
 */
export async function resolveLessonUuid(lessonIdentifier, courseId = null) {
  if (!lessonIdentifier || !isSupabaseConfigured) return null;
  const str = String(lessonIdentifier).trim();
  if (UUID_REGEX.test(str)) return str;

  try {
    const { data: allLessons } = await supabase.from('lessons').select('id, title, module:modules(course_id)');
    if (Array.isArray(allLessons)) {
      const match = allLessons.find(
        (l) => (l.id && l.id === str) ||
               (l.title && l.title.toLowerCase().trim() === str.toLowerCase().trim()) ||
               (courseId && l.module?.course_id === courseId && l.title.includes(str))
      );
      if (match?.id) return match.id;
    }
  } catch (err) {
    console.warn('Lesson UUID resolution warning:', err);
  }
  return null;
}

/**
 * Hook to retrieve Attendance Sessions with child records
 */
export function useSupabaseAttendance(courseId = null, cohortId = null) {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchAttendance = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      let query = supabase
        .from('attendance_sessions')
        .select(`
          *,
          course:courses(id, title),
          cohort:batches(id, name),
          lesson:lessons(id, title),
          records:attendance_records(student_id, status)
        `)
        .order('session_date', { ascending: false });

      if (courseId) {
        query = query.eq('course_id', courseId);
      }
      if (cohortId) {
        query = query.eq('cohort_id', cohortId);
      }

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;

      const normalized = (data || []).map((s) => {
        const recordsMap = {};
        let presentCount = 0;
        let lateCount = 0;
        let absentCount = 0;

        (s.records || []).forEach((r) => {
          recordsMap[r.student_id] = r.status;
          if (r.status === 'present') presentCount++;
          else if (r.status === 'late') lateCount++;
          else if (r.status === 'absent') absentCount++;
        });

        const totalEnrolled = (s.records || []).length;
        const rateNumber = totalEnrolled > 0
          ? Math.min(100, Math.max(0, Math.round(((presentCount + lateCount * 0.75) / totalEnrolled) * 100)))
          : 100;

        return {
          ...s,
          id: s.id,
          courseId: s.course_id,
          cohortId: s.cohort_id,
          courseTitle: s.course?.title || 'Course',
          cohortName: s.cohort?.name || 'Cohort',
          lessonId: s.lesson_id,
          date: s.session_date,
          sessionDate: s.session_date,
          topic: s.topic,
          deliveryMode: s.delivery_mode,
          records: recordsMap,
          totalEnrolled,
          presentCount,
          lateCount,
          absentCount,
          rateNumber,
          rate: `${rateNumber}%`,
        };
      });

      setSessions(normalized);
      setHasLoaded(true);
      try {
        localStorage.setItem('ilm_attendance_sessions', JSON.stringify(normalized));
      } catch (_) {}
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase attendance sessions:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [courseId, cohortId]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  return { sessions, isLoading, hasLoaded, error, refetch: fetchAttendance };
}

/**
 * Save / Upsert Attendance Session and its Child Records to Supabase
 */
export async function saveAttendanceSessionSupabase({
  id = null,
  courseId,
  cohortId = null,
  lessonId = null,
  sessionDate,
  date = null,
  topic,
  deliveryMode = 'hybrid',
  records = {},
}) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const finalDate = sessionDate || date || new Date().toISOString().split('T')[0];

    // 1. Resolve cohortId if not directly provided
    let effectiveCohortId = cohortId;
    if (!effectiveCohortId) {
      const { data: courseRow } = await supabase.from('courses').select('pathway_id').eq('id', courseId).maybeSingle();
      if (courseRow?.pathway_id) {
        const { data: batchRow } = await supabase
          .from('batches')
          .select('id')
          .eq('pathway_id', courseRow.pathway_id)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle();
        effectiveCohortId = batchRow?.id || 'foundations_sem1';
      } else {
        effectiveCohortId = 'foundations_sem1';
      }
    }

    // 2. Resolve lesson UUID if lessonId is provided
    let effectiveLessonId = null;
    if (lessonId) {
      effectiveLessonId = await resolveLessonUuid(lessonId, courseId);
    }

    const sessionPayload = {
      course_id: courseId,
      cohort_id: effectiveCohortId,
      lesson_id: effectiveLessonId,
      session_date: finalDate,
      topic: topic || `Class Session (${finalDate})`,
      delivery_mode: deliveryMode,
    };

    if (id && UUID_REGEX.test(id)) {
      sessionPayload.id = id;
    } else if (effectiveLessonId) {
      const { data: existingSess } = await supabase
        .from('attendance_sessions')
        .select('id')
        .eq('course_id', courseId)
        .eq('lesson_id', effectiveLessonId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existingSess?.id) {
        sessionPayload.id = existingSess.id;
      }
    } else {
      const { data: existingSess } = await supabase
        .from('attendance_sessions')
        .select('id')
        .eq('course_id', courseId)
        .eq('session_date', finalDate)
        .eq('topic', sessionPayload.topic)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existingSess?.id) {
        sessionPayload.id = existingSess.id;
      }
    }

    const { data: sessionData, error: sessErr } = await supabase
      .from('attendance_sessions')
      .upsert(sessionPayload)
      .select()
      .single();

    if (sessErr) throw sessErr;

    // 3. Upsert records into public.attendance_records (skip full students scan if all keys are already UUIDs)
    if (records && typeof records === 'object') {
      const studentKeys = Object.keys(records);
      if (studentKeys.length > 0) {
        const allKeysAreUuids = studentKeys.every((k) => UUID_REGEX.test(k));
        let stdList = [];
        if (!allKeysAreUuids) {
          const { data: allStds } = await supabase.from('students').select('id, name, email');
          stdList = Array.isArray(allStds) ? allStds : [];
        }

        const recordRows = [];
        for (const [key, rawStatus] of Object.entries(records)) {
          let stdUuid = null;
          if (UUID_REGEX.test(key)) {
            stdUuid = key;
          } else {
            const match = stdList.find(
              (s) => s.id === key ||
                     (s.email && s.email.toLowerCase() === key.toLowerCase()) ||
                     (s.name && s.name.toLowerCase() === key.toLowerCase())
            );
            stdUuid = match?.id || null;
          }

          if (stdUuid) {
            recordRows.push({
              session_id: sessionData.id,
              student_id: stdUuid,
              status: ['present', 'late', 'absent'].includes(rawStatus) ? rawStatus : 'present',
            });
          }
        }

        if (recordRows.length > 0) {
          const { error: recErr } = await supabase
            .from('attendance_records')
            .upsert(recordRows, { onConflict: 'session_id,student_id' });

          if (recErr) throw recErr;
        }
      }
    }

    if (sessionData?.id) {
      await logAdminActivity({
        category: 'attendance',
        actionType: id && UUID_REGEX.test(id) ? 'update' : 'create',
        entityType: 'attendance_session',
        entityId: sessionData.id,
        summary: `${id && UUID_REGEX.test(id) ? 'Updated' : 'Recorded'} attendance session "${sessionData.topic || sessionData.session_date}"`,
        afterSnapshot: sessionData,
      });
    }

    return { success: true, session: sessionData };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        console.error('Failed to save attendance session after session refresh:', retryErr);
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to save attendance session in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Delete Attendance Session from Supabase (cascades to records)
 */
export async function deleteAttendanceSessionSupabase(sessionId) {
  if (!isSupabaseConfigured || !sessionId) return { success: false };

  const execute = async () => {
    const beforeSnap = UUID_REGEX.test(sessionId)
      ? await captureAttendanceSessionSnapshot(sessionId)
      : null;
    if (UUID_REGEX.test(sessionId)) {
      const { error } = await supabase.from('attendance_sessions').delete().eq('id', sessionId);
      if (error) throw error;
    }
    if (beforeSnap) {
      await logAdminActivity({
        category: 'attendance',
        actionType: 'delete',
        entityType: 'attendance_session',
        entityId: sessionId,
        summary: `Deleted attendance session "${beforeSnap.session?.topic || beforeSnap.session?.session_date}" (${beforeSnap.records?.length || 0} student records)`,
        beforeSnapshot: beforeSnap,
      });
    }
    return { success: true };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        console.error('Failed to delete attendance session after session refresh:', retryErr);
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to delete attendance session from Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Hook (Admin): Retrieve all Student Attendance Review Requests from PostgreSQL
 */
export function useSupabaseAttendanceReviews() {
  const [reviews, setReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const fetchReviews = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('attendance_review_requests')
        .select(`
          *,
          student:students(id, name, email, roll_number),
          course:courses(id, title),
          session:attendance_sessions(id, topic, session_date, delivery_mode)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReviews(Array.isArray(data) ? data : []);
      setHasLoaded(true);
    } catch (err) {
      console.error('Error fetching attendance review requests:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  return { reviews, isLoading, hasLoaded, refetch: fetchReviews };
}

/**
 * Hook (Student): Retrieve own Attendance Review Requests for a course
 */
export function useStudentAttendanceReviews(studentId = null, courseId = null) {
  const [reviews, setReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchReviews = useCallback(async () => {
    if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || '')) || !courseId) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('attendance_review_requests')
        .select('*')
        .eq('student_id', studentId)
        .eq('course_id', courseId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching student attendance review requests:', err);
    } finally {
      setIsLoading(false);
    }
  }, [studentId, courseId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  return { reviews, isLoading, refetch: fetchReviews };
}

/**
 * Mutation (Student): Submit an Attendance Review Request to PostgreSQL
 */
export async function submitAttendanceReviewSupabase({
  sessionId,
  courseId,
  studentId,
  currentStatus,
  requestedStatus = 'present',
  reason,
}) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  if (!UUID_REGEX.test(String(sessionId || '')) || !UUID_REGEX.test(String(studentId || ''))) {
    return { success: false, error: 'Invalid session or student ID.' };
  }
  try {
    const { data, error } = await supabase
      .from('attendance_review_requests')
      .insert({
        session_id: sessionId,
        course_id: courseId,
        student_id: studentId,
        current_status: ['present', 'late', 'absent'].includes(currentStatus) ? currentStatus : 'absent',
        requested_status: ['present', 'late', 'absent'].includes(requestedStatus) ? requestedStatus : 'present',
        reason: String(reason || '').trim(),
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return { success: false, error: 'You have already submitted a review request for this class session.' };
      }
      throw error;
    }
    return { success: true, review: data };
  } catch (err) {
    console.error('Failed to submit attendance review request:', err);
    return { success: false, error: err.message || 'Could not submit review request.' };
  }
}

/**
 * Mutation (Admin): Approve or Reject a Student Attendance Review Request
 * - When approved, updates public.attendance_records to requestedStatus ('present') automatically.
 */
export async function resolveAttendanceReviewSupabase({
  reviewId,
  decision, // 'approved' | 'rejected'
  adminName = 'Administrator',
  adminNote = '',
  sessionId = null,
  studentId = null,
  requestedStatus = 'present',
}) {
  if (!isSupabaseConfigured || !reviewId) return { success: false, error: 'Invalid review ID.' };

  const execute = async () => {
    if (decision === 'approved' && sessionId && studentId) {
      const { error: recErr } = await supabase
        .from('attendance_records')
        .upsert(
          {
            session_id: sessionId,
            student_id: studentId,
            status: ['present', 'late', 'absent'].includes(requestedStatus) ? requestedStatus : 'present',
          },
          { onConflict: 'session_id,student_id' }
        );
      if (recErr) throw recErr;
    }

    const { data, error } = await supabase
      .from('attendance_review_requests')
      .update({
        status: decision === 'approved' ? 'approved' : 'rejected',
        admin_note: adminNote ? String(adminNote).trim() : null,
        resolved_by: adminName || 'Administrator',
        resolved_at: new Date().toISOString(),
      })
      .eq('id', reviewId)
      .select()
      .single();

    if (error) throw error;

    await logAdminActivity({
      category: 'attendance',
      actionType: 'update',
      entityType: 'attendance_review_request',
      entityId: reviewId,
      summary: `${decision === 'approved' ? 'Approved' : 'Rejected'} attendance review request${decision === 'approved' ? ' (marked Present)' : ''}`,
      afterSnapshot: data,
      isReversible: false,
    });

    // Notify student about their attendance review resolution (non-blocking)
    if (studentId) {
      try {
        const [{ data: crsRow }, { data: sessRow }] = await Promise.all([
          data?.course_id ? supabase.from('courses').select('title').eq('id', data.course_id).maybeSingle() : Promise.resolve({ data: null }),
          sessionId ? supabase.from('attendance_sessions').select('topic').eq('id', sessionId).maybeSingle() : Promise.resolve({ data: null }),
        ]);
        const decisionLabel = decision === 'approved' ? 'Approved' : 'Declined';
        sendTemplatedNotification({
          studentIds: [studentId],
          courseId: data?.course_id || null,
          templateKey: 'notif_attendance_review',
          type: 'announcement',
          variables: {
            course_title: crsRow?.title || 'your course',
            lesson_title: sessRow?.topic || 'class session',
            fee_status: decisionLabel,
          },
          fallbackTitle: `Attendance Review ${decisionLabel}`,
          fallbackMessage: `Your attendance review request for "${sessRow?.topic || 'class session'}" in ${crsRow?.title || 'your course'} has been ${decisionLabel.toLowerCase()}.`,
          link: data?.course_id ? `/course/${data.course_id}` : '/dashboard',
        }).catch(() => {});
      } catch (_) {}
    }

    return { success: true, review: data };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to resolve attendance review request:', err);
    return { success: false, error: err.message || 'Failed to update review request.' };
  }
}

/**
 * Hook to retrieve Lesson Access Overrides
 */
export function useSupabaseAccessOverrides(courseId = null) {
  const [overrides, setOverrides] = useState([]);
  const [overridesMap, setOverridesMap] = useState({});
  const [activeCount, setActiveCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchOverrides = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error: fetchErr } = await supabase
        .from('lesson_access_overrides')
        .select(`
          *,
          student:students(id, name, email),
          lesson:lessons(id, title, module:modules(course_id, title))
        `);

      if (fetchErr) throw fetchErr;

      let list = data || [];
      if (courseId) {
        list = list.filter((o) => o.lesson?.module?.course_id === courseId);
      }

      const map = {};
      const now = Date.now();
      let count = 0;
      list.forEach((o) => {
        const isExpired = o.expires_at && now > new Date(o.expires_at).getTime();
        const effectiveStatus = isExpired ? 'default' : o.status;
        if (effectiveStatus === 'granted' || effectiveStatus === 'locked') {
          count++;
        }
        const key = `${o.student_id}_${o.lesson_id}`;
        map[key] = {
          ...o,
          courseId: o.lesson?.module?.course_id || null,
          studentId: o.student_id,
          lessonId: o.lesson_id,
          studentName: o.student?.name || 'Student',
          studentEmail: o.student?.email || '',
          lessonTitle: o.lesson?.title || 'Lecture',
          durationType: o.expires_at ? '7_days' : 'lifetime',
          expiresAt: o.expires_at || null,
          isExpired,
          effectiveStatus,
        };
      });

      setOverrides(list);
      setOverridesMap(map);
      setActiveCount(count);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase access overrides:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchOverrides();
  }, [fetchOverrides]);

  return { overrides, overridesMap, activeCount, isLoading, hasLoaded, error, refetch: fetchOverrides };
}

/**
 * Upsert or Remove Lesson Access Override in Supabase
 */
export async function setLessonAccessOverrideSupabase({
  studentId,
  studentEmail = '',
  lessonId,
  lessonTitle = '',
  courseId = null,
  status = 'default', // 'granted' | 'locked' | 'default'
  durationType = '7_days', // '7_days' | 'lifetime'
  expiresAt = null,
  reason = '',
  adminName = 'Administrator',
}) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const studentUuid = await resolveStudentUuid(studentId || studentEmail);
    const lessonUuid = await resolveLessonUuid(lessonId || lessonTitle, courseId);

    if (!studentUuid || !lessonUuid) {
      console.warn('Could not resolve student or lesson UUID for override:', { studentId, lessonId });
      return { success: false, error: 'Invalid student or lesson ID' };
    }

    // If resetting to default: remove override row
    if (status === 'default') {
      const { error: delErr } = await supabase
        .from('lesson_access_overrides')
        .delete()
        .eq('student_id', studentUuid)
        .eq('lesson_id', lessonUuid);

      if (delErr) throw delErr;
      return { success: true, status: 'default' };
    }

    // Determine expires_at timestamp
    let finalExpiresAt = null;
    if (status === 'granted') {
      if (durationType === '7_days') {
        finalExpiresAt = expiresAt || new Date(Date.now() + 7 * 86400000).toISOString();
      } else {
        finalExpiresAt = null; // Lifetime / permanent
      }
    }

    const { data, error } = await supabase
      .from('lesson_access_overrides')
      .upsert(
        {
          student_id: studentUuid,
          lesson_id: lessonUuid,
          status,
          expires_at: finalExpiresAt,
          reason: reason || null,
          admin_name: adminName || 'Administrator',
        },
        { onConflict: 'student_id,lesson_id' }
      )
      .select()
      .single();

    if (error) throw error;

    // Fire Admission Approved Email when status becomes 'approved' (non-blocking)
    if (String(status || '').toLowerCase() === 'approved' && data?.email) {
      sendLmsEmail({
        to: data.email,
        templateKey: 'email_admission_approved',
        variables: {
          student_name: data.full_name || data.name || 'Student',
          program_name: data.program || 'Ilm Essentials',
          portal_url: 'https://learn.ilmessentials.pk/login',
        },
      }).catch(() => {});
    }

    return { success: true, data };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        console.error('Failed to set lesson access override after session refresh:', retryErr);
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to set lesson access override in Supabase:', err);
    return { success: false, error: err.message };
  }
}

export async function deleteLessonAccessOverrideSupabase(studentId, lessonId) {
  return setLessonAccessOverrideSupabase({ studentId, lessonId, status: 'default' });
}

/**
 * Batch Upsert or Clear Lesson Access Overrides for an Entire Cohort
 */
export async function setBulkLessonAccessOverridesSupabase({
  studentIds = [],
  lessonId,
  lessonTitle = '',
  courseId = null,
  status = 'default',
  durationType = '7_days',
  expiresAt = null,
  reason = '',
  adminName = 'Administrator',
}) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const lessonUuid = await resolveLessonUuid(lessonId || lessonTitle, courseId);
    const validStudentUuids = studentIds.filter((sid) => UUID_REGEX.test(String(sid)));
    if (!lessonUuid || validStudentUuids.length === 0) {
      return { success: false, error: 'No valid student or lesson UUIDs to update' };
    }

    if (status === 'default') {
      const { error: delErr } = await supabase
        .from('lesson_access_overrides')
        .delete()
        .eq('lesson_id', lessonUuid)
        .in('student_id', validStudentUuids);
      if (delErr) throw delErr;
      return { success: true, count: validStudentUuids.length };
    }

    let finalExpiresAt = null;
    if (status === 'granted' && durationType === '7_days') {
      finalExpiresAt = expiresAt || new Date(Date.now() + 7 * 86400000).toISOString();
    }

    const rows = validStudentUuids.map((sid) => ({
      student_id: sid,
      lesson_id: lessonUuid,
      status,
      expires_at: finalExpiresAt,
      reason: reason || null,
      admin_name: adminName || 'Administrator',
    }));

    const { error } = await supabase
      .from('lesson_access_overrides')
      .upsert(rows, { onConflict: 'student_id,lesson_id' });
    if (error) throw error;
    return { success: true, count: rows.length };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        console.error('Failed to apply bulk lesson access overrides after session refresh:', retryErr);
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to apply bulk lesson access overrides in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * On-the-fly Signed URL Resolver for e-Library Documents
 * - If storagePath starts with http:// or https:// (e.g. Cloudflare R2 / Bunny Storage),
 *   it directly returns the CDN URL without Supabase storage egress.
 * - Otherwise, generates a signed URL from the private 'library_docs' Supabase bucket.
 */
export async function resolveLibraryPdfUrl(storagePathOrUrl, expiresIn = 7200, options = {}) {
  if (!storagePathOrUrl) return null;
  const str = String(storagePathOrUrl).trim();
  if (str.startsWith('http://') || str.startsWith('https://')) {
    return str; // External CDN / Google Drive direct delivery (0 egress)
  }
  if (!isSupabaseConfigured) return null;
  try {
    const signOpts = options?.download ? { download: true } : undefined;
    const { data, error } = await supabase.storage
      .from('library_docs')
      .createSignedUrl(str, expiresIn, signOpts);
    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }
    console.warn('Library signed URL resolution failed:', error?.message || 'File not found');
  } catch (err) {
    console.warn('Library signed URL resolution warning:', err);
  }
  return null;
}

/**
 * Reactive Hook for e-Library Catalog
 * Fetches published books from public.library_items with real-time subscription
 */
export function useSupabaseLibrary() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchItems = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const { data, error: sbErr } = await supabase
        .from('library_items')
        .select('*')
        .order('featured', { ascending: false })
        .order('title', { ascending: true });

      if (sbErr) throw sbErr;
      setItems(data || []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.warn('Supabase library fetch error:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel('public:library_items')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'library_items' },
        () => {
          fetchItems();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchItems]);

  return { items, loading, hasLoaded, error, refetch: fetchItems };
}

/**
 * Helper: Parse human file size string ("12.5 MB", "450 KB") into bytes
 */
export function parseFileSizeToBytes(sizeInput) {
  if (typeof sizeInput === 'number' && !isNaN(sizeInput)) return Math.round(sizeInput);
  if (!sizeInput || typeof sizeInput !== 'string') return 0;
  const match = sizeInput.trim().match(/^([\d.]+)\s*(gb|mb|kb|b)?$/i);
  if (!match) return 0;
  const val = parseFloat(match[1]) || 0;
  const unit = (match[2] || 'mb').toLowerCase();
  if (unit === 'gb') return Math.round(val * 1024 * 1024 * 1024);
  if (unit === 'mb') return Math.round(val * 1024 * 1024);
  if (unit === 'kb') return Math.round(val * 1024);
  return Math.round(val);
}

/**
 * Upload a PDF or document file to the private 'library_docs' Supabase Storage bucket
 */
export async function uploadLibraryFileSupabase(file) {
  if (!isSupabaseConfigured || !file) {
    return { success: false, error: 'No file or Supabase not configured' };
  }
  const MAX_BYTES = 25 * 1024 * 1024; // 25 MB direct server upload limit
  if (file.size > MAX_BYTES) {
    return {
      success: false,
      error: 'File exceeds the 25 MB direct upload limit. For larger books, upload to Google Drive and paste the share link instead.',
    };
  }

  const execute = async () => {
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `catalog/${Date.now()}_${cleanName}`;
    const { error: uploadErr } = await supabase.storage
      .from('library_docs')
      .upload(storagePath, file, { upsert: true, contentType: file.type || 'application/pdf' });
    if (uploadErr) throw uploadErr;
    return {
      success: true,
      storagePath,
      fileSizeBytes: file.size,
      formattedSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
    };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.statusCode === '401' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to upload library file to Supabase Storage:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Save / Edit Library Resource in Supabase (with CHECK constraint safety & 401 retry)
 */
export async function saveLibraryItemSupabase(itemData) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    // PostgreSQL CHECK: type IN ('reference', 'textbook', 'workbook', 'primary_source')
    let normalizedType = (itemData.type || 'reference').toLowerCase();
    if (normalizedType === 'course-material' || normalizedType === 'study-material') {
      normalizedType = 'workbook';
    } else if (!['reference', 'textbook', 'workbook', 'primary_source'].includes(normalizedType)) {
      normalizedType = 'reference';
    }

    let normalizedStatus = (itemData.status || 'published').toLowerCase();
    if (!['published', 'draft', 'archived'].includes(normalizedStatus)) {
      normalizedStatus = 'published';
    }

    const explicitBytes = Number(itemData.file_size_bytes || itemData.fileSizeBytes) || 0;
    const parsedBytes = explicitBytes > 0 ? explicitBytes : parseFileSizeToBytes(itemData.fileSize);

    const payload = {
      title: itemData.title?.trim(),
      title_arabic: (itemData.title_arabic || itemData.titleArabic || itemData.description || '').trim() || null,
      author: itemData.author?.trim() || 'Faculty of Ilm Essentials',
      category: itemData.category?.trim() || 'General',
      type: normalizedType,
      language: itemData.language?.trim() || 'Arabic / English',
      pages: Number(itemData.pages) || 0,
      storage_path: (itemData.storage_path || itemData.storagePath || itemData.downloadUrl || itemData.externalUrl || '').trim(),
      file_size_bytes: parsedBytes,
      is_download_allowed: itemData.is_download_allowed !== undefined ? Boolean(itemData.is_download_allowed) : true,
      featured: Boolean(itemData.featured),
      status: normalizedStatus,
    };

    let result;
    const isEdit = Boolean(itemData.id && UUID_REGEX.test(itemData.id));
    const beforeLib = isEdit ? await captureRowSnapshot('library_items', itemData.id) : null;
    if (isEdit) {
      result = await supabase
        .from('library_items')
        .update(payload)
        .eq('id', itemData.id)
        .select()
        .single();
    } else {
      result = await supabase
        .from('library_items')
        .insert(payload)
        .select()
        .single();
    }

    if (result.error) throw result.error;
    await logAdminActivity({
      category: 'library',
      actionType: isEdit ? 'update' : 'create',
      entityType: 'library_item',
      entityId: result.data.id,
      summary: `${isEdit ? 'Updated' : 'Added'} e-Library resource "${result.data.title}"`,
      beforeSnapshot: beforeLib,
      afterSnapshot: result.data,
    });
    return { success: true, data: result.data };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to save library item to Supabase:', err);
    return { success: false, error: err.message };
  }
}

export async function toggleLibraryFeaturedSupabase(id, currentFeatured) {
  if (!isSupabaseConfigured || !id) return { success: false, error: 'Invalid ID' };

  const execute = async () => {
    const nextFeatured = !Boolean(currentFeatured);
    const { data, error } = await supabase
      .from('library_items')
      .update({ featured: nextFeatured })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;

    await logAdminActivity({
      category: 'library',
      actionType: 'update',
      entityType: 'library_item',
      entityId: id,
      summary: `${nextFeatured ? 'Featured' : 'Unfeatured'} e-Library resource "${data?.title || id}"`,
      afterSnapshot: data,
      isReversible: false,
    });
    return { success: true, data };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to toggle library featured status in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Delete Library Resource from Supabase (and clean up uploaded PDF from library_docs Storage)
 */
export async function deleteLibraryItemSupabase(id) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const beforeLib = await captureRowSnapshot('library_items', id);
    const { error } = await supabase
      .from('library_items')
      .delete()
      .eq('id', id);

    if (error) throw error;

    // Clean up uploaded PDF from Supabase Storage so deleted files don't bloat disk space
    const rawPath = (beforeLib?.storage_path || '').trim();
    if (rawPath && !rawPath.startsWith('http://') && !rawPath.startsWith('https://')) {
      await supabase.storage.from('library_docs').remove([rawPath]).catch((storageErr) => {
        console.warn('Non-blocking library storage cleanup note:', storageErr?.message || storageErr);
      });
    }

    if (beforeLib) {
      await logAdminActivity({
        category: 'library',
        actionType: 'delete',
        entityType: 'library_item',
        entityId: id,
        summary: `Deleted e-Library resource "${beforeLib.title}"`,
        beforeSnapshot: beforeLib,
      });
    }
    return { success: true };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to delete library item from Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Reactive Hook for Daily Wisdom & Quotes (public.daily_quotes)
 */
export function useSupabaseQuotes(includeInactive = false) {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchQuotes = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      let query = supabase
        .from('daily_quotes')
        .select('*')
        .order('pinned', { ascending: false })
        .order('created_at', { ascending: false });

      if (!includeInactive) {
        query = query.eq('active', true);
      }

      const { data, error: sbErr } = await query;
      if (sbErr) throw sbErr;
      setQuotes(data || []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.warn('Supabase quotes fetch note:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    fetchQuotes();
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel('public:daily_quotes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'daily_quotes' },
        () => {
          fetchQuotes();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchQuotes]);

  return { quotes, loading, hasLoaded, error, refetch: fetchQuotes };
}

/**
 * Mutation: Save / Edit Daily Quote in Supabase (enforces CHECK constraint & single-pin exclusivity)
 */
export async function saveQuoteSupabase(quoteData) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    // PostgreSQL CHECK: type IN ('hadith', 'quran', 'scholar', 'wisdom')
    let normalizedType = (quoteData.type || 'hadith').toLowerCase();
    if (normalizedType === 'scholarly') normalizedType = 'scholar';
    if (!['hadith', 'quran', 'scholar', 'wisdom'].includes(normalizedType)) {
      normalizedType = 'hadith';
    }

    const shouldPin = Boolean(quoteData.pinned);
    // Pinning automatically activates the quote; archiving automatically unpins it
    const finalActive = shouldPin ? true : quoteData.active !== undefined ? Boolean(quoteData.active) : true;
    const finalPinned = finalActive ? shouldPin : false;

    if (finalPinned) {
      await supabase.from('daily_quotes').update({ pinned: false }).eq('pinned', true);
    }

    const payload = {
      text: quoteData.text?.trim(),
      source: quoteData.source?.trim() || 'Hadith',
      type: normalizedType,
      pinned: finalPinned,
      active: finalActive,
    };

    let result;
    const isEdit = Boolean(quoteData.id && UUID_REGEX.test(quoteData.id));
    const beforeQuote = isEdit ? await captureRowSnapshot('daily_quotes', quoteData.id) : null;
    if (isEdit) {
      result = await supabase
        .from('daily_quotes')
        .update(payload)
        .eq('id', quoteData.id)
        .select()
        .single();
    } else {
      result = await supabase
        .from('daily_quotes')
        .insert(payload)
        .select()
        .single();
    }

    if (result.error) throw result.error;
    await logAdminActivity({
      category: 'quotes',
      actionType: isEdit ? 'update' : 'create',
      entityType: 'quote',
      entityId: result.data.id,
      summary: `${isEdit ? 'Updated' : 'Published'} daily quote (${result.data.source || 'Wisdom'})`,
      beforeSnapshot: beforeQuote,
      afterSnapshot: result.data,
    });
    return { success: true, data: result.data };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        console.error('Failed to save quote after session refresh:', retryErr);
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to save quote in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Pin or Unpin a Daily Quote (strictly unpins any previously pinned quote & activates when pinned)
 */
export async function pinQuoteSupabase(id, shouldPin) {
  if (!isSupabaseConfigured || !id) return { success: false, error: 'Invalid quote ID' };

  const execute = async () => {
    if (shouldPin) {
      await supabase.from('daily_quotes').update({ pinned: false }).neq('id', id);
    }
    const updateFields = shouldPin ? { pinned: true, active: true } : { pinned: false };
    const { data, error } = await supabase
      .from('daily_quotes')
      .update(updateFields)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;

    await logAdminActivity({
      category: 'quotes',
      actionType: 'update',
      entityType: 'quote',
      entityId: id,
      summary: `${shouldPin ? 'Pinned' : 'Unpinned'} daily quote (${data?.source || 'Wisdom'})`,
      afterSnapshot: data,
      isReversible: false,
    });
    return { success: true, data };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to toggle quote pin in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Toggle Daily Quote Active State (archiving automatically unpins)
 */
export async function toggleQuoteStatusSupabase(id, currentActive) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const nextActive = !currentActive;
    const updateFields = nextActive ? { active: true } : { active: false, pinned: false };
    const { data, error } = await supabase
      .from('daily_quotes')
      .update(updateFields)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    await logAdminActivity({
      category: 'quotes',
      actionType: 'update',
      entityType: 'quote',
      entityId: id,
      summary: `${nextActive ? 'Activated' : 'Archived'} daily quote (${data?.source || 'Wisdom'})`,
      afterSnapshot: data,
      isReversible: false,
    });
    return { success: true, data };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to toggle quote active in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Delete Daily Quote from Supabase
 */
export async function deleteQuoteSupabase(id) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const beforeQuote = await captureRowSnapshot('daily_quotes', id);
    const { error } = await supabase
      .from('daily_quotes')
      .delete()
      .eq('id', id);

    if (error) throw error;
    if (beforeQuote) {
      await logAdminActivity({
        category: 'quotes',
        actionType: 'delete',
        entityType: 'quote',
        entityId: id,
        summary: `Deleted daily quote (${beforeQuote.source || 'Wisdom'})`,
        beforeSnapshot: beforeQuote,
      });
    }
    return { success: true };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to delete quote from Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Reactive Hook for Admissions Applications (public.admissions_applications)
 */
export function useSupabaseAdmissions() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchApplications = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const { data, error: sbErr } = await supabase
        .from('admissions_applications')
        .select(`
          *,
          batch:batches(id, name, pathway_id)
        `)
        .order('created_at', { ascending: false });

      if (sbErr) throw sbErr;
      setApplications(data || []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.warn('Supabase admissions fetch note:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApplications();
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel('public:admissions_applications')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admissions_applications' },
        () => {
          fetchApplications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchApplications]);

  return { applications, loading, hasLoaded, error, refetch: fetchApplications };
}

/**
 * Mutation: Public candidate submits admissions application
 * Works seamlessly for unauthenticated anon users via public RLS INSERT policy
 */
export async function submitApplicationSupabase(appData) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const parsedAge = appData.age !== '' && appData.age !== null && appData.age !== undefined
      ? parseInt(appData.age, 10)
      : null;

    const payload = {
      applicant_name: (appData.name || appData.applicant_name || '').trim(),
      applicant_email: (appData.email || appData.applicant_email || '').trim().toLowerCase(),
      applicant_phone: (appData.phone || appData.applicant_phone || '').trim(),
      age: Number.isFinite(parsedAge) ? parsedAge : null,
      city: (appData.city || '').trim() || null,
      country: (appData.country || '').trim() || null,
      applied_pathway_id: appData.pathway_id || appData.applied_pathway_id || 'foundations',
      applied_cohort_id: appData.cohort_id || appData.applied_cohort_id || null,
      applied_course_id: appData.course_id || appData.applied_course_id || null,
      preferred_format: appData.format || appData.preferred_format || 'online',
      prior_islamic_education: appData.prior_islamic_education || appData.education || null,
      statement_of_intent: appData.statement_of_intent || appData.statement || null,
      status: 'SUBMITTED',
    };

    const { error } = await supabase
      .from('admissions_applications')
      .insert(payload);

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          error: 'An application with this email is already under review for this program.',
        };
      }
      throw error;
    }
    return { success: true };
  } catch (err) {
    console.error('Failed to submit application to Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Admin updates admissions application status / links converted student
 */
export async function updateApplicationStatusSupabase(applicationId, status, convertedStudentId = null, reviewerNotes = null) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const updatePayload = {
      status,
      ...(convertedStudentId ? { converted_student_id: convertedStudentId } : {}),
      ...(reviewerNotes ? { reviewer_notes: reviewerNotes } : {}),
    };

    const { data, error } = await supabase
      .from('admissions_applications')
      .update(updatePayload)
      .eq('id', applicationId)
      .select()
      .single();

    if (error) throw error;

    // Fire Admission Approved Email when status becomes 'APPROVED' (non-blocking)
    const recipientEmail = data?.applicant_email || data?.email;
    if (String(status || '').toUpperCase() === 'APPROVED' && recipientEmail) {
      sendLmsEmail({
        to: recipientEmail,
        templateKey: 'email_admission_approved',
        variables: {
          student_name: data.applicant_name || data.name || 'Student',
          program_name: data.applied_pathway_id === 'foundations' ? 'Ilm Foundations' : 'Ilm Intensives',
          portal_url: 'https://learn.ilmessentials.pk/login',
        },
      }).catch(() => {});
    }

    return { success: true, data };
  } catch (err) {
    console.error('Failed to update application status in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Create or update an Academic Pathway Intake / Batch
 * Supports both bundled program cohorts (e.g. Ilm Foundations) and standalone course intakes (e.g. Ilm Intensives)
 */
export async function savePathwayIntakeSupabase(intakeData) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const batchId = (intakeData.id || intakeData.code || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    if (!batchId) throw new Error('A unique Batch ID / Code is required');

    const payload = {
      id: batchId,
      pathway_id: intakeData.pathway_id || 'foundations',
      name: (intakeData.name || '').trim(),
      cohort_group: (intakeData.cohort_group || batchId).trim(),
      semester: intakeData.semester ? parseInt(intakeData.semester, 10) : 1,
      course_id: intakeData.course_id || null,
      start_date: intakeData.start_date || null,
      end_date: intakeData.end_date || null,
      tuition_fee: intakeData.tuition_fee !== undefined && intakeData.tuition_fee !== '' && intakeData.tuition_fee !== null ? parseInt(intakeData.tuition_fee, 10) : null,
      status: intakeData.status || 'active',
    };

    const { data, error } = await supabase
      .from('batches')
      .upsert(payload)
      .select()
      .single();

    if (error) throw error;

    // Handle course instructor overrides if provided
    if (intakeData.instructors && Array.isArray(intakeData.instructors) && intakeData.instructors.length > 0) {
      const instructorRows = intakeData.instructors
        .filter(item => item.course_id && item.instructor_id)
        .map(item => ({
          cohort_id: batchId,
          course_id: item.course_id,
          instructor_id: item.instructor_id,
        }));

      if (instructorRows.length > 0) {
        const { error: instErr } = await supabase
          .from('batch_course_instructors')
          .upsert(instructorRows, { onConflict: 'cohort_id,course_id' });
        if (instErr) console.warn('Warning: Failed to assign some batch instructors:', instErr);
      }
    } else if (intakeData.course_id && intakeData.instructor_id) {
      // Single course instructor assignment (e.g. for Intensives)
      const { error: singleInstErr } = await supabase
        .from('batch_course_instructors')
        .upsert({
          cohort_id: batchId,
          course_id: intakeData.course_id,
          instructor_id: intakeData.instructor_id,
        }, { onConflict: 'cohort_id,course_id' });
      if (singleInstErr) console.warn('Warning: Failed to assign intensive instructor:', singleInstErr);
    }

    return { success: true, data };
  } catch (err) {
    console.error('Failed to save pathway intake in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Advance a cohort to its next semester (e.g. Semester 1 -> Semester 2)
 * Creates the new semester intake row, links courses for that semester, auto-enrolls existing students,
 * updates students' active cohort_id, and optionally creates next semester invoices.
 */
export async function advanceBatchSemesterSupabase({
  fromBatchId,
  targetSemester,
  newBatchId,
  newBatchName,
  startDate,
  endDate,
  tuitionFee,
  status = 'active',
  autoEnrollStudents = true,
  issueInvoice = true,
  studentIds = null,
}) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const cleanNewBatchId = (newBatchId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    if (!cleanNewBatchId) throw new Error('New Batch ID is required.');

    const rpcParams = {
      p_from_batch_id: fromBatchId,
      p_new_batch_id: cleanNewBatchId,
      p_new_batch_name: (newBatchName || '').trim(),
      p_target_semester: parseInt(targetSemester, 10) || 2,
      p_start_date: startDate || null,
      p_end_date: endDate || null,
      p_tuition_fee: tuitionFee !== undefined && tuitionFee !== '' && tuitionFee !== null ? parseInt(tuitionFee, 10) : null,
      p_status: status || 'active',
      p_auto_enroll: autoEnrollStudents,
      p_issue_invoice: issueInvoice,
      p_student_ids: studentIds && Array.isArray(studentIds) && studentIds.length > 0 ? studentIds : null,
    };

    const { data, error } = await supabase.rpc('advance_batch_semester', rpcParams);
    if (error) throw error;

    await logAdminActivity({
      category: 'pathways',
      actionType: 'update',
      entityType: 'batch',
      entityId: cleanNewBatchId,
      summary: `Advanced cohort "${fromBatchId}" to Semester ${rpcParams.p_target_semester} ("${rpcParams.p_new_batch_name || cleanNewBatchId}") — ${data?.students_advanced_count || 0} student(s) enrolled`,
      afterSnapshot: data,
      isReversible: false,
    });

    return {
      success: true,
      batchId: cleanNewBatchId,
      enrolledCount: data?.students_advanced_count || 0,
      coursesCount: data?.target_courses_count || 0,
      invoicesIssued: data?.invoices_issued || 0,
      data,
    };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to advance batch semester in Supabase via RPC:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Delete an Academic Pathway Intake / Batch
 * Blocked if students are active in the batch to preserve academic records.
 */
export async function deletePathwayIntakeSupabase(batchId) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const { count: studentCount, error: countErr } = await supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .eq('cohort_id', batchId);

    if (countErr) throw countErr;
    if (studentCount > 0) {
      throw new Error(`Cannot delete batch '${batchId}' because it has ${studentCount} active student(s) linked to it. Please archive the batch instead.`);
    }

    const beforeBatch = await captureRowSnapshot('batches', batchId);
    const { error } = await supabase
      .from('batches')
      .delete()
      .eq('id', batchId);

    if (error) throw error;
    if (beforeBatch) {
      await logAdminActivity({
        category: 'pathways',
        actionType: 'delete',
        entityType: 'batch',
        entityId: batchId,
        summary: `Deleted intake batch "${beforeBatch.name}"`,
        beforeSnapshot: beforeBatch,
      });
    }
    return { success: true };
  } catch (err) {
    console.error('Failed to delete pathway intake in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Normalize an Academic Pathway record from Supabase
 * Ensures camelCase and snake_case properties are both populated.
 */
export function normalizePathway(p) {
  if (!p) return null;
  const isCohort = p.type === 'cohort' || p.programStructure === 'multi_semester';
  const semesters = Number(p.semesters) || (isCohort ? 2 : 1);
  return {
    ...p,
    id: p.id,
    slug: p.slug || p.id,
    name: p.name,
    subtitle: p.subtitle || '',
    description: p.description || '',
    type: isCohort ? 'cohort' : 'modular',
    programStructure: isCohort ? 'multi_semester' : 'single_course',
    duration: p.duration || (isCohort ? `${semesters * 4} Months (${semesters} Semesters)` : '4 Weeks'),
    semesters,
    semesterNames: Array.isArray(p.semesterNames) && p.semesterNames.length > 0
      ? p.semesterNames
      : Array.from({ length: semesters }, (_, i) => `Semester ${i + 1}`),
    tuitionModel: p.tuition_model || p.tuitionModel || (isCohort ? 'bundled' : 'per_course'),
    tuition_model: p.tuition_model || p.tuitionModel || (isCohort ? 'bundled' : 'per_course'),
    defaultTuitionFee: Number(p.default_tuition_fee ?? p.defaultTuitionFee) || 0,
    default_tuition_fee: Number(p.default_tuition_fee ?? p.defaultTuitionFee) || 0,
    academicYear: Number(p.academic_year ?? p.academicYear ?? 2026),
    academic_year: Number(p.academic_year ?? p.academicYear ?? 2026),
    color: p.color || 'emerald',
    icon: p.icon || 'GraduationCap',
    status: (p.status || 'active').toLowerCase(),
    acceptingAdmissions: p.accepting_admissions !== false,
    accepting_admissions: p.accepting_admissions !== false,
  };
}

/**
 * Normalize an Instructor record from Supabase
 * Ensures camelCase and snake_case properties are both populated.
 */
export function normalizeInstructor(inst) {
  if (!inst) return null;
  return {
    ...inst,
    id: inst.id,
    name: inst.name,
    title: inst.title || 'Instructor of Islamic Sciences',
    specialization: inst.specialization || '',
    bio: inst.bio || '',
    email: inst.email || '',
    phone: inst.phone || '',
    avatar: inst.avatar_url || inst.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    avatar_url: inst.avatar_url || inst.avatar || '',
    status: inst.status || 'Active',
    assignedCourses: inst.assignedCourses || [],
  };
}

/**
 * Hook to retrieve all academic pathways from Supabase
 */
export function useSupabasePathways() {
  const [pathways, setPathways] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchPathways = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error: fetchErr } = await supabase
        .from('pathways')
        .select('*')
        .order('name', { ascending: true });

      if (fetchErr) throw fetchErr;
      const normalized = (data || []).map(normalizePathway);
      setPathways(normalized);
      setHasLoaded(true);
      try {
        localStorage.setItem('ilm_academic_pathways', JSON.stringify(normalized));
      } catch (_) {}
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase pathways:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPathways();
  }, [fetchPathways]);

  return { pathways, isLoading, hasLoaded, error, refetch: fetchPathways };
}

/**
 * Hook to retrieve all instructors / faculty scholars from Supabase
 */
export function useSupabaseInstructors() {
  const [instructors, setInstructors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchInstructors = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error: fetchErr } = await supabase
        .from('instructors')
        .select('*')
        .is('deleted_at', null)
        .order('name', { ascending: true });

      if (fetchErr) throw fetchErr;
      const normalized = (data || []).map(normalizeInstructor);
      setInstructors(normalized);
      setHasLoaded(true);
      try {
        localStorage.setItem('ilm_admin_instructors', JSON.stringify(normalized));
      } catch (_) {}
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase instructors:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInstructors();
  }, [fetchInstructors]);

  return { instructors, isLoading, hasLoaded, error, refetch: fetchInstructors };
}

/**
 * Mutation: Create or Update an Academic Pathway in Supabase
 */
export async function savePathwaySupabase(pathwayData) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const rawName = (pathwayData.name || '').trim();
    if (!rawName) throw new Error('Pathway name is required.');

    const rawSlug = (pathwayData.slug || rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).trim();
    const targetYear = Number(pathwayData.academic_year ?? pathwayData.academicYear ?? 2026);
    const fallbackId = `pathway_${Date.now()}`;
    let cleanSlug = rawSlug || fallbackId;
    let cleanId = (pathwayData.id || cleanSlug || fallbackId).trim() || fallbackId;

    // Prevent cross-year slug/ID collision when creating a new pathway for a different academic year (e.g. 2027)
    if (!pathwayData.id) {
      const { data: slugConflict } = await supabase
        .from('pathways')
        .select('id, academic_year')
        .eq('slug', cleanSlug)
        .maybeSingle();
      if (slugConflict?.id && Number(slugConflict.academic_year) !== targetYear) {
        cleanSlug = `${cleanSlug}-${targetYear}`;
        cleanId = cleanSlug;
      }
    }

    const beforePathway = await captureRowSnapshot('pathways', cleanId);

    const isCohort = pathwayData.type === 'cohort' || pathwayData.programStructure === 'multi_semester';
    const semesters = isCohort ? (Number(pathwayData.semesters) || 1) : 1;
    const tuitionModel = pathwayData.tuition_model || pathwayData.tuitionModel || (isCohort ? 'bundled' : 'per_course');
    const normalizedStatus = String(pathwayData.status || 'active').toLowerCase() === 'archived' ? 'archived' : 'active';
    const acceptingAdmissions =
      pathwayData.acceptingAdmissions !== undefined
        ? Boolean(pathwayData.acceptingAdmissions)
        : pathwayData.accepting_admissions !== undefined
        ? Boolean(pathwayData.accepting_admissions)
        : true;

    const payload = {
      id: cleanId,
      slug: cleanSlug,
      name: rawName,
      subtitle: (pathwayData.subtitle || '').trim() || null,
      description: (pathwayData.description || '').trim() || null,
      type: isCohort ? 'cohort' : 'modular',
      duration: (pathwayData.duration || '').trim() || (isCohort ? `${semesters * 4} Months (${semesters} Semesters)` : '4 Weeks'),
      semesters,
      tuition_model: tuitionModel === 'bundled' ? 'bundled' : 'per_course',
      default_tuition_fee: Number(pathwayData.default_tuition_fee ?? pathwayData.defaultTuitionFee) || 0,
      academic_year: targetYear,
      color: pathwayData.color || 'emerald',
      icon: pathwayData.icon || 'GraduationCap',
      status: normalizedStatus,
      accepting_admissions: acceptingAdmissions,
    };

    let { data, error } = await supabase
      .from('pathways')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    // Backward-compatible fallback if migration 000013 hasn't been applied yet on DB
    if (error && /status|accepting_admissions/i.test(String(error.message || ''))) {
      const { status: _s, accepting_admissions: _a, ...legacyPayload } = payload;
      const retry = await supabase
        .from('pathways')
        .upsert(legacyPayload, { onConflict: 'id' })
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;

    // Auto-create an initial active batch for brand-new pathways so enrollments & /signup work immediately
    if (!beforePathway && data?.id) {
      const batchId = `${data.id.replace(/[^a-z0-9_-]/gi, '_').toLowerCase()}_${isCohort ? 'sem1' : 'modular'}`;
      const batchName = isCohort
        ? `${data.name} — ${targetYear} (Semester 1)`
        : `${data.name} — ${targetYear} Modular`;
      await supabase
        .from('batches')
        .upsert(
          {
            id: batchId,
            pathway_id: data.id,
            name: batchName,
            cohort_group: batchId,
            semester: 1,
            tuition_fee: payload.default_tuition_fee || 0,
            status: 'active',
          },
          { onConflict: 'id' }
        )
        .catch(() => {});
    }

    await logAdminActivity({
      category: 'pathways',
      actionType: beforePathway ? 'update' : 'create',
      entityType: 'pathway',
      entityId: data.id,
      summary: `${beforePathway ? 'Updated' : 'Created'} academic pathway "${data.name}"`,
      beforeSnapshot: beforePathway,
      afterSnapshot: data,
    });
    return { success: true, data: normalizePathway(data) };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to save academic pathway in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: 1-Click Clone an entire Academic Pathway (and all its courses, content-only) to a new Academic Year
 */
export async function clonePathwayToYearSupabase({ sourcePathway, targetYear, sourceCourses = [] }) {
  if (!isSupabaseConfigured || !sourcePathway) return { success: false, error: 'Source pathway is required.' };
  try {
    const yearNum = Number(targetYear);
    if (!Number.isFinite(yearNum) || yearNum < 2024 || yearNum > 2050) {
      throw new Error('Please provide a valid target academic year.');
    }

    const baseSlug = String(sourcePathway.slug || sourcePathway.id || 'pathway').replace(/-\d{4}$/, '');
    const newId = `${baseSlug}-${yearNum}`;

    const createRes = await savePathwaySupabase({
      id: newId,
      slug: newId,
      name: sourcePathway.name,
      subtitle: sourcePathway.subtitle || '',
      description: sourcePathway.description || '',
      type: sourcePathway.type,
      programStructure: sourcePathway.programStructure,
      duration: sourcePathway.duration,
      semesters: sourcePathway.semesters,
      tuitionModel: sourcePathway.tuitionModel || sourcePathway.tuition_model,
      defaultTuitionFee: sourcePathway.defaultTuitionFee || sourcePathway.default_tuition_fee || 0,
      academic_year: yearNum,
      color: sourcePathway.color || 'emerald',
      icon: sourcePathway.icon || 'GraduationCap',
      status: 'active',
      acceptingAdmissions: true,
    });
    if (!createRes.success) throw new Error(createRes.error || 'Could not create cloned pathway.');

    let clonedCoursesCount = 0;
    for (const crs of sourceCourses || []) {
      const dupRes = await duplicateCourseSupabase({
        sourceCourseId: crs.id,
        newTitle: crs.title,
        targetPathwayId: createRes.data.id,
        targetSemester: Number(crs.semester_number) || 1,
        targetStatus: 'draft',
      });
      if (dupRes?.success) clonedCoursesCount += 1;
    }

    return {
      success: true,
      pathway: createRes.data,
      clonedCoursesCount,
    };
  } catch (err) {
    console.error('Failed to clone academic pathway:', err);
    return { success: false, error: err.message || 'Failed to clone academic pathway.' };
  }
}

/**
 * Mutation: Delete an Academic Pathway from Supabase
 * Enforces foreign key safety by checking courses, batches, enrollments, invoices, and admissions first.
 */
export async function deletePathwaySupabase(pathwayId) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const cleanId = (pathwayId || '').trim();
    if (!cleanId) throw new Error('Pathway ID is required.');

    const { count: courseCount, error: crsErr } = await supabase
      .from('courses')
      .select('id', { count: 'exact', head: true })
      .eq('pathway_id', cleanId);
    if (crsErr) throw crsErr;
    if (courseCount > 0) {
      throw new Error(`Cannot delete pathway '${cleanId}' because it is linked to ${courseCount} active course(s). Please reassign or delete them first.`);
    }

    const { count: batchCount, error: bErr } = await supabase
      .from('batches')
      .select('id', { count: 'exact', head: true })
      .eq('pathway_id', cleanId);
    if (bErr) throw bErr;
    if (batchCount > 0) {
      throw new Error(`Cannot delete pathway '${cleanId}' because it has ${batchCount} intake batch(es) linked to it. Please archive or delete those batches first.`);
    }

    const { count: enrollCount } = await supabase
      .from('enrollments')
      .select('id', { count: 'exact', head: true })
      .eq('pathway_id', cleanId);
    if (enrollCount > 0) {
      throw new Error(`Cannot delete pathway '${cleanId}' because ${enrollCount} student enrollment(s) still reference it. Archive the pathway instead.`);
    }

    const { count: invCount } = await supabase
      .from('invoices')
      .select('id', { count: 'exact', head: true })
      .eq('pathway_id', cleanId);
    if (invCount > 0) {
      throw new Error(`Cannot delete pathway '${cleanId}' because ${invCount} invoice(s) still reference it. Archive the pathway instead.`);
    }

    const { count: appCount } = await supabase
      .from('admissions_applications')
      .select('id', { count: 'exact', head: true })
      .eq('applied_pathway_id', cleanId);
    if (appCount > 0) {
      throw new Error(`Cannot delete pathway '${cleanId}' because ${appCount} admission application(s) reference it. Archive the pathway instead.`);
    }

    const beforePathway = await capturePathwaySnapshot(cleanId);
    const { error } = await supabase
      .from('pathways')
      .delete()
      .eq('id', cleanId);

    if (error) throw error;
    if (beforePathway) {
      await logAdminActivity({
        category: 'pathways',
        actionType: 'delete',
        entityType: 'pathway',
        entityId: cleanId,
        summary: `Deleted academic pathway "${beforePathway.pathway?.name || cleanId}"`,
        beforeSnapshot: beforePathway,
      });
    }
    return { success: true };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to delete pathway in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Create or Update a Faculty Scholar / Instructor in Supabase
 */
export async function saveInstructorSupabase(instructorData) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const rawName = (instructorData.name || '').trim();
    if (!rawName) throw new Error('Instructor name is required.');

    const cleanId = (instructorData.id || `inst_${Date.now()}`).trim();
    const rawAvatar = (instructorData.avatar_url || instructorData.avatar || '').trim();
    // Do not store heavy base64 strings in PostgreSQL
    const cleanAvatar = rawAvatar.startsWith('data:') ? '' : rawAvatar;

    const payload = {
      id: cleanId,
      name: rawName,
      title: (instructorData.title || '').trim() || 'Instructor of Islamic Sciences',
      specialization: (instructorData.specialization || '').trim() || null,
      bio: (instructorData.bio || '').trim() || null,
      email: (instructorData.email || '').trim() || null,
      phone: (instructorData.phone || '').trim() || null,
      avatar_url: cleanAvatar || null,
      status: instructorData.status === 'On Leave' ? 'On Leave' : 'Active',
    };

    const beforeInst = await captureRowSnapshot('instructors', cleanId);
    const { data, error } = await supabase
      .from('instructors')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    if (error) throw error;
    await logAdminActivity({
      category: 'faculty',
      actionType: beforeInst ? 'update' : 'create',
      entityType: 'instructor',
      entityId: data.id,
      summary: `${beforeInst ? 'Updated' : 'Added'} faculty scholar "${data.name}"`,
      beforeSnapshot: beforeInst,
      afterSnapshot: data,
    });
    return { success: true, data: normalizeInstructor(data) };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        console.error('Failed to save faculty scholar after session refresh:', retryErr);
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to save faculty scholar in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Delete a Faculty Scholar / Instructor from Supabase
 * Enforces relational integrity by checking courses, batches, and schedule slots,
 * and revokes any linked Faculty Portal auth login before deleting the row.
 */
export async function deleteInstructorSupabase(instructorId) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };

  const execute = async () => {
    const cleanId = (instructorId || '').trim();
    if (!cleanId) throw new Error('Instructor ID is required.');

    // Check active (non-trashed) course dependency
    const { count: courseCount, error: crsErr } = await supabase
      .from('courses')
      .select('id', { count: 'exact', head: true })
      .eq('instructor_id', cleanId)
      .is('deleted_at', null);
    if (crsErr) throw crsErr;
    if (courseCount > 0) {
      throw new Error(`Cannot move scholar to Trash because they are assigned as primary instructor to ${courseCount} active course(s).`);
    }

    const beforeInst = await captureRowSnapshot('instructors', cleanId);

    const { error } = await supabase
      .from('instructors')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', cleanId);

    if (error) throw error;
    if (beforeInst) {
      await logAdminActivity({
        category: 'faculty',
        actionType: 'delete',
        entityType: 'instructor',
        entityId: cleanId,
        summary: `Moved faculty scholar "${beforeInst.name}" to Trash`,
        beforeSnapshot: beforeInst,
        isReversible: false,
      });
    }
    return { success: true };
  };

  try {
    return await execute();
  } catch (err) {
    const isAuthErr =
      err?.status === 401 ||
      err?.code === 'PGRST301' ||
      /jwt|expired|unauthorized/i.test(String(err?.message || ''));
    if (isAuthErr) {
      try {
        await supabase.auth.refreshSession();
        return await execute();
      } catch (retryErr) {
        console.error('Failed to delete instructor after session refresh:', retryErr);
        return { success: false, error: retryErr.message || 'Session expired. Please sign in again.' };
      }
    }
    console.error('Failed to delete instructor in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Create or Update a Course in Supabase
 * Upserts public.courses, and upserts its modules and lessons, preserving existing lesson UUIDs
 * and stripping any Base64 strings from reading_notes. Also prunes deleted modules & lessons.
 */
export async function saveCourseSupabase(courseData, modulesData = null) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const rawTitle = (courseData.title || '').trim();
    if (!rawTitle) throw new Error('Course title is required.');

    const cleanId = (courseData.id || `crs_${Date.now()}`).trim();
    let cleanSlug = (courseData.slug || rawTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).trim() || cleanId;

    // Prevent unique(slug) collision if a different course already uses this slug
    const { data: slugOwner } = await supabase
      .from('courses')
      .select('id')
      .eq('slug', cleanSlug)
      .maybeSingle();
    if (slugOwner?.id && slugOwner.id !== cleanId) {
      cleanSlug = `${cleanSlug}-${cleanId.slice(-5).toLowerCase()}`;
    }

    // Pathway mapping
    const pathwayId = (courseData.pathway_id || courseData.category || 'foundations').trim();

    // Instructor mapping: resolve by explicit ID, nested object ID, or matching instructor name in DB
    let instructorId = courseData.instructor_id || courseData.instructorId;
    if (!instructorId && typeof courseData.instructor === 'object' && courseData.instructor?.id) {
      instructorId = courseData.instructor.id;
    }
    if (!instructorId) {
      const targetInstName = (
        typeof courseData.instructor === 'object'
          ? courseData.instructor?.name
          : courseData.instructor
      )?.trim();
      if (targetInstName) {
        const { data: dbInsts } = await supabase.from('instructors').select('id, name');
        const matchedInst = (dbInsts || []).find(
          (i) => i.name?.toLowerCase() === targetInstName.toLowerCase()
        );
        if (matchedInst?.id) {
          instructorId = matchedInst.id;
        } else {
          // Create new instructor record on the fly if admin entered a custom instructor in CreateCourse
          const newInstId = `inst_${Date.now()}`;
          const { data: createdInst } = await supabase
            .from('instructors')
            .insert({
              id: newInstId,
              name: targetInstName,
              title: (typeof courseData.instructor === 'object' && courseData.instructor?.title) || 'Instructor of Islamic Sciences',
              bio: (typeof courseData.instructor === 'object' && courseData.instructor?.bio) || null,
              status: 'Active',
            })
            .select('id')
            .maybeSingle();
          if (createdInst?.id) instructorId = createdInst.id;
        }
      }
    }
    if (!instructorId) {
      instructorId = 'inst_001';
    }

    // Format normalization: 'hybrid' | 'online' | 'onsite'
    let format = 'online';
    const rawFormat = (courseData.classCategory || courseData.format || '').toLowerCase();
    if (rawFormat.includes('hybrid')) {
      format = 'hybrid';
    } else if (rawFormat.includes('onsite') || rawFormat.includes('on-site')) {
      format = 'onsite';
    }

    // Status normalization: 'active' | 'upcoming' | 'draft'
    let status = 'active';
    const rawStatus = (courseData.status || '').toLowerCase();
    if (['active', 'upcoming', 'draft'].includes(rawStatus)) {
      status = rawStatus;
    }

    // Tuition fee numeric extraction
    let tuitionFee = 0;
    if (courseData.tuition_fee !== undefined && courseData.tuition_fee !== null) {
      tuitionFee = Number(courseData.tuition_fee) || 0;
    } else if (typeof courseData.fee === 'string') {
      if (courseData.fee === 'Ilm Foundations' || courseData.fee.startsWith('Included')) {
        tuitionFee = 0;
      } else {
        const match = courseData.fee.replace(/,/g, '').match(/\d+/);
        tuitionFee = match ? parseInt(match[0], 10) : 0;
      }
    } else if (typeof courseData.fee === 'number') {
      tuitionFee = courseData.fee;
    }

    // Semester numeric extraction ("Semester 2" -> 2)
    let semNum = 1;
    if (typeof courseData.semester === 'number') {
      semNum = courseData.semester || 1;
    } else if (courseData.semester) {
      const sMatch = String(courseData.semester).match(/\d+/);
      if (sMatch) semNum = parseInt(sMatch[0], 10) || 1;
    }

    const enableLiveMeet = courseData.enableLiveMeet !== false && courseData.enable_live_meet !== false;
    const meetVisibility =
      courseData.meetVisibility === 'all_students' || courseData.meet_visibility === 'all_students'
        ? 'all_students'
        : 'online_only';

    const coursePayload = {
      id: cleanId,
      pathway_id: pathwayId,
      instructor_id: instructorId,
      title: rawTitle,
      slug: cleanSlug,
      subtitle: (courseData.subtitle || '').trim() || null,
      description: (courseData.description || '').trim() || null,
      format,
      level: courseData.level || 'Beginner',
      tuition_fee: tuitionFee,
      status,
      semester: semNum,
      start_date: courseData.startDate || courseData.start_date || null,
      end_date: courseData.endDate || courseData.end_date || null,
      duration: (courseData.duration || '').trim() || null,
      schedule_notes: (courseData.schedule || courseData.scheduleNotes || courseData.schedule_notes || '').trim() || null,
      enable_live_meet: enableLiveMeet,
      meet_visibility: meetVisibility,
      meeting_link: enableLiveMeet ? (courseData.meetingLink || courseData.meeting_link || '').trim() || null : null,
      meeting_platform: enableLiveMeet ? (courseData.meetingPlatform || courseData.meeting_platform || '').trim() || null : null,
      meeting_passcode: enableLiveMeet ? (courseData.meetingPasscode || courseData.meeting_passcode || '').trim() || null : null,
      meeting_instructions: enableLiveMeet ? (courseData.meetingInstructions || courseData.meeting_instructions || '').trim() || null : null,
      campus_location: (courseData.campusLocation || courseData.campus_location || '').trim() || null,
      campus_room: (courseData.campusRoom || courseData.campus_room || '').trim() || null,
      capacity: Number(courseData.capacity) || null,
      color: (courseData.color || '').trim() || null,
      track_attendance: courseData.trackAttendance !== false && courseData.track_attendance !== false,
      allow_manual_completion: Boolean(courseData.allowManualCompletion ?? courseData.allow_manual_completion),
      learning_objectives: Array.isArray(courseData.learningObjectives)
        ? courseData.learningObjectives.map((o) => String(o || '').trim()).filter(Boolean)
        : Array.isArray(courseData.learning_objectives)
        ? courseData.learning_objectives.map((o) => String(o || '').trim()).filter(Boolean)
        : [],
    };

    // 1. Upsert course record
    const { data: courseRow, error: courseErr } = await supabase
      .from('courses')
      .upsert(coursePayload, { onConflict: 'id' })
      .select()
      .single();

    if (courseErr) throw courseErr;

    // 2. Process modules, lessons & quizzes if provided
    const modules = modulesData !== null ? modulesData : courseData.modules;
    if (Array.isArray(modules) && modules.length === 0) {
      await supabase.from('modules').delete().eq('course_id', cleanId);
    } else if (Array.isArray(modules) && modules.length > 0) {
      const persistedModuleIds = [];

      for (let modIdx = 0; modIdx < modules.length; modIdx++) {
        const mod = modules[modIdx];
        const rawModTitle = (mod.title || `Module ${modIdx + 1}`).trim();
        const isExistingModUuid = mod.id && UUID_REGEX.test(mod.id);
        const moduleId = isExistingModUuid ? mod.id : generateUuid();

        const modPayload = {
          id: moduleId,
          course_id: cleanId,
          title: rawModTitle,
          display_order: modIdx + 1,
        };

        const { data: savedMod, error: modErr } = await supabase
          .from('modules')
          .upsert(modPayload, { onConflict: 'id' })
          .select()
          .single();

        if (modErr) {
          console.warn(`Warning: Failed to upsert module ${moduleId}:`, modErr);
          continue;
        }

        persistedModuleIds.push(savedMod.id);

        // Process lessons inside this module
        const lessons = mod.lessons || [];
        if (Array.isArray(lessons)) {
          const persistedLessonIds = [];

          for (let lesIdx = 0; lesIdx < lessons.length; lesIdx++) {
            const les = lessons[lesIdx];
            const rawLesTitle = (les.title || `Lesson ${lesIdx + 1}`).trim();
            const isExistingLesUuid = les.id && UUID_REGEX.test(les.id);
            const lessonId = isExistingLesUuid ? les.id : generateUuid();

            const rawNotes = les.reading_notes || les.readingNotes || les.lectureNotes || les.content || '';
            const cleanNotes = sanitizeNoBase64(rawNotes, '');

            const parsedBunny = extractBunnyFromUrl(les.videoUrl);
            const bunnyLibId = les.bunny_library_id || les.bunnyLibraryId || parsedBunny.libraryId || null;
            const bunnyGuid = les.bunny_video_guid || les.bunnyVideoGuid || parsedBunny.videoGuid || null;

            const lesPayload = {
              id: lessonId,
              module_id: savedMod.id,
              title: rawLesTitle,
              display_order: lesIdx + 1,
              duration_minutes: parseInt(String(les.duration_minutes || les.duration || '0').replace(/\D/g, ''), 10) || 0,
              bunny_library_id: bunnyLibId,
              bunny_video_guid: bunnyGuid,
              reading_notes: cleanNotes || null,
              is_optional: Boolean(les.isOptional ?? les.is_optional),
            };

            const { data: savedLes, error: lesErr } = await supabase
              .from('lessons')
              .upsert(lesPayload, { onConflict: 'id' })
              .select()
              .single();

            if (lesErr) {
              console.warn(`Warning: Failed to upsert lesson ${lessonId}:`, lesErr);
              continue;
            }

            persistedLessonIds.push(savedLes.id);

            // Sync lesson-linked assignment in public.assignments
            if (les.type === 'assignment') {
              const rawDue = les.assignmentDueDate || les.dueDate || les.due_date || '';
              const formattedDue = rawDue
                ? rawDue.includes('T')
                  ? rawDue
                  : new Date(`${rawDue}T23:59:00`).toISOString()
                : null;
              await supabase
                .from('assignments')
                .upsert(
                  {
                    course_id: cleanId,
                    lesson_id: savedLes.id,
                    title: rawLesTitle,
                    instructions: les.assignmentInstructions || les.instructions || cleanNotes || '',
                    due_date: formattedDue,
                    max_points: Number(les.assignmentMaxPoints ?? les.maxPoints ?? les.max_points) || 100,
                    status: 'published',
                    updated_at: new Date().toISOString(),
                  },
                  { onConflict: 'lesson_id' }
                );
            } else {
              await supabase.from('assignments').delete().eq('lesson_id', savedLes.id);
            }

            // Sync lesson quiz questions ONLY when lesson type is an assessment/quiz
            const isQuizLesson = les.type === 'assessment' || les.type === 'quiz';
            if (isQuizLesson && Array.isArray(les.quizQuestions) && les.quizQuestions.length > 0) {
              const passingPct = parseInt(String(les.passingScore || '70').replace(/\D/g, ''), 10) || 70;
              const { data: existingQuiz } = await supabase
                .from('lesson_quizzes')
                .select('id')
                .eq('lesson_id', savedLes.id)
                .maybeSingle();

              let quizId = existingQuiz?.id;
              if (quizId) {
                await supabase.from('lesson_quizzes').update({ passing_score_percentage: passingPct }).eq('id', quizId);
              } else {
                const { data: createdQuiz } = await supabase
                  .from('lesson_quizzes')
                  .insert({ lesson_id: savedLes.id, passing_score_percentage: passingPct })
                  .select('id')
                  .maybeSingle();
                quizId = createdQuiz?.id;
              }

              if (quizId) {
                await supabase.from('quiz_questions').delete().eq('quiz_id', quizId);
                const qRows = les.quizQuestions
                  .filter((q) => q && (q.question || q.question_text))
                  .map((q, qIdx) => ({
                    quiz_id: quizId,
                    question_text: (q.question || q.question_text || '').trim(),
                    options: Array.isArray(q.options) ? q.options : [],
                    correct_option_index: Number(q.correctIndex ?? q.correct_option_index ?? 0),
                    explanation: q.explanation || null,
                    display_order: qIdx + 1,
                  }));
                if (qRows.length > 0) {
                  await supabase.from('quiz_questions').insert(qRows);
                }
              }
            } else {
              // Remove any stale/orphaned quiz if lesson is a video/reading/assignment
              await supabase.from('lesson_quizzes').delete().eq('lesson_id', savedLes.id);
            }
          }

          // Clean up deleted/orphaned lessons within this module
          if (persistedLessonIds.length > 0) {
            await supabase
              .from('lessons')
              .delete()
              .eq('module_id', savedMod.id)
              .not('id', 'in', `(${persistedLessonIds.join(',')})`);
          } else {
            await supabase.from('lessons').delete().eq('module_id', savedMod.id);
          }
        }
      }

      // Clean up deleted/orphaned modules for this course
      if (persistedModuleIds.length > 0) {
        await supabase
          .from('modules')
          .delete()
          .eq('course_id', cleanId)
          .not('id', 'in', `(${persistedModuleIds.join(',')})`);
      }
    }

    // 3. Auto-sync weekly schedule_slots from course days & timings so Admin Schedule & Student Academic Schedule update automatically
    if (Array.isArray(courseData.selectedDays)) {
      try {
        const DAY_FULL_MAP = {
          mon: 'Monday',
          monday: 'Monday',
          tue: 'Tuesday',
          tues: 'Tuesday',
          tuesday: 'Tuesday',
          wed: 'Wednesday',
          wednesday: 'Wednesday',
          thu: 'Thursday',
          thur: 'Thursday',
          thurs: 'Thursday',
          thursday: 'Thursday',
          fri: 'Friday',
          friday: 'Friday',
          sat: 'Saturday',
          saturday: 'Saturday',
          sun: 'Sunday',
          sunday: 'Sunday',
        };
        const toSqlTime = (raw) => {
          const s = String(raw || '').trim();
          if (!s) return null;
          // 24h format e.g. "18:00" or "18:00:00"
          const m24 = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
          if (m24) {
            return `${String(Number(m24[1])).padStart(2, '0')}:${m24[2]}:${m24[3] || '00'}`;
          }
          // 12h format e.g. "06:00 PM", "6:30pm", "7 PM", "7.30 PM"
          const m12 = s.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(AM|PM)$/i);
          if (m12) {
            let h = Number(m12[1]);
            const mins = m12[2] || '00';
            const ampm = m12[3].toUpperCase();
            if (ampm === 'PM' && h < 12) h += 12;
            if (ampm === 'AM' && h === 12) h = 0;
            return `${String(h).padStart(2, '0')}:${mins}:00`;
          }
          return null;
        };

        const sqlStart = toSqlTime(courseData.startTime);
        const sqlEnd = toSqlTime(courseData.endTime);
        const normalizedDays = Array.from(
          new Set(
            courseData.selectedDays
              .map((d) => DAY_FULL_MAP[String(d || '').trim().toLowerCase()])
              .filter(Boolean)
          )
        );

        if (normalizedDays.length > 0 && sqlStart && sqlEnd) {
          let slotCohortId = courseData.cohort_id || courseData.cohortId || null;
          if (!slotCohortId) {
            const { data: activeBatch } = await supabase
              .from('batches')
              .select('id')
              .eq('pathway_id', pathwayId)
              .eq('status', 'active')
              .limit(1)
              .maybeSingle();
            slotCohortId = activeBatch?.id || null;
          }

          const slotModality =
            format === 'onsite' ? 'onsite_campus' : format === 'hybrid' ? 'hybrid' : 'online_meet';

          // Replace existing slots for this course cleanly
          await supabase.from('schedule_slots').delete().eq('course_id', cleanId);

          const slotRows = normalizedDays.map((dayName) => ({
            course_id: cleanId,
            instructor_id: instructorId,
            cohort_id: slotCohortId,
            day_of_week: dayName,
            start_time: sqlStart,
            end_time: sqlEnd,
            modality: slotModality,
            campus_room: (courseData.campusRoom || courseData.campusLocation || '').trim() || null,
            meet_link: enableLiveMeet ? (courseData.meetingLink || '').trim() || null : null,
            status: 'active',
          }));

          const { error: slotErr } = await supabase.from('schedule_slots').insert(slotRows);
          if (slotErr) {
            console.warn('Auto-sync schedule_slots notice:', slotErr.message);
          }
        } else if (normalizedDays.length === 0) {
          // Course switched to flexible/self-paced or days cleared -> remove stale weekly slots
          await supabase.from('schedule_slots').delete().eq('course_id', cleanId);
        }
      } catch (schedErr) {
        console.warn('Auto-sync schedule_slots error:', schedErr?.message || schedErr);
      }
    }

    // 3b. Sync course-wide downloadable handouts (lesson_id IS NULL) in public.lesson_resources
    if (Array.isArray(courseData.resources)) {
      try {
        const persistedResIds = [];
        for (const r of courseData.resources) {
          const path = (r?.storagePath || r?.storage_path || '').trim();
          const url = (r?.downloadUrl || '').trim();
          // Skip unsaved placeholder/blob URLs
          const finalPath = path || (url && !url.startsWith('blob:') && url !== '#' ? url : '');
          if (!finalPath) continue;

          const cleanSection = String(r.sectionName || r.section_name || 'General Resources').trim() || 'General Resources';

          if (r.id && UUID_REGEX.test(String(r.id))) {
            let { data: updRes, error: updErr } = await supabase
              .from('lesson_resources')
              .update({
                title: String(r.title || 'Course Handout').trim(),
                section_name: cleanSection,
                file_type: r.type || r.fileType || 'pdf',
                storage_path: finalPath,
              })
              .eq('id', r.id)
              .select('id')
              .maybeSingle();
            if (updErr && /section_name/i.test(updErr.message || '')) {
              const retry = await supabase
                .from('lesson_resources')
                .update({
                  title: String(r.title || 'Course Handout').trim(),
                  file_type: r.type || r.fileType || 'pdf',
                  storage_path: finalPath,
                })
                .eq('id', r.id)
                .select('id')
                .maybeSingle();
              updRes = retry.data;
            }
            if (updRes?.id) persistedResIds.push(updRes.id);
          } else {
            let { data: insRes, error: insErr } = await supabase
              .from('lesson_resources')
              .insert({
                course_id: cleanId,
                lesson_id: null,
                title: String(r.title || 'Course Handout').trim(),
                section_name: cleanSection,
                file_type: r.type || r.fileType || 'pdf',
                storage_path: finalPath,
                file_size_bytes: Number(r.fileSizeBytes) || 0,
              })
              .select('id')
              .maybeSingle();
            if (insErr && /section_name/i.test(insErr.message || '')) {
              const retry = await supabase
                .from('lesson_resources')
                .insert({
                  course_id: cleanId,
                  lesson_id: null,
                  title: String(r.title || 'Course Handout').trim(),
                  file_type: r.type || r.fileType || 'pdf',
                  storage_path: finalPath,
                  file_size_bytes: Number(r.fileSizeBytes) || 0,
                })
                .select('id')
                .maybeSingle();
              insRes = retry.data;
            }
            if (insRes?.id) persistedResIds.push(insRes.id);
          }
        }

        // Remove course-wide handouts deleted by the admin in Edit mode
        let delQuery = supabase
          .from('lesson_resources')
          .delete()
          .eq('course_id', cleanId)
          .is('lesson_id', null);
        if (persistedResIds.length > 0) {
          delQuery = delQuery.not('id', 'in', `(${persistedResIds.join(',')})`);
        }
        await delQuery;
      } catch (resSyncErr) {
        console.warn('Course handouts sync notice:', resSyncErr?.message || resSyncErr);
      }
    }

    // 4. Sync student enrollments if enrolledStudentIds were supplied
    if (Array.isArray(courseData.enrolledStudentIds)) {
      await syncCourseEnrollmentsSupabase(cleanId, pathwayId, null, courseData.enrolledStudentIds);
    }

    // Auto-enroll existing cohort semester students when a course is saved under a cohort pathway (e.g. Ilm Foundations)
    try {
      const { data: pRow } = await supabase
        .from('pathways')
        .select('id, type')
        .eq('id', pathwayId)
        .maybeSingle();
      if (pRow?.type === 'cohort' || pathwayId === 'foundations') {
        const targetSem = Number(courseRow?.semester) || 1;
        // Find sibling courses in this same cohort pathway & semester
        const { data: siblingCourses } = await supabase
          .from('courses')
          .select('id')
          .eq('pathway_id', pathwayId)
          .eq('semester', targetSem);
        const siblingIds = (siblingCourses || []).map((c) => c.id).filter(Boolean);
        if (siblingIds.length > 0) {
          const { data: existingEnrolls } = await supabase
            .from('enrollments')
            .select('student_id, cohort_id, delivery_mode')
            .eq('pathway_id', pathwayId)
            .in('course_id', siblingIds)
            .eq('status', 'active');

          const uniqueByStudent = new Map();
          (existingEnrolls || []).forEach((e) => {
            if (!uniqueByStudent.has(e.student_id)) {
              uniqueByStudent.set(e.student_id, {
                student_id: e.student_id,
                course_id: cleanId,
                pathway_id: pathwayId,
                cohort_id: e.cohort_id,
                delivery_mode: e.delivery_mode || 'online',
                status: 'active',
              });
            }
          });
          const autoRows = Array.from(uniqueByStudent.values());
          if (autoRows.length > 0) {
            await supabase
              .from('enrollments')
              .upsert(autoRows, { onConflict: 'student_id,course_id,cohort_id' });
          }
        }
      }
    } catch (autoEnrErr) {
      console.warn('Cohort auto-enroll notice:', autoEnrErr?.message);
    }

    if (courseRow?.id) {
      await logAdminActivity({
        category: 'courses',
        actionType: courseData?.id ? 'update' : 'create',
        entityType: 'course',
        entityId: courseRow.id,
        summary: `${courseData?.id ? 'Updated' : 'Created'} course "${courseRow.title}"`,
        afterSnapshot: courseRow,
        isReversible: !courseData?.id,
      });
    }

    return { success: true, data: courseRow };
  } catch (err) {
    console.error('Failed to save course in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Delete a Course from Supabase
 * Enforces relational integrity by checking invoices and intake batches first.
 */
export async function deleteCourseSupabase(courseId) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const cleanId = (courseId || '').trim();
    if (!cleanId) throw new Error('Course ID is required.');

    // 1. Check if invoices are linked
    const { count: invoiceCount, error: invErr } = await supabase
      .from('invoices')
      .select('id', { count: 'exact', head: true })
      .eq('course_id', cleanId);

    if (invErr) throw invErr;
    if (invoiceCount > 0) {
      throw new Error(`Cannot delete course '${cleanId}' because it has ${invoiceCount} linked invoice billing record(s).`);
    }

    // 2. Check if intake batches are linked
    const { count: batchCount, error: bErr } = await supabase
      .from('batches')
      .select('id', { count: 'exact', head: true })
      .eq('course_id', cleanId);

    if (bErr) throw bErr;
    if (batchCount > 0) {
      throw new Error(`Cannot delete course '${cleanId}' because it is linked to ${batchCount} intake batch(es).`);
    }

    // 3. Soft-delete course into Trash (preserves modules, lessons, quizzes, grades & enrollments for 1-click restore)
    const beforeCourse = await captureRowSnapshot('courses', cleanId);

    const { error } = await supabase
      .from('courses')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', cleanId);

    if (error) throw error;
    if (beforeCourse) {
      await logAdminActivity({
        category: 'courses',
        actionType: 'delete',
        entityType: 'course',
        entityId: cleanId,
        summary: `Moved course "${beforeCourse.title || cleanId}" to Trash`,
        beforeSnapshot: beforeCourse,
        isReversible: false,
      });
    }
    return { success: true };
  } catch (err) {
    console.error('Failed to delete course in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Update Course Status in Supabase ('active', 'upcoming', 'draft')
 */
export async function updateCourseStatusSupabase(courseId, newStatus) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const cleanId = (courseId || '').trim();
    const cleanStatus = (newStatus || 'active').toLowerCase();
    const validStatus = ['active', 'upcoming', 'draft'].includes(cleanStatus) ? cleanStatus : 'active';

    const beforeCourse = await captureRowSnapshot('courses', cleanId);
    const { data, error } = await supabase
      .from('courses')
      .update({ status: validStatus })
      .eq('id', cleanId)
      .select()
      .single();

    if (error) throw error;
    await logAdminActivity({
      category: 'courses',
      actionType: 'update',
      entityType: 'course',
      entityId: cleanId,
      summary: `Changed status of "${data?.title || cleanId}" from ${beforeCourse?.status || 'unknown'} to ${validStatus}`,
      beforeSnapshot: beforeCourse,
      afterSnapshot: data,
    });
    return { success: true, data };
  } catch (err) {
    console.error('Failed to update course status in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Delete a Student Account from Supabase Auth & PostgreSQL
 */
export async function deleteStudentSupabase(studentId, studentEmail = '') {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    if (!UUID_REGEX.test(String(studentId || ''))) {
      return { success: false, error: 'Valid student UUID required' };
    }
    const beforeStd = await captureRowSnapshot('students', studentId);
    const { error } = await supabase
      .from('students')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', studentId);
    if (error) throw error;
    if (beforeStd) {
      await logAdminActivity({
        category: 'students',
        actionType: 'delete',
        entityType: 'student',
        entityId: studentId,
        summary: `Moved student "${beforeStd.name || studentEmail}" (${beforeStd.email || studentEmail}) to Trash`,
        beforeSnapshot: beforeStd,
        isReversible: false,
      });
    }
    return { success: true };
  } catch (err) {
    console.error('Failed to move student to Trash:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Toggle Individual Student Video Restriction in PostgreSQL
 */
export async function setStudentVideoRestrictionSupabase(studentId, isRestricted) {
  if (!isSupabaseConfigured || !studentId) return { success: false, error: 'Invalid student ID' };
  try {
    if (!UUID_REGEX.test(String(studentId))) {
      return { success: false, error: 'Non-UUID student ID' };
    }
    const beforeStd = await captureRowSnapshot('students', studentId);
    const { data, error } = await supabase
      .from('students')
      .update({ is_video_restricted: Boolean(isRestricted) })
      .eq('id', studentId)
      .select()
      .single();
    if (error) throw error;
    await logAdminActivity({
      category: 'students',
      actionType: 'video_restriction',
      entityType: 'student',
      entityId: studentId,
      summary: `${isRestricted ? 'Restricted' : 'Restored'} video access for "${data?.name || studentId}"`,
      beforeSnapshot: beforeStd,
      afterSnapshot: data,
    });
    return { success: true, data };
  } catch (err) {
    console.error('Failed to update student video restriction in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Bulk Update Student Video Restriction in PostgreSQL
 */
export async function bulkSetStudentVideoRestrictionSupabase(studentIds = [], isRestricted = true) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const validUuids = (studentIds || []).filter((id) => UUID_REGEX.test(String(id)));
    if (validUuids.length === 0) return { success: true, count: 0 };
    const { data: beforeRows } = await supabase
      .from('students')
      .select('id, name, is_video_restricted')
      .in('id', validUuids);
    const { error } = await supabase
      .from('students')
      .update({ is_video_restricted: Boolean(isRestricted) })
      .in('id', validUuids);
    if (error) throw error;
    await logAdminActivity({
      category: 'students',
      actionType: 'bulk_video_restriction',
      entityType: 'student',
      summary: `Bulk ${isRestricted ? 'restricted' : 'restored'} video access for ${validUuids.length} students`,
      beforeSnapshot: { students: beforeRows || [] },
    });
    return { success: true, count: validUuids.length };
  } catch (err) {
    console.error('Failed to bulk update video restriction in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Sync Enrolled Students Roster for a Single Course in public.enrollments
 */
export async function syncCourseEnrollmentsSupabase(courseId, pathwayId = null, cohortId = null, studentIds = []) {
  if (!isSupabaseConfigured || !courseId) return { success: false, error: 'Invalid course ID' };
  try {
    const validStudentIds = Array.from(
      new Set((studentIds || []).filter((sid) => UUID_REGEX.test(String(sid))))
    );

    // Resolve course pathway_id & active batch if not passed
    let resolvedPathwayId = pathwayId;
    if (!resolvedPathwayId) {
      const { data: crsRow } = await supabase.from('courses').select('pathway_id').eq('id', courseId).maybeSingle();
      resolvedPathwayId = crsRow?.pathway_id || 'foundations';
    }

    let fallbackCohortId = cohortId;
    if (!fallbackCohortId) {
      const { data: bRow } = await supabase
        .from('batches')
        .select('id')
        .eq('pathway_id', resolvedPathwayId)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();
      fallbackCohortId = bRow?.id || 'foundations_sem1';
    }

    // Lookup students' own cohort_id so FK to batches(id) is always accurate
    let studentCohortMap = {};
    if (validStudentIds.length > 0) {
      const { data: stdRows } = await supabase
        .from('students')
        .select('id, cohort_id')
        .in('id', validStudentIds);
      (stdRows || []).forEach((s) => {
        if (s.cohort_id) studentCohortMap[s.id] = s.cohort_id;
      });
    }

    // Remove students no longer in roster for this course
    if (validStudentIds.length === 0) {
      await supabase.from('enrollments').delete().eq('course_id', courseId);
    } else {
      await supabase
        .from('enrollments')
        .delete()
        .eq('course_id', courseId)
        .not('student_id', 'in', `(${validStudentIds.join(',')})`);

      const rows = validStudentIds.map((sid) => ({
        student_id: sid,
        course_id: courseId,
        pathway_id: resolvedPathwayId,
        cohort_id: cohortId || studentCohortMap[sid] || fallbackCohortId,
        status: 'active',
      }));

      const { error: upErr } = await supabase
        .from('enrollments')
        .upsert(rows, { onConflict: 'student_id,course_id,cohort_id' });
      if (upErr) throw upErr;
    }

    return { success: true, enrolledCount: validStudentIds.length };
  } catch (err) {
    console.error('Failed to sync course enrollments in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Sync All Course Enrollments for a Single Student in public.enrollments
 */
export async function syncStudentEnrollmentsSupabase({
  studentId,
  pathwayId = 'foundations',
  cohortId = 'foundations_sem1',
  courseIds = [],
  deliveryMode = 'online',
}) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || ''))) {
    return { success: false, error: 'Valid student UUID required' };
  }
  try {
    const cleanCourseIds = Array.from(new Set((courseIds || []).filter(Boolean)));
    if (cleanCourseIds.length === 0) {
      await supabase.from('enrollments').delete().eq('student_id', studentId);
      return { success: true, count: 0 };
    }

    const normalizedMode = deliveryMode === 'onsite' || deliveryMode === 'on-site' ? 'onsite' : 'online';

    // Look up pathway_id for each course
    const { data: crsRows } = await supabase
      .from('courses')
      .select('id, pathway_id')
      .in('id', cleanCourseIds);
    const coursePathwayMap = {};
    (crsRows || []).forEach((c) => {
      coursePathwayMap[c.id] = c.pathway_id || pathwayId;
    });

    await supabase
      .from('enrollments')
      .delete()
      .eq('student_id', studentId)
      .not('course_id', 'in', `(${cleanCourseIds.map((id) => `"${id}"`).join(',')})`);

    const rows = cleanCourseIds.map((cid) => ({
      student_id: studentId,
      course_id: cid,
      pathway_id: coursePathwayMap[cid] || pathwayId,
      cohort_id: cohortId || 'foundations_sem1',
      delivery_mode: normalizedMode,
      status: 'active',
    }));

    const { error } = await supabase
      .from('enrollments')
      .upsert(rows, { onConflict: 'student_id,course_id,cohort_id' });
    if (error) throw error;
    return { success: true, count: rows.length };
  } catch (err) {
    console.error('Failed to sync student enrollments in Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Enroll an existing student into one or more courses under a pathway
 * with an explicit course-level delivery mode ('online' | 'onsite').
 * Additive (does NOT delete the student's enrollments in other courses/pathways).
 */
export async function enrollStudentCoursesSupabase({
  studentId,
  pathwayId,
  courseIds = [],
  cohortId = null,
  deliveryMode = 'online',
  skipActivityLog = false,
}) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || ''))) {
    return { success: false, error: 'Valid student UUID required' };
  }
  const cleanCourseIds = Array.from(new Set((courseIds || []).filter(Boolean)));
  if (cleanCourseIds.length === 0) {
    return { success: false, error: 'At least one course must be selected' };
  }
  try {
    const normalizedMode = deliveryMode === 'onsite' || deliveryMode === 'on-site' ? 'onsite' : 'online';

    const { data: crsRows } = await supabase
      .from('courses')
      .select('id, pathway_id')
      .in('id', cleanCourseIds);
    const coursePathwayMap = {};
    (crsRows || []).forEach((c) => {
      coursePathwayMap[c.id] = c.pathway_id || pathwayId;
    });

    let resolvedCohortId = cohortId;
    if (!resolvedCohortId) {
      const targetPathway = pathwayId || coursePathwayMap[cleanCourseIds[0]] || 'foundations';
      const { data: batchRow } = await supabase
        .from('batches')
        .select('id')
        .eq('pathway_id', targetPathway)
        .in('status', ['active', 'enrolling'])
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (batchRow?.id) {
        resolvedCohortId = batchRow.id;
      } else {
        // Never fall back to foundations_sem1 for modular/non-foundations pathways;
        // ensure a dedicated modular batch exists for this pathway.
        const modularBatchId = `${targetPathway}_modular`;
        const { data: createdBatch } = await supabase
          .from('batches')
          .upsert(
            {
              id: modularBatchId,
              pathway_id: targetPathway,
              name: targetPathway === 'intensives' ? 'Ilm Intensives — Modular Courses' : `${targetPathway} — Modular`,
              status: 'active',
            },
            { onConflict: 'id' }
          )
          .select('id')
          .maybeSingle();
        resolvedCohortId = createdBatch?.id || modularBatchId;
      }
    }

    const rows = cleanCourseIds.map((cid) => ({
      student_id: studentId,
      course_id: cid,
      pathway_id: coursePathwayMap[cid] || pathwayId || 'foundations',
      cohort_id: resolvedCohortId,
      delivery_mode: normalizedMode,
      status: 'active',
    }));

    const { data, error } = await supabase
      .from('enrollments')
      .upsert(rows, { onConflict: 'student_id,course_id,cohort_id' })
      .select();
    if (error) throw error;
    if (!skipActivityLog && Array.isArray(data) && data.length > 0) {
      const stdSnap = await captureRowSnapshot('students', studentId);
      await logAdminActivity({
        category: 'students',
        actionType: 'enroll',
        entityType: 'enrollment',
        entityId: data[0].id,
        summary: `Enrolled "${stdSnap?.name || studentId}" in ${data.length} course(s) (${normalizedMode === 'onsite' ? 'On-site' : 'Online'})`,
        metadata: { studentId, courseIds: cleanCourseIds, deliveryMode: normalizedMode },
        afterSnapshot: { enrollment_ids: data.map((e) => e.id) },
      });
    }
    return { success: true, enrollments: data || [], count: rows.length };
  } catch (err) {
    console.error('Failed to enroll student in courses:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Bulk-enroll many students into course(s) in a single batched PostgreSQL upsert
 * (eliminates N sequential round-trips during large CSV student uploads)
 */
export async function bulkEnrollStudentsCoursesSupabase({
  items = [],
  pathwayId,
  courseIds = [],
  cohortId = null,
}) {
  const validItems = (items || []).filter((it) => UUID_REGEX.test(String(it?.studentId || '')));
  const cleanCourseIds = Array.from(new Set((courseIds || []).filter(Boolean)));
  if (!isSupabaseConfigured || validItems.length === 0 || cleanCourseIds.length === 0) {
    return { success: true, enrollments: [] };
  }
  try {
    const { data: crsRows } = await supabase
      .from('courses')
      .select('id, pathway_id')
      .in('id', cleanCourseIds);
    const coursePathwayMap = {};
    (crsRows || []).forEach((c) => {
      coursePathwayMap[c.id] = c.pathway_id || pathwayId;
    });

    let resolvedCohortId = cohortId;
    if (!resolvedCohortId) {
      const targetPathway = pathwayId || coursePathwayMap[cleanCourseIds[0]] || 'foundations';
      const { data: batchRow } = await supabase
        .from('batches')
        .select('id')
        .eq('pathway_id', targetPathway)
        .in('status', ['active', 'enrolling'])
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (batchRow?.id) {
        resolvedCohortId = batchRow.id;
      } else {
        const modularBatchId = `${targetPathway}_modular`;
        const { data: createdBatch } = await supabase
          .from('batches')
          .upsert(
            {
              id: modularBatchId,
              pathway_id: targetPathway,
              name: targetPathway === 'intensives' ? 'Ilm Intensives — Modular Courses' : `${targetPathway} — Modular`,
              status: 'active',
            },
            { onConflict: 'id' }
          )
          .select('id')
          .maybeSingle();
        resolvedCohortId = createdBatch?.id || modularBatchId;
      }
    }

    const allRows = [];
    for (const item of validItems) {
      const normalizedMode =
        item.deliveryMode === 'onsite' || item.deliveryMode === 'on-site' ? 'onsite' : 'online';
      for (const cid of cleanCourseIds) {
        allRows.push({
          student_id: item.studentId,
          course_id: cid,
          pathway_id: coursePathwayMap[cid] || pathwayId || 'foundations',
          cohort_id: resolvedCohortId,
          delivery_mode: normalizedMode,
          status: 'active',
        });
      }
    }

    const insertedAll = [];
    const CHUNK = 200;
    for (let i = 0; i < allRows.length; i += CHUNK) {
      const slice = allRows.slice(i, i + CHUNK);
      const { data, error } = await supabase
        .from('enrollments')
        .upsert(slice, { onConflict: 'student_id,course_id,cohort_id' })
        .select();
      if (error) throw error;
      if (Array.isArray(data)) insertedAll.push(...data);
    }

    return { success: true, enrollments: insertedAll };
  } catch (err) {
    console.error('Failed to bulk-enroll students:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Update delivery_mode ('online' | 'onsite') for a specific enrollment row
 */
export async function updateEnrollmentDeliveryModeSupabase(enrollmentId, deliveryMode) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(enrollmentId || ''))) {
    return { success: false, error: 'Valid enrollment UUID required' };
  }
  try {
    const beforeEnr = await captureRowSnapshot('enrollments', enrollmentId);
    const normalizedMode = deliveryMode === 'onsite' || deliveryMode === 'on-site' ? 'onsite' : 'online';
    const { data, error } = await supabase
      .from('enrollments')
      .update({ delivery_mode: normalizedMode })
      .eq('id', enrollmentId)
      .select()
      .single();
    if (error) throw error;
    await logAdminActivity({
      category: 'students',
      actionType: 'update',
      entityType: 'enrollment',
      entityId: enrollmentId,
      summary: `Switched student course group from ${beforeEnr?.delivery_mode || 'online'} to ${normalizedMode}`,
      beforeSnapshot: beforeEnr,
      afterSnapshot: data,
    });
    return { success: true, enrollment: data };
  } catch (err) {
    console.error('Failed to update enrollment delivery mode:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Remove a single course enrollment row
 */
export async function removeEnrollmentSupabase(enrollmentId) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(enrollmentId || ''))) {
    return { success: false, error: 'Valid enrollment UUID required' };
  }
  try {
    const beforeEnr = await captureRowSnapshot('enrollments', enrollmentId);
    const { error } = await supabase
      .from('enrollments')
      .delete()
      .eq('id', enrollmentId);
    if (error) throw error;
    if (beforeEnr) {
      await logAdminActivity({
        category: 'students',
        actionType: 'unenroll',
        entityType: 'enrollment',
        entityId: enrollmentId,
        summary: `Removed student enrollment from course "${beforeEnr.course_id}"`,
        beforeSnapshot: beforeEnr,
      });
    }
    return { success: true };
  } catch (err) {
    console.error('Failed to remove enrollment:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Helper: Derive distinct academic pathways directly from a student's enrolled courses
 */
export function extractEnrolledPathways(courses = []) {
  const map = new Map();
  for (const c of courses || []) {
    const key = c.pathway_id || c.category || 'general';
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        key,
        label: c.pathway?.name || c.program || key,
        iconName:
          c.pathway?.icon ||
          (key === 'foundations'
            ? 'GraduationCap'
            : key === 'intensives'
            ? 'Zap'
            : 'Compass'),
        count: 0,
      });
    }
    map.get(key).count += 1;
  }
  return Array.from(map.values());
}

/**
 * Helper: Build normalized student-facing course object with completion metrics
 */
function enrichCourseWithProgress(normalizedCourse, completedLessonIdsSet) {
  if (!normalizedCourse) return null;
  let totalLessons = 0;
  let completedLessons = 0;
  let completedDurationMinutes = 0;

  const modules = (normalizedCourse.modules || []).map((mod) => ({
    ...mod,
    lessons: (mod.lessons || []).map((les) => {
      totalLessons += 1;
      const isDone = completedLessonIdsSet.has(les.id);
      if (isDone) {
        completedLessons += 1;
        completedDurationMinutes += Number(les.duration_minutes) > 0 ? Number(les.duration_minutes) : 45;
      }
      return {
        ...les,
        completed: isDone,
      };
    }),
  }));

  const progress = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return {
    ...normalizedCourse,
    modules,
    totalLessons,
    completedLessons,
    completedDurationMinutes,
    progress,
    instructorAvatar: normalizedCourse.instructorObj?.avatar_url || null,
  };
}

/**
 * Hook: Retrieve a student's enrolled courses, curriculum lessons, and live PostgreSQL lesson_progress
 */
export function useStudentEnrolledCourses(studentId = null) {
  const [courses, setCourses] = useState([]);
  const [completedLessonIds, setCompletedLessonIds] = useState(() => new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchEnrolled = useCallback(async () => {
    if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || ''))) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const [enrollRes, progRes] = await Promise.all([
        supabase
          .from('enrollments')
          .select(`
            id,
            course_id,
            pathway_id,
            cohort_id,
            delivery_mode,
            status,
            course:courses(
              *,
              instructor:instructors(*),
              pathway:pathways(*),
              modules(
                *,
                lessons(
                  *,
                  assignment:assignments(*),
                  quizzes:lesson_quizzes(
                    *,
                    questions:quiz_questions(*)
                  )
                )
              )
            )
          `)
          .eq('student_id', studentId)
          .in('status', ['active', 'completed']),
        supabase
          .from('lesson_progress')
          .select('lesson_id, completed')
          .eq('student_id', studentId)
          .eq('completed', true),
      ]);

      if (enrollRes.error) throw enrollRes.error;

      const doneSet = new Set(
        (progRes.data || []).filter((r) => r.completed).map((r) => r.lesson_id)
      );
      setCompletedLessonIds(doneSet);

      const seen = new Set();
      const enriched = [];
      for (const row of enrollRes.data || []) {
        if (!row.course || row.course.deleted_at || seen.has(row.course.id)) continue;
        seen.add(row.course.id);
        const norm = normalizeSupabaseCourse(row.course);
        enriched.push({
          ...enrichCourseWithProgress(norm, doneSet),
          enrollmentId: row.id,
          enrollmentCohortId: row.cohort_id,
          enrollmentDeliveryMode: row.delivery_mode || 'online',
        });
      }

      enriched.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      setCourses(enriched);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Error fetching student enrolled courses:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchEnrolled();
  }, [fetchEnrolled]);

  useEffect(() => {
    const handleRefresh = () => fetchEnrolled();
    window.addEventListener('ilm-course-progress-updated', handleRefresh);
    return () => window.removeEventListener('ilm-course-progress-updated', handleRefresh);
  }, [fetchEnrolled]);

  return { courses, completedLessonIds, isLoading, hasLoaded, error, refetch: fetchEnrolled };
}

/**
 * Hook: Retrieve a single course with full curriculum, live lesson_progress, and student video restriction
 */
export function useSupabaseCourseDetail(courseId, studentId = null) {
  const [course, setCourse] = useState(null);
  const [isVideoRestricted, setIsVideoRestricted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchDetail = useCallback(async () => {
    if (!isSupabaseConfigured || !courseId) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const validStudent = UUID_REGEX.test(String(studentId || ''));
      const queries = [
        supabase
          .from('courses')
          .select(`
            *,
            instructor:instructors(*),
            pathway:pathways(*),
            modules(
              *,
              lessons(
                *,
                assignment:assignments(*),
                resources:lesson_resources(*),
                quizzes:lesson_quizzes(
                  *,
                  questions:quiz_questions(*)
                )
              )
            ),
            courseResources:lesson_resources(*)
          `)
          .eq('id', courseId)
          .is('deleted_at', null)
          .maybeSingle(),
      ];

      if (validStudent) {
        queries.push(
          supabase
            .from('lesson_progress')
            .select('lesson_id, completed')
            .eq('student_id', studentId)
            .eq('course_id', courseId)
            .eq('completed', true),
          supabase
            .from('students')
            .select('is_video_restricted')
            .eq('id', studentId)
            .maybeSingle()
        );
      }

      const results = await Promise.all(queries);
      const courseRes = results[0];
      if (courseRes.error) throw courseRes.error;

      const progData = validStudent ? (results[1]?.data || []) : [];
      const studentRow = validStudent ? results[2]?.data : null;

      const doneSet = new Set(progData.filter((r) => r.completed).map((r) => r.lesson_id));
      setIsVideoRestricted(Boolean(studentRow?.is_video_restricted));

      if (courseRes.data) {
        const norm = normalizeSupabaseCourse(courseRes.data);
        const enriched = enrichCourseWithProgress(norm, doneSet);
        const instObj = enriched.instructorObj || {};
        const flatCourseResources = (courseRes.data.courseResources || []).map((r) => ({
          id: r.id,
          title: r.title,
          sectionName: r.section_name || 'General Resources',
          section_name: r.section_name || 'General Resources',
          type: r.file_type || 'pdf',
          storagePath: r.storage_path,
          storage_path: r.storage_path,
          size: r.file_size_bytes
            ? r.file_size_bytes >= 1024 * 1024
              ? `${(r.file_size_bytes / (1024 * 1024)).toFixed(1)} MB`
              : `${Math.max(1, Math.round(r.file_size_bytes / 1024))} KB`
            : 'PDF',
          lessonId: r.lesson_id,
        }));
        setCourse({
          ...enriched,
          instructor: {
            id: instObj.id || enriched.instructor_id,
            name: instObj.name || enriched.instructor || 'Faculty Scholar',
            title: instObj.title || 'Instructor of Islamic Sciences',
            specialization: instObj.specialization || '',
            bio: instObj.bio || '',
            avatar: instObj.avatar_url || null,
          },
          instructorName: instObj.name || enriched.instructor || 'Faculty Scholar',
          resources: flatCourseResources,
          discussions: enriched.discussions || [],
        });
      } else {
        setCourse(null);
      }

      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase course detail:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [courseId, studentId]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    const handleRefresh = () => {
      fetchDetail();
    };
    window.addEventListener('ilm-course-progress-updated', handleRefresh);
    return () => window.removeEventListener('ilm-course-progress-updated', handleRefresh);
  }, [fetchDetail]);

  return { course, isVideoRestricted, isLoading, hasLoaded, error, refetch: fetchDetail };
}

/**
 * Mutation: Persist student lesson completion toggle to public.lesson_progress
 */
export async function toggleLessonProgressSupabase({ studentId, courseId, lessonId, completed }) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || '')) || !UUID_REGEX.test(String(lessonId || ''))) {
    return { success: false, error: 'Valid student and lesson UUIDs required' };
  }
  try {
    const { error } = await supabase
      .from('lesson_progress')
      .upsert(
        {
          student_id: studentId,
          course_id: courseId,
          lesson_id: lessonId,
          completed: Boolean(completed),
          completed_at: completed ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'student_id,lesson_id' }
      );
    if (error) throw error;
    try {
      window.dispatchEvent(new Event('ilm-course-progress-updated'));
    } catch (_) {}
    return { success: true };
  } catch (err) {
    console.error('Failed to persist lesson progress to Supabase:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Hook: Retrieve live student video restriction & profile status from public.students
 */
export function useStudentProfileStatus(studentId = null) {
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const fetchProfile = useCallback(async () => {
    if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || ''))) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('students')
        .select('id, name, email, role, cohort_id, format, is_video_restricted')
        .eq('id', studentId)
        .maybeSingle();
      if (!error && data) {
        setProfile(data);
        setHasLoaded(true);
      }
    } catch (err) {
      console.warn('Error fetching student profile status:', err);
    } finally {
      setIsLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return {
    profile,
    isVideoRestricted: Boolean(profile?.is_video_restricted),
    isLoading,
    hasLoaded,
    refetch: fetchProfile,
  };
}

/**
 * Hook: Retrieve a student's attendance records for a specific course from public.attendance_sessions & attendance_records
 */
export function useStudentCourseAttendance(studentId = null, courseId = null) {
  const [attendance, setAttendance] = useState({
    rate: '100%',
    rateNumber: 100,
    totalSessions: 0,
    presentCount: 0,
    lateCount: 0,
    absentCount: 0,
    hasRecords: false,
    history: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const fetchAttendance = useCallback(async () => {
    if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || '')) || !courseId) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('attendance_sessions')
        .select(`
          id,
          course_id,
          session_date,
          topic,
          delivery_mode,
          records:attendance_records(student_id, status)
        `)
        .eq('course_id', courseId)
        .order('session_date', { ascending: false });

      if (error) throw error;

      const history = [];
      let presentCount = 0;
      let lateCount = 0;
      let absentCount = 0;

      (data || []).forEach((session) => {
        const rec = (session.records || []).find((r) => r.student_id === studentId);
        if (rec) {
          if (rec.status === 'present') presentCount += 1;
          else if (rec.status === 'late') lateCount += 1;
          else if (rec.status === 'absent') absentCount += 1;

          history.push({
            id: session.id,
            date: session.session_date,
            topic: session.topic,
            deliveryMode: session.delivery_mode,
            status: rec.status,
          });
        }
      });

      const totalSessions = history.length;
      const rateNumber =
        totalSessions > 0
          ? Math.min(100, Math.max(0, Math.round(((presentCount + lateCount * 0.75) / totalSessions) * 100)))
          : 100;

      setAttendance({
        rate: `${rateNumber}%`,
        rateNumber,
        totalSessions,
        presentCount,
        lateCount,
        absentCount,
        hasRecords: totalSessions > 0,
        history,
      });
      setHasLoaded(true);
    } catch (err) {
      console.error('Error fetching student course attendance:', err);
    } finally {
      setIsLoading(false);
    }
  }, [studentId, courseId]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  return { attendance, isLoading, hasLoaded, refetch: fetchAttendance };
}

/**
 * Signed URL Resolver for Private Student Assignment Uploads (assignment_uploads bucket)
 */
export async function resolveAssignmentFileUrl(storagePathOrUrl, expiresIn = 3600) {
  if (!storagePathOrUrl) return null;
  const str = String(storagePathOrUrl).trim();
  if (str.startsWith('http://') || str.startsWith('https://') || str.startsWith('data:')) {
    return str;
  }
  if (!isSupabaseConfigured) return str;
  try {
    const { data, error } = await supabase.storage
      .from('assignment_uploads')
      .createSignedUrl(str, expiresIn);
    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }
  } catch (err) {
    console.warn('Assignment file signed URL warning:', err);
  }
  return str;
}

/**
 * Admin Hook: Retrieve all course assignments with linked course & student submissions
 */
export function useSupabaseAssignments(courseId = null) {
  const [assignments, setAssignments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  const fetchAssignments = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      let query = supabase
        .from('assignments')
        .select(`
          *,
          course:courses(id, title, pathway_id),
          submissions:assignment_submissions(
            *,
            student:students(id, name, email)
          )
        `)
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (courseId) {
        query = query.eq('course_id', courseId);
      }

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;
      setAssignments(data || []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Error fetching Supabase assignments:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  return { assignments, isLoading, hasLoaded, error, refetch: fetchAssignments };
}

/**
 * Student Hook: Unified Pending Assignments (public.assignments) + Incomplete Course Quizzes (lesson_quizzes)
 */
export function useStudentAssignmentsAndQuizzes(studentId = null, enrolledCourses = null) {
  const [dbAssignments, setDbAssignments] = useState([]);
  const [submissionsMap, setSubmissionsMap] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  // If caller didn't pass enrolledCourses, fetch them internally
  const { courses: fetchedCourses } = useStudentEnrolledCourses(
    enrolledCourses === null ? studentId : null
  );
  const activeCourses = enrolledCourses !== null ? enrolledCourses : fetchedCourses;

  const fetchStudentAssignments = useCallback(async () => {
    if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || ''))) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const [asgRes, subRes] = await Promise.all([
        supabase
          .from('assignments')
          .select('*, course:courses(id, title, pathway_id)')
          .eq('status', 'published')
          .order('due_date', { ascending: true, nullsFirst: false }),
        supabase
          .from('assignment_submissions')
          .select('*')
          .eq('student_id', studentId),
      ]);

      if (asgRes.error) throw asgRes.error;
      setDbAssignments(asgRes.data || []);

      const sMap = {};
      (subRes.data || []).forEach((s) => {
        sMap[s.assignment_id] = s;
      });
      setSubmissionsMap(sMap);
      setHasLoaded(true);
    } catch (err) {
      console.error('Error fetching student assignments:', err);
    } finally {
      setIsLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchStudentAssignments();
  }, [fetchStudentAssignments]);

  useEffect(() => {
    const handleRefresh = () => fetchStudentAssignments();
    window.addEventListener('ilm-assignments-updated', handleRefresh);
    return () => window.removeEventListener('ilm-assignments-updated', handleRefresh);
  }, [fetchStudentAssignments]);

  // Combine course assignments + course quiz lessons into one unified list
  const items = [];

  for (const asg of dbAssignments) {
    const sub = submissionsMap[asg.id] || null;
    const rawStatus = sub?.status || 'pending';
    const isPending = !sub || rawStatus === 'returned';
    const uiStatus =
      rawStatus === 'graded'
        ? 'Graded'
        : rawStatus === 'submitted'
        ? 'Submitted'
        : rawStatus === 'returned'
        ? 'Returned'
        : 'Pending';

    const dueMs = asg.due_date ? new Date(asg.due_date).getTime() : null;
    const isOverdue = Boolean(isPending && dueMs && dueMs < Date.now());
    const isUrgent = Boolean(isPending && dueMs && dueMs - Date.now() <= 48 * 3600 * 1000);

    items.push({
      id: asg.id,
      lessonId: asg.lesson_id || null,
      kind: 'assignment',
      title: asg.title,
      instructions: asg.instructions || '',
      attachmentUrl: asg.attachment_url || null,
      attachmentName: asg.attachment_name || null,
      submissionMode: asg.submission_mode || 'both',
      maxFileSizeMb: Number(asg.max_file_size_mb) || 5,
      courseId: asg.course_id,
      courseTitle: asg.course?.title || 'Course',
      dueDate: asg.due_date || null,
      maxPoints: Number(asg.max_points) || 100,
      status: uiStatus,
      isPending,
      isOverdue,
      isUrgent,
      submission: sub,
    });
  }

  for (const crs of activeCourses || []) {
    const lessons = (crs.modules || []).flatMap((m) => m.lessons || []);
    for (const les of lessons) {
      const hasQuiz =
        les.type === 'assessment' ||
        (Array.isArray(les.quizQuestions) && les.quizQuestions.length > 0);
      if (!hasQuiz) continue;

      const isCompleted = Boolean(les.completed);
      items.push({
        id: `quiz_${les.id}`,
        lessonId: les.id,
        kind: 'quiz',
        title: les.title,
        instructions: `Course Assessment (${les.quizQuestions?.length || 0} questions • Passing score ${les.passingScore || '70%'})`,
        courseId: crs.id,
        courseTitle: crs.title,
        dueDate: null,
        maxPoints: 100,
        status: isCompleted ? 'Completed' : 'Pending',
        isPending: !isCompleted,
        isOverdue: false,
        isUrgent: false,
        submission: null,
      });
    }
  }

  // Sort: Pending first (earliest due date first), then submitted/completed
  items.sort((a, b) => {
    if (a.isPending !== b.isPending) return a.isPending ? -1 : 1;
    if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return String(a.title).localeCompare(String(b.title));
  });

  const pendingItems = items.filter((i) => i.isPending);
  const nextDeadlineItem = pendingItems.find((i) => i.dueDate) || null;

  return {
    items,
    pendingItems,
    pendingCount: pendingItems.length,
    nextDeadline: nextDeadlineItem?.dueDate || null,
    isLoading,
    hasLoaded,
    refetch: fetchStudentAssignments,
  };
}

/**
 * Admin Helper: Upload an assignment prompt/worksheet file into assignment_uploads/prompts/
 */
export async function uploadAssignmentPromptFileSupabase(file, courseId = 'general', maxMb = 10) {
  if (!isSupabaseConfigured || !(typeof File !== 'undefined' && file instanceof File)) {
    return { success: false, error: 'Valid file is required.' };
  }
  const maxBytes = maxMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      success: false,
      error: `File exceeds the ${maxMb} MB limit (selected file is ${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }
  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `prompts/${courseId}/${Date.now()}_${safeName}`;
    const { error: uploadErr } = await supabase.storage
      .from('assignment_uploads')
      .upload(filePath, file, { upsert: true });
    if (uploadErr) throw uploadErr;
    return { success: true, storagePath: filePath, fileName: file.name };
  } catch (err) {
    console.error('Failed to upload assignment prompt file:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Admin Mutation: Create or update a course assignment in public.assignments
 */
export async function saveAssignmentSupabase(assignmentData) {
  if (!isSupabaseConfigured) return { success: false, error: 'Supabase not configured' };
  try {
    const payload = {
      course_id: assignmentData.course_id || assignmentData.courseId,
      title: String(assignmentData.title || '').trim(),
      instructions: assignmentData.instructions || '',
      due_date: assignmentData.due_date || assignmentData.dueDate || null,
      max_points: Number(assignmentData.max_points ?? assignmentData.maxPoints) || 100,
      attachment_url: assignmentData.attachment_url ?? assignmentData.attachmentUrl ?? null,
      attachment_name: assignmentData.attachment_name ?? assignmentData.attachmentName ?? null,
      submission_mode: assignmentData.submission_mode || assignmentData.submissionMode || 'both',
      max_file_size_mb: Number(assignmentData.max_file_size_mb ?? assignmentData.maxFileSizeMb) || 5,
      status: assignmentData.status || 'published',
      created_by: assignmentData.created_by || 'Faculty Administrator',
      updated_at: new Date().toISOString(),
    };

    if (!payload.course_id || !payload.title) {
      return { success: false, error: 'Course and assignment title are required.' };
    }

    let result;
    if (assignmentData.id && UUID_REGEX.test(String(assignmentData.id))) {
      result = await supabase
        .from('assignments')
        .update(payload)
        .eq('id', assignmentData.id)
        .select()
        .single();
    } else {
      result = await supabase
        .from('assignments')
        .insert(payload)
        .select()
        .single();
    }

    if (result.error) throw result.error;
    try {
      window.dispatchEvent(new Event('ilm-assignments-updated'));
    } catch (_) {}
    return { success: true, data: result.data };
  } catch (err) {
    console.error('Failed to save assignment:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Admin Mutation: Delete a course assignment
 */
export async function deleteAssignmentSupabase(assignmentId) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(assignmentId || ''))) {
    return { success: false, error: 'Valid assignment UUID required' };
  }
  try {
    const beforeAsg = await captureRowSnapshot('assignments', assignmentId);
    const { error } = await supabase.from('assignments').delete().eq('id', assignmentId);
    if (error) throw error;
    if (beforeAsg) {
      await logAdminActivity({
        category: 'lessons',
        actionType: 'delete',
        entityType: 'assignment',
        entityId: assignmentId,
        summary: `Deleted assignment "${beforeAsg.title}"`,
        beforeSnapshot: beforeAsg,
      });
    }
    try {
      window.dispatchEvent(new Event('ilm-assignments-updated'));
    } catch (_) {}
    return { success: true };
  } catch (err) {
    console.error('Failed to delete assignment:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Student Mutation: Submit assignment response (notes, external link, and/or file upload)
 */
export async function submitAssignmentSupabase({
  assignmentId,
  studentId,
  courseId = null,
  lessonId = null,
  submissionText = '',
  attachmentLink = '',
  file = null,
  maxFileSizeMb = 5,
}) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(assignmentId || '')) || !UUID_REGEX.test(String(studentId || ''))) {
    return { success: false, error: 'Valid assignment and student UUIDs required' };
  }
  try {
    let finalAttachmentUrl = (attachmentLink || '').trim() || null;
    let finalAttachmentName = finalAttachmentUrl ? 'Attached Link' : null;

    let oldStoragePath = null;
    if (typeof File !== 'undefined' && file instanceof File) {
      const limitMb = Number(maxFileSizeMb) || 5;
      if (file.size > limitMb * 1024 * 1024) {
        return {
          success: false,
          error: `File exceeds the ${limitMb} MB upload limit (your file is ${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
        };
      }

      // Check for an existing storage file so we can delete the old version after uploading the new one
      try {
        const { data: existingSub } = await supabase
          .from('assignment_submissions')
          .select('attachment_url')
          .eq('assignment_id', assignmentId)
          .eq('student_id', studentId)
          .maybeSingle();
        const prevUrl = existingSub?.attachment_url;
        if (prevUrl && !prevUrl.startsWith('http://') && !prevUrl.startsWith('https://')) {
          oldStoragePath = prevUrl;
        }
      } catch (_) {}

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${studentId}/${assignmentId}_${Date.now()}_${safeName}`;
      const { error: uploadErr } = await supabase.storage
        .from('assignment_uploads')
        .upload(filePath, file, { upsert: true });
      if (uploadErr) throw uploadErr;
      finalAttachmentUrl = filePath;
      finalAttachmentName = file.name;

      // Clean up replaced previous file so duplicate drafts don't consume storage
      if (oldStoragePath && oldStoragePath !== filePath) {
        await supabase.storage.from('assignment_uploads').remove([oldStoragePath]).catch(() => {});
      }
    }

    const { data, error } = await supabase
      .from('assignment_submissions')
      .upsert(
        {
          assignment_id: assignmentId,
          student_id: studentId,
          submission_text: (submissionText || '').trim(),
          attachment_url: finalAttachmentUrl,
          attachment_name: finalAttachmentName,
          status: 'submitted',
          submitted_at: new Date().toISOString(),
        },
        { onConflict: 'assignment_id,student_id' }
      )
      .select()
      .single();

    if (error) throw error;

    // If this assignment is linked to a curriculum lesson, automatically mark the lesson complete so the next lesson unlocks!
    if (lessonId && courseId && UUID_REGEX.test(String(lessonId))) {
      await toggleLessonProgressSupabase({
        studentId,
        courseId,
        lessonId,
        completed: true,
      });
    }

    try {
      window.dispatchEvent(new Event('ilm-assignments-updated'));
    } catch (_) {}
    return { success: true, data };
  } catch (err) {
    console.error('Failed to submit assignment:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Admin Mutation: Grade or return a student assignment submission
 */
export async function gradeAssignmentSubmissionSupabase({
  submissionId,
  grade = '',
  feedback = '',
  status = 'graded',
}) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(submissionId || ''))) {
    return { success: false, error: 'Valid submission UUID required' };
  }
  try {
    const { data, error } = await supabase
      .from('assignment_submissions')
      .update({
        grade: (grade || '').trim() || null,
        feedback: (feedback || '').trim() || null,
        status,
        graded_at: new Date().toISOString(),
      })
      .eq('id', submissionId)
      .select('*, assignment:assignments(id, title, course_id, lesson_id)')
      .single();

    if (error) throw error;

    // Notify student automatically when their assignment is graded or returned
    if (data?.student_id && data?.assignment) {
      const asgTitle = data.assignment.title || 'Assignment';
      const gradeLabel = data.grade ? ` (Grade: ${data.grade})` : '';
      const msg =
        status === 'returned'
          ? `Your submission for "${asgTitle}" was returned for revision.`
          : `Your submission for "${asgTitle}" has been graded${gradeLabel}.`;
      const targetLink = data.assignment.lesson_id
        ? `/course/${data.assignment.course_id}?lessonId=${data.assignment.lesson_id}`
        : `/dashboard`;
      await notifyStudentSupabase({
        studentId: data.student_id,
        courseId: data.assignment.course_id,
        type: 'grade_posted',
        title: status === 'returned' ? 'Revision Requested' : 'Assignment Graded',
        message: msg,
        link: targetLink,
      });
    }

    return { success: true, data };
  } catch (err) {
    console.error('Failed to grade assignment submission:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Admin Mutation: Manually remove a student's uploaded attachment file from storage while keeping grade & feedback
 */
export async function purgeSubmissionFileSupabase(submissionId, storagePath = null) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(submissionId || ''))) {
    return { success: false, error: 'Valid submission UUID required' };
  }
  try {
    if (storagePath && !String(storagePath).startsWith('http://') && !String(storagePath).startsWith('https://')) {
      await supabase.storage.from('assignment_uploads').remove([storagePath]).catch(() => {});
    }
    const { data, error } = await supabase
      .from('assignment_submissions')
      .update({
        attachment_url: null,
        attachment_name: null,
        file_purged_at: new Date().toISOString(),
      })
      .eq('id', submissionId)
      .select()
      .single();
    if (error) throw error;

    // Fire Admission Approved Email when status becomes 'approved' (non-blocking)
    if (String(status || '').toLowerCase() === 'approved' && data?.email) {
      sendLmsEmail({
        to: data.email,
        templateKey: 'email_admission_approved',
        variables: {
          student_name: data.full_name || data.name || 'Student',
          program_name: data.program || 'Ilm Essentials',
          portal_url: 'https://learn.ilmessentials.pk/login',
        },
      }).catch(() => {});
    }

    return { success: true, data };
  } catch (err) {
    console.error('Failed to purge submission file:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Admin Mutation: Quickly create or update a single lesson (Video, Reading, Quiz, or Assignment)
 * directly inside a course module without needing to run the full 5-step Course Builder.
 */
export async function saveQuickLessonSupabase({
  id = null,
  courseId,
  moduleId = null,
  newModuleTitle = '',
  title,
  type = 'video',
  durationMinutes = 45,
  videoUrl = '',
  readingNotes = '',
  assignmentInstructions = '',
  assignmentDueDate = '',
  assignmentMaxPoints = 100,
  assignmentAttachmentUrl = null,
  assignmentAttachmentName = null,
  assignmentSubmissionMode = 'both',
  assignmentMaxFileSizeMb = 5,
  quizQuestions = [],
  passingScore = 70,
  assessmentType = 'quiz',
  maxAttempts = null,
  timeLimitMinutes = null,
  examDate = null,
  isOptional = false,
  afterLessonId = '__END__',
  handouts = null,
  adminName = 'Faculty Administrator',
}) {
  if (!isSupabaseConfigured || !courseId || !String(title || '').trim()) {
    return { success: false, error: 'Course and title are required.' };
  }

  try {
    let targetModuleId = moduleId && UUID_REGEX.test(String(moduleId)) ? moduleId : null;

    // Resolve or create target module
    if (!targetModuleId) {
      const { data: existingMods } = await supabase
        .from('modules')
        .select('id, display_order')
        .eq('course_id', courseId)
        .order('display_order', { ascending: true });

      if (newModuleTitle.trim() || !existingMods || existingMods.length === 0) {
        const nextModOrder = (existingMods?.length || 0) + 1;
        const { data: createdMod, error: modErr } = await supabase
          .from('modules')
          .insert({
            course_id: courseId,
            title: newModuleTitle.trim() || `Module ${nextModOrder}`,
            display_order: nextModOrder,
          })
          .select('id')
          .single();
        if (modErr) throw modErr;
        targetModuleId = createdMod.id;
      } else {
        targetModuleId = existingMods[existingMods.length - 1].id;
      }
    }

    const isEditing = Boolean(id && UUID_REGEX.test(String(id)));
    const lessonId = isEditing ? id : generateUuid();

    let displayOrder = 1;
    let modLessonsList = [];
    {
      const { data: modLessons } = await supabase
        .from('lessons')
        .select('id, display_order')
        .eq('module_id', targetModuleId)
        .order('display_order', { ascending: true });
      modLessonsList = Array.isArray(modLessons) ? modLessons : [];
    }

    const others = modLessonsList.filter((l) => l.id !== lessonId);
    let insertIndex = others.length;
    if (afterLessonId === '__START__') {
      insertIndex = 0;
    } else if (afterLessonId && afterLessonId !== '__END__') {
      const idx = others.findIndex((l) => l.id === afterLessonId);
      if (idx >= 0) insertIndex = idx + 1;
    } else if (isEditing && !afterLessonId) {
      const cur = modLessonsList.find((l) => l.id === lessonId);
      displayOrder = Number(cur?.display_order) || 1;
      insertIndex = -1;
    }
    if (insertIndex >= 0) {
      displayOrder = insertIndex + 1;
    }

    const parsedBunny = type === 'video' ? extractBunnyFromUrl(videoUrl) : { libraryId: null, videoGuid: null };
    const cleanNotes =
      type === 'reading'
        ? readingNotes
        : type === 'assignment'
        ? assignmentInstructions
        : readingNotes;

    const { data: savedLes, error: lesErr } = await supabase
      .from('lessons')
      .upsert(
        {
          id: lessonId,
          module_id: targetModuleId,
          title: String(title).trim(),
          display_order: displayOrder,
          duration_minutes: type === 'assignment' ? 0 : (parseInt(String(durationMinutes || '0').replace(/\D/g, ''), 10) || 0),
          bunny_library_id: parsedBunny.libraryId,
          bunny_video_guid: parsedBunny.videoGuid,
          reading_notes: (cleanNotes || '').trim() || null,
          is_optional: Boolean(isOptional),
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (lesErr) throw lesErr;

    // Re-sequence all lessons cleanly in this module when a specific position was chosen
    if (insertIndex >= 0) {
      const reorderedIds = [
        ...others.slice(0, insertIndex).map((l) => l.id),
        savedLes.id,
        ...others.slice(insertIndex).map((l) => l.id),
      ];
      await Promise.all(
        reorderedIds.map((lid, idx) =>
          supabase.from('lessons').update({ display_order: idx + 1 }).eq('id', lid)
        )
      );
    }

    // Sync Assignment row if type === 'assignment'
    if (type === 'assignment') {
      const formattedDue = assignmentDueDate
        ? assignmentDueDate.includes('T')
          ? assignmentDueDate
          : new Date(`${assignmentDueDate}T23:59:00`).toISOString()
        : null;
      const { error: asgErr } = await supabase
        .from('assignments')
        .upsert(
          {
            course_id: courseId,
            lesson_id: savedLes.id,
            title: String(title).trim(),
            instructions: (assignmentInstructions || '').trim(),
            due_date: formattedDue,
            max_points: Number(assignmentMaxPoints) || 100,
            attachment_url: assignmentAttachmentUrl || null,
            attachment_name: assignmentAttachmentName || null,
            submission_mode: assignmentSubmissionMode || 'both',
            max_file_size_mb: Number(assignmentMaxFileSizeMb) || 5,
            status: 'published',
            created_by: adminName,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'lesson_id' }
        );
      if (asgErr) throw asgErr;
    } else {
      await supabase.from('assignments').delete().eq('lesson_id', savedLes.id);
    }

    // Sync Quiz / Midterm / Final Exam rows if type === 'assessment'
    if (type === 'assessment' && Array.isArray(quizQuestions) && quizQuestions.length > 0) {
      const passingPct = parseInt(String(passingScore || '70').replace(/\D/g, ''), 10) || 70;
      const parsedAttempts = maxAttempts && Number(maxAttempts) > 0 ? Math.round(Number(maxAttempts)) : null;
      const parsedTimeLimit = timeLimitMinutes && Number(timeLimitMinutes) > 0 ? Math.round(Number(timeLimitMinutes)) : null;
      const cleanAssessmentType = ['quiz', 'midterm', 'final'].includes(assessmentType) ? assessmentType : 'quiz';
      const cleanExamDate = examDate ? String(examDate).slice(0, 10) : null;

      const { data: existingQuiz } = await supabase
        .from('lesson_quizzes')
        .select('id')
        .eq('lesson_id', savedLes.id)
        .maybeSingle();

      let quizId = existingQuiz?.id;
      if (quizId) {
        await supabase
          .from('lesson_quizzes')
          .update({
            passing_score_percentage: passingPct,
            assessment_type: cleanAssessmentType,
            max_attempts: parsedAttempts,
            time_limit_minutes: parsedTimeLimit,
            exam_date: cleanExamDate,
            is_optional: Boolean(isOptional),
          })
          .eq('id', quizId);
      } else {
        const { data: createdQuiz } = await supabase
          .from('lesson_quizzes')
          .insert({
            lesson_id: savedLes.id,
            passing_score_percentage: passingPct,
            assessment_type: cleanAssessmentType,
            max_attempts: parsedAttempts,
            time_limit_minutes: parsedTimeLimit,
            exam_date: cleanExamDate,
            is_optional: Boolean(isOptional),
          })
          .select('id')
          .single();
        quizId = createdQuiz?.id;
      }

      if (quizId) {
        await supabase.from('quiz_questions').delete().eq('quiz_id', quizId);
        const qRows = quizQuestions
          .filter((q) => q && (q.question || q.question_text))
          .map((q, qIdx) => {
            const rawOpts = Array.isArray(q.options) ? q.options : [];
            const rawCorrectIdx = Number(q.correctIndex ?? q.correct_option_index ?? 0);
            const compactedOpts = [];
            let remappedCorrectIdx = 0;
            rawOpts.forEach((opt, origIdx) => {
              const trimmed = String(opt ?? '').trim();
              if (trimmed.length > 0) {
                if (origIdx === rawCorrectIdx) {
                  remappedCorrectIdx = compactedOpts.length;
                }
                compactedOpts.push(trimmed);
              }
            });
            return {
              quiz_id: quizId,
              question_text: (q.question || q.question_text || '').trim(),
              options: compactedOpts,
              correct_option_index: remappedCorrectIdx,
              explanation: q.explanation || null,
              display_order: qIdx + 1,
            };
          })
          .filter((q) => q.options.length > 0);
        if (qRows.length > 0) {
          await supabase.from('quiz_questions').insert(qRows);
        }
      }
    } else {
      await supabase.from('lesson_quizzes').delete().eq('lesson_id', savedLes.id);
    }

    // Sync Downloadable Handouts & Reading Materials in public.lesson_resources
    if (Array.isArray(handouts)) {
      const keepIds = handouts.map((h) => h.id).filter((hid) => UUID_REGEX.test(String(hid || '')));
      if (keepIds.length > 0) {
        await supabase
          .from('lesson_resources')
          .delete()
          .eq('lesson_id', savedLes.id)
          .not('id', 'in', `(${keepIds.join(',')})`);
      } else {
        await supabase.from('lesson_resources').delete().eq('lesson_id', savedLes.id);
      }

      const newRows = handouts
        .filter((h) => h && h.storagePath && !UUID_REGEX.test(String(h.id || '')))
        .map((h) => ({
          course_id: courseId,
          lesson_id: savedLes.id,
          title: (h.title || 'Handout').trim(),
          file_type: h.fileType || h.type || 'pdf',
          storage_path: h.storagePath,
          file_size_bytes: Number(h.fileSizeBytes) || 0,
        }));
      if (newRows.length > 0) {
        await supabase.from('lesson_resources').insert(newRows);
      }
    }

    // Auto-notify enrolled students when a brand-new lesson, quiz, or assignment is published
    if (!isEditing && savedLes?.id) {
      const notifType =
        type === 'assignment'
          ? 'new_assignment'
          : type === 'assessment'
          ? 'new_quiz'
          : 'new_lesson';
      const kindLabel =
        type === 'assignment'
          ? 'New Assignment'
          : type === 'assessment'
          ? 'New Quiz'
          : 'New Lesson';
      const templateKey =
        type === 'assignment'
          ? 'notif_handout_uploaded'
          : type === 'assessment'
          ? 'notif_exam_published'
          : 'notif_lesson_published';
      const { data: crsInfo } = await supabase.from('courses').select('title').eq('id', courseId).maybeSingle();
      await notifyCourseEnrolledStudentsSupabase({
        courseId,
        type: notifType,
        templateKey,
        variables: {
          course_title: crsInfo?.title || 'your course',
          lesson_title: String(title).trim(),
          item_title: String(title).trim(),
        },
        title: kindLabel,
        message: `${kindLabel}: "${String(title).trim()}" is now available.`,
        link: `/course/${courseId}?lessonId=${savedLes.id}`,
      });
    }

    try {
      window.dispatchEvent(new Event('ilm-assignments-updated'));
      window.dispatchEvent(new Event('ilm-course-progress-updated'));
    } catch (_) {}

    if (savedLes?.id) {
      await logAdminActivity({
        category: 'lessons',
        actionType: isEditing ? 'update' : 'create',
        entityType: 'lesson',
        entityId: savedLes.id,
        summary: `${lessonId && UUID_REGEX.test(lessonId) ? 'Updated' : 'Published'} lesson "${savedLes.title}"`,
        afterSnapshot: savedLes,
        isReversible: !(lessonId && UUID_REGEX.test(lessonId)),
      });
    }

    return { success: true, data: savedLes };
  } catch (err) {
    console.error('Failed to save quick lesson:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Admin Mutation: Delete a single lesson from public.lessons (cascades linked quiz/assignment/progress)
 */
export async function deleteLessonSupabase(lessonId) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(lessonId || ''))) {
    return { success: false, error: 'Valid lesson UUID required' };
  }
  try {
    const beforeLes = await captureRowSnapshot('lessons', lessonId);
    const { error } = await supabase
      .from('lessons')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', lessonId);
    if (error) throw error;
    if (beforeLes) {
      await logAdminActivity({
        category: 'lessons',
        actionType: 'delete',
        entityType: 'lesson',
        entityId: lessonId,
        summary: `Moved lesson "${beforeLes.title || lessonId}" to Trash`,
        beforeSnapshot: beforeLes,
        isReversible: false,
      });
    }
    try {
      window.dispatchEvent(new Event('ilm-assignments-updated'));
      window.dispatchEvent(new Event('ilm-course-progress-updated'));
    } catch (_) {}
    return { success: true };
  } catch (err) {
    console.error('Failed to move lesson to Trash:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Fetch all soft-deleted items currently in Trash across students, faculty, courses, and lessons
 */
export async function fetchTrashItemsSupabase() {
  if (!isSupabaseConfigured) return [];
  try {
    const [stdRes, instRes, crsRes, lesRes] = await Promise.all([
      supabase
        .from('students')
        .select('id, name, email, roll_number, deleted_at')
        .eq('role', 'student')
        .not('deleted_at', 'is', null)
        .order('deleted_at', { ascending: false }),
      supabase
        .from('instructors')
        .select('id, name, email, title, auth_user_id, deleted_at')
        .not('deleted_at', 'is', null)
        .order('deleted_at', { ascending: false }),
      supabase
        .from('courses')
        .select('id, title, format, deleted_at')
        .not('deleted_at', 'is', null)
        .order('deleted_at', { ascending: false }),
      supabase
        .from('lessons')
        .select('id, title, bunny_video_guid, deleted_at, module:modules(title, course:courses(id, title)), quizzes:lesson_quizzes(id, assessment_type)')
        .not('deleted_at', 'is', null)
        .order('deleted_at', { ascending: false }),
    ]);

    const items = [];
    (stdRes.data || []).forEach((s) => {
      items.push({
        entityType: 'student',
        id: s.id,
        title: s.name || s.email || 'Student',
        subtitle: [s.roll_number, s.email].filter(Boolean).join(' · '),
        email: s.email || '',
        deletedAt: s.deleted_at,
      });
    });
    (instRes.data || []).forEach((i) => {
      items.push({
        entityType: 'instructor',
        id: i.id,
        title: i.name || 'Faculty Scholar',
        subtitle: [i.title, i.email].filter(Boolean).join(' · '),
        email: i.email || '',
        hasAuth: Boolean(i.auth_user_id),
        deletedAt: i.deleted_at,
      });
    });
    (crsRes.data || []).forEach((c) => {
      items.push({
        entityType: 'course',
        id: c.id,
        title: c.title || c.id,
        subtitle: c.format ? `Course (${c.format})` : 'Course',
        deletedAt: c.deleted_at,
      });
    });
    (lesRes.data || []).forEach((l) => {
      const qArr = Array.isArray(l.quizzes) ? l.quizzes : l.quizzes ? [l.quizzes] : [];
      const isQuiz = qArr.length > 0 && !l.bunny_video_guid;
      const courseTitle = l.module?.course?.title || '';
      const modTitle = l.module?.title || '';
      items.push({
        entityType: 'lesson',
        id: l.id,
        title: l.title || 'Lesson',
        subtitle: [isQuiz ? 'Quiz / Exam' : 'Lesson', courseTitle, modTitle].filter(Boolean).join(' · '),
        deletedAt: l.deleted_at,
      });
    });

    items.sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime());
    return items;
  } catch (err) {
    console.error('Failed to fetch Trash items:', err);
    return [];
  }
}

/**
 * Restore a soft-deleted item from Trash (clears deleted_at — restores 100% intact)
 */
export async function restoreTrashItemSupabase(entityType, id, label = '') {
  if (!isSupabaseConfigured || !id) return { success: false, error: 'Missing item ID' };
  const tableMap = {
    student: { table: 'students', category: 'students', noun: 'student' },
    instructor: { table: 'instructors', category: 'faculty', noun: 'faculty scholar' },
    course: { table: 'courses', category: 'courses', noun: 'course' },
    lesson: { table: 'lessons', category: 'lessons', noun: 'lesson' },
  };
  const cfg = tableMap[entityType];
  if (!cfg) return { success: false, error: 'Unsupported Trash entity type' };
  try {
    const { error } = await supabase
      .from(cfg.table)
      .update({ deleted_at: null })
      .eq('id', id);
    if (error) throw error;
    await logAdminActivity({
      category: cfg.category,
      actionType: 'revert',
      entityType,
      entityId: id,
      summary: `Restored ${cfg.noun} "${label || id}" from Trash`,
      isReversible: false,
    });
    return { success: true };
  } catch (err) {
    console.error('Failed to restore Trash item:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Permanently delete a trashed item (irreversible hard delete + revokes auth for students/faculty)
 */
export async function permanentlyDeleteTrashItemSupabase(entityType, id, { email = '', label = '' } = {}) {
  if (!isSupabaseConfigured || !id) return { success: false, error: 'Missing item ID' };
  try {
    if (entityType === 'student') {
      const { data, error } = await supabase.functions.invoke('provision-student', {
        body: { action: 'delete', id, email },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    } else if (entityType === 'instructor') {
      const beforeInst = await captureRowSnapshot('instructors', id);
      if (beforeInst?.auth_user_id) {
        const { error: revokeErr } = await supabase.functions.invoke('manage-faculty-auth', {
          body: { action: 'revoke_access', instructor_id: id },
        });
        if (revokeErr) throw new Error(revokeErr.message);
      }
      const { error } = await supabase.from('instructors').delete().eq('id', id);
      if (error) throw error;
    } else if (entityType === 'course') {
      const { error } = await supabase.from('courses').delete().eq('id', id);
      if (error) throw error;
    } else if (entityType === 'lesson') {
      const { error } = await supabase.from('lessons').delete().eq('id', id);
      if (error) throw error;
    } else {
      return { success: false, error: 'Unsupported entity type' };
    }

    await logAdminActivity({
      category: entityType === 'instructor' ? 'faculty' : `${entityType}s`,
      actionType: 'delete',
      entityType,
      entityId: id,
      summary: `Permanently deleted ${entityType} "${label || id}" from Trash`,
      isReversible: false,
    });
    return { success: true };
  } catch (err) {
    console.error('Failed to permanently delete Trash item:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Helper: Notify a single student in public.notifications
 */
export async function notifyStudentSupabase({
  studentId,
  courseId = null,
  type = 'announcement',
  title = '',
  message,
  link = null,
}) {
  if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || '')) || !message) {
    return { success: false };
  }
  try {
    const { error } = await supabase.from('notifications').insert({
      student_id: studentId,
      course_id: courseId || null,
      type,
      title: title || null,
      message,
      link: link || null,
      is_read: false,
    });
    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.warn('Notification insert notice:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Helper: Fan out a notification to all students actively enrolled in a course
 */
export async function notifyCourseEnrolledStudentsSupabase({
  courseId,
  type = 'new_lesson',
  templateKey = null,
  variables = {},
  title = '',
  message = '',
  link = null,
}) {
  if (!isSupabaseConfigured || !courseId || (!message && !templateKey)) {
    return { success: false };
  }
  try {
    const { data: enrollments, error: enrErr } = await supabase
      .from('enrollments')
      .select('student_id')
      .eq('course_id', courseId)
      .in('status', ['active', 'completed']);
    if (enrErr) throw enrErr;

    const uniqueIds = Array.from(
      new Set((enrollments || []).map((e) => e.student_id).filter((id) => UUID_REGEX.test(String(id || ''))))
    );
    if (uniqueIds.length === 0) return { success: true, count: 0 };

    if (templateKey) {
      return await sendTemplatedNotification({
        studentIds: uniqueIds,
        courseId,
        templateKey,
        type,
        variables,
        fallbackTitle: title,
        fallbackMessage: message,
        link,
      });
    }

    const rows = uniqueIds.map((sid) => ({
      student_id: sid,
      course_id: courseId,
      type,
      title: title || null,
      message,
      link: link || null,
      is_read: false,
    }));

    const { error: insErr } = await supabase.from('notifications').insert(rows);
    if (insErr) throw insErr;
    return { success: true, count: rows.length };
  } catch (err) {
    console.warn('Course notification fan-out notice:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Student Hook: Live PostgreSQL notifications with markRead, markAllRead, and clearAll
 */
export function useSupabaseNotifications(studentId = null) {
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || ''))) {
      setNotifications([]);
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      setNotifications(data || []);
      setHasLoaded(true);
    } catch (err) {
      console.warn('Error fetching notifications:', err.message);
    } finally {
      setIsLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchNotifications();
    if (!isSupabaseConfigured || !UUID_REGEX.test(String(studentId || ''))) return;

    const channel = supabase
      .channel(`notifications:${studentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `student_id=eq.${studentId}`,
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchNotifications, studentId]);

  const markRead = useCallback(async (notifId) => {
    if (!notifId) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, is_read: true } : n))
    );
    if (isSupabaseConfigured) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', notifId);
    }
  }, []);

  const markAllRead = useCallback(async () => {
    if (!studentId) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    if (isSupabaseConfigured && UUID_REGEX.test(String(studentId))) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('student_id', studentId)
        .eq('is_read', false);
    }
  }, [studentId]);

  const clearAll = useCallback(async () => {
    if (!studentId) return;
    setNotifications([]);
    if (isSupabaseConfigured && UUID_REGEX.test(String(studentId))) {
      await supabase.from('notifications').delete().eq('student_id', studentId);
    }
  }, [studentId]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return {
    notifications,
    unreadCount,
    isLoading,
    hasLoaded,
    markRead,
    markAllRead,
    clearAll,
    refetch: fetchNotifications,
  };
}

/**
 * Helper: Upload a downloadable lesson handout / reading material into library_docs/handouts/
 */
export async function uploadLessonHandoutSupabase(file, courseId = 'general', maxMb = 15) {
  if (!isSupabaseConfigured || !(typeof File !== 'undefined' && file instanceof File)) {
    return { success: false, error: 'Valid file is required.' };
  }
  if (file.size > maxMb * 1024 * 1024) {
    return {
      success: false,
      error: `Handout exceeds the ${maxMb} MB limit (selected file is ${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }
  try {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const fileType =
      ext === 'pdf'
        ? 'pdf'
        : ['doc', 'docx'].includes(ext)
        ? 'doc'
        : ['xls', 'xlsx', 'csv'].includes(ext)
        ? 'xls'
        : ['png', 'jpg', 'jpeg', 'webp'].includes(ext)
        ? 'img'
        : 'file';
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `handouts/${courseId}/${Date.now()}_${safeName}`;
    const { error: uploadErr } = await supabase.storage
      .from('library_docs')
      .upload(storagePath, file, { upsert: true });
    if (uploadErr) throw uploadErr;

    return {
      success: true,
      storagePath,
      title: file.name.replace(/\.[^/.]+$/, ''),
      fileName: file.name,
      fileType,
      fileSizeBytes: file.size,
    };
  } catch (err) {
    console.error('Failed to upload lesson handout:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Save a downloadable handout / reading material row in public.lesson_resources
 * (lessonId = null attaches it as a course-wide handout shown in the student's Resources tab)
 */
export async function saveCourseHandoutSupabase({
  courseId,
  lessonId = null,
  title,
  sectionName = 'General Resources',
  fileType = 'pdf',
  storagePath,
  fileSizeBytes = 0,
}) {
  if (!isSupabaseConfigured || !courseId || !storagePath) {
    return { success: false, error: 'Course and uploaded file are required.' };
  }
  const cleanSection = String(sectionName || 'General Resources').trim() || 'General Resources';
  try {
    let { data, error } = await supabase
      .from('lesson_resources')
      .insert({
        course_id: courseId,
        lesson_id: lessonId || null,
        title: String(title || 'Course Handout').trim(),
        section_name: cleanSection,
        file_type: fileType || 'pdf',
        storage_path: storagePath,
        file_size_bytes: Number(fileSizeBytes) || 0,
      })
      .select()
      .single();
    if (error && /section_name/i.test(error.message || '')) {
      const retry = await supabase
        .from('lesson_resources')
        .insert({
          course_id: courseId,
          lesson_id: lessonId || null,
          title: String(title || 'Course Handout').trim(),
          file_type: fileType || 'pdf',
          storage_path: storagePath,
          file_size_bytes: Number(fileSizeBytes) || 0,
        })
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }
    if (error) throw error;
    await logAdminActivity({
      category: 'lessons',
      actionType: 'create',
      entityType: 'handout',
      entityId: data.id,
      summary: `Published handout "${data.title}" (${courseId})`,
      afterSnapshot: data,
    });
    return { success: true, resource: data };
  } catch (err) {
    console.error('Failed to save course handout:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Update the heading section of an existing course resource in public.lesson_resources
 */
export async function updateCourseHandoutSectionSupabase(resourceId, sectionName) {
  if (!isSupabaseConfigured || !resourceId) {
    return { success: false, error: 'Resource ID is required.' };
  }
  const cleanSection = String(sectionName || 'General Resources').trim() || 'General Resources';
  try {
    const { data, error } = await supabase
      .from('lesson_resources')
      .update({ section_name: cleanSection })
      .eq('id', resourceId)
      .select()
      .single();
    if (error) {
      if (/section_name/i.test(error.message || '')) {
        return {
          success: false,
          error: 'Resource sections require the pending database migration (20261227000014) to be applied on the server.',
        };
      }
      throw error;
    }
    await logAdminActivity({
      category: 'lessons',
      actionType: 'update',
      entityType: 'handout',
      entityId: resourceId,
      summary: `Moved resource "${data.title}" to section "${cleanSection}"`,
      afterSnapshot: data,
    });
    return { success: true, resource: data };
  } catch (err) {
    console.error('Failed to update resource section:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Mutation: Delete a downloadable handout / reading material row from public.lesson_resources
 */
export async function deleteCourseHandoutSupabase(resourceId) {
  if (!isSupabaseConfigured || !resourceId) {
    return { success: false, error: 'Resource ID is required.' };
  }
  try {
    const beforeRes = await captureRowSnapshot('lesson_resources', resourceId);
    const { error } = await supabase
      .from('lesson_resources')
      .delete()
      .eq('id', resourceId);
    if (error) throw error;
    if (beforeRes) {
      await logAdminActivity({
        category: 'lessons',
        actionType: 'delete',
        entityType: 'handout',
        entityId: resourceId,
        summary: `Deleted handout "${beforeRes.title}"`,
        beforeSnapshot: beforeRes,
      });
    }
    return { success: true };
  } catch (err) {
    console.error('Failed to delete course handout:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Helper: Auto-detect video duration in minutes from direct video URL or Bunny Stream embed via Player.js
 */
export function detectVideoDurationMinutes(rawUrl) {
  return new Promise((resolve) => {
    const url = String(rawUrl || '').trim();
    if (!url) {
      resolve(0);
      return;
    }

    // 1. Direct MP4/WebM/Ogg media file
    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      const timer = setTimeout(() => {
        video.src = '';
        resolve(0);
      }, 3500);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        const mins = Number.isFinite(video.duration) && video.duration > 0
          ? Math.max(1, Math.round(video.duration / 60))
          : 0;
        video.src = '';
        resolve(mins);
      };
      video.onerror = () => {
        clearTimeout(timer);
        resolve(0);
      };
      video.src = url;
      return;
    }

    // 2. Bunny Stream iframe embed via Player.js postMessage
    const bunnyMatch = url.match(/(?:player|iframe)\.mediadelivery\.net\/(?:play|embed)\/(\d+)\/([0-9a-f-]+)/i);
    if (bunnyMatch && typeof document !== 'undefined') {
      const embedUrl = `https://iframe.mediadelivery.net/embed/${bunnyMatch[1]}/${bunnyMatch[2]}?autoplay=false&preload=true`;
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px;';
      iframe.src = embedUrl;

      let settled = false;
      const cleanup = (mins) => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMsg);
        clearTimeout(timer);
        try {
          iframe.remove();
        } catch (_) {}
        resolve(mins);
      };

      const onMsg = (ev) => {
        try {
          const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
          if (!data || data.context !== 'player.js') return;
          if (data.event === 'ready') {
            iframe.contentWindow?.postMessage(
              JSON.stringify({ context: 'player.js', version: '0.0.11', method: 'getDuration' }),
              '*'
            );
          } else if (data.method === 'getDuration' && typeof data.value === 'number' && data.value > 0) {
            cleanup(Math.max(1, Math.round(data.value / 60)));
          }
        } catch (_) {}
      };

      const timer = setTimeout(() => cleanup(0), 3500);
      window.addEventListener('message', onMsg);
      document.body.appendChild(iframe);
      return;
    }

    resolve(0);
  });
}

/**
 * Mutation: Move an existing course from one Academic Pathway to another
 * Updates courses.pathway_id + semester, and cleanly syncs existing enrollments & schedule_slots.
 */
export async function moveCoursePathwaySupabase({
  courseId,
  targetPathwayId,
  targetSemester = 1,
}) {
  if (!isSupabaseConfigured || !courseId || !targetPathwayId) {
    return { success: false, error: 'Course and target pathway are required.' };
  }
  try {
    const { data: beforeCourse, error: fetchErr } = await supabase
      .from('courses')
      .select('*')
      .eq('id', courseId)
      .single();
    if (fetchErr || !beforeCourse) throw new Error('Course not found.');

    const { data: targetPathway } = await supabase
      .from('pathways')
      .select('id, name, type')
      .eq('id', targetPathwayId)
      .maybeSingle();

    const cleanSem = Number(targetSemester) || 1;

    // 1. Update course pathway & semester
    const { data: updatedCourse, error: updErr } = await supabase
      .from('courses')
      .update({
        pathway_id: targetPathwayId,
        semester: cleanSem,
      })
      .eq('id', courseId)
      .select()
      .single();
    if (updErr) throw updErr;

    // 2. Resolve target cohort_id for enrollments & schedule_slots
    let targetCohortId = null;
    const { data: activeBatch } = await supabase
      .from('batches')
      .select('id')
      .eq('pathway_id', targetPathwayId)
      .in('status', ['active', 'enrolling'])
      .order('start_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (activeBatch?.id) {
      targetCohortId = activeBatch.id;
    } else {
      const modularId = `${targetPathwayId}_modular`;
      await supabase.from('batches').upsert(
        {
          id: modularId,
          pathway_id: targetPathwayId,
          name: `${targetPathway?.name || targetPathwayId} — Modular`,
          status: 'active',
        },
        { onConflict: 'id' }
      );
      targetCohortId = modularId;
    }

    // 3. Sync existing enrollments & schedule_slots for this course
    await supabase
      .from('enrollments')
      .update({ pathway_id: targetPathwayId, cohort_id: targetCohortId })
      .eq('course_id', courseId);

    await supabase
      .from('schedule_slots')
      .update({ cohort_id: targetCohortId })
      .eq('course_id', courseId);

    await logAdminActivity({
      category: 'courses',
      actionType: 'update',
      entityType: 'course',
      entityId: courseId,
      summary: `Moved course "${beforeCourse.title}" from "${beforeCourse.pathway_id}" to "${targetPathway?.name || targetPathwayId}" (Semester ${cleanSem})`,
      beforeSnapshot: beforeCourse,
      afterSnapshot: updatedCourse,
    });

    return { success: true, course: updatedCourse };
  } catch (err) {
    console.error('Failed to move course pathway:', err);
    return { success: false, error: err?.message || 'Failed to move course.' };
  }
}

/**
 * Mutation: Duplicate / Clone a course's full content (modules, lessons, videos, quizzes,
 * assignments, and handouts) into a brand-new course with ZERO student data.
 */
export async function duplicateCourseSupabase({
  sourceCourseId,
  newTitle,
  targetPathwayId,
  targetSemester = 1,
  targetStatus = 'draft',
}) {
  if (!isSupabaseConfigured || !sourceCourseId) {
    return { success: false, error: 'Source course ID is required.' };
  }
  try {
    // 1. Load complete source course content from PostgreSQL
    const { data: src, error: srcErr } = await supabase
      .from('courses')
      .select(`
        *,
        modules(
          *,
          lessons(
            *,
            assignment:assignments(*),
            quizzes:lesson_quizzes(
              *,
              questions:quiz_questions(*)
            )
          )
        )
      `)
      .eq('id', sourceCourseId)
      .single();

    if (srcErr || !src) throw new Error('Source course not found.');

    const { data: srcResources } = await supabase
      .from('lesson_resources')
      .select('*')
      .eq('course_id', sourceCourseId);

    const newCourseId = `crs_${Date.now()}`;
    const finalTitle = String(newTitle || `${src.title} (Copy)`).trim();
    const baseSlug =
      finalTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || newCourseId;
    const newSlug = `${baseSlug}-${newCourseId.slice(-5).toLowerCase()}`;
    const finalPathwayId = targetPathwayId || src.pathway_id;
    const finalSemester = Number(targetSemester) || Number(src.semester) || 1;
    const finalStatus = ['active', 'upcoming', 'draft'].includes(String(targetStatus).toLowerCase())
      ? String(targetStatus).toLowerCase()
      : 'draft';

    // 2. Insert new course row (content & metadata only — no student enrollments, progress, or invoices)
    const { data: newCourse, error: createErr } = await supabase
      .from('courses')
      .insert({
        id: newCourseId,
        pathway_id: finalPathwayId,
        instructor_id: src.instructor_id,
        title: finalTitle,
        slug: newSlug,
        subtitle: src.subtitle || null,
        description: src.description || null,
        format: src.format || 'online',
        level: src.level || 'Beginner',
        tuition_fee: Number(src.tuition_fee) || 0,
        status: finalStatus,
        semester: finalSemester,
        start_date: null,
        end_date: null,
        duration: src.duration || null,
        schedule_notes: src.schedule_notes || null,
        meeting_link: null,
        meeting_platform: src.meeting_platform || 'Google Meet',
        meeting_passcode: null,
        meeting_instructions: src.meeting_instructions || null,
        campus_location: src.campus_location || null,
        campus_room: src.campus_room || null,
        capacity: src.capacity || null,
        color: src.color || '#0B4A3F',
        learning_objectives: Array.isArray(src.learning_objectives) ? src.learning_objectives : [],
      })
      .select()
      .single();

    if (createErr) throw createErr;

    // 3. Clone modules, lessons, quizzes, quiz questions, and assignments (preserving exact order)
    const lessonIdMap = new Map();
    const sortedModules = [...(src.modules || [])].sort(
      (a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0)
    );

    let clonedLessonsCount = 0;
    let clonedQuizzesCount = 0;

    for (let mIdx = 0; mIdx < sortedModules.length; mIdx++) {
      const mod = sortedModules[mIdx];
      const { data: newMod, error: modErr } = await supabase
        .from('modules')
        .insert({
          course_id: newCourseId,
          title: mod.title,
          display_order: Number(mod.display_order) || mIdx + 1,
        })
        .select()
        .single();
      if (modErr || !newMod) continue;

      const sortedLessons = [...(mod.lessons || [])].sort(
        (a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0)
      );

      for (let lIdx = 0; lIdx < sortedLessons.length; lIdx++) {
        const les = sortedLessons[lIdx];
        const { data: newLes, error: lesErr } = await supabase
          .from('lessons')
          .insert({
            module_id: newMod.id,
            title: les.title,
            display_order: Number(les.display_order) || lIdx + 1,
            duration_minutes: Number(les.duration_minutes) || 0,
            bunny_library_id: les.bunny_library_id || null,
            bunny_video_guid: les.bunny_video_guid || null,
            reading_notes: les.reading_notes || null,
          })
          .select()
          .single();
        if (lesErr || !newLes) continue;

        lessonIdMap.set(les.id, newLes.id);
        clonedLessonsCount++;

        // Clone assignment (if any)
        const asg = Array.isArray(les.assignment) ? les.assignment[0] : les.assignment;
        if (asg) {
          await supabase.from('assignments').insert({
            course_id: newCourseId,
            lesson_id: newLes.id,
            title: asg.title,
            instructions: asg.instructions || '',
            due_date: null,
            max_points: Number(asg.max_points) || 100,
            submission_mode: asg.submission_mode || 'both',
            max_file_size_mb: Number(asg.max_file_size_mb) || 5,
            attachment_url: asg.attachment_url || null,
            attachment_name: asg.attachment_name || null,
            status: 'published',
          });
        }

        // Clone quiz / midterm / final exam + all questions
        const quizList = Array.isArray(les.quizzes) ? les.quizzes : (les.quizzes ? [les.quizzes] : []);
        for (const q of quizList) {
          const { data: newQuiz } = await supabase
            .from('lesson_quizzes')
            .insert({
              lesson_id: newLes.id,
              passing_score_percentage: Number(q.passing_score_percentage) || 70,
              assessment_type: q.assessment_type || 'quiz',
              max_attempts: q.max_attempts || null,
              time_limit_minutes: q.time_limit_minutes || null,
              exam_date: null,
            })
            .select()
            .single();

          if (newQuiz?.id) {
            clonedQuizzesCount++;
            const sortedQs = [...(q.questions || [])].sort(
              (a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0)
            );
            if (sortedQs.length > 0) {
              await supabase.from('quiz_questions').insert(
                sortedQs.map((qq, qIdx) => ({
                  quiz_id: newQuiz.id,
                  question_text: qq.question_text,
                  options: qq.options || [],
                  correct_option_index: Number(qq.correct_option_index) || 0,
                  explanation: qq.explanation || null,
                  display_order: Number(qq.display_order) || qIdx + 1,
                }))
              );
            }
          }
        }
      }
    }

    // 4. Clone downloadable handouts & course resources (reuses same storage_path — 0 extra disk space)
    if (Array.isArray(srcResources) && srcResources.length > 0) {
      const resourceRows = srcResources.map((r) => ({
        course_id: newCourseId,
        lesson_id: r.lesson_id ? (lessonIdMap.get(r.lesson_id) || null) : null,
        title: r.title,
        section_name: r.section_name || 'General Resources',
        file_type: r.file_type || 'pdf',
        storage_path: r.storage_path,
        file_size_bytes: Number(r.file_size_bytes) || 0,
      }));
      const { error: resCloneErr } = await supabase.from('lesson_resources').insert(resourceRows);
      if (resCloneErr && /section_name/i.test(resCloneErr.message || '')) {
        await supabase.from('lesson_resources').insert(
          resourceRows.map(({ section_name, ...rest }) => rest)
        );
      }
    }

    await logAdminActivity({
      category: 'courses',
      actionType: 'create',
      entityType: 'course',
      entityId: newCourseId,
      summary: `Duplicated course "${src.title}" -> "${finalTitle}" (${clonedLessonsCount} lessons, ${clonedQuizzesCount} quizzes/exams, 0 student data copied)`,
      afterSnapshot: newCourse,
    });

    return {
      success: true,
      course: newCourse,
      clonedLessonsCount,
      clonedQuizzesCount,
      clonedResourcesCount: srcResources?.length || 0,
    };
  } catch (err) {
    console.error('Failed to duplicate course:', err);
    return { success: false, error: err?.message || 'Failed to duplicate course.' };
  }
}
