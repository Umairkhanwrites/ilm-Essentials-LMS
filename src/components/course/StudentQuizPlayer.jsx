/**
 * StudentQuizPlayer — Interactive Graded Quiz, Midterm & Final Exam Runner
 *
 * Features:
 *  - Supports Quiz, Midterm Exam, and Final Exam assessment types
 *  - Enforces configurable max_attempts (Unlimited or 1, 2, 3...)
 *  - Supports optional countdown timer (time_limit_minutes) with auto-submit at 00:00
 *  - Saves every attempt & grade to public.quiz_attempts so results persist at the top
 *  - Regular Quizzes reveal the full Answer Key + instructor explanations after submission
 *  - Midterm & Final Exams keep individual answers hidden after submission to protect exam integrity
 *  - Auto-marks the lesson completed when the student passes
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  FileCheck,
  CheckCircle2,
  XCircle,
  Award,
  RotateCcw,
  Loader2,
  Info,
  Check,
  Clock,
  Lock,
  ShieldCheck,
  Play,
  Calendar,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../services/supabase';
import { toggleLessonProgressSupabase } from '../../hooks/useSupabaseData';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getGradeLetter(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const ASSESSMENT_LABELS = {
  quiz: 'Graded Quiz',
  midterm: 'Midterm Exam',
  final: 'Final Exam',
};

export default function StudentQuizPlayer({ currentLesson, courseId, user, onQuizCompleted }) {
  const questions = useMemo(
    () => (Array.isArray(currentLesson?.quizQuestions) ? currentLesson.quizQuestions : []),
    [currentLesson]
  );

  const assessmentType = currentLesson?.assessmentType || 'quiz';
  const isOfficialExam = assessmentType === 'midterm' || assessmentType === 'final';
  const maxAttempts = currentLesson?.maxAttempts ? Number(currentLesson.maxAttempts) : null;
  const timeLimitMinutes = currentLesson?.timeLimitMinutes ? Number(currentLesson.timeLimitMinutes) : null;
  const examDate = currentLesson?.examDate || null;

  const passingScore = useMemo(() => {
    if (currentLesson?.passingScoreNum) return Number(currentLesson.passingScoreNum);
    const parsed = parseInt(String(currentLesson?.passingScore || '70').replace(/\D/g, ''), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 70;
  }, [currentLesson]);

  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [attempts, setAttempts] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeResult, setActiveResult] = useState(null);
  const [isRetaking, setIsRetaking] = useState(false);
  const [showDetailedReview, setShowDetailedReview] = useState(false);

  // Timed exam state (persisted in PostgreSQL + localStorage so leaving/refreshing cannot reset the clock)
  const [examStarted, setExamStarted] = useState(false);
  const [examEndsAt, setExamEndsAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [resumedBanner, setResumedBanner] = useState(false);
  const autoSubmittedRef = useRef(false);
  const selectedAnswersRef = useRef({});
  selectedAnswersRef.current = selectedAnswers;

  const getLocalSessionKey = useCallback(
    (attemptNum) => `ilm_quiz_session_${user?.id || 'anon'}_${currentLesson?.id || 'none'}_${attemptNum}`,
    [user?.id, currentLesson?.id]
  );

  const clearActiveSession = useCallback(
    async (attemptNum) => {
      try {
        localStorage.removeItem(getLocalSessionKey(attemptNum));
      } catch (_) {}
      if (
        isSupabaseConfigured &&
        UUID_REGEX.test(String(user?.id || '')) &&
        UUID_REGEX.test(String(currentLesson?.id || ''))
      ) {
        try {
          await supabase
            .from('quiz_active_sessions')
            .delete()
            .eq('student_id', user.id)
            .eq('lesson_id', currentLesson.id)
            .eq('attempt_number', attemptNum);
        } catch (_) {}
      }
    },
    [getLocalSessionKey, user?.id, currentLesson?.id]
  );

  const persistActiveSession = useCallback(
    async (attemptNum, startedAtIso, endsAtIso, answersObj) => {
      try {
        localStorage.setItem(
          getLocalSessionKey(attemptNum),
          JSON.stringify({ startedAt: startedAtIso, endsAt: endsAtIso, answers: answersObj })
        );
      } catch (_) {}
      if (
        isSupabaseConfigured &&
        UUID_REGEX.test(String(user?.id || '')) &&
        UUID_REGEX.test(String(currentLesson?.id || '')) &&
        courseId
      ) {
        try {
          await supabase.from('quiz_active_sessions').upsert(
            {
              student_id: user.id,
              course_id: courseId,
              lesson_id: currentLesson.id,
              attempt_number: attemptNum,
              started_at: startedAtIso,
              ends_at: endsAtIso,
              answers: answersObj || {},
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'student_id,lesson_id,attempt_number' }
          );
        } catch (_) {}
      }
    },
    [getLocalSessionKey, user?.id, currentLesson?.id, courseId]
  );

  // Load saved attempts AND any in-progress timed session from PostgreSQL / localStorage
  useEffect(() => {
    let cancelled = false;
    setSelectedAnswers({});
    setIsRetaking(false);
    setActiveResult(null);
    setShowDetailedReview(false);
    setExamStarted(false);
    setExamEndsAt(null);
    setSecondsLeft(null);
    setResumedBanner(false);
    autoSubmittedRef.current = false;

    const fetchAttemptsAndSession = async () => {
      if (
        !isSupabaseConfigured ||
        !UUID_REGEX.test(String(user?.id || '')) ||
        !UUID_REGEX.test(String(currentLesson?.id || ''))
      ) {
        setAttempts([]);
        setLoadingHistory(false);
        return;
      }

      setLoadingHistory(true);
      try {
        const { data, error } = await supabase
          .from('quiz_attempts')
          .select('*')
          .eq('student_id', user.id)
          .eq('lesson_id', currentLesson.id)
          .order('created_at', { ascending: false });

        const historyRows = !error && Array.isArray(data) ? data : [];
        if (!cancelled) {
          setAttempts(historyRows);
          if (historyRows.length > 0) {
            const latest = historyRows[0];
            setActiveResult({
              answers: latest.answers || {},
              correctCount: Number(latest.correct_count) || 0,
              totalQuestions: Number(latest.total_questions) || questions.length,
              scorePercentage: Number(latest.score_percentage) || 0,
              passed: Boolean(latest.passed),
              createdAt: latest.created_at,
            });
          }
        }

        // Check for an in-progress timed session for the next attempt number
        const nextAttemptNum = historyRows.length + 1;
        const canStillAttempt = !maxAttempts || historyRows.length < maxAttempts;
        if (!cancelled && timeLimitMinutes && canStillAttempt) {
          let activeSess = null;
          try {
            const { data: dbSess } = await supabase
              .from('quiz_active_sessions')
              .select('started_at, ends_at, answers')
              .eq('student_id', user.id)
              .eq('lesson_id', currentLesson.id)
              .eq('attempt_number', nextAttemptNum)
              .maybeSingle();
            if (dbSess?.ends_at) {
              activeSess = {
                startedAt: dbSess.started_at,
                endsAt: dbSess.ends_at,
                answers: dbSess.answers || {},
              };
            }
          } catch (_) {}

          if (!activeSess) {
            try {
              const rawLocal = localStorage.getItem(getLocalSessionKey(nextAttemptNum));
              if (rawLocal) {
                const parsed = JSON.parse(rawLocal);
                if (parsed?.endsAt) activeSess = parsed;
              }
            } catch (_) {}
          }

          if (!cancelled && activeSess?.endsAt) {
            const endsMs = new Date(activeSess.endsAt).getTime();
            const remainingSec = Math.max(0, Math.ceil((endsMs - Date.now()) / 1000));
            const restoredAnswers = activeSess.answers && typeof activeSess.answers === 'object' ? activeSess.answers : {};
            setSelectedAnswers(restoredAnswers);
            selectedAnswersRef.current = restoredAnswers;
            setIsRetaking(historyRows.length > 0);
            setExamEndsAt(endsMs);
            setSecondsLeft(remainingSec);
            setExamStarted(true);
            setResumedBanner(remainingSec > 0);
          }
        }
      } catch (_) {
        // Ignore transient fetch errors
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    };

    fetchAttemptsAndSession();
    return () => {
      cancelled = true;
    };
  }, [currentLesson?.id, user?.id, questions.length, timeLimitMinutes, maxAttempts, getLocalSessionKey]);

  const attemptsUsed = attempts.length;
  const attemptsRemaining = maxAttempts ? Math.max(0, maxAttempts - attemptsUsed) : null;
  const canRetake = maxAttempts === null || attemptsRemaining > 0;

  const bestScore = useMemo(() => {
    if (attempts.length === 0) return activeResult?.scorePercentage ?? null;
    return Math.max(...attempts.map((a) => Number(a.score_percentage) || 0));
  }, [attempts, activeResult]);

  const answeredCount = Object.keys(selectedAnswers).length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  const submitAnswers = useCallback(
    async (answersToGrade) => {
      if (questions.length === 0 || submitting) return;

      let correctCount = 0;
      questions.forEach((q, idx) => {
        const chosen = answersToGrade[String(idx)];
        if (chosen !== undefined && Number(chosen) === Number(q.correctIndex)) {
          correctCount++;
        }
      });

      const totalQuestions = questions.length;
      const scorePercentage = Math.round((correctCount / totalQuestions) * 100);
      const passed = scorePercentage >= passingScore;

      const resultObj = {
        answers: { ...answersToGrade },
        correctCount,
        totalQuestions,
        scorePercentage,
        passed,
        createdAt: new Date().toISOString(),
      };

      setSubmitting(true);
      try {
        if (
          isSupabaseConfigured &&
          UUID_REGEX.test(String(user?.id || '')) &&
          UUID_REGEX.test(String(currentLesson?.id || '')) &&
          courseId
        ) {
          const { data: savedRow } = await supabase
            .from('quiz_attempts')
            .insert({
              student_id: user.id,
              course_id: courseId,
              lesson_id: currentLesson.id,
              quiz_id: UUID_REGEX.test(String(currentLesson?.quizId || '')) ? currentLesson.quizId : null,
              answers: resultObj.answers,
              correct_count: correctCount,
              total_questions: totalQuestions,
              score_percentage: scorePercentage,
              passed,
            })
            .select()
            .single();

          if (savedRow) {
            setAttempts((prev) => [savedRow, ...prev]);
          }

          if ((passed || isOfficialExam) && !currentLesson.completed) {
            await toggleLessonProgressSupabase({
              studentId: user.id,
              courseId,
              lessonId: currentLesson.id,
              completed: true,
            });
            onQuizCompleted?.(currentLesson.id);
            window.dispatchEvent(new CustomEvent('ilm-course-progress-updated'));
          }
        }
      } catch (err) {
        console.warn('Quiz attempt save note:', err?.message);
      } finally {
        await clearActiveSession(attempts.length + 1);
        setActiveResult(resultObj);
        setShowDetailedReview(true);
        setIsRetaking(false);
        setExamStarted(false);
        setExamEndsAt(null);
        setSecondsLeft(null);
        setResumedBanner(false);
        setSubmitting(false);
      }
    },
    [questions, submitting, passingScore, user?.id, currentLesson, courseId, clearActiveSession, attempts.length]
  );

  // Real-time deadline countdown effect for timed assessments (never drifts or resets)
  useEffect(() => {
    if (!examStarted || !examEndsAt) return;
    const syncRemaining = () => {
      const rem = Math.max(0, Math.ceil((examEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitAnswers(selectedAnswersRef.current);
      }
    };
    syncRemaining();
    const timer = setInterval(syncRemaining, 1000);
    return () => clearInterval(timer);
  }, [examStarted, examEndsAt, submitAnswers]);

  // Warn student before closing/refreshing tab during an active timed assessment
  useEffect(() => {
    if (!examStarted || !timeLimitMinutes) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [examStarted, timeLimitMinutes]);

  const handleSelectOption = (qIndex, optIndex) => {
    if (activeResult && !isRetaking) return;
    setSelectedAnswers((prev) => {
      const next = { ...prev, [String(qIndex)]: optIndex };
      if (examStarted && examEndsAt && timeLimitMinutes) {
        const startedAtIso = new Date(examEndsAt - timeLimitMinutes * 60_000).toISOString();
        persistActiveSession(attempts.length + 1, startedAtIso, new Date(examEndsAt).toISOString(), next);
      }
      return next;
    });
  };

  const handleStartTimedExam = () => {
    autoSubmittedRef.current = false;
    setSelectedAnswers({});
    setResumedBanner(false);
    setExamStarted(true);
    if (timeLimitMinutes) {
      const nowMs = Date.now();
      const endsMs = nowMs + timeLimitMinutes * 60_000;
      setExamEndsAt(endsMs);
      setSecondsLeft(timeLimitMinutes * 60);
      persistActiveSession(
        attempts.length + 1,
        new Date(nowMs).toISOString(),
        new Date(endsMs).toISOString(),
        {}
      );
    }
  };

  const handleStartRetake = () => {
    if (!canRetake) return;
    setSelectedAnswers({});
    setIsRetaking(true);
    setShowDetailedReview(false);
    autoSubmittedRef.current = false;
    if (timeLimitMinutes) {
      setExamStarted(false);
      setSecondsLeft(null);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitAnswers(selectedAnswers);
  };

  const showReviewMode = Boolean(activeResult && !isRetaking);
  const needsStartGate = Boolean(timeLimitMinutes && !examStarted && !showReviewMode && canRetake);
  const isUrgentTime = secondsLeft !== null && secondsLeft <= 120;

  return (
    <div className="bg-white rounded-2xl border border-sand-200 shadow-card">
      {/* Sticky Top Assessment Header (keeps timer & progress visible while scrolling long quizzes) */}
      <div className="sticky top-0 z-20 rounded-t-2xl bg-gradient-to-r from-primary-950 via-primary-900 to-primary-800 px-4 py-3.5 sm:px-6 sm:py-4 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                  isOfficialExam
                    ? 'bg-amber-400/20 border-amber-300/40 text-amber-200'
                    : 'bg-gold-500/20 border-gold-400/30 text-gold-300'
                }`}
              >
                <FileCheck size={12} />
                <span>{ASSESSMENT_LABELS[assessmentType] || 'Graded Quiz'}</span>
              </span>
              {currentLesson?.isOptional && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[11px] font-semibold text-amber-100">
                  Optional
                </span>
              )}
              {!showReviewMode && !needsStartGate && questions.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[11px] font-semibold text-white">
                  {answeredCount} / {questions.length} answered
                </span>
              )}
              {timeLimitMinutes && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-primary-100">
                  <Clock size={11} />
                  {timeLimitMinutes} min limit
                </span>
              )}
              {examDate && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-primary-100">
                  <Calendar size={11} />
                  {examDate}
                </span>
              )}
            </div>
            <h2 className="font-heading text-lg sm:text-xl font-bold text-white leading-snug">
              {currentLesson?.title || 'Lesson Quiz'}
            </h2>
            <p className="text-xs text-primary-200">
              {questions.length} {questions.length === 1 ? 'Question' : 'Questions'} · Passing Grade: {passingScore}%
              {' · '}
              {maxAttempts
                ? `Attempts: ${attemptsUsed}/${maxAttempts}`
                : attemptsUsed > 0
                ? `Attempts: ${attemptsUsed} (Unlimited)`
                : 'Unlimited Attempts'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Live Countdown Timer */}
            {examStarted && secondsLeft !== null && (
              <div
                className={`px-3.5 py-2 rounded-xl border text-center ${
                  isUrgentTime
                    ? 'bg-red-500/25 border-red-400 text-red-100 animate-pulse'
                    : 'bg-white/15 border-white/25 text-white'
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider font-semibold opacity-80">
                  Time Left
                </div>
                <div className="text-lg font-mono font-extrabold leading-tight">
                  {formatTimer(secondsLeft)}
                </div>
              </div>
            )}

            {bestScore !== null && (
              <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-right">
                <div className="text-[10px] uppercase tracking-wider text-primary-200 font-semibold">
                  {maxAttempts === 1 ? 'Final Grade' : 'Best Grade'}
                </div>
                <div className="text-lg font-extrabold text-white leading-tight">
                  {bestScore}%{' '}
                  <span className="text-xs font-bold text-gold-300">
                    ({getGradeLetter(bestScore)})
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Graded Result Summary Banner (Top of Quiz/Exam after submission) */}
      {showReviewMode && activeResult && (
        <div
          className={`px-6 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            activeResult.passed
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                activeResult.passed ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
              }`}
            >
              <Award size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-extrabold font-heading">
                  Score: {activeResult.scorePercentage}% ({activeResult.correctCount}/{activeResult.totalQuestions} Correct)
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    activeResult.passed
                      ? 'bg-emerald-200/80 text-emerald-900'
                      : 'bg-amber-200/80 text-amber-900'
                  }`}
                >
                  Grade {getGradeLetter(activeResult.scorePercentage)} · {activeResult.passed ? 'Passed' : 'Needs Review'}
                </span>
              </div>
              <p className="text-xs opacity-85 mt-0.5">
                {isOfficialExam
                  ? 'Your official exam grade has been recorded and shared with your instructor.'
                  : activeResult.passed
                  ? showDetailedReview
                    ? 'Alhamdulillah! You passed this quiz. Review the correct answers below.'
                    : 'Alhamdulillah! You passed this quiz.'
                  : showDetailedReview
                  ? `Minimum passing score is ${passingScore}%. Review the correct answers below.`
                  : `Minimum passing score is ${passingScore}%.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
            {!isOfficialExam && (
              <button
                type="button"
                onClick={() => setShowDetailedReview((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              >
                <FileCheck size={13} />
                <span>{showDetailedReview ? 'Hide Answers' : 'Review Answers'}</span>
              </button>
            )}
            {canRetake ? (
              <button
                type="button"
                onClick={handleStartRetake}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-sand-50 border border-sand-300 text-xs font-bold text-ink-900 shadow-2xs transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>
                  Retake {isOfficialExam ? 'Exam' : 'Quiz'}
                  {attemptsRemaining !== null ? ` (${attemptsRemaining} left)` : ''}
                </span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 border border-sand-300 text-[11px] font-bold text-ink-600">
                <Lock size={12} />
                All attempts used ({attemptsUsed}/{maxAttempts})
              </span>
            )}
          </div>
        </div>
      )}

      {/* Body */}
      <div className="p-4 sm:p-6">
        {loadingHistory ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-ink-500">
            <Loader2 size={16} className="animate-spin text-primary-700" />
            <span>Loading assessment...</span>
          </div>
        ) : questions.length === 0 ? (
          <div className="py-10 text-center text-xs text-ink-500">
            No questions have been added to this assessment yet.
          </div>
        ) : showReviewMode && isOfficialExam ? (
          /* Official Midterm / Final Exam Integrity Lock: Never reveal answers afterward */
          <div className="p-6 rounded-xl bg-sand-50 border border-sand-200 text-center space-y-2.5">
            <div className="w-11 h-11 rounded-full bg-primary-900/10 text-primary-900 flex items-center justify-center mx-auto">
              <ShieldCheck size={22} />
            </div>
            <h3 className="text-sm font-bold text-ink-900 font-heading">
              {ASSESSMENT_LABELS[assessmentType]} Submitted
            </h3>
            <p className="text-xs text-ink-600 max-w-md mx-auto leading-relaxed">
              To preserve academic integrity, individual questions and correct answers for{' '}
              <strong>{ASSESSMENT_LABELS[assessmentType]}s</strong> are not disclosed after submission. Your official score (<strong>{activeResult.scorePercentage}%</strong>) has been recorded for your instructor and administration.
            </p>
          </div>
        ) : showReviewMode && !showDetailedReview ? (
          /* Compact Result Summary Card when revisiting a completed/attempted quiz */
          <div className="p-5 sm:p-6 rounded-xl bg-sand-50/70 border border-sand-200 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-white border border-sand-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Latest Score</div>
                <div className="text-lg font-extrabold font-heading text-ink-900 mt-0.5">
                  {activeResult.scorePercentage}%
                </div>
                <div className="text-[11px] text-ink-500">
                  {activeResult.correctCount}/{activeResult.totalQuestions} correct
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-sand-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Best Grade</div>
                <div className="text-lg font-extrabold font-heading text-primary-900 mt-0.5">
                  {bestScore !== null ? `${bestScore}% (${getGradeLetter(bestScore)})` : '—'}
                </div>
                <div className="text-[11px] text-ink-500">
                  Passing: {passingScore}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-sand-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Attempts</div>
                <div className="text-lg font-extrabold font-heading text-ink-900 mt-0.5">
                  {maxAttempts ? `${attemptsUsed} / ${maxAttempts}` : attemptsUsed}
                </div>
                <div className="text-[11px] text-ink-500">
                  {attemptsRemaining !== null
                    ? `${attemptsRemaining} remaining`
                    : 'Unlimited retakes'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-sand-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Status</div>
                <div
                  className={`text-sm font-extrabold font-heading mt-1 ${
                    activeResult.passed ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {activeResult.passed ? 'Passed' : 'Needs Review'}
                </div>
                {activeResult.createdAt && (
                  <div className="text-[11px] text-ink-500 mt-0.5">
                    {new Date(activeResult.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sand-200/80">
              <p className="text-xs text-ink-600">
                Want to check which questions you got right or wrong?
              </p>
              <button
                type="button"
                onClick={() => setShowDetailedReview(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <FileCheck size={14} />
                <span>Review Questions &amp; Answers ({questions.length})</span>
              </button>
            </div>
          </div>
        ) : needsStartGate ? (
          /* Timed Exam Start Screen */
          <div className="p-6 sm:p-8 rounded-xl bg-sand-50/80 border border-sand-200 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-primary-900 text-white flex items-center justify-center mx-auto shadow-sm">
              <Clock size={22} />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-ink-900 font-heading">
                Ready to Begin {ASSESSMENT_LABELS[assessmentType]}?
              </h3>
              <p className="text-xs text-ink-600 max-w-md mx-auto leading-relaxed">
                This assessment has a <strong>{timeLimitMinutes}-minute time limit</strong> and{' '}
                <strong>{questions.length} questions</strong>. Once you start, the timer cannot be paused and your answers will automatically submit when time expires.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-ink-700">
              <span className="px-3 py-1 rounded-full bg-white border border-sand-200">
                Time Limit: {timeLimitMinutes} mins
              </span>
              <span className="px-3 py-1 rounded-full bg-white border border-sand-200">
                Passing Score: {passingScore}%
              </span>
              <span className="px-3 py-1 rounded-full bg-white border border-sand-200">
                {maxAttempts ? `Allowed Attempts: ${maxAttempts}` : 'Unlimited Attempts'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleStartTimedExam}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer"
            >
              <Play size={15} />
              <span>Start {ASSESSMENT_LABELS[assessmentType]} Now</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleFormSubmit} className="space-y-5">
            {resumedBanner && !showReviewMode && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                <Clock size={14} className="text-amber-700 shrink-0" />
                <span>
                  <strong>Session resumed:</strong> Your timer continued running while you were away and your previous answers have been restored.
                </span>
              </div>
            )}
            {questions.map((q, qIdx) => {
              const studentChoice = showReviewMode
                ? activeResult?.answers?.[String(qIdx)]
                : selectedAnswers[String(qIdx)];
              const correctIdx = Number(q.correctIndex);
              const isQuestionCorrect =
                showReviewMode &&
                studentChoice !== undefined &&
                Number(studentChoice) === correctIdx;

              return (
                <div
                  key={q.id || qIdx}
                  className={`p-4 sm:p-5 rounded-xl border space-y-3 ${
                    showReviewMode
                      ? isQuestionCorrect
                        ? 'bg-emerald-50/30 border-emerald-200'
                        : 'bg-red-50/25 border-red-200'
                      : 'bg-sand-50/50 border-sand-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-bold text-ink-900 leading-snug">
                      <span className="text-primary-800 mr-1.5">Q{qIdx + 1}.</span>
                      {q.question}
                    </p>
                    {showReviewMode && (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          isQuestionCorrect
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {isQuestionCorrect ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                        {isQuestionCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {(q.options || [])
                      .map((optText, oIdx) => ({ optText: String(optText ?? '').trim(), oIdx }))
                      .filter(({ optText }) => optText.length > 0)
                      .map(({ optText, oIdx }) => {
                      const isChosen = studentChoice !== undefined && Number(studentChoice) === oIdx;
                      const isRightOption = oIdx === correctIdx;

                      let optionClass =
                        'bg-white border-sand-200 text-ink-800 hover:bg-sand-50 hover:border-sand-300';
                      if (!showReviewMode && isChosen) {
                        optionClass =
                          'bg-primary-50 border-primary-700 text-primary-950 font-semibold ring-1 ring-primary-700/20';
                      } else if (showReviewMode) {
                        if (isRightOption) {
                          optionClass = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold';
                        } else if (isChosen && !isRightOption) {
                          optionClass = 'bg-red-50 border-red-300 text-red-900 font-medium';
                        } else {
                          optionClass = 'bg-white/70 border-sand-200 text-ink-500';
                        }
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={showReviewMode}
                          onClick={() => handleSelectOption(qIdx, oIdx)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-all flex items-center justify-between gap-2 ${
                            showReviewMode ? 'cursor-default' : 'cursor-pointer'
                          } ${optionClass}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                showReviewMode && isRightOption
                                  ? 'bg-emerald-600 text-white'
                                  : showReviewMode && isChosen && !isRightOption
                                  ? 'bg-red-500 text-white'
                                  : !showReviewMode && isChosen
                                  ? 'bg-primary-900 text-white'
                                  : 'bg-sand-100 text-ink-600'
                              }`}
                            >
                              {String.fromCharCode(65 + oIdx)}
                            </span>
                            <span className="leading-snug">{optText}</span>
                          </div>

                          {showReviewMode && isRightOption && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full shrink-0">
                              <Check size={11} />
                              Correct Answer
                            </span>
                          )}
                          {showReviewMode && isChosen && !isRightOption && (
                            <span className="text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full shrink-0">
                              Your Answer
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {showReviewMode && q.explanation && (
                    <div className="p-3 rounded-lg bg-white border border-sand-200 text-xs text-ink-700 flex items-start gap-2">
                      <Info size={14} className="text-primary-700 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-ink-900">Explanation: </span>
                        {q.explanation}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {!showReviewMode && (
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-sand-200">
                <span className="text-xs text-ink-500">
                  Answered <strong>{answeredCount}</strong> of <strong>{questions.length}</strong> questions
                </span>
                <button
                  type="submit"
                  disabled={!allAnswered || submitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer disabled:opacity-45"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Submit {isOfficialExam ? ASSESSMENT_LABELS[assessmentType] : 'Quiz'} &amp; View Grade</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
