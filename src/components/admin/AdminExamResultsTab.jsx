import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Award,
  Download,
  Search,
  Loader2,
  RotateCcw,
  CheckCircle2,
  XCircle,
  BookOpen,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../services/supabase';

function getGradeLetter(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

export default function AdminExamResultsTab({ courses = [], pathways = [] }) {
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedPathwayId, setSelectedPathwayId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'quiz' | 'midterm' | 'final'
  const [lessonFilter, setLessonFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [resettingId, setResettingId] = useState(null);

  const availableYears = useMemo(() => {
    const yrs = new Set();
    (courses || []).forEach((c) => {
      const y = Number(c.academic_year || c.academicYear || c.year);
      if (y >= 2020) yrs.add(y);
    });
    if (yrs.size === 0) yrs.add(new Date().getFullYear());
    return Array.from(yrs).sort((a, b) => b - a);
  }, [courses]);

  const filteredCourses = useMemo(() => {
    return (courses || []).filter((c) => {
      if (selectedYear && Number(c.academic_year || c.academicYear || c.year) !== Number(selectedYear)) {
        return false;
      }
      if (selectedPathwayId && (c.pathway_id || c.category) !== selectedPathwayId) {
        return false;
      }
      return true;
    });
  }, [courses, selectedYear, selectedPathwayId]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  const fetchResults = useCallback(async () => {
    if (!isSupabaseConfigured || !selectedCourseId) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_course_exam_results', {
        p_course_id: selectedCourseId,
      });
      if (error) throw error;
      setResults(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Admin exam results load note:', err?.message);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId]);

  useEffect(() => {
    setLessonFilter('all');
    fetchResults();
  }, [fetchResults]);

  const uniqueAssessments = useMemo(() => {
    return Array.from(new Map(results.map((r) => [r.lesson_id, r.lesson_title])).entries());
  }, [results]);

  const filteredResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return results.filter((r) => {
      if (typeFilter !== 'all' && (r.assessment_type || 'quiz') !== typeFilter) return false;
      if (lessonFilter !== 'all' && r.lesson_id !== lessonFilter) return false;
      if (q) {
        const hay = `${r.student_name || ''} ${r.student_email || ''} ${r.roll_number || ''} ${r.lesson_title || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [results, typeFilter, lessonFilter, searchTerm]);

  const stats = useMemo(() => {
    const total = filteredResults.length;
    const uniqueStudents = new Set(filteredResults.map((r) => r.student_id)).size;
    const avg =
      total > 0
        ? Math.round(
            filteredResults.reduce((acc, r) => acc + (Number(r.score_percentage) || 0), 0) / total
          )
        : 0;
    const passRate =
      total > 0
        ? Math.round((filteredResults.filter((r) => r.passed).length / total) * 100)
        : 0;
    return { total, uniqueStudents, avg, passRate };
  }, [filteredResults]);

  const handleResetAttempt = async (row) => {
    if (
      !window.confirm(
        `Reset this attempt for ${row.student_name} on "${row.lesson_title}" (${row.score_percentage}%)? This removes the attempt so the student can retake the exam.`
      )
    ) {
      return;
    }
    setResettingId(row.attempt_id);
    try {
      const { error } = await supabase.from('quiz_attempts').delete().eq('id', row.attempt_id);
      if (error) throw error;
      await fetchResults();
    } catch (err) {
      alert(err?.message || 'Failed to reset attempt.');
    } finally {
      setResettingId(null);
    }
  };

  const handleExportCsv = () => {
    if (filteredResults.length === 0) return;
    const headers = [
      'Student Name',
      'Roll Number',
      'Email',
      'Course',
      'Assessment',
      'Type',
      'Correct',
      'Total Questions',
      'Score %',
      'Grade',
      'Status',
      'Submitted At',
    ];
    const rows = filteredResults.map((r) => [
      `"${String(r.student_name || '').replace(/"/g, '""')}"`,
      `"${String(r.roll_number || '').replace(/"/g, '""')}"`,
      `"${String(r.student_email || '').replace(/"/g, '""')}"`,
      `"${String(selectedCourse?.title || selectedCourseId).replace(/"/g, '""')}"`,
      `"${String(r.lesson_title || '').replace(/"/g, '""')}"`,
      r.assessment_type || 'quiz',
      r.correct_count,
      r.total_questions,
      `${r.score_percentage}%`,
      getGradeLetter(Number(r.score_percentage) || 0),
      r.passed ? 'Passed' : 'Needs Review',
      r.created_at ? new Date(r.created_at).toLocaleString() : '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(selectedCourse?.title || 'exam').replace(/[^a-z0-9]+/gi, '_')}_results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-2xl border border-sand-200 p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-sand-200">
        <div>
          <h2 className="text-lg font-bold font-heading text-ink-900">Exam &amp; Quiz Results</h2>
          <p className="text-xs text-ink-500 mt-0.5">
            Select a course to inspect student grades for Quizzes, Midterm Exams, and Final Exams.
          </p>
        </div>

        <button
          type="button"
          disabled={filteredResults.length === 0}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-45 self-start sm:self-auto"
        >
          <Download size={14} />
          <span>Export Gradebook CSV</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <select
          value={selectedYear}
          onChange={(e) => {
            setSelectedYear(e.target.value);
            setSelectedCourseId('');
          }}
          className="px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-800"
        >
          <option value="">All Academic Years</option>
          {availableYears.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>

        <select
          value={selectedPathwayId}
          onChange={(e) => {
            setSelectedPathwayId(e.target.value);
            setSelectedCourseId('');
          }}
          className="px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-800"
        >
          <option value="">All Pathways</option>
          {(pathways || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={selectedCourseId}
          onChange={(e) => setSelectedCourseId(e.target.value)}
          className="px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white font-bold text-primary-900"
        >
          <option value="">Select Course *</option>
          {filteredCourses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          disabled={!selectedCourseId}
          className="px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-800 disabled:bg-sand-100 disabled:text-ink-400"
        >
          <option value="all">All Types</option>
          <option value="quiz">Quizzes</option>
          <option value="midterm">Midterm Exams</option>
          <option value="final">Final Exams</option>
        </select>

        <select
          value={lessonFilter}
          onChange={(e) => setLessonFilter(e.target.value)}
          disabled={!selectedCourseId || uniqueAssessments.length === 0}
          className="px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white font-semibold text-ink-800 disabled:bg-sand-100 disabled:text-ink-400"
        >
          <option value="all">All Assessments</option>
          {uniqueAssessments.map(([lid, ltitle]) => (
            <option key={lid} value={lid}>
              {ltitle}
            </option>
          ))}
        </select>
      </div>

      {/* Empty State before selecting a course */}
      {!selectedCourseId ? (
        <div className="p-12 rounded-2xl border border-dashed border-sand-300 bg-sand-50/50 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-sand-400 mx-auto" />
          <h3 className="text-sm font-bold text-ink-900">Select a Course to View Exam Results</h3>
          <p className="text-xs text-ink-500 max-w-md mx-auto">
            Choose a course from the dropdown above to see all student quiz, midterm, and final exam submissions and grades.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-sand-50 border border-sand-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">Submissions</div>
              <div className="text-lg font-extrabold text-ink-900 mt-0.5">{stats.total}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-sand-50 border border-sand-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">Students Graded</div>
              <div className="text-lg font-extrabold text-ink-900 mt-0.5">{stats.uniqueStudents}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-sand-50 border border-sand-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">Class Average</div>
              <div className="text-lg font-extrabold text-primary-900 mt-0.5">{stats.avg}%</div>
            </div>
            <div className="p-3.5 rounded-xl bg-sand-50 border border-sand-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">Pass Rate</div>
              <div className="text-lg font-extrabold text-emerald-700 mt-0.5">{stats.passRate}%</div>
            </div>
          </div>

          {/* Search */}
          <div className="relative max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search student name, roll number, or exam..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-sand-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            />
          </div>

          {/* Results Table */}
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-ink-500">
              <Loader2 size={16} className="animate-spin text-primary-700" />
              <span>Loading exam results...</span>
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="p-10 rounded-xl border border-dashed border-sand-300 text-center text-xs text-ink-500">
              No quiz or exam attempts recorded for <strong>{selectedCourse?.title}</strong> matching your filters yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-sand-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-sand-100/70 text-[11px] font-bold uppercase tracking-wider text-ink-600 border-b border-sand-200">
                  <tr>
                    <th className="py-3 px-3.5">Student</th>
                    <th className="py-3 px-3">Assessment</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Score &amp; Grade</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Submitted</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {filteredResults.map((r) => (
                    <tr key={r.attempt_id} className="hover:bg-sand-50/70">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-ink-900">{r.student_name}</div>
                        <div className="text-[11px] text-ink-500">
                          {r.roll_number ? `${r.roll_number} · ` : ''}
                          {r.student_email}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-ink-800">{r.lesson_title}</td>
                      <td className="py-3 px-3">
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
                            ? 'Final Exam'
                            : r.assessment_type === 'midterm'
                            ? 'Midterm'
                            : 'Quiz'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-extrabold text-ink-900">{r.score_percentage}%</span>{' '}
                        <span className="font-bold text-primary-800">
                          ({getGradeLetter(Number(r.score_percentage) || 0)})
                        </span>
                        <div className="text-[10px] text-ink-500">
                          {r.correct_count}/{r.total_questions} correct
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            r.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {r.passed ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                          {r.passed ? 'Passed' : 'Needs Review'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-ink-500 whitespace-nowrap">
                        {r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={resettingId === r.attempt_id}
                          onClick={() => handleResetAttempt(r)}
                          title="Reset this attempt so the student can retake the exam"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-ink-700 hover:text-red-700 hover:bg-red-50 border border-sand-200 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw size={11} />
                          <span>{resettingId === r.attempt_id ? 'Resetting...' : 'Reset Attempt'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
