import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Clock,
  CheckCircle2,
  UploadCloud,
  ExternalLink,
  BookOpen,
  Award,
  X,
  FileCheck,
  AlertCircle,
  Link as LinkIcon,
  ClipboardList,
  Download,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  useStudentAssignmentsAndQuizzes,
  submitAssignmentSupabase,
  resolveAssignmentFileUrl,
} from '../../hooks/useSupabaseData';

function formatDueDate(dueDate) {
  if (!dueDate) return 'No due date';
  try {
    return new Date(dueDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dueDate;
  }
}

export default function PendingAssignments({ isOpen, onClose }) {
  const { user } = useAuth();
  const { items, pendingCount, isLoading, refetch } = useStudentAssignmentsAndQuizzes(user?.id);

  const [filter, setFilter] = useState('pending'); // 'pending' | 'all'
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [submissionText, setSubmissionText] = useState('');
  const [attachmentLink, setAttachmentLink] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  if (!isOpen) return null;

  const visibleItems = filter === 'pending' ? items.filter((i) => i.isPending) : items;

  const handleOpenSubmit = (item) => {
    setActiveAssignment(item);
    setSubmissionText(item.submission?.submission_text || '');
    setAttachmentLink(
      item.submission?.attachment_url?.startsWith('http')
        ? item.submission.attachment_url
        : ''
    );
    setSelectedFile(null);
    setErrorMsg('');
  };

  const handleConfirmSubmit = async (e) => {
    e.preventDefault();
    if (!activeAssignment || !user?.id) return;
    const mode = activeAssignment.submissionMode || 'both';
    const maxMb = Number(activeAssignment.maxFileSizeMb) || 5;
    const allowWritten = mode === 'written' || mode === 'both';
    const allowFile = mode === 'file' || mode === 'both';

    if (mode === 'written' && !submissionText.trim()) {
      setErrorMsg('Please enter your written answer before submitting.');
      return;
    }
    if (mode === 'file' && !selectedFile && !attachmentLink.trim()) {
      setErrorMsg('Please attach a file or paste a link before submitting.');
      return;
    }
    if (mode === 'both' && !submissionText.trim() && !attachmentLink.trim() && !selectedFile) {
      setErrorMsg('Please enter a written response, paste a link, or attach a file.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    const res = await submitAssignmentSupabase({
      assignmentId: activeAssignment.id,
      studentId: user.id,
      courseId: activeAssignment.courseId,
      lessonId: activeAssignment.lessonId,
      submissionText: allowWritten ? submissionText : '',
      attachmentLink: allowFile ? attachmentLink : '',
      file: allowFile ? selectedFile : null,
      maxFileSizeMb: maxMb,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Failed to submit assignment. Please try again.');
      return;
    }

    const title = activeAssignment.title;
    setActiveAssignment(null);
    refetch();
    setToastMessage(`Submitted "${title}" successfully.`);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const handleOpenAttachment = async (urlOrPath) => {
    const resolved = await resolveAssignmentFileUrl(urlOrPath);
    if (resolved) {
      window.open(resolved, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-ink-950/50 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 10 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-white border border-sand-200 shadow-elevated overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-sand-200 bg-sand-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0B3324] text-white flex items-center justify-center shrink-0">
                <ClipboardList size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-base sm:text-lg font-bold text-ink-900">
                    Assignments &amp; Quizzes
                  </h2>
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-[#0B3324] text-white">
                    {pendingCount} Due
                  </span>
                </div>
                <p className="text-xs text-ink-500">
                  Synced with your enrolled courses and assessments
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-ink-500 hover:text-ink-900 hover:bg-sand-200/70 transition-colors cursor-pointer"
              aria-label="Close assignments panel"
            >
              <X size={18} />
            </button>
          </div>

          {/* Filter Tabs */}
          {!activeAssignment && (
            <div className="px-5 py-2.5 border-b border-sand-100 flex items-center justify-between gap-2 bg-white">
              <div className="inline-flex rounded-lg bg-sand-100 p-0.5 border border-sand-200 text-xs">
                <button
                  type="button"
                  onClick={() => setFilter('pending')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    filter === 'pending'
                      ? 'bg-white text-primary-900 shadow-2xs font-bold'
                      : 'text-ink-600 hover:text-ink-900'
                  }`}
                >
                  Pending ({pendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    filter === 'all'
                      ? 'bg-white text-primary-900 shadow-2xs font-bold'
                      : 'text-ink-600 hover:text-ink-900'
                  }`}
                >
                  All ({items.length})
                </button>
              </div>

              {toastMessage && (
                <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                  {toastMessage}
                </span>
              )}
            </div>
          )}

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {activeAssignment ? (
              /* Submission Form View */
              <form onSubmit={handleConfirmSubmit} className="space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-sand-200">
                  <div>
                    <span className="text-[11px] font-bold text-primary-800 bg-sand-100 px-2 py-0.5 rounded border border-sand-200">
                      {activeAssignment.courseTitle}
                    </span>
                    <h3 className="font-heading text-base font-bold text-ink-900 mt-1.5">
                      {activeAssignment.title}
                    </h3>
                    {activeAssignment.dueDate && (
                      <p className="text-xs text-ink-500 mt-0.5">
                        Due {formatDueDate(activeAssignment.dueDate)} &bull; {activeAssignment.maxPoints} pts
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveAssignment(null)}
                    className="text-xs font-medium text-ink-500 hover:text-ink-900 underline cursor-pointer"
                  >
                    ← Back to list
                  </button>
                </div>

                {activeAssignment.instructions && (
                  <div className="p-3.5 rounded-xl bg-sand-50 border border-sand-200 text-xs text-ink-700 whitespace-pre-wrap leading-relaxed space-y-2">
                    <p className="font-bold text-ink-900">Instructions</p>
                    <p>{activeAssignment.instructions}</p>
                    {activeAssignment.attachmentUrl && (
                      <button
                        type="button"
                        onClick={() => handleOpenAttachment(activeAssignment.attachmentUrl)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B3324] hover:bg-[#072318] text-white text-xs font-bold cursor-pointer mt-1"
                      >
                        <Download size={13} />
                        <span>Download Assignment File: {activeAssignment.attachmentName || 'Worksheet'}</span>
                      </button>
                    )}
                  </div>
                )}

                {!activeAssignment.instructions && activeAssignment.attachmentUrl && (
                  <button
                    type="button"
                    onClick={() => handleOpenAttachment(activeAssignment.attachmentUrl)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B3324] hover:bg-[#072318] text-white text-xs font-bold cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Download Assignment File: {activeAssignment.attachmentName || 'Worksheet'}</span>
                  </button>
                )}

                {activeAssignment.submission?.feedback && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                    <p className="font-bold mb-0.5">Instructor Feedback</p>
                    <p>{activeAssignment.submission.feedback}</p>
                  </div>
                )}

                {(activeAssignment.submissionMode || 'both') !== 'file' && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink-800">
                      Written Response / Notes
                    </label>
                    <textarea
                      rows={4}
                      value={submissionText}
                      onChange={(e) => setSubmissionText(e.target.value)}
                      placeholder="Write your answer or submission notes here..."
                      className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-600/30 focus:border-primary-700"
                    />
                  </div>
                )}

                {(activeAssignment.submissionMode || 'both') !== 'written' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-ink-800">
                        External Link (Google Doc / Drive / PDF URL — optional)
                      </label>
                      <div className="relative">
                        <LinkIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                        <input
                          type="url"
                          value={attachmentLink}
                          onChange={(e) => setAttachmentLink(e.target.value)}
                          placeholder="https://docs.google.com/..."
                          className="w-full rounded-xl border border-sand-300 pl-9 pr-3.5 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-600/30 focus:border-primary-700"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-ink-800">
                        Upload File (PDF, DOCX, Image — Max {activeAssignment.maxFileSizeMb || 5} MB)
                      </label>
                      <label className="flex items-center justify-center gap-2 p-4 rounded-xl border border-dashed border-sand-300 bg-sand-50/50 hover:bg-sand-100/60 transition-colors cursor-pointer text-xs text-ink-600">
                        <UploadCloud size={16} className="text-primary-800" />
                        <span>
                          {selectedFile
                            ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`
                            : `Choose file to upload (Max ${activeAssignment.maxFileSizeMb || 5} MB)`}
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            setErrorMsg('');
                            if (!f) return;
                            const maxMb = Number(activeAssignment.maxFileSizeMb) || 5;
                            if (f.size > maxMb * 1024 * 1024) {
                              setErrorMsg(
                                `File exceeds the ${maxMb} MB limit (selected file is ${(f.size / (1024 * 1024)).toFixed(1)} MB).`
                              );
                              return;
                            }
                            setSelectedFile(f);
                          }}
                        />
                      </label>
                    </div>
                  </>
                )}

                {errorMsg && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveAssignment(null)}
                    className="px-4 py-2 rounded-xl border border-sand-300 text-xs font-semibold text-ink-700 hover:bg-sand-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl bg-[#0B3324] hover:bg-[#072318] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Assignment'}
                  </button>
                </div>
              </form>
            ) : isLoading ? (
              <div className="py-12 text-center text-xs text-ink-500">
                Loading assignments and quizzes...
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="py-12 text-center bg-sand-50/50 rounded-2xl border border-dashed border-sand-300">
                <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600 mb-2" />
                <h3 className="font-heading font-bold text-sm text-ink-900">
                  {filter === 'pending' ? 'All Caught Up!' : 'No Assignments Yet'}
                </h3>
                <p className="text-xs text-ink-500 mt-1 max-w-sm mx-auto">
                  {filter === 'pending'
                    ? 'You have no pending assignments or course quizzes right now.'
                    : 'When your instructors post course assignments or quizzes, they will appear here.'}
                </p>
              </div>
            ) : (
              visibleItems.map((item) => {
                const isQuiz = item.kind === 'quiz';
                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border transition-all ${
                      !item.isPending
                        ? 'bg-sand-50/60 border-sand-200'
                        : item.isOverdue
                        ? 'bg-red-50/30 border-red-200'
                        : item.isUrgent
                        ? 'bg-amber-50/30 border-amber-300'
                        : 'bg-white border-sand-200 hover:border-primary-700/40'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-bold text-primary-900 bg-sand-100 px-2 py-0.5 rounded border border-sand-200">
                            {item.courseTitle}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                              isQuiz
                                ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            {isQuiz ? 'Course Quiz' : 'Assignment'}
                          </span>
                          {item.isOverdue && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded">
                              <AlertCircle size={10} /> Overdue
                            </span>
                          )}
                          {!item.isPending && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                              <FileCheck size={10} /> {item.status}
                              {item.submission?.grade ? ` • ${item.submission.grade}` : ''}
                            </span>
                          )}
                        </div>

                        <h4 className="font-heading font-bold text-sm text-ink-900">
                          {item.title}
                        </h4>

                        {item.instructions && (
                          <p className="text-xs text-ink-600 line-clamp-2">
                            {item.instructions}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-500 pt-0.5">
                          {item.dueDate && (
                            <span className="inline-flex items-center gap-1">
                              <Clock size={11} /> Due {formatDueDate(item.dueDate)}
                            </span>
                          )}
                          {!isQuiz && (
                            <span className="inline-flex items-center gap-1">
                              <Award size={11} /> {item.maxPoints} pts
                            </span>
                          )}
                          {item.submission?.attachment_url && (
                            <button
                              type="button"
                              onClick={() => handleOpenAttachment(item.submission.attachment_url)}
                              className="inline-flex items-center gap-1 text-primary-700 hover:underline font-medium cursor-pointer"
                            >
                              <FileText size={11} /> View Submitted File
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {isQuiz ? (
                          <Link
                            to={`/course/${item.courseId}?lessonId=${item.lessonId}`}
                            onClick={onClose}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B3324] hover:bg-[#072318] text-white text-xs font-bold transition-colors"
                          >
                            <BookOpen size={13} />
                            <span>{item.isPending ? 'Take Quiz' : 'Review Quiz'}</span>
                            <ExternalLink size={11} />
                          </Link>
                        ) : (
                          <>
                            {item.lessonId && (
                              <Link
                                to={`/course/${item.courseId}?lessonId=${item.lessonId}`}
                                onClick={onClose}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-sand-300 bg-white hover:bg-sand-100 text-ink-700 text-xs font-semibold transition-colors"
                              >
                                <BookOpen size={12} />
                                <span>Open in Course</span>
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenSubmit(item)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                item.isPending
                                  ? 'bg-[#0B3324] hover:bg-[#072318] text-white'
                                  : 'bg-white border border-sand-300 text-ink-700 hover:bg-sand-100'
                              }`}
                            >
                              <UploadCloud size={13} />
                              <span>{item.isPending ? 'Submit Work' : 'View / Edit'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
