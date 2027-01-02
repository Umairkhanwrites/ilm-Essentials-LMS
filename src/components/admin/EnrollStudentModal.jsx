import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  BookOpen,
  Search,
  Video,
  MapPin,
  Check,
  Trash2,
  GraduationCap,
  CheckSquare,
  Square,
  AlertCircle,
  ChevronDown,
  Layers,
} from 'lucide-react';

export default function EnrollStudentModal({
  isOpen,
  onClose,
  students = [],
  pathways = [],
  courses = [],
  batches = [],
  initialStudentId = '',
  onEnrollSubmit,
  onUpdateDeliveryMode,
  onRemoveEnrollment,
}) {
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId || '');

  const [selectedYear, setSelectedYear] = useState('');
  const [selectedPathwayId, setSelectedPathwayId] = useState('');
  const [selectedSemester, setSelectedSemester] = useState(1);
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);
  const [deliveryMode, setDeliveryMode] = useState('online'); // 'online' | 'onsite'

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [hasMadeImmediateChange, setHasMadeImmediateChange] = useState(false);
  const [updatingEnrollmentId, setUpdatingEnrollmentId] = useState(null);

  // Reset modal state whenever opened — never pre-select a pathway by default
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setStatusMsg('');
    setHasMadeImmediateChange(false);
    setStudentSearch('');
    setSelectedStudentId(initialStudentId || '');
    setSelectedYear('');
    setSelectedPathwayId('');
    setSelectedCohortId('');
    setSelectedCourseIds([]);
    setDeliveryMode('online');
  }, [isOpen, initialStudentId]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const filteredStudents = useMemo(() => {
    const term = studentSearch.trim().toLowerCase();
    if (!term) return students;
    return students.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(term) ||
        (s.email || '').toLowerCase().includes(term) ||
        (s.rollNumber || '').toLowerCase().includes(term)
    );
  }, [students, studentSearch]);

  const getCourseYear = (c) => Number(c?.academicYear ?? c?.academic_year ?? c?.year ?? 0) || null;

  const availableYears = useMemo(() => {
    const yrs = new Set();
    (courses || []).forEach((c) => {
      const cy = getCourseYear(c);
      if (cy && cy >= 2020) yrs.add(cy);
    });
    (pathways || []).forEach((p) => {
      const py = Number(p?.academicYear ?? p?.academic_year ?? p?.year ?? 0);
      if (py >= 2020) yrs.add(py);
    });
    (batches || []).forEach((b) => {
      if (b.start_date) {
        const y = Number(String(b.start_date).slice(0, 4));
        if (y >= 2020) yrs.add(y);
      }
    });
    if (yrs.size === 0) yrs.add(new Date().getFullYear());
    return Array.from(yrs).sort((a, b) => b - a);
  }, [courses, pathways, batches]);

  const yearFilteredPathways = useMemo(() => {
    if (!selectedYear) return pathways;
    const yr = Number(selectedYear);
    return pathways.filter((p) => {
      const pid = (p.id || '').toLowerCase();
      const pSlug = (p.slug || '').toLowerCase();
      const pYr = Number(p.academicYear ?? p.academic_year ?? p.year ?? 0) || null;
      if (pYr === yr) return true;
      const hasCourseInYear = (courses || []).some((c) => {
        const cPid = (c.pathway_id || c.category || '').toLowerCase();
        return (cPid === pid || (pSlug && cPid === pSlug)) && getCourseYear(c) === yr;
      });
      const hasBatchInYear = (batches || []).some((b) => {
        const bPid = (b.pathway_id || '').toLowerCase();
        const bYr = b.start_date ? Number(String(b.start_date).slice(0, 4)) : null;
        return (bPid === pid || (pSlug && bPid === pSlug)) && bYr === yr;
      });
      return hasCourseInYear || hasBatchInYear;
    });
  }, [pathways, courses, batches, selectedYear]);

  const activePathwayObj = useMemo(
    () => pathways.find((p) => p.id === selectedPathwayId || p.slug === selectedPathwayId) || null,
    [pathways, selectedPathwayId]
  );

  const isCohortPathway = useMemo(() => {
    if (!selectedPathwayId) return false;
    if (!activePathwayObj) return selectedPathwayId === 'foundations';
    return (
      activePathwayObj.type === 'cohort' ||
      activePathwayObj.programStructure === 'multi_semester' ||
      activePathwayObj.id === 'foundations' ||
      activePathwayObj.slug === 'foundations'
    );
  }, [activePathwayObj, selectedPathwayId]);

  const pathwayCourses = useMemo(() => {
    if (!selectedPathwayId) return [];
    const pid = selectedPathwayId.toLowerCase();
    const pSlug = (activePathwayObj?.slug || '').toLowerCase();
    return courses.filter((c) => {
      const cid = (c.pathway_id || c.category || '').toLowerCase();
      const matchesPathway = cid === pid || (pSlug && cid === pSlug);
      if (!matchesPathway) return false;
      const cYr = getCourseYear(c);
      if (selectedYear && cYr && cYr !== Number(selectedYear)) {
        return false;
      }
      return true;
    });
  }, [courses, selectedPathwayId, activePathwayObj, selectedYear]);

  const availableSemesters = useMemo(() => {
    const semSet = new Set();
    const declaredCount = Number(activePathwayObj?.semesters) || 1;
    for (let i = 1; i <= declaredCount; i++) semSet.add(i);
    pathwayCourses.forEach((c) => {
      const n = Number(c.semester_number) || parseInt(String(c.semester || '1').replace(/\D/g, ''), 10) || 1;
      semSet.add(n);
    });
    return Array.from(semSet).sort((a, b) => a - b);
  }, [activePathwayObj, pathwayCourses]);

  const cohortSemesterCourses = useMemo(() => {
    if (!isCohortPathway) return [];
    return pathwayCourses.filter((c) => {
      const n = Number(c.semester_number) || parseInt(String(c.semester || '1').replace(/\D/g, ''), 10) || 1;
      return n === Number(selectedSemester);
    });
  }, [isCohortPathway, pathwayCourses, selectedSemester]);

  const effectiveCourseIds = isCohortPathway
    ? cohortSemesterCourses.map((c) => c.id)
    : selectedCourseIds;

  const pathwayBatches = useMemo(() => {
    if (!selectedPathwayId) return [];
    const pid = selectedPathwayId.toLowerCase();
    return (batches || []).filter((b) => {
      if ((b.pathway_id || '').toLowerCase() !== pid) return false;
      if (b.status === 'archived' || b.status === 'completed') return false;
      if (selectedYear && b.start_date && Number(String(b.start_date).slice(0, 4)) !== Number(selectedYear)) {
        return false;
      }
      return true;
    });
  }, [batches, selectedPathwayId, selectedYear]);

  // Reset pathway if year filter excludes it
  useEffect(() => {
    if (selectedPathwayId && !yearFilteredPathways.some((p) => p.id === selectedPathwayId)) {
      setSelectedPathwayId('');
    }
  }, [selectedYear, yearFilteredPathways, selectedPathwayId]);

  // Auto-select first active batch & semester when pathway changes
  useEffect(() => {
    if (pathwayBatches.length > 0) {
      setSelectedCohortId(pathwayBatches[0].id);
    } else {
      setSelectedCohortId('');
    }
    setSelectedSemester(1);
    setSelectedCourseIds([]);
  }, [selectedPathwayId, pathwayBatches.length]);

  const existingCourseIdSet = useMemo(() => {
    const list = Array.isArray(selectedStudent?.enrollments) ? selectedStudent.enrollments : [];
    return new Set(list.map((e) => e.courseId || e.course_id).filter(Boolean));
  }, [selectedStudent]);

  const toggleCourse = (courseId) => {
    setSelectedCourseIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const handleToggleAllPathwayCourses = () => {
    const allIds = pathwayCourses.map((c) => c.id);
    const allSelected = allIds.length > 0 && allIds.every((id) => selectedCourseIds.includes(id));
    setSelectedCourseIds(allSelected ? [] : allIds);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedStudentId) {
      setErrorMsg('Please select a student to enroll.');
      return;
    }
    if (!selectedPathwayId) {
      setErrorMsg('Please select an academic pathway.');
      return;
    }
    if (effectiveCourseIds.length === 0) {
      setErrorMsg(
        isCohortPathway
          ? `No courses exist in Semester ${selectedSemester} of this pathway yet.`
          : 'Please select at least one course.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onEnrollSubmit({
        studentId: selectedStudentId,
        pathwayId: activePathwayObj?.id || selectedPathwayId,
        courseIds: effectiveCourseIds,
        cohortId: selectedCohortId || null,
        deliveryMode,
      });
      if (res && res.success === false) {
        setErrorMsg(res.error || 'Failed to enroll student.');
      } else {
        setSelectedCourseIds([]);
        onClose();
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unexpected error while enrolling student.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSwitchMode = async (item) => {
    if (!onUpdateDeliveryMode || !item?.enrollmentIds?.length) return;
    const nextMode = item.deliveryMode === 'onsite' ? 'online' : 'onsite';
    setUpdatingEnrollmentId(item.key);
    setErrorMsg('');
    try {
      await onUpdateDeliveryMode(item.enrollmentIds, nextMode);
      setStatusMsg(
        `Switched "${item.label}" to ${nextMode === 'onsite' ? 'On-site' : 'Online'} — saved automatically.`
      );
      setHasMadeImmediateChange(true);
    } finally {
      setUpdatingEnrollmentId(null);
    }
  };

  const handleRemove = async (item) => {
    if (!onRemoveEnrollment || !item?.enrollmentIds?.length) return;
    if (item.isCohortBundle && item.enrollmentIds.length > 1) {
      const confirmed = window.confirm(
        `Remove ${selectedStudent?.name || 'this student'} from ${item.label} (all ${item.enrollmentIds.length} courses)?`
      );
      if (!confirmed) return;
    }
    setUpdatingEnrollmentId(item.key);
    setErrorMsg('');
    try {
      await onRemoveEnrollment(item.enrollmentIds);
      setStatusMsg(
        `Removed "${item.label}" — saved automatically. Student account remains active.`
      );
      setHasMadeImmediateChange(true);
    } finally {
      setUpdatingEnrollmentId(null);
    }
  };

  if (!isOpen) return null;

  const allPathwayCoursesSelected =
    pathwayCourses.length > 0 && pathwayCourses.every((c) => selectedCourseIds.includes(c.id));

  const currentEnrollments = Array.isArray(selectedStudent?.enrollments)
    ? selectedStudent.enrollments
    : [];

  // Group cohort / semester-based programs into a single unified program item;
  // keep modular / standalone courses as individual items.
  const groupedEnrollments = (() => {
    const items = [];
    const cohortGroups = new Map();

    for (const enr of currentEnrollments) {
      const pth = pathways.find(
        (p) => p.id === enr.pathwayId || p.slug === enr.pathwayId
      );
      const isCohort =
        enr.pathwayType === 'cohort' ||
        pth?.type === 'cohort' ||
        pth?.programStructure === 'multi_semester' ||
        enr.pathwayId === 'foundations';

      if (isCohort) {
        const semNum = Number(enr.semesterNumber) || 1;
        const groupKey = `cohort_${enr.pathwayId || 'foundations'}_sem_${semNum}`;
        if (!cohortGroups.has(groupKey)) {
          const entry = {
            key: groupKey,
            isCohortBundle: true,
            label: `${enr.pathwayName || pth?.name || 'Ilm Foundations'} · Semester ${semNum}`,
            courseTitles: [],
            enrollmentIds: [],
            deliveryMode: enr.deliveryMode === 'onsite' ? 'onsite' : 'online',
          };
          cohortGroups.set(groupKey, entry);
          items.push(entry);
        }
        const entry = cohortGroups.get(groupKey);
        if (enr.id) entry.enrollmentIds.push(enr.id);
        if (enr.courseTitle) entry.courseTitles.push(enr.courseTitle);
      } else {
        items.push({
          key: enr.id || `${enr.courseId}-${enr.cohortId}`,
          isCohortBundle: false,
          label: enr.courseTitle || enr.courseId,
          courseTitles: [enr.courseTitle || enr.courseId],
          enrollmentIds: enr.id ? [enr.id] : [],
          deliveryMode: enr.deliveryMode === 'onsite' ? 'onsite' : 'online',
        });
      }
    }
    return items;
  })();

  const submitLabel = isSubmitting
    ? 'Enrolling...'
    : !selectedPathwayId || effectiveCourseIds.length === 0
    ? 'Enroll Student'
    : isCohortPathway
    ? `Enroll in Semester ${selectedSemester} (${effectiveCourseIds.length} ${effectiveCourseIds.length === 1 ? 'Course' : 'Courses'} · ${deliveryMode === 'onsite' ? 'On-site' : 'Online'})`
    : `Enroll in ${effectiveCourseIds.length} ${effectiveCourseIds.length === 1 ? 'Course' : 'Courses'} · ${deliveryMode === 'onsite' ? 'On-site' : 'Online'}`;

  return (
    <div className="fixed inset-0 bg-primary-950/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col border border-sand-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-sand-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <GraduationCap size={17} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink-900 font-heading leading-tight">
                Manage Course Enrollments
              </h3>
              <p className="text-[11px] text-ink-500 mt-0.5">
                Assign pathways, courses, and Online or On-site attendance groups
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <form id="enroll-student-form" onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Student Summary Card (when opened from a student row) OR Searchable Picker */}
          {selectedStudent && initialStudentId ? (
            <div className="p-3.5 rounded-xl bg-sand-50/90 border border-sand-200 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary-900/10 text-primary-900 font-bold text-xs flex items-center justify-center shrink-0">
                {(selectedStudent.name || 'S').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-ink-900 truncate">
                    {selectedStudent.name}
                  </span>
                  {selectedStudent.rollNumber && (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white text-ink-700 border border-sand-200">
                      {selectedStudent.rollNumber}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-ink-500 truncate mt-0.5">{selectedStudent.email}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-xs font-bold text-ink-800 block">Select Student</label>
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search by name, roll number, or email..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-sand-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600"
                />
              </div>
              <div className="relative">
                <select
                  required
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full appearance-none pl-3 pr-9 py-2.5 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 cursor-pointer"
                >
                  <option value="">Choose an existing student</option>
                  {filteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.rollNumber ? `[${s.rollNumber}] ` : ''}
                      {s.name} ({s.email})
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" />
              </div>
            </div>
          )}

          {/* Active Enrollments (Cohort programs grouped as one program; Modular courses individual) */}
          {selectedStudent && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                  Active Enrollments ({groupedEnrollments.length})
                </span>
                {groupedEnrollments.length > 0 && (
                  <span className="text-[10px] text-ink-400">Click group pill to switch Online / On-site</span>
                )}
              </div>

              {statusMsg && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                  <Check size={14} className="text-emerald-600 shrink-0" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {groupedEnrollments.length === 0 ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-sand-50 border border-dashed border-sand-300 text-xs text-ink-500">
                  Not enrolled in any course right now. The student account remains active and saved.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {groupedEnrollments.map((item) => {
                    const isOnsite = item.deliveryMode === 'onsite';
                    const isBusy = updatingEnrollmentId === item.key;
                    return (
                      <div
                        key={item.key}
                        title={
                          item.isCohortBundle
                            ? `Includes: ${item.courseTitles.join(', ')}`
                            : item.label
                        }
                        className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl bg-white border border-sand-200 text-xs shadow-2xs"
                      >
                        <span className="font-semibold text-ink-800">{item.label}</span>
                        {item.isCohortBundle && (
                          <span className="text-[10px] font-semibold text-ink-400">
                            ({item.enrollmentIds.length} {item.enrollmentIds.length === 1 ? 'course' : 'courses'})
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSwitchMode(item)}
                          title={
                            item.isCohortBundle
                              ? `Switch all ${item.enrollmentIds.length} courses between Online and On-site`
                              : 'Switch between Online and On-site'
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                            isOnsite
                              ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100'
                          }`}
                        >
                          {isOnsite ? <MapPin size={10} /> : <Video size={10} />}
                          {isOnsite ? 'On-site' : 'Online'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRemove(item)}
                          title={
                            item.isCohortBundle
                              ? `Remove entire ${item.label} program enrollment`
                              : 'Remove enrollment'
                          }
                          className="p-1 rounded-md text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Divider */}
          <div className="border-t border-sand-200 pt-4 space-y-4">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-500">
              <Layers size={12} className="text-primary-700" />
              <span>Add New Enrollment</span>
            </div>

            {/* Academic Year + Academic Pathway */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-ink-700 block mb-1.5">
                  Academic Year
                </label>
                <div className="relative">
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-full appearance-none pl-3 pr-8 py-2.5 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 cursor-pointer"
                  >
                    <option value="">All Years</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-ink-700 block mb-1.5">
                  Academic Pathway <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <select
                    required
                    value={selectedPathwayId}
                    onChange={(e) => setSelectedPathwayId(e.target.value)}
                    className="w-full appearance-none pl-3 pr-9 py-2.5 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 cursor-pointer"
                  >
                    <option value="">Select Academic Pathway</option>
                    {yearFilteredPathways.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" />
                </div>
              </div>
            </div>

            {/* Optional Intake / Batch — only displayed when the selected pathway actually has batches */}
            {selectedPathwayId && pathwayBatches.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-ink-700 block mb-1.5">
                  Intake / Batch
                </label>
                <div className="relative">
                  <select
                    value={selectedCohortId}
                    onChange={(e) => setSelectedCohortId(e.target.value)}
                    className="w-full appearance-none pl-3 pr-9 py-2.5 text-xs border border-sand-300 rounded-xl bg-white font-medium text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 cursor-pointer"
                  >
                    {pathwayBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" />
                </div>
              </div>
            )}

            {/* Semester Bundle (Cohort Pathway) OR Course Picker (Modular Pathway) */}
            {selectedPathwayId && (
              isCohortPathway ? (
                <div className="space-y-3 p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                      <BookOpen size={13} className="text-emerald-700" />
                      Semester Bundle
                    </label>
                    <div className="relative">
                      <select
                        value={selectedSemester}
                        onChange={(e) => setSelectedSemester(Number(e.target.value))}
                        className="appearance-none pl-3 pr-8 py-1.5 text-xs border border-emerald-300 rounded-lg bg-white font-bold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
                      >
                        {availableSemesters.map((sem) => (
                          <option key={sem} value={sem}>
                            Semester {sem}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-700" />
                    </div>
                  </div>
                  <p className="text-[11px] text-emerald-900/80 leading-relaxed">
                    Enrolling in <strong>Semester {selectedSemester}</strong> includes all{' '}
                    <strong>{cohortSemesterCourses.length}</strong> course(s) in this semester:
                  </p>
                  {cohortSemesterCourses.length === 0 ? (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      No courses are configured in Semester {selectedSemester} yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {cohortSemesterCourses.map((c) => (
                        <span
                          key={c.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-semibold text-ink-800"
                        >
                          <Check size={11} className="text-emerald-600" />
                          {c.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 p-4 rounded-xl bg-sand-50/70 border border-sand-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-ink-800 flex items-center gap-1.5">
                      <BookOpen size={13} className="text-primary-700" />
                      Select Course(s)
                      {selectedCourseIds.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-primary-900 text-white text-[10px] font-bold">
                          {selectedCourseIds.length}
                        </span>
                      )}
                    </label>
                    {pathwayCourses.length > 1 && (
                      <button
                        type="button"
                        onClick={handleToggleAllPathwayCourses}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-800 hover:text-primary-950 cursor-pointer"
                      >
                        {allPathwayCoursesSelected ? <CheckSquare size={12} /> : <Square size={12} />}
                        {allPathwayCoursesSelected ? 'Clear All' : 'Select All'}
                      </button>
                    )}
                  </div>

                  {pathwayCourses.length === 0 ? (
                    <p className="text-xs text-ink-500 py-3 text-center">
                      No courses found under this pathway yet.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {pathwayCourses.map((c) => {
                        const isChecked = selectedCourseIds.includes(c.id);
                        const alreadyEnrolled = existingCourseIdSet.has(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                : 'bg-white border-sand-200 text-ink-700 hover:bg-sand-50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleCourse(c.id)}
                                className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-500 cursor-pointer accent-emerald-700 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="truncate">{c.title}</div>
                                <div className="text-[10px] text-ink-400 font-normal">
                                  {c.semester || 'Course'} · <span className="capitalize">{c.classCategory || c.format || 'hybrid'}</span>
                                </div>
                              </div>
                            </div>
                            {alreadyEnrolled && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sand-100 text-ink-600 font-semibold shrink-0 ml-2">
                                Enrolled
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )
            )}

            {/* Delivery Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-700 block">
                Student Group
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliveryMode('online')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    deliveryMode === 'online'
                      ? 'bg-emerald-50/70 border-primary-800 ring-1 ring-primary-800/20'
                      : 'bg-white border-sand-200 hover:bg-sand-50'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      deliveryMode === 'online'
                        ? 'bg-primary-900 text-white'
                        : 'bg-sand-100 text-ink-500'
                    }`}
                  >
                    <Video size={14} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-ink-900">Online Group</div>
                    <div className="text-[10px] text-ink-500 truncate">Live remote sessions</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryMode('onsite')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    deliveryMode === 'onsite'
                      ? 'bg-amber-50/70 border-amber-500 ring-1 ring-amber-500/20'
                      : 'bg-white border-sand-200 hover:bg-sand-50'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      deliveryMode === 'onsite'
                        ? 'bg-amber-600 text-white'
                        : 'bg-sand-100 text-ink-500'
                    }`}
                  >
                    <MapPin size={14} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-ink-900">On-site Group</div>
                    <div className="text-[10px] text-ink-500 truncate">In-person on campus</div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* Pinned Footer */}
        <div className="px-6 py-3.5 bg-sand-50/70 border-t border-sand-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-ink-400">
            {hasMadeImmediateChange ? 'Changes to existing enrollments are already saved.' : ''}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 text-xs rounded-xl transition-colors cursor-pointer ${
                hasMadeImmediateChange && (!selectedPathwayId || effectiveCourseIds.length === 0)
                  ? 'font-bold text-white bg-primary-900 hover:bg-primary-800 shadow-xs'
                  : 'font-semibold text-ink-600 hover:text-ink-900 bg-white hover:bg-sand-100 border border-sand-200'
              }`}
            >
              {hasMadeImmediateChange ? 'Done' : 'Close'}
            </button>
            <button
              type="submit"
              form="enroll-student-form"
              disabled={isSubmitting || !selectedStudentId || !selectedPathwayId || effectiveCourseIds.length === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-primary-900 hover:bg-primary-800 disabled:opacity-45 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Check size={14} />
              <span>{submitLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
