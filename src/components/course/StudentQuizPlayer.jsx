/**
 * StudentQuizPlayer — Interactive Graded MCQ Quiz Runner with Answer Key & Persistence
 *
 * Features:
 *  - Loads saved attempts from public.quiz_attempts so the student's grade stays visible at the top
 *  - Grades against each question's correctIndex and computes score %, letter grade, and Pass/Fail
 *  - Reveals the right answer (green) vs. student's wrong answer (red) + optional instructor explanation
 *  - Allows retakes while preserving best score
 *  - Auto-marks the quiz lesson completed when the student passes
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  FileCheck,
  CheckCircle2,
  XCircle,
  Award,
  RotateCcw,
  Loader2,
  Info,
  Check,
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

export default function StudentQuizPlayer({ currentLesson, courseId, user }) {
  const questions = useMemo(
    () => (Array.isArray(currentLesson?.quizQuestions) ? currentLesson.quizQuestions : []),
    [currentLesson]
  );

  const passingScore = useMemo(() => {
    if (currentLesson?.passingScoreNum) return Number(currentLesson.passingScoreNum);
    const parsed = parseInt(String(currentLesson?.passingScore || '70').replace(/\D/g, ''), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 70;
  }, [currentLesson]);

  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [attempts, setAttempts] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeResult, setActiveResult] = useState(null); // { answers, correctCount, totalQuestions, scorePercentage, passed, createdAt }
  const [isRetaking, setIsRetaking] = useState(false);

  // Load saved attempts from PostgreSQL whenever lesson changes
  useEffect(() => {
    let cancelled = false;
    setSelectedAnswers({});
    setIsRetaking(false);
    setActiveResult(null);

    const fetchAttempts = async () => {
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

        if (!cancelled && !error && Array.isArray(data)) {
          setAttempts(data);
          if (data.length > 0) {
            const latest = data[0];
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
      } catch (_) {
        // Ignore transient fetch errors
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    };

    fetchAttempts();
    return () => {
      cancelled = true;
    };
  }, [currentLesson?.id, user?.id, questions.length]);

  const bestScore = useMemo(() => {
    if (attempts.length === 0) return activeResult?.scorePercentage ?? null;
    return Math.max(...attempts.map((a) => Number(a.score_percentage) || 0));
  }, [attempts, activeResult]);

  const answeredCount = Object.keys(selectedAnswers).length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  const handleSelectOption = (qIndex, optIndex) => {
    if (activeResult && !isRetaking) return;
    setSelectedAnswers((prev) => ({ ...prev, [String(qIndex)]: optIndex }));
  };

  const handleSubmitQuiz = async (e) => {
    e.preventDefault();
    if (questions.length === 0) return;

    let correctCount = 0;
    questions.forEach((q, idx) => {
      const chosen = selectedAnswers[String(idx)];
      if (chosen !== undefined && Number(chosen) === Number(q.correctIndex)) {
        correctCount++;
      }
    });

    const totalQuestions = questions.length;
    const scorePercentage = Math.round((correctCount / totalQuestions) * 100);
    const passed = scorePercentage >= passingScore;

    const resultObj = {
      answers: { ...selectedAnswers },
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

        // Automatically mark quiz lesson complete when the student passes
        if (passed && !currentLesson.completed) {
          await toggleLessonProgressSupabase({
            studentId: user.id,
            courseId,
            lessonId: currentLesson.id,
            completed: true,
          });
          window.dispatchEvent(new CustomEvent('ilm-course-progress-updated'));
        }
      }
    } catch (err) {
      console.warn('Quiz attempt save note:', err?.message);
    } finally {
      setActiveResult(resultObj);
      setIsRetaking(false);
      setSubmitting(false);
    }
  };

  const handleStartRetake = () => {
    setSelectedAnswers({});
    setIsRetaking(true);
  };

  const showReviewMode = Boolean(activeResult && !isRetaking);

  return (
    <div className="bg-white rounded-2xl border border-sand-200 shadow-card overflow-hidden">
      {/* Top Quiz Header */}
      <div className="bg-gradient-to-r from-primary-950 via-primary-900 to-primary-800 px-6 py-5 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gold-500/20 border border-gold-400/30 text-gold-300 text-[11px] font-bold uppercase tracking-wider">
              <FileCheck size={12} />
              <span>Graded Quiz</span>
            </div>
            <h2 className="font-heading text-lg sm:text-xl font-bold text-white leading-snug">
              {currentLesson?.title || 'Lesson Quiz'}
            </h2>
            <p className="text-xs text-primary-200">
              {questions.length} {questions.length === 1 ? 'Question' : 'Questions'} · Passing Grade: {passingScore}%
              {attempts.length > 0 && ` · Attempts: ${attempts.length}`}
            </p>
          </div>

          {bestScore !== null && (
            <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-right shrink-0">
              <div className="text-[10px] uppercase tracking-wider text-primary-200 font-semibold">
                Best Grade
              </div>
              <div className="text-lg font-extrabold text-white leading-tight">
                {bestScore}% <span className="text-xs font-bold text-gold-300">({getGradeLetter(bestScore)})</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Graded Result Summary Banner (Top of Quiz after submission) */}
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
                activeResult.passed
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-500 text-white'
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
                {activeResult.passed
                  ? 'Alhamdulillah! You passed this quiz. Review the correct answers below or retake anytime to practice.'
                  : `Minimum passing score is ${passingScore}%. Review the correct answers below and retake the quiz when ready.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartRetake}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-sand-50 border border-sand-300 text-xs font-bold text-ink-900 shadow-2xs transition-colors cursor-pointer shrink-0 self-start sm:self-center"
          >
            <RotateCcw size={13} />
            <span>Retake Quiz</span>
          </button>
        </div>
      )}

      {/* Body */}
      <div className="p-6">
        {loadingHistory ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-ink-500">
            <Loader2 size={16} className="animate-spin text-primary-700" />
            <span>Loading quiz...</span>
          </div>
        ) : questions.length === 0 ? (
          <div className="py-10 text-center text-xs text-ink-500">
            No questions have been added to this quiz yet.
          </div>
        ) : (
          <form onSubmit={handleSubmitQuiz} className="space-y-5">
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
                    {(q.options || []).map((optText, oIdx) => {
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
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer disabled:opacity-45"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Grading Quiz...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Submit Quiz &amp; View Grade</span>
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
