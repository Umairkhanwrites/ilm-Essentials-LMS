import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  BookOpen,
  Search,
  Users,
  Video,
  MapPin,
  Check,
  Trash2,
  GraduationCap,
  CheckSquare,
  Square,
  AlertCircle,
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
  const [selectedPathwayId, setSelectedPathwayId] = useState('');
  const [selectedSemester, setSelectedSemester] = useState(1);
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);
  const [deliveryMode, setDeliveryMode] = useState('online'); // 'online' | 'onsite'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [updatingEnrollmentId, setUpdatingEnrollmentId] = useState(null);

  // Reset modal state whenever opened — never pre-select a pathway by default
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setStudentSearch('');
    setSelectedStudentId(initialStudentId || '');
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
    if (!selectedPathwayId) return courses;
    const pid = selectedPathwayId.toLowerCase();
    const pSlug = (activePathwayObj?.slug || '').toLowerCase();
    return courses.filter((c) => {
      const cid = (c.pathway_id || c.category || '').toLowerCase();
      return cid === pid || (pSlug && cid === pSlug);
    });
  }, [courses, selectedPathwayId, activePathwayObj]);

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
    return (batches || []).filter(
      (b) =>
        (b.pathway_id || '').toLowerCase() === pid &&
        b.status !== 'archived' &&
        b.status !== 'completed'
    );
  }, [batches, selectedPathwayId]);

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

  const handleSwitchMode = async (enrollment) => {
    if (!onUpdateDeliveryMode || !enrollment?.id) return;
    const nextMode = enrollment.deliveryMode === 'onsite' ? 'online' : 'onsite';
    setUpdatingEnrollmentId(enrollment.id);
    try {
      await onUpdateDeliveryMode(enrollment.id, nextMode);
    } finally {
      setUpdatingEnrollmentId(null);
    }
  };

  const handleRemove = async (enrollment) => {
    if (!onRemoveEnrollment || !enrollment?.id) return;
    setUpdatingEnrollmentId(enrollment.id);
    try {
      await onRemoveEnrollment(enrollment.id);
    } finally {
      setUpdatingEnrollmentId(null);
    }
  };

  if (!isOpen) return null;

  const allPathwayCoursesSelected =
    pathwayCourses.length > 0 && pathwayCourses.every((c) => selectedCourseIds.includes(c.id));

  return (
    <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col border border-sand-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-sand-50 border-b border-sand-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <GraduationCap size={17} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink-900">Enroll Student in Course &amp; Pathway</h3>
              <p className="text-[11px] text-ink-500">
                Assign a student to a pathway, specific course(s), and their Online or On-site group.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-200/60 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Select Student */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-ink-800 block">
              1. Select Student *
            </label>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student by name, roll number, or email..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>
            <select
              required
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            >
              <option value="">-- Choose an existing student --</option>
              {filteredStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.rollNumber ? `[${s.rollNumber}] ` : ''}
                  {s.name} ({s.email})
                </option>
              ))}
            </select>
          </div>

          {/* Existing Enrollments for Selected Student */}
          {selectedStudent && Array.isArray(selectedStudent.enrollments) && selectedStudent.enrollments.length > 0 && (
            <div className="p-3.5 rounded-xl bg-sand-50/90 border border-sand-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-600">
                  Current Enrollments ({selectedStudent.enrollments.length})
                </span>
                <span className="text-[10px] text-ink-400">Click group badge to switch Online / On-site</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedStudent.enrollments.map((enr) => {
                  const isOnsite = enr.deliveryMode === 'onsite';
                  const isBusy = updatingEnrollmentId === enr.id;
                  return (
                    <div
                      key={enr.id || `${enr.courseId}-${enr.cohortId}`}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-white border border-sand-200 text-xs shadow-2xs"
                    >
                      <span className="font-semibold text-ink-800">{enr.courseTitle || enr.courseId}</span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSwitchMode(enr)}
                        title="Click to switch between Online and On-site group"
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                          isOnsite
                            ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                            : 'bg-sky-100 text-sky-900 hover:bg-sky-200'
                        }`}
                      >
                        {isOnsite ? <MapPin size={10} /> : <Video size={10} />}
                        {isOnsite ? 'On-site' : 'Online'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRemove(enr)}
                        title="Remove enrollment from this course"
                        className="p-0.5 rounded text-ink-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Academic Pathway & Batch/Intake */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-ink-800 block mb-1">
                2. Academic Pathway *
              </label>
              <select
                required
                value={selectedPathwayId}
                onChange={(e) => setSelectedPathwayId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="">-- Select Academic Pathway --</option>
                {pathways.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.type === 'cohort' ? 'Cohort Pathway' : 'Modular'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-ink-800 block mb-1">
                Intake / Batch {pathwayBatches.length > 0 ? '' : '(Auto)'}
              </label>
              <select
                value={selectedCohortId}
                onChange={(e) => setSelectedCohortId(e.target.value)}
                disabled={pathwayBatches.length === 0}
                className="w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white text-ink-800 disabled:bg-sand-100 disabled:text-ink-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              >
                {pathwayBatches.length === 0 ? (
                  <option value="">Default Active Batch</option>
                ) : (
                  pathwayBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* 3. Semester Selection (Cohort Program) OR Course Selection (Modular Pathway) */}
          {!selectedPathwayId ? (
            <div className="p-4 rounded-xl border border-dashed border-sand-300 bg-sand-50/70 text-center text-xs text-ink-500">
              Select an Academic Pathway above to choose a Semester or Course(s).
            </div>
          ) : isCohortPathway ? (
            <div className="space-y-3 p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <BookOpen size={13} className="text-emerald-700" />
                  3. Select Semester * (Full Program Bundle)
                </label>
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs border border-emerald-300 rounded-lg bg-white font-bold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  {availableSemesters.map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-emerald-900/80">
                <strong>{activePathwayObj?.name || 'Ilm Foundations'}</strong> is a semester-based program. Enrolling this student in <strong>Semester {selectedSemester}</strong> automatically enrolls them in all <strong>{cohortSemesterCourses.length}</strong> course(s) of this semester:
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
          <div className="space-y-2 p-3.5 rounded-xl bg-sand-50/70 border border-sand-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-ink-800 flex items-center gap-1.5">
                <BookOpen size={13} className="text-primary-700" />
                3. Select Course(s) * ({selectedCourseIds.length} selected)
              </label>
              {pathwayCourses.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleAllPathwayCourses}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-800 hover:text-primary-950 cursor-pointer"
                >
                  {allPathwayCoursesSelected ? <CheckSquare size={12} /> : <Square size={12} />}
                  {allPathwayCoursesSelected ? 'Clear Selection' : 'Select All in Pathway'}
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
                            {c.semester || 'Course'} · Course Format: <span className="capitalize">{c.classCategory || c.format || 'hybrid'}</span>
                          </div>
                        </div>
                      </div>
                      {alreadyEnrolled && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-sand-100 text-ink-600 font-semibold shrink-0 ml-2">
                          Already enrolled
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          )}

          {/* 4. Student Group / Delivery Mode */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-ink-800 flex items-center gap-1.5">
              <Users size={13} className="text-primary-700" />
              4. Student Group (Online vs. On-site) *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeliveryMode('online')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                  deliveryMode === 'online'
                    ? 'bg-sky-50 border-sky-400 ring-2 ring-sky-500/20'
                    : 'bg-white border-sand-200 hover:bg-sand-50'
                }`}
              >
                <div className={`p-1.5 rounded-lg shrink-0 ${deliveryMode === 'online' ? 'bg-sky-600 text-white' : 'bg-sand-100 text-ink-500'}`}>
                  <Video size={14} />
                </div>
                <div>
                  <div className="text-xs font-bold text-ink-900">Online Group</div>
                  <div className="text-[10px] text-ink-500 mt-0.5">Attends live remote sessions</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryMode('onsite')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                  deliveryMode === 'onsite'
                    ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-500/20'
                    : 'bg-white border-sand-200 hover:bg-sand-50'
                }`}
              >
                <div className={`p-1.5 rounded-lg shrink-0 ${deliveryMode === 'onsite' ? 'bg-amber-600 text-white' : 'bg-sand-100 text-ink-500'}`}>
                  <MapPin size={14} />
                </div>
                <div>
                  <div className="text-xs font-bold text-ink-900">On-site Group</div>
                  <div className="text-[10px] text-ink-500 mt-0.5">Attends in-person on campus</div>
                </div>
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-sand-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-ink-600 hover:text-ink-900 bg-sand-100 hover:bg-sand-200 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedStudentId || effectiveCourseIds.length === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Check size={14} />
              {isSubmitting
                ? 'Enrolling...'
                : isCohortPathway
                ? `Enroll in Semester ${selectedSemester} (${effectiveCourseIds.length} Courses · ${deliveryMode === 'onsite' ? 'On-site' : 'Online'})`
                : `Enroll in ${effectiveCourseIds.length || ''} Course${effectiveCourseIds.length === 1 ? '' : 's'} (${deliveryMode === 'onsite' ? 'On-site' : 'Online'})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
