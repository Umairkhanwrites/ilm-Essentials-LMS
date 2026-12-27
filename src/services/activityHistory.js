/**
 * Universal Admin Activity History, Snapshot Capture & Revert Engine
 *
 * Records every admin mutation in public.admin_activity_logs with full
 * before/after JSONB snapshots so accidental deletes, edits, bulk imports,
 * enrollments, billing actions, and access changes can be cleanly reversed.
 */

import { isSupabaseConfigured, supabase } from './supabase';

// Guard flag to prevent recursive logging while a revert is executing
let isRevertingNow = false;

export function isCurrentlyReverting() {
  return isRevertingNow;
}

/**
 * Resolve current logged-in admin actor from Supabase Auth session
 */
async function getCurrentActor() {
  try {
    const { data } = await supabase.auth.getUser();
    const u = data?.user;
    if (u) {
      return {
        actor_id: u.id,
        actor_name: u.user_metadata?.name || u.email?.split('@')[0] || 'Administrator',
        actor_email: u.email || '',
      };
    }
  } catch {
    // fallback
  }
  return {
    actor_id: null,
    actor_name: 'Administrator',
    actor_email: '',
  };
}

/**
 * Write a structured entry into public.admin_activity_logs
 */
export async function logAdminActivity({
  category = 'general',
  actionType = 'update',
  entityType = 'record',
  entityId = null,
  summary = 'Admin action performed',
  metadata = {},
  beforeSnapshot = null,
  afterSnapshot = null,
  isReversible = true,
  forceLog = false,
}) {
  if (!isSupabaseConfigured) return { success: false };
  if (isRevertingNow && !forceLog) return { success: true, skipped: true };

  try {
    const actor = await getCurrentActor();
    const { data, error } = await supabase
      .from('admin_activity_logs')
      .insert({
        ...actor,
        category,
        action_type: actionType,
        entity_type: entityType,
        entity_id: entityId ? String(entityId) : null,
        summary,
        metadata: metadata || {},
        before_snapshot: beforeSnapshot,
        after_snapshot: afterSnapshot,
        is_reversible: Boolean(isReversible),
      })
      .select()
      .single();

    if (error) {
      console.warn('Activity log insert note:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true, log: data };
  } catch (err) {
    console.warn('Activity log error:', err?.message || err);
    return { success: false, error: err?.message };
  }
}

/**
 * Fetch recent admin activity logs from PostgreSQL (lightweight list projection without heavy JSONB snapshots)
 */
export async function fetchAdminActivityLogs(limit = 500) {
  if (!isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from('admin_activity_logs')
      .select(
        'id, actor_id, actor_name, actor_email, category, action_type, entity_type, entity_id, summary, metadata, is_reversible, reverted_at, reverted_by_name, reverted_by_email, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('Failed to fetch admin activity logs:', err);
    return [];
  }
}

/**
 * Fetch a single activity log row including full before_snapshot and after_snapshot JSONB on demand
 */
export async function fetchAdminActivityLogById(logId) {
  if (!isSupabaseConfigured || !logId) return null;
  try {
    const { data, error } = await supabase
      .from('admin_activity_logs')
      .select('*')
      .eq('id', logId)
      .maybeSingle();
    if (error) throw error;
    return data || null;
  } catch (err) {
    console.error('Failed to fetch activity log details:', err);
    return null;
  }
}

// ============================================================================
// DEEP SNAPSHOT CAPTURE HELPERS (run right before destructive deletes / edits)
// ============================================================================

export async function captureRowSnapshot(table, id, idColumn = 'id') {
  if (!isSupabaseConfigured || !table || !id) return null;
  try {
    const { data } = await supabase.from(table).select('*').eq(idColumn, id).maybeSingle();
    return data || null;
  } catch {
    return null;
  }
}

/**
 * Capture a complete Course snapshot including all child records that CASCADE on delete:
 * course -> modules -> lessons -> quizzes -> quiz_questions -> assignments -> lesson_resources
 * + enrollments + schedule_slots + batch_course_instructors
 */
export async function captureCourseSnapshot(courseId) {
  if (!isSupabaseConfigured || !courseId) return null;
  try {
    const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).maybeSingle();
    if (!course) return null;

    const [
      { data: modules },
      { data: enrollments },
      { data: scheduleSlots },
      { data: batchInstructors },
      { data: courseAssignments },
      { data: courseResources },
    ] = await Promise.all([
      supabase.from('modules').select('*').eq('course_id', courseId),
      supabase.from('enrollments').select('*').eq('course_id', courseId),
      supabase.from('schedule_slots').select('*').eq('course_id', courseId),
      supabase.from('batch_course_instructors').select('*').eq('course_id', courseId),
      supabase.from('assignments').select('*').eq('course_id', courseId),
      supabase.from('lesson_resources').select('*').eq('course_id', courseId),
    ]);

    const moduleIds = (modules || []).map((m) => m.id);
    let lessons = [];
    let quizzes = [];
    let quizQuestions = [];

    if (moduleIds.length > 0) {
      const { data: lesRows } = await supabase.from('lessons').select('*').in('module_id', moduleIds);
      lessons = lesRows || [];
      const lessonIds = lessons.map((l) => l.id);
      if (lessonIds.length > 0) {
        const { data: qRows } = await supabase.from('lesson_quizzes').select('*').in('lesson_id', lessonIds);
        quizzes = qRows || [];
        const quizIds = quizzes.map((q) => q.id);
        if (quizIds.length > 0) {
          const { data: qqRows } = await supabase.from('quiz_questions').select('*').in('quiz_id', quizIds);
          quizQuestions = qqRows || [];
        }
      }
    }

    return {
      course,
      modules: modules || [],
      lessons,
      quizzes,
      quizQuestions,
      assignments: courseAssignments || [],
      lessonResources: courseResources || [],
      enrollments: enrollments || [],
      scheduleSlots: scheduleSlots || [],
      batchInstructors: batchInstructors || [],
    };
  } catch (err) {
    console.warn('captureCourseSnapshot warning:', err?.message);
    return null;
  }
}

/**
 * Capture a complete Lesson snapshot (lesson + quizzes + quiz_questions + assignment + lesson_resources)
 */
export async function captureLessonSnapshot(lessonId) {
  if (!isSupabaseConfigured || !lessonId) return null;
  try {
    const { data: lesson } = await supabase.from('lessons').select('*').eq('id', lessonId).maybeSingle();
    if (!lesson) return null;

    const [{ data: quizzes }, { data: assignments }, { data: lessonResources }] = await Promise.all([
      supabase.from('lesson_quizzes').select('*').eq('lesson_id', lessonId),
      supabase.from('assignments').select('*').eq('lesson_id', lessonId),
      supabase.from('lesson_resources').select('*').eq('lesson_id', lessonId),
    ]);

    let quizQuestions = [];
    const quizIds = (quizzes || []).map((q) => q.id);
    if (quizIds.length > 0) {
      const { data: qqRows } = await supabase.from('quiz_questions').select('*').in('quiz_id', quizIds);
      quizQuestions = qqRows || [];
    }

    return {
      lesson,
      quizzes: quizzes || [],
      quizQuestions,
      assignments: assignments || [],
      lessonResources: lessonResources || [],
    };
  } catch {
    return null;
  }
}

/**
 * Capture a Pathway snapshot (pathway + its batches)
 */
export async function capturePathwaySnapshot(pathwayId) {
  if (!isSupabaseConfigured || !pathwayId) return null;
  try {
    const [{ data: pathway }, { data: batches }] = await Promise.all([
      supabase.from('pathways').select('*').eq('id', pathwayId).maybeSingle(),
      supabase.from('batches').select('*').eq('pathway_id', pathwayId),
    ]);
    if (!pathway) return null;
    return { pathway, batches: batches || [] };
  } catch {
    return null;
  }
}

/**
 * Capture a Student snapshot (profile + enrollments + invoices + fee_installments)
 */
export async function captureStudentSnapshot(studentId) {
  if (!isSupabaseConfigured || !studentId) return null;
  try {
    const [
      { data: student },
      { data: enrollments },
      { data: invoices },
      { data: installments },
    ] = await Promise.all([
      supabase.from('students').select('*').eq('id', studentId).maybeSingle(),
      supabase.from('enrollments').select('*').eq('student_id', studentId),
      supabase.from('invoices').select('*').eq('student_id', studentId),
      supabase.from('fee_installments').select('*').eq('student_id', studentId),
    ]);
    if (!student) return null;
    return {
      student,
      enrollments: enrollments || [],
      invoices: invoices || [],
      installments: installments || [],
    };
  } catch {
    return null;
  }
}

/**
 * Capture an Attendance Session snapshot (session + attendance_records)
 */
export async function captureAttendanceSessionSnapshot(sessionId) {
  if (!isSupabaseConfigured || !sessionId) return null;
  try {
    const [{ data: session }, { data: records }] = await Promise.all([
      supabase.from('attendance_sessions').select('*').eq('id', sessionId).maybeSingle(),
      supabase.from('attendance_records').select('*').eq('session_id', sessionId),
    ]);
    if (!session) return null;
    return { session, records: records || [] };
  } catch {
    return null;
  }
}

/**
 * Capture an Installment + its parent Invoice snapshot (for billing reverts)
 */
export async function captureInstallmentAndInvoiceSnapshot(installmentId) {
  if (!isSupabaseConfigured || !installmentId) return null;
  try {
    const { data: installment } = await supabase
      .from('fee_installments')
      .select('*')
      .eq('id', installmentId)
      .maybeSingle();
    if (!installment) return null;

    const { data: invoice } = installment.invoice_id
      ? await supabase.from('invoices').select('*').eq('id', installment.invoice_id).maybeSingle()
      : { data: null };

    return { installment, invoice: invoice || null };
  } catch {
    return null;
  }
}

// ============================================================================
// UNIVERSAL REVERT ENGINE
// ============================================================================

function stripGeneratedInvoiceCols(inv) {
  if (!inv) return null;
  // balance is GENERATED ALWAYS AS (net_payable - paid_amount) STORED
  const { balance: _ignored, ...rest } = inv;
  return rest;
}

async function restoreCourseSnapshot(snap) {
  if (!snap?.course) throw new Error('Course snapshot is missing.');

  const { error: cErr } = await supabase.from('courses').upsert(snap.course, { onConflict: 'id' });
  if (cErr) throw cErr;

  if (Array.isArray(snap.modules) && snap.modules.length > 0) {
    const { error } = await supabase.from('modules').upsert(snap.modules, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.lessons) && snap.lessons.length > 0) {
    const { error } = await supabase.from('lessons').upsert(snap.lessons, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.quizzes) && snap.quizzes.length > 0) {
    const { error } = await supabase.from('lesson_quizzes').upsert(snap.quizzes, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.quizQuestions) && snap.quizQuestions.length > 0) {
    const { error } = await supabase.from('quiz_questions').upsert(snap.quizQuestions, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.assignments) && snap.assignments.length > 0) {
    const { error } = await supabase.from('assignments').upsert(snap.assignments, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.lessonResources) && snap.lessonResources.length > 0) {
    const { error } = await supabase.from('lesson_resources').upsert(snap.lessonResources, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.enrollments) && snap.enrollments.length > 0) {
    const { error } = await supabase
      .from('enrollments')
      .upsert(snap.enrollments, { onConflict: 'student_id,course_id,cohort_id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.scheduleSlots) && snap.scheduleSlots.length > 0) {
    const { error } = await supabase.from('schedule_slots').upsert(snap.scheduleSlots, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.batchInstructors) && snap.batchInstructors.length > 0) {
    const { error } = await supabase
      .from('batch_course_instructors')
      .upsert(snap.batchInstructors, { onConflict: 'cohort_id,course_id' });
    if (error) throw error;
  }
}

async function restoreLessonSnapshot(snap) {
  if (!snap?.lesson) throw new Error('Lesson snapshot is missing.');
  const { error: lErr } = await supabase.from('lessons').upsert(snap.lesson, { onConflict: 'id' });
  if (lErr) throw lErr;

  if (Array.isArray(snap.quizzes) && snap.quizzes.length > 0) {
    const { error } = await supabase.from('lesson_quizzes').upsert(snap.quizzes, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.quizQuestions) && snap.quizQuestions.length > 0) {
    const { error } = await supabase.from('quiz_questions').upsert(snap.quizQuestions, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.assignments) && snap.assignments.length > 0) {
    const { error } = await supabase.from('assignments').upsert(snap.assignments, { onConflict: 'id' });
    if (error) throw error;
  }
  if (Array.isArray(snap.lessonResources) && snap.lessonResources.length > 0) {
    const { error } = await supabase.from('lesson_resources').upsert(snap.lessonResources, { onConflict: 'id' });
    if (error) throw error;
  }
}

/**
 * Execute a clean revert of any logged admin activity.
 * @param {object} logRow - Row from public.admin_activity_logs
 * @param {object} options - Optional mode (e.g. { bulkMode: 'enrollments_only' | 'full_rollback' })
 */
export async function revertAdminActivitySupabase(logRow, options = {}) {
  if (!isSupabaseConfigured || !logRow?.id) {
    return { success: false, error: 'Invalid activity log record.' };
  }
  if (!logRow.is_reversible) {
    return { success: false, error: 'This action is marked as non-reversible.' };
  }
  if (logRow.reverted_at) {
    return { success: false, error: 'This action has already been reverted.' };
  }

  isRevertingNow = true;
  let revertNote = '';

  try {
    const { entity_type: entityType, action_type: actionType, entity_id: entityId } = logRow;
    const before = logRow.before_snapshot;
    const after = logRow.after_snapshot;

    // 1. BULK CSV UPLOAD & ENROLL
    if (entityType === 'bulk_students' || actionType === 'bulk_import') {
      const bulkMode = options.bulkMode || 'enrollments_only';
      const enrollmentIds = Array.isArray(after?.created_enrollment_ids) ? after.created_enrollment_ids : [];
      const studentIds = Array.isArray(after?.created_student_ids) ? after.created_student_ids : [];

      if (enrollmentIds.length > 0) {
        const { error } = await supabase.from('enrollments').delete().in('id', enrollmentIds);
        if (error) throw error;
      }

      if (bulkMode === 'full_rollback' && studentIds.length > 0) {
        for (const sid of studentIds) {
          await supabase.functions.invoke('provision-student', {
            body: { action: 'delete', id: sid },
          });
        }
        revertNote = `Removed ${enrollmentIds.length} enrollments and deleted ${studentIds.length} newly created student accounts.`;
      } else {
        revertNote = `Removed ${enrollmentIds.length} enrollments (student accounts kept intact).`;
      }
    }

    // 2. COURSE (create / update / delete / status_change)
    else if (entityType === 'course') {
      if (actionType === 'delete') {
        await restoreCourseSnapshot(before);
        revertNote = `Restored course "${before?.course?.title || entityId}" with all modules, lessons, handouts, and enrollments.`;
      } else if (actionType === 'create') {
        const { error } = await supabase.from('courses').delete().eq('id', entityId || after?.course?.id || after?.id);
        if (error) throw error;
        revertNote = 'Removed newly created course.';
      } else if (before?.course || before?.id) {
        const row = before.course || before;
        const { error } = await supabase.from('courses').upsert(row, { onConflict: 'id' });
        if (error) throw error;
        revertNote = 'Restored previous course details/status.';
      }
    }

    // 3. PATHWAY (create / update / delete)
    else if (entityType === 'pathway') {
      if (actionType === 'delete' && before?.pathway) {
        const { error: pErr } = await supabase.from('pathways').upsert(before.pathway, { onConflict: 'id' });
        if (pErr) throw pErr;
        if (Array.isArray(before.batches) && before.batches.length > 0) {
          const { error: bErr } = await supabase.from('batches').upsert(before.batches, { onConflict: 'id' });
          if (bErr) throw bErr;
        }
        revertNote = `Restored academic pathway "${before.pathway.name}".`;
      } else if (actionType === 'create') {
        const { error } = await supabase.from('pathways').delete().eq('id', entityId || after?.id);
        if (error) throw error;
        revertNote = 'Removed newly created academic pathway.';
      } else if (before?.id || before?.pathway?.id) {
        const row = before.pathway || before;
        const { error } = await supabase.from('pathways').upsert(row, { onConflict: 'id' });
        if (error) throw error;
        revertNote = 'Restored previous academic pathway settings.';
      }
    }

    // 4. BATCH / INTAKE (create / update / delete)
    else if (entityType === 'batch') {
      if (actionType === 'delete' && before) {
        const { error } = await supabase.from('batches').upsert(before, { onConflict: 'id' });
        if (error) throw error;
        revertNote = `Restored intake "${before.name}".`;
      } else if (actionType === 'create') {
        const { error } = await supabase.from('batches').delete().eq('id', entityId || after?.id);
        if (error) throw error;
        revertNote = 'Removed newly created intake.';
      } else if (before) {
        const { error } = await supabase.from('batches').upsert(before, { onConflict: 'id' });
        if (error) throw error;
        revertNote = 'Restored previous intake details.';
      }
    }

    // 5. ENROLLMENT (enroll / unenroll / switch_group)
    else if (entityType === 'enrollment') {
      if (actionType === 'enroll' || actionType === 'create') {
        const ids = Array.isArray(after?.enrollment_ids)
          ? after.enrollment_ids
          : after?.id
          ? [after.id]
          : entityId
          ? [entityId]
          : [];
        if (ids.length > 0) {
          const { error } = await supabase.from('enrollments').delete().in('id', ids);
          if (error) throw error;
        }
        revertNote = `Removed ${ids.length} enrollment(s).`;
      } else if (actionType === 'delete' || actionType === 'unenroll') {
        if (!before) throw new Error('Previous enrollment snapshot missing.');
        const { error } = await supabase
          .from('enrollments')
          .upsert(before, { onConflict: 'student_id,course_id,cohort_id' });
        if (error) throw error;
        revertNote = 'Restored removed course enrollment.';
      } else if (actionType === 'update' && before?.id) {
        const { error } = await supabase
          .from('enrollments')
          .update({ delivery_mode: before.delivery_mode, status: before.status })
          .eq('id', before.id);
        if (error) throw error;
        revertNote = `Restored enrollment group to "${before.delivery_mode}".`;
      }
    }

    // 6. STUDENT (delete / video_restriction / bulk_video_restriction)
    else if (entityType === 'student') {
      if (actionType === 'delete' && before?.student) {
        const s = before.student;
        const tempPass = `Restore#${Math.floor(1000 + Math.random() * 9000)}`;
        const { data: provData, error: provErr } = await supabase.functions.invoke('provision-student', {
          body: {
            email: s.email,
            password: tempPass,
            must_change_password: true,
            name: s.name,
            phone: s.phone,
            gender: s.gender,
            city: s.city,
            country: s.country,
            timezone: s.timezone,
            date_of_birth: s.date_of_birth,
            cnic: s.cnic,
            guardian_name: s.guardian_name,
            guardian_phone: s.guardian_phone,
            cohort_id: s.cohort_id,
            format: s.format,
            is_video_restricted: s.is_video_restricted,
          },
        });
        if (provErr) throw provErr;
        const restoredId = provData?.student?.id;
        if (restoredId && Array.isArray(before.enrollments) && before.enrollments.length > 0) {
          const remappedEnrolls = before.enrollments.map(({ id: _oldId, ...e }) => ({
            ...e,
            student_id: restoredId,
          }));
          await supabase
            .from('enrollments')
            .upsert(remappedEnrolls, { onConflict: 'student_id,course_id,cohort_id' });
        }
        revertNote = `Restored student "${s.name}" (${s.email}) and ${before.enrollments?.length || 0} enrollments. Temporary password: ${tempPass}`;
      } else if (actionType === 'video_restriction' && before?.id) {
        const { error } = await supabase
          .from('students')
          .update({ is_video_restricted: Boolean(before.is_video_restricted) })
          .eq('id', before.id);
        if (error) throw error;
        revertNote = `Restored video access state (${before.is_video_restricted ? 'Restricted' : 'Active'}).`;
      } else if (actionType === 'bulk_video_restriction' && Array.isArray(before?.students)) {
        for (const st of before.students) {
          await supabase
            .from('students')
            .update({ is_video_restricted: Boolean(st.is_video_restricted) })
            .eq('id', st.id);
        }
        revertNote = `Restored video access state for ${before.students.length} students.`;
      }
    }

    // 7. LESSON (create / update / delete)
    else if (entityType === 'lesson') {
      if (actionType === 'delete') {
        await restoreLessonSnapshot(before);
        revertNote = `Restored lesson "${before?.lesson?.title || entityId}".`;
      } else if (actionType === 'create') {
        const { error } = await supabase.from('lessons').delete().eq('id', entityId || after?.lesson?.id || after?.id);
        if (error) throw error;
        revertNote = 'Removed newly published lesson.';
      } else if (before?.lesson) {
        await restoreLessonSnapshot(before);
        revertNote = `Restored previous version of lesson "${before.lesson.title}".`;
      }
    }

    // 8. ASSIGNMENT (create / update / delete)
    else if (entityType === 'assignment') {
      if (actionType === 'delete' && before) {
        const { error } = await supabase.from('assignments').upsert(before, { onConflict: 'id' });
        if (error) throw error;
        revertNote = `Restored assignment "${before.title}".`;
      } else if (actionType === 'create') {
        const { error } = await supabase.from('assignments').delete().eq('id', entityId || after?.id);
        if (error) throw error;
        revertNote = 'Removed newly created assignment.';
      } else if (before) {
        const { error } = await supabase.from('assignments').upsert(before, { onConflict: 'id' });
        if (error) throw error;
        revertNote = 'Restored previous assignment settings.';
      }
    }

    // 9. HANDOUT / LESSON RESOURCE (create / delete)
    else if (entityType === 'handout') {
      if (actionType === 'delete' && before) {
        const { error } = await supabase.from('lesson_resources').upsert(before, { onConflict: 'id' });
        if (error) throw error;
        revertNote = `Restored handout "${before.title}".`;
      } else if (actionType === 'create') {
        const { error } = await supabase.from('lesson_resources').delete().eq('id', entityId || after?.id);
        if (error) throw error;
        revertNote = 'Removed newly published handout.';
      }
    }

    // 10. ATTENDANCE SESSION (create / update / delete)
    else if (entityType === 'attendance_session') {
      if (actionType === 'delete' && before?.session) {
        const { error: sErr } = await supabase.from('attendance_sessions').upsert(before.session, { onConflict: 'id' });
        if (sErr) throw sErr;
        if (Array.isArray(before.records) && before.records.length > 0) {
          await supabase.from('attendance_records').upsert(before.records, { onConflict: 'session_id,student_id' });
        }
        revertNote = `Restored attendance session (${before.session.session_date}).`;
      } else if (actionType === 'create') {
        const { error } = await supabase.from('attendance_sessions').delete().eq('id', entityId || after?.id);
        if (error) throw error;
        revertNote = 'Removed attendance session.';
      } else if (before?.session) {
        await supabase.from('attendance_sessions').upsert(before.session, { onConflict: 'id' });
        await supabase.from('attendance_records').delete().eq('session_id', before.session.id);
        if (Array.isArray(before.records) && before.records.length > 0) {
          await supabase.from('attendance_records').upsert(before.records, { onConflict: 'session_id,student_id' });
        }
        revertNote = 'Restored previous attendance session records.';
      }
    }

    // 11. ACCOUNTS: INSTALLMENT & INVOICE ACTIONS (approve / reject / void / discount)
    else if (entityType === 'installment') {
      if (before?.installment) {
        const { error: iErr } = await supabase
          .from('fee_installments')
          .upsert(before.installment, { onConflict: 'id' });
        if (iErr) throw iErr;
      }
      if (before?.invoice) {
        const { error: invErr } = await supabase
          .from('invoices')
          .upsert(stripGeneratedInvoiceCols(before.invoice), { onConflict: 'id' });
        if (invErr) throw invErr;
      }
      revertNote = 'Restored previous installment and invoice ledger state.';
    } else if (entityType === 'invoice') {
      if (actionType === 'create') {
        const { error } = await supabase.from('invoices').delete().eq('id', entityId || after?.id);
        if (error) throw error;
        revertNote = 'Removed newly created invoice.';
      } else if (before) {
        const { error } = await supabase
          .from('invoices')
          .upsert(stripGeneratedInvoiceCols(before), { onConflict: 'id' });
        if (error) throw error;
        revertNote = 'Restored previous invoice amounts and discount.';
      }
    }

    // 12. GENERIC SINGLE-ROW ENTITIES (instructor, library_item, quote, schedule_slot, access_override)
    else {
      const tableMap = {
        instructor: 'instructors',
        library_item: 'library_items',
        quote: 'daily_quotes',
        schedule_slot: 'schedule_slots',
        access_override: 'lesson_access_overrides',
      };
      const table = tableMap[entityType];
      if (!table) {
        throw new Error(`Unsupported revert entity type: ${entityType}`);
      }

      if (actionType === 'delete' && before) {
        const { error } = await supabase.from(table).upsert(before, { onConflict: 'id' });
        if (error) throw error;
        revertNote = `Restored deleted ${entityType.replace('_', ' ')}.`;
      } else if (actionType === 'create') {
        const targetId = entityId || after?.id;
        const { error } = await supabase.from(table).delete().eq('id', targetId);
        if (error) throw error;
        revertNote = `Removed newly created ${entityType.replace('_', ' ')}.`;
      } else if (before) {
        const { error } = await supabase.from(table).upsert(before, { onConflict: 'id' });
        if (error) throw error;
        revertNote = `Restored previous ${entityType.replace('_', ' ')} state.`;
      } else {
        throw new Error('No before-snapshot available to restore.');
      }
    }

    // Mark original log row as reverted
    const actor = await getCurrentActor();
    await supabase
      .from('admin_activity_logs')
      .update({
        reverted_at: new Date().toISOString(),
        reverted_by_name: actor.actor_name,
        reverted_by_email: actor.actor_email,
      })
      .eq('id', logRow.id);

    // Log the revert itself (non-reversible audit trail)
    await logAdminActivity({
      category: logRow.category,
      actionType: 'revert',
      entityType: logRow.entity_type,
      entityId: logRow.entity_id,
      summary: `Reverted: ${logRow.summary}${revertNote ? ` — ${revertNote}` : ''}`,
      metadata: { reverted_log_id: logRow.id, ...options },
      isReversible: false,
      forceLog: true,
    });

    return { success: true, message: revertNote || 'Action reverted successfully.' };
  } catch (err) {
    console.error('Revert failed:', err);
    return { success: false, error: err?.message || 'Failed to revert action.' };
  } finally {
    isRevertingNow = false;
  }
}

/**
 * Pre-Revert Safety & Conflict Check (Dry-Run)
 * Verifies required parent/target records exist and checks if newer conflicting
 * actions occurred on the same entity after this log entry.
 * Returns: { status: 'safe' | 'warning' | 'blocked', reasons: string[], newerLogs: Array }
 */
export async function checkRevertSafetySupabase(logRow) {
  if (!isSupabaseConfigured || !logRow) {
    return { status: 'blocked', reasons: ['Invalid history entry.'], newerLogs: [] };
  }
  if (!logRow.is_reversible) {
    return { status: 'blocked', reasons: ['This action is marked as non-reversible.'], newerLogs: [] };
  }
  if (logRow.reverted_at) {
    return { status: 'blocked', reasons: ['This action has already been reverted.'], newerLogs: [] };
  }

  const blockedReasons = [];
  const warningReasons = [];
  let newerLogs = [];

  const { entity_type: entityType, action_type: actionType, entity_id: entityId } = logRow;
  const before = logRow.before_snapshot;
  const after = logRow.after_snapshot;

  const rowExists = async (table, col, val) => {
    if (!val) return false;
    const { data, error } = await supabase.from(table).select(col).eq(col, val).maybeSingle();
    return !error && Boolean(data);
  };

  try {
    // 1. Check for required parent / target records
    if (entityType === 'lesson') {
      if (actionType === 'delete' || actionType === 'update') {
        const modId = before?.lesson?.module_id;
        const crsId = before?.module?.course_id || before?.course_id;
        if (crsId && !(await rowExists('courses', 'id', crsId))) {
          blockedReasons.push(
            'Cannot restore this lesson because its parent course no longer exists. Restore the deleted course from History first.'
          );
        } else if (modId && !(await rowExists('modules', 'id', modId)) && !before?.module) {
          blockedReasons.push(
            'Cannot restore this lesson because its parent module no longer exists. Restore the parent course first.'
          );
        }
      } else if (actionType === 'create') {
        const targetId = entityId || after?.lesson?.id || after?.id;
        if (targetId && !(await rowExists('lessons', 'id', targetId))) {
          blockedReasons.push('This lesson has already been deleted, so there is nothing left to undo.');
        }
      }
    } else if (entityType === 'assignment') {
      if (actionType === 'delete') {
        if (before?.course_id && !(await rowExists('courses', 'id', before.course_id))) {
          blockedReasons.push(
            'Cannot restore this assignment because its parent course was deleted. Restore the course from History first.'
          );
        }
      } else if (actionType === 'create' || actionType === 'update') {
        const targetId = entityId || after?.id || before?.id;
        if (targetId && !(await rowExists('assignments', 'id', targetId))) {
          blockedReasons.push('This assignment no longer exists.');
        }
      }
    } else if (entityType === 'handout') {
      if (actionType === 'delete') {
        if (before?.course_id && !(await rowExists('courses', 'id', before.course_id))) {
          blockedReasons.push(
            'Cannot restore this handout because its parent course was deleted. Restore the course from History first.'
          );
        } else if (before?.lesson_id && !(await rowExists('lessons', 'id', before.lesson_id))) {
          blockedReasons.push(
            'Cannot restore this handout because its parent lesson was deleted. Restore the lesson from History first.'
          );
        }
      } else if (actionType === 'create') {
        const targetId = entityId || after?.id;
        if (targetId && !(await rowExists('lesson_resources', 'id', targetId))) {
          blockedReasons.push('This handout has already been deleted.');
        }
      }
    } else if (entityType === 'enrollment') {
      if (actionType === 'unenroll' && before) {
        const hasStudent = await rowExists('students', 'id', before.student_id);
        const hasCourse = await rowExists('courses', 'id', before.course_id);
        if (!hasStudent) {
          blockedReasons.push(
            'Cannot restore this enrollment because the student account no longer exists. Restore the student first.'
          );
        }
        if (!hasCourse) {
          blockedReasons.push(
            'Cannot restore this enrollment because the course no longer exists. Restore the course first.'
          );
        }
      } else if (actionType === 'update' && before?.id) {
        if (!(await rowExists('enrollments', 'id', before.id))) {
          blockedReasons.push('This enrollment record no longer exists (the student may have been unenrolled).');
        }
      }
    } else if (entityType === 'student') {
      if (actionType === 'video_restriction' && before?.id) {
        if (!(await rowExists('students', 'id', before.id))) {
          blockedReasons.push('This student account no longer exists. Restore the deleted student first if needed.');
        }
      } else if (actionType === 'delete' && before?.student?.email) {
        if (await rowExists('students', 'email', before.student.email)) {
          blockedReasons.push(
            `An active student account with email "${before.student.email}" already exists.`
          );
        }
      }
    } else if (entityType === 'course') {
      if (actionType === 'create' || actionType === 'update') {
        const targetId = entityId || after?.id || before?.course?.id || before?.id;
        if (targetId && !(await rowExists('courses', 'id', targetId))) {
          blockedReasons.push('This course no longer exists (it was deleted later).');
        }
      } else if (actionType === 'delete') {
        const targetId = before?.course?.id || entityId;
        if (targetId && (await rowExists('courses', 'id', targetId))) {
          blockedReasons.push('This course already exists (it may have already been restored).');
        }
      }
    } else if (entityType === 'pathway') {
      if (actionType === 'create' || actionType === 'update') {
        const targetId = entityId || after?.id || before?.id;
        if (targetId && !(await rowExists('pathways', 'id', targetId))) {
          blockedReasons.push('This academic pathway no longer exists.');
        }
      }
    } else if (entityType === 'bulk_students' && actionType === 'bulk_import') {
      const enrIds = Array.isArray(after?.created_enrollment_ids) ? after.created_enrollment_ids : [];
      const stdIds = Array.isArray(after?.created_student_ids) ? after.created_student_ids : [];
      let remainingEnr = 0;
      let remainingStd = 0;
      if (enrIds.length > 0) {
        const { count } = await supabase
          .from('enrollments')
          .select('id', { count: 'exact', head: true })
          .in('id', enrIds);
        remainingEnr = count || 0;
      }
      if (stdIds.length > 0) {
        const { count } = await supabase
          .from('students')
          .select('id', { count: 'exact', head: true })
          .in('id', stdIds);
        remainingStd = count || 0;
      }
      if (remainingEnr === 0 && remainingStd === 0) {
        blockedReasons.push('All students and enrollments from this bulk upload have already been removed.');
      }
    }

    // 2. Check for newer non-reverted actions on the same entity (conflict warning)
    if (blockedReasons.length === 0 && entityType && entityId && logRow.created_at) {
      const { data: later } = await supabase
        .from('admin_activity_logs')
        .select('id, summary, action_type, actor_name, created_at')
        .eq('entity_type', entityType)
        .eq('entity_id', String(entityId))
        .neq('id', logRow.id)
        .neq('action_type', 'revert')
        .is('reverted_at', null)
        .gt('created_at', logRow.created_at)
        .order('created_at', { ascending: false })
        .limit(5);

      if (Array.isArray(later) && later.length > 0) {
        newerLogs = later;
        warningReasons.push(
          `${later.length} newer action${later.length === 1 ? ' was' : 's were'} performed on this item after this event. Reverting may overwrite those later changes.`
        );
      }
    }
  } catch (err) {
    console.warn('Pre-revert safety check note:', err?.message || err);
  }

  if (blockedReasons.length > 0) {
    return { status: 'blocked', reasons: blockedReasons, newerLogs };
  }
  if (warningReasons.length > 0) {
    return { status: 'warning', reasons: warningReasons, newerLogs };
  }
  return {
    status: 'safe',
    reasons: ['All required records are intact and no newer conflicting actions were detected.'],
    newerLogs: [],
  };
}
