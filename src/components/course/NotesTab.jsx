import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  FileText,
  CheckCircle2,
  Loader2,
  Download,
  Printer,
  BookOpen,
  Trash2,
  ArrowRight,
  Save,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../services/supabase';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function NotesTab({
  studentId,
  course,
  currentLesson,
  allLessons = [],
  onSelectLesson,
}) {
  const [viewMode, setViewMode] = useState('lesson'); // 'lesson' | 'all'
  const [notesByLessonId, setNotesByLessonId] = useState({}); // { [lessonId]: { content, updated_at } }
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'dirty' | 'saving' | 'saved' | 'error'
  const [errorMsg, setErrorMsg] = useState('');

  const saveTimerRef = useRef(null);
  const latestDraftRef = useRef('');
  const activeLessonIdRef = useRef(currentLesson?.id || null);

  const canSyncDb =
    isSupabaseConfigured &&
    UUID_REGEX.test(String(studentId || '')) &&
    Boolean(course?.id);

  // Load all notes for this student & course once
  useEffect(() => {
    let cancelled = false;
    if (!canSyncDb) {
      setLoading(false);
      return;
    }

    const fetchNotes = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('student_lesson_notes')
          .select('lesson_id, content, updated_at')
          .eq('student_id', studentId)
          .eq('course_id', course.id);

        if (!cancelled && !error && Array.isArray(data)) {
          const map = {};
          data.forEach((row) => {
            map[row.lesson_id] = {
              content: row.content || '',
              updated_at: row.updated_at || null,
            };
          });
          setNotesByLessonId(map);
        }
      } catch (_) {
        // Ignore transient fetch issues
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchNotes();
    return () => {
      cancelled = true;
    };
  }, [canSyncDb, studentId, course?.id]);

  // Persist note for a specific lessonId
  const persistNote = useCallback(
    async (lessonId, contentText) => {
      if (!canSyncDb || !UUID_REGEX.test(String(lessonId || ''))) return;
      setSaveState('saving');
      setErrorMsg('');
      const trimmedCheck = String(contentText || '').trim();
      const nowIso = new Date().toISOString();

      try {
        if (!trimmedCheck) {
          await supabase
            .from('student_lesson_notes')
            .delete()
            .eq('student_id', studentId)
            .eq('lesson_id', lessonId);

          setNotesByLessonId((prev) => {
            const next = { ...prev };
            delete next[lessonId];
            return next;
          });
        } else {
          const { error } = await supabase.from('student_lesson_notes').upsert(
            {
              student_id: studentId,
              course_id: course.id,
              lesson_id: lessonId,
              content: contentText,
              updated_at: nowIso,
            },
            { onConflict: 'student_id,lesson_id' }
          );
          if (error) throw error;

          setNotesByLessonId((prev) => ({
            ...prev,
            [lessonId]: { content: contentText, updated_at: nowIso },
          }));
        }
        setSaveState('saved');
      } catch (err) {
        console.warn('Failed to save lesson note:', err);
        setSaveState('error');
        setErrorMsg('Could not save note. Please try again.');
      }
    },
    [canSyncDb, studentId, course?.id]
  );

  // Sync draft when switching lessons (flushing any pending unsaved timer first)
  useEffect(() => {
    const prevLessonId = activeLessonIdRef.current;
    if (saveTimerRef.current && prevLessonId && prevLessonId !== currentLesson?.id) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      persistNote(prevLessonId, latestDraftRef.current);
    }

    activeLessonIdRef.current = currentLesson?.id || null;
    const savedContent = currentLesson?.id
      ? notesByLessonId[currentLesson.id]?.content || ''
      : '';
    setDraft(savedContent);
    latestDraftRef.current = savedContent;
    setSaveState('idle');
    setErrorMsg('');
  }, [currentLesson?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Also hydrate draft once initial DB fetch finishes if user hasn't started typing
  useEffect(() => {
    if (!loading && currentLesson?.id && saveState === 'idle') {
      const savedContent = notesByLessonId[currentLesson.id]?.content || '';
      if (savedContent !== draft) {
        setDraft(savedContent);
        latestDraftRef.current = savedContent;
      }
    }
  }, [loading, notesByLessonId, currentLesson?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Flush pending save on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        if (activeLessonIdRef.current) {
          persistNote(activeLessonIdRef.current, latestDraftRef.current);
        }
      }
    };
  }, [persistNote]);

  const handleDraftChange = (value) => {
    setDraft(value);
    latestDraftRef.current = value;
    setSaveState('dirty');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const targetLessonId = currentLesson?.id;
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      if (targetLessonId) {
        persistNote(targetLessonId, value);
      }
    }, 900);
  };

  const handleManualSave = () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (currentLesson?.id) {
      persistNote(currentLesson.id, draft);
    }
  };

  const handleClearCurrentNote = () => {
    if (!draft.trim()) return;
    if (!window.confirm('Clear your notes for this lesson?')) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setDraft('');
    latestDraftRef.current = '';
    if (currentLesson?.id) {
      persistNote(currentLesson.id, '');
    }
  };

  const lessonsWithNotes = useMemo(() => {
    return allLessons
      .map((les, idx) => ({
        lesson: les,
        index: idx + 1,
        note: notesByLessonId[les.id],
      }))
      .filter((item) => item.note && String(item.note.content || '').trim().length > 0);
  }, [allLessons, notesByLessonId]);

  const handleDownloadNotes = () => {
    const targetItems =
      viewMode === 'lesson' && currentLesson?.id && draft.trim()
        ? [
            {
              lesson: currentLesson,
              index: allLessons.findIndex((l) => l.id === currentLesson.id) + 1,
              note: { content: draft },
            },
          ]
        : lessonsWithNotes;

    if (targetItems.length === 0) return;

    const lines = [
      `${course?.title || 'Course'} — Personal Study Notes`,
      `Exported on ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
      '============================================================',
      '',
    ];

    targetItems.forEach((item) => {
      lines.push(`Lesson ${item.index}: ${item.lesson.title}`);
      lines.push('------------------------------------------------------------');
      lines.push(item.note.content.trim());
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeCourse = (course?.title || 'course').replace(/[^a-z0-9]+/gi, '_').toLowerCase();
    a.download = `${safeCourse}_study_notes.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintNotes = () => {
    const targetItems =
      viewMode === 'lesson' && currentLesson?.id && draft.trim()
        ? [
            {
              lesson: currentLesson,
              index: allLessons.findIndex((l) => l.id === currentLesson.id) + 1,
              note: { content: draft },
            },
          ]
        : lessonsWithNotes;

    if (targetItems.length === 0) return;

    const escapeHtml = (str) =>
      String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(course?.title || 'Course')} — Study Notes</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 32px auto; padding: 0 20px; color: #1c1917; line-height: 1.6; }
    h1 { font-size: 22px; margin-bottom: 4px; color: #0B3324; }
    .meta { font-size: 12px; color: #78716c; margin-bottom: 24px; border-bottom: 1px solid #e7e5e4; padding-bottom: 12px; }
    .note { margin-bottom: 24px; page-break-inside: avoid; }
    .note h2 { font-size: 15px; margin: 0 0 8px; color: #0B3324; }
    .note-body { font-size: 14px; background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 8px; padding: 12px 14px; white-space: pre-wrap; }
  </style>
</head>
<body>
  <h1>${escapeHtml(course?.title || 'Course')} — Personal Study Notes</h1>
  <div class="meta">Printed ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
  ${targetItems
    .map(
      (item) => `<div class="note">
    <h2>Lesson ${item.index}: ${escapeHtml(item.lesson.title)}</h2>
    <div class="note-body" dir="auto">${escapeHtml(item.note.content.trim())}</div>
  </div>`
    )
    .join('')}
</body>
</html>`;

    const win = window.open('', '_blank', 'width=820,height=700');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const hasExportableNotes =
    viewMode === 'lesson' ? draft.trim().length > 0 : lessonsWithNotes.length > 0;

  return (
    <div className="space-y-5">
      {/* Header + Sub-View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-heading font-bold text-ink-900">
            My Study Notes
          </h2>
          <p className="text-xs text-ink-500 mt-0.5">
            Private notes saved automatically for each class and synced across your devices.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-sand-100 p-1 rounded-xl self-start sm:self-center">
          <button
            type="button"
            onClick={() => setViewMode('lesson')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              viewMode === 'lesson'
                ? 'bg-primary-900 text-white shadow-2xs'
                : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            This Lesson
          </button>
          <button
            type="button"
            onClick={() => setViewMode('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              viewMode === 'all'
                ? 'bg-primary-900 text-white shadow-2xs'
                : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            All Course Notes ({lessonsWithNotes.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-ink-500">
          <Loader2 size={15} className="animate-spin text-primary-700" />
          <span>Loading your notes...</span>
        </div>
      ) : viewMode === 'lesson' ? (
        <div className="rounded-2xl border border-sand-200 bg-white overflow-hidden shadow-2xs">
          {/* Current Lesson Bar */}
          <div className="px-4 py-3 bg-sand-50/80 border-b border-sand-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen size={14} className="text-primary-800 shrink-0" />
              <span className="text-xs font-bold text-ink-900 truncate">
                {currentLesson?.title || 'Current Lesson'}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              {saveState === 'saving' && (
                <span className="inline-flex items-center gap-1 text-ink-500 font-medium">
                  <Loader2 size={12} className="animate-spin" />
                  Saving...
                </span>
              )}
              {saveState === 'saved' && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <CheckCircle2 size={12} />
                  Saved
                </span>
              )}
              {saveState === 'dirty' && (
                <span className="text-amber-700 font-medium">Auto-saving...</span>
              )}
              {saveState === 'error' && (
                <span className="text-red-600 font-semibold">{errorMsg}</span>
              )}

              <button
                type="button"
                onClick={handleManualSave}
                disabled={saveState === 'saving'}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-sand-300 hover:bg-sand-100 text-ink-700 font-semibold cursor-pointer disabled:opacity-40"
              >
                <Save size={11} />
                Save
              </button>
            </div>
          </div>

          {/* Notepad Textarea (supports mixed Arabic / Urdu / English via dir="auto") */}
          <textarea
            dir="auto"
            rows={10}
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            placeholder="Write your notes, key takeaways, Arabic vocabulary, or questions for this class..."
            className="w-full p-4 text-sm text-ink-900 leading-relaxed focus:outline-none resize-y min-h-[220px] bg-white"
          />

          {/* Bottom Toolbar */}
          <div className="px-4 py-2.5 bg-sand-50/70 border-t border-sand-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-500">
            <span>
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
              {notesByLessonId[currentLesson?.id]?.updated_at && (
                <>
                  {' · Last saved '}
                  {new Date(notesByLessonId[currentLesson.id].updated_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </>
              )}
            </span>

            <div className="flex items-center gap-2">
              {hasExportableNotes && (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadNotes}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-sand-200 hover:bg-sand-100 text-ink-700 font-semibold cursor-pointer"
                  >
                    <Download size={11} />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintNotes}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-sand-200 hover:bg-sand-100 text-ink-700 font-semibold cursor-pointer"
                  >
                    <Printer size={11} />
                    Print
                  </button>
                </>
              )}
              {draft.trim().length > 0 && (
                <button
                  type="button"
                  onClick={handleClearCurrentNote}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-red-600 hover:bg-red-50 font-semibold cursor-pointer"
                >
                  <Trash2 size={11} />
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* All Course Notes View */
        <div className="space-y-4">
          {lessonsWithNotes.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDownloadNotes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sand-300 hover:bg-sand-100 text-xs font-bold text-ink-800 cursor-pointer"
              >
                <Download size={13} />
                Download All Notes (.txt)
              </button>
              <button
                type="button"
                onClick={handlePrintNotes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-xs font-bold text-white cursor-pointer"
              >
                <Printer size={13} />
                Print / Save PDF
              </button>
            </div>
          )}

          {lessonsWithNotes.length === 0 ? (
            <div className="py-12 rounded-2xl border border-dashed border-sand-300 text-center space-y-2">
              <FileText size={32} className="text-ink-300 mx-auto" />
              <p className="text-sm font-semibold text-ink-700">No notes saved yet</p>
              <p className="text-xs text-ink-500 max-w-xs mx-auto">
                Switch to <strong>This Lesson</strong> to start taking notes while watching any class.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {lessonsWithNotes.map(({ lesson, index, note }) => {
                const isCurrent = lesson.id === currentLesson?.id;
                return (
                  <div
                    key={lesson.id}
                    className={`p-4 rounded-xl border bg-white space-y-2 ${
                      isCurrent ? 'border-primary-400 ring-1 ring-primary-500/15' : 'border-sand-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary-800 bg-sand-100 px-2 py-0.5 rounded">
                          Lesson {index}
                        </span>
                        <h4 className="text-sm font-bold text-ink-900 mt-1 truncate">
                          {lesson.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectLesson?.(lesson.id);
                          setViewMode('lesson');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sand-100 hover:bg-primary-50 text-xs font-bold text-primary-900 cursor-pointer shrink-0"
                      >
                        <span>{isCurrent ? 'Edit' : 'Open Lesson'}</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                    <p
                      dir="auto"
                      className="text-xs sm:text-sm text-ink-700 whitespace-pre-wrap leading-relaxed bg-sand-50/70 p-3 rounded-lg border border-sand-100"
                    >
                      {note.content}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
