/**
 * MediaPlayer — Real Video Player & Learning Canvas for Course Interface.
 *
 * Supports:
 * 1. Bunny.net Stream Video Embeds (player.mediadelivery.net / iframe.mediadelivery.net)
 * 2. YouTube & Vimeo embeds
 * 3. Reading Module Canvas (for text-based lessons)
 * 4. Assessment Module Canvas (for interactive quizzes)
 * 5. Live class indicator
 *
 * @param {object}   currentLesson       - Active lesson object { id, title, type, duration, videoUrl, … }
 * @param {boolean}  isLive              - Whether this is a live session
 */
import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  BookOpen,
  FileCheck,
  FileText,
  Video,
  Clock,
  Sparkles,
  ExternalLink,
  Lock,
  AlertTriangle,
  CreditCard,
  UploadCloud,
  CheckCircle2,
  Award,
  Link as LinkIcon,
  Download,
} from 'lucide-react';
import { DEFAULT_BUNNY_VIDEO_URL } from '../../data/mockData';
import {
  getEmbedVideoUrl,
  getStudentVideoRestriction,
} from '../../services/courseStorage';
import { useAuth } from '../../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../../services/supabase';
import {
  submitAssignmentSupabase,
  resolveAssignmentFileUrl,
} from '../../hooks/useSupabaseData';
import VideoWatermark from './VideoWatermark';
import StudentQuizPlayer from './StudentQuizPlayer';
import { SHOW_STUDENT_ACCOUNTS } from '../../config/featureFlags';

export default function MediaPlayer({
  currentLesson,
  courseId = null,
  courseCategory = 'foundations',
  isLive = false,
  onGoToUnlockedLesson,
  onAssignmentSubmitted,
  onQuizCompleted,
  onVideoWatchProgress,
  onVideoWatchComplete,
}) {
  const { user } = useAuth();
  const iframeRef = useRef(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [asgSubmission, setAsgSubmission] = useState(null);
  const [asgText, setAsgText] = useState('');
  const [asgLink, setAsgLink] = useState('');
  const [asgFile, setAsgFile] = useState(null);
  const [asgSubmitting, setAsgSubmitting] = useState(false);
  const [asgMsg, setAsgMsg] = useState('');

  // Load existing student submission when viewing an assignment lesson
  useEffect(() => {
    let active = true;
    const asgId = currentLesson?.assignmentId;
    if (currentLesson?.type !== 'assignment' || !asgId || !user?.id || !isSupabaseConfigured) {
      setAsgSubmission(null);
      setAsgText('');
      setAsgLink('');
      setAsgFile(null);
      setAsgMsg('');
      return;
    }
    supabase
      .from('assignment_submissions')
      .select('*')
      .eq('assignment_id', asgId)
      .eq('student_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        setAsgSubmission(data || null);
        setAsgText(data?.submission_text || '');
        setAsgLink(data?.attachment_url?.startsWith('http') ? data.attachment_url : '');
        setAsgFile(null);
        setAsgMsg('');
      });
    return () => {
      active = false;
    };
  }, [currentLesson?.id, currentLesson?.assignmentId, currentLesson?.type, user?.id]);
  const [restriction, setRestriction] = useState(() => getStudentVideoRestriction(null, courseCategory));

  useEffect(() => {
    const handleRestrictionUpdate = () => {
      setRestriction(getStudentVideoRestriction(null, courseCategory));
    };

    window.addEventListener('ilm-video-restriction-updated', handleRestrictionUpdate);
    window.addEventListener('storage', handleRestrictionUpdate);

    return () => {
      window.removeEventListener('ilm-video-restriction-updated', handleRestrictionUpdate);
      window.removeEventListener('storage', handleRestrictionUpdate);
    };
  }, [courseCategory]);

  const lessonType = currentLesson?.type || 'video';
  const rawVideoUrl = currentLesson?.videoUrl || DEFAULT_BUNNY_VIDEO_URL;
  const embedUrl = getEmbedVideoUrl(rawVideoUrl);
  const isGrantedByAdmin = currentLesson?.overrideInfo?.type === 'granted';

  // Reset iframe loading state cleanly whenever the active lesson or stream URL changes
  useEffect(() => {
    setIframeLoaded(false);
  }, [currentLesson?.id, embedUrl]);

  // Bunny Stream Player.js 90% real watch-progress tracker (anti-skip, persisted across sessions)
  const watchProgressCbRef = useRef(onVideoWatchProgress);
  const watchCompleteCbRef = useRef(onVideoWatchComplete);
  watchProgressCbRef.current = onVideoWatchProgress;
  watchCompleteCbRef.current = onVideoWatchComplete;

  useEffect(() => {
    if (lessonType !== 'video' || !currentLesson?.id || currentLesson?.isLocked) return;

    const storageKey = `ilm_video_watched_${user?.id || 'guest'}_${currentLesson.id}`;
    const watchedBuckets = new Set();
    let storedDuration = 0;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (saved && Array.isArray(saved.buckets)) {
        saved.buckets.forEach((b) => watchedBuckets.add(Number(b)));
      }
      if (saved?.duration > 0) storedDuration = Number(saved.duration);
    } catch (_) {}

    const computePct = (dur) => {
      const effectiveDur = dur > 0 ? dur : storedDuration;
      if (!effectiveDur || effectiveDur <= 0) return 0;
      const totalBuckets = Math.max(1, Math.ceil(effectiveDur / 5));
      return Math.min(100, Math.round((watchedBuckets.size / totalBuckets) * 100));
    };

    let lastPct = currentLesson.completed ? 100 : computePct(storedDuration);
    let completionFired = Boolean(currentLesson.completed);
    let lastTimeSec = null;
    let lastSaveMs = 0;

    watchProgressCbRef.current?.(lastPct);

    const saveLocal = (dur) => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            buckets: Array.from(watchedBuckets),
            duration: dur || storedDuration,
            updatedAt: Date.now(),
          })
        );
      } catch (_) {}
    };

    const subscribePlayerEvents = () => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      ['ready', 'timeupdate', 'ended'].forEach((evtName) => {
        try {
          win.postMessage(
            JSON.stringify({
              context: 'player.js',
              version: '0.0.11',
              method: 'addEventListener',
              value: evtName,
            }),
            '*'
          );
        } catch (_) {}
      });
    };

    const handleMessage = (event) => {
      if (!event?.data) return;
      let msg = event.data;
      if (typeof msg === 'string') {
        if (!msg.includes('player.js')) return;
        try {
          msg = JSON.parse(msg);
        } catch {
          return;
        }
      }
      if (!msg || msg.context !== 'player.js') return;

      if (msg.event === 'ready') {
        subscribePlayerEvents();
        return;
      }

      if (msg.event === 'timeupdate' && msg.value) {
        const secs = Number(msg.value.seconds);
        const dur = Number(msg.value.duration);
        if (!Number.isFinite(secs) || !Number.isFinite(dur) || dur <= 0) return;

        storedDuration = dur;

        // Anti-skip: only count playback buckets when advancing normally (0..4.5s between ticks)
        if (lastTimeSec !== null) {
          const delta = secs - lastTimeSec;
          if (delta >= 0 && delta <= 4.5) {
            watchedBuckets.add(Math.floor(secs / 5));
          }
        } else if (secs <= 5) {
          watchedBuckets.add(0);
        }
        lastTimeSec = secs;

        const pct = computePct(dur);
        if (pct !== lastPct) {
          lastPct = pct;
          watchProgressCbRef.current?.(pct);
        }

        const nowMs = Date.now();
        if (nowMs - lastSaveMs > 4000) {
          lastSaveMs = nowMs;
          saveLocal(dur);
        }

        if (!completionFired && pct >= 90) {
          completionFired = true;
          saveLocal(dur);
          watchCompleteCbRef.current?.(currentLesson.id);
        }
      } else if (msg.event === 'ended') {
        const pct = computePct(storedDuration);
        if (!completionFired && pct >= 85) {
          completionFired = true;
          lastPct = 100;
          watchProgressCbRef.current?.(100);
          saveLocal(storedDuration);
          watchCompleteCbRef.current?.(currentLesson.id);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    const t1 = setTimeout(subscribePlayerEvents, 700);
    const t2 = setTimeout(subscribePlayerEvents, 2000);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(t1);
      clearTimeout(t2);
      if (watchedBuckets.size > 0) saveLocal(storedDuration);
    };
  }, [lessonType, currentLesson?.id, currentLesson?.isLocked, currentLesson?.completed, user?.id, iframeLoaded]);

  // ---- 0.1 SEQUENTIAL / ADMIN LOCK GUARD ----
  if (currentLesson?.isLocked) {
    const isAdminLocked = currentLesson?.isOverrideLocked;

    return (
      <div className="relative w-full bg-gradient-to-br from-[#071810] via-[#0B2519] to-black rounded-xl sm:rounded-2xl overflow-hidden shadow-elevated select-none text-white border border-sand-300/20">
        <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
          <div className="absolute inset-0 p-6 sm:p-10 flex flex-col items-center justify-center text-center space-y-3 z-10">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/10 border border-sand-300/30 text-sand-200 flex items-center justify-center shadow-lg">
              <Lock size={28} className="text-sand-200" />
            </div>

            <div className="max-w-md sm:max-w-lg space-y-1.5">
              <h3 className="text-lg sm:text-xl font-heading font-bold text-white leading-snug">
                {isAdminLocked ? 'Lesson Restricted' : 'This Lesson is Locked'}
              </h3>
              {!isAdminLocked && (
                <p className="text-xs sm:text-sm text-sand-300 leading-relaxed">
                  {currentLesson.lockReason || 'You must complete the earlier lessons in this course before accessing this lesson.'}
                </p>
              )}
              {isAdminLocked && currentLesson.lockReason && currentLesson.lockReason !== 'Restricted by administration' && currentLesson.lockReason !== 'Lesson restricted' && currentLesson.lockReason !== 'Lesson restricted.' && currentLesson.lockReason !== 'Lecture restricted by administration.' && currentLesson.lockReason !== 'This video lecture has been locked by administration.' && (
                <p className="text-xs sm:text-sm text-sand-300 leading-relaxed">
                  {currentLesson.lockReason}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---- 0.2 VIDEO ACCESS RESTRICTION GUARD ----
  // Explicit admin grant (Tier 2) preempts financial dues lock (Tier 3)
  if (restriction.isVideoRestricted && lessonType === 'video' && !isGrantedByAdmin) {
    return (
      <div className="relative w-full bg-gradient-to-br from-ink-950 via-[#140808] to-black rounded-xl sm:rounded-2xl overflow-hidden shadow-elevated select-none text-white border border-red-500/40">
        <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
          <div className="absolute inset-0 p-6 sm:p-10 flex flex-col items-center justify-center text-center space-y-4 z-10">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-red-950/80 border border-red-500/50 text-red-400 flex items-center justify-center shadow-lg">
              <Lock size={28} className="animate-pulse text-red-400" />
            </div>

            <div className="max-w-md sm:max-w-lg space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-900/60 text-red-200 border border-red-700/50 text-[11px] font-bold uppercase tracking-wider">
                <AlertTriangle size={12} />
                <span>Video Access Restricted</span>
              </div>
              <h3 className="text-lg sm:text-xl font-heading font-bold text-white leading-snug">
                Course Video Access Restricted
              </h3>
              <p className="text-xs sm:text-sm text-sand-300 leading-relaxed">
                Your course video access has been restricted by the admin due to pending fee dues. Please clear your overdue installments in the Accounts section to automatically restore access.
              </p>
              {restriction.restrictedByAdminName && (
                <p className="text-[11px] text-sand-400 pt-1">
                  Restriction placed by: <span className="font-semibold text-sand-200">{restriction.restrictedByAdminName}</span>
                </p>
              )}
            </div>

            {SHOW_STUDENT_ACCOUNTS && (
              <div className="pt-2">
                <Link
                  to="/accounts"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-ink-950 font-bold text-xs sm:text-sm transition-all shadow-md cursor-pointer"
                >
                  <CreditCard size={15} />
                  <span>Go to Accounts &amp; Pay Dues →</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---- 1. READING LESSON CANVAS ----
  if (lessonType === 'reading') {
    return (
      <div className="relative w-full bg-gradient-to-br from-[#0B3324] via-[#0F422F] to-[#072318] rounded-xl overflow-hidden shadow-elevated select-none text-white">
        <div className="relative w-full" style={{ paddingBottom: '45%' }}>
          <div className="absolute inset-0 p-6 sm:p-10 flex flex-col justify-between">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 bg-gold-400 text-primary-950 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                  <BookOpen size={13} />
                  <span>Reading Assignment</span>
                </span>
                <span className="text-xs text-sand-200">
                  • {currentLesson?.duration || '20 min read'}
                </span>
              </div>
            </div>

            {/* Center Content */}
            <div className="max-w-2xl my-auto space-y-3">
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-white leading-snug">
                {currentLesson?.title || 'Classical Syllabus Reading'}
              </h2>
              <p className="text-sm text-sand-200 leading-relaxed line-clamp-3">
                {currentLesson?.content ||
                  'Delve into selected excerpts, scholarly commentaries, and classical Arabic linguistic analysis curated for this module. Read carefully before proceeding to assessments.'}
              </p>
            </div>

            {/* Bottom Meta */}
            <div className="flex items-center justify-between border-t border-white/10 pt-4 text-xs text-sand-300">
              <span className="flex items-center gap-1.5">
                <Sparkles size={14} className="text-gold-400" />
                Textbook &amp; Notes available in Resources tab below
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---- 3. COURSE ASSIGNMENT SUBMISSION CANVAS ----
  if (lessonType === 'assignment') {
    const submissionMode = currentLesson?.assignmentSubmissionMode || 'both';
    const maxFileSizeMb = Number(currentLesson?.assignmentMaxFileSizeMb) || 5;
    const allowWritten = submissionMode === 'written' || submissionMode === 'both';
    const allowFile = submissionMode === 'file' || submissionMode === 'both';

    const handleStudentFilePick = (e) => {
      const f = e.target.files?.[0];
      setAsgMsg('');
      if (!f) return;
      if (f.size > maxFileSizeMb * 1024 * 1024) {
        setAsgMsg(
          `File exceeds the ${maxFileSizeMb} MB limit (selected file is ${(f.size / (1024 * 1024)).toFixed(1)} MB).`
        );
        return;
      }
      setAsgFile(f);
    };

    const handleInlineSubmit = async (e) => {
      e.preventDefault();
      if (!currentLesson?.assignmentId || !user?.id) {
        setAsgMsg('Please save this course first so the assignment is published.');
        return;
      }
      if (submissionMode === 'written' && !asgText.trim()) {
        setAsgMsg('Please enter your written answer before submitting.');
        return;
      }
      if (submissionMode === 'file' && !asgFile && !asgLink.trim() && !asgSubmission?.attachment_url) {
        setAsgMsg('Please attach a file or paste a link before submitting.');
        return;
      }
      if (submissionMode === 'both' && !asgText.trim() && !asgLink.trim() && !asgFile) {
        setAsgMsg('Please enter a written response, paste a link, or attach a file.');
        return;
      }
      setAsgSubmitting(true);
      setAsgMsg('');
      const res = await submitAssignmentSupabase({
        assignmentId: currentLesson.assignmentId,
        studentId: user.id,
        courseId,
        lessonId: currentLesson.id,
        submissionText: allowWritten ? asgText : '',
        attachmentLink: allowFile ? asgLink : '',
        file: allowFile ? asgFile : null,
        maxFileSizeMb,
      });
      setAsgSubmitting(false);
      if (!res.success) {
        setAsgMsg(res.error || 'Failed to submit assignment.');
        return;
      }
      setAsgSubmission(res.data);
      setAsgFile(null);
      setAsgMsg('Assignment submitted! Next lesson is now unlocked.');
      if (onAssignmentSubmitted && !currentLesson.completed) {
        onAssignmentSubmitted(currentLesson.id);
      }
    };

    const handleDownloadFile = async (urlOrPath) => {
      if (!urlOrPath) return;
      const url = await resolveAssignmentFileUrl(urlOrPath);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    };

    return (
      <div className="w-full bg-white rounded-xl overflow-hidden text-ink-900 border border-sand-200">
        {/* Top Banner */}
        <div className="bg-gradient-to-r from-[#0B3324] via-[#0F422F] to-[#072318] px-5 sm:px-7 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 bg-amber-400 text-ink-950 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full">
              <FileText size={12} />
              <span>Course Assignment</span>
            </span>
            <div className="flex items-center gap-3 text-xs text-sand-200">
              {currentLesson?.assignmentDueDate && (
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} /> Due {new Date(currentLesson.assignmentDueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Award size={12} /> {currentLesson?.assignmentMaxPoints || 100} pts
              </span>
            </div>
          </div>
          <h2 className="font-heading text-lg sm:text-xl font-bold text-white leading-snug">
            {currentLesson?.title || 'Course Assignment'}
          </h2>
          {currentLesson?.assignmentInstructions && (
            <p className="text-xs sm:text-sm text-sand-200 mt-2 whitespace-pre-wrap leading-relaxed">
              {currentLesson.assignmentInstructions}
            </p>
          )}
          {currentLesson?.assignmentAttachmentUrl && (
            <div className="mt-3 pt-3 border-t border-white/15">
              <button
                type="button"
                onClick={() => handleDownloadFile(currentLesson.assignmentAttachmentUrl)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Download size={14} />
                <span>Download Assignment File: {currentLesson.assignmentAttachmentName || 'Worksheet'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Body: Status & Submission Form */}
        <div className="p-5 sm:p-7 space-y-4">
          {asgSubmission && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
                <span>
                  <strong>Status: {asgSubmission.status === 'graded' ? 'Graded' : asgSubmission.status === 'returned' ? 'Returned for Revision' : 'Submitted'}</strong>
                  {asgSubmission.grade ? ` — Grade: ${asgSubmission.grade}` : ''}
                </span>
              </div>
              {asgSubmission.attachment_url && (
                <button
                  type="button"
                  onClick={() => handleDownloadFile(asgSubmission.attachment_url)}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline cursor-pointer"
                >
                  <ExternalLink size={12} /> View Submitted File
                </button>
              )}
            </div>
          )}

          {asgSubmission?.feedback && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
              <p className="font-bold mb-0.5">Instructor Feedback</p>
              <p>{asgSubmission.feedback}</p>
            </div>
          )}

          <form onSubmit={handleInlineSubmit} className="space-y-3.5">
            {allowWritten && (
              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1">
                  Your Answer / Written Submission {submissionMode === 'written' ? '*' : ''}
                </label>
                <textarea
                  rows={4}
                  value={asgText}
                  onChange={(e) => setAsgText(e.target.value)}
                  placeholder="Write your response or notes for your instructor..."
                  className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-700"
                />
              </div>
            )}

            {allowFile && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">
                    External Link (Google Doc / Drive — optional)
                  </label>
                  <div className="relative">
                    <LinkIcon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                    <input
                      type="url"
                      value={asgLink}
                      onChange={(e) => setAsgLink(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl border border-sand-300 pl-8 pr-3 py-2 text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-600/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-800 mb-1">
                    Upload File (Max {maxFileSizeMb} MB) {submissionMode === 'file' ? '*' : ''}
                  </label>
                  <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-sand-300 bg-sand-50 hover:bg-sand-100 transition-colors cursor-pointer text-xs text-ink-700">
                    <UploadCloud size={14} className="text-primary-800 shrink-0" />
                    <span className="truncate">
                      {asgFile ? `${asgFile.name} (${(asgFile.size / 1024).toFixed(0)} KB)` : `Choose file (Max ${maxFileSizeMb} MB)`}
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={handleStudentFilePick}
                    />
                  </label>
                </div>
              </div>
            )}

            {asgMsg && (
              <p
                className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                  asgMsg.includes('submitted')
                    ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                    : 'text-red-700 bg-red-50 border-red-200'
                }`}
              >
                {asgMsg}
              </p>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={asgSubmitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0B3324] hover:bg-[#072318] disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <UploadCloud size={14} />
                <span>
                  {asgSubmitting
                    ? 'Submitting...'
                    : asgSubmission
                    ? 'Update Submission'
                    : 'Submit Assignment & Unlock Next Lesson'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ---- 2. ASSESSMENT / QUIZ LESSON CANVAS ----
  if (lessonType === 'assessment') {
    return (
      <StudentQuizPlayer
        currentLesson={currentLesson}
        courseId={courseId}
        user={user}
        onQuizCompleted={onQuizCompleted}
      />
    );
  }

  // ---- 3. VIDEO LECTURE PLAYER (BUNNY.NET STREAM / YOUTUBE / VIMEO) ----
  return (
    <div className="relative w-full bg-black rounded-xl overflow-hidden shadow-elevated select-none group">
      {/* 16:9 Aspect Ratio Container */}
      <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
        {/* Top Control Overlay (Hover Visible) */}
        <div className="absolute top-0 left-0 right-0 p-3 sm:p-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent z-20 pointer-events-none flex items-center justify-between transition-opacity duration-300 opacity-0 group-hover:opacity-100">
          <div className="flex items-center gap-2.5 pointer-events-auto min-w-0 pr-2">
            <p className="text-white text-xs sm:text-sm font-semibold truncate drop-shadow-sm">
              {currentLesson?.title || 'Lesson Video'}
            </p>
          </div>
        </div>

        {/* Real Embedded Bunny.net Stream Video Iframe (Clean remount per lesson) */}
        {embedUrl ? (
          <>
            <iframe
              key={`${currentLesson?.id || 'lesson'}-${embedUrl}`}
              ref={iframeRef}
              src={embedUrl}
              title={currentLesson?.title || 'Lesson Video Player'}
              className="absolute inset-0 w-full h-full border-0 z-10"
              allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => setIframeLoaded(true)}
            />
            {/* Dynamic Forensic Watermark Layer (Anti-Piracy & Anti-Screen Recording) */}
            <VideoWatermark user={user} iframeRef={iframeRef} />
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink-950 text-white p-6 text-center z-10">
            <Video size={36} className="text-primary-400 mb-2" />
            <p className="text-sm font-medium">No video stream configured for this lesson.</p>
          </div>
        )}

        {/* Loading Spinner Skeleton before Iframe finishes initialization */}
        {!iframeLoaded && (
          <div className="absolute inset-0 bg-ink-950 flex flex-col items-center justify-center text-white/60 z-0">
            <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mb-3" />
            <span className="text-xs font-medium">
              Loading high-definition stream...
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
