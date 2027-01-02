/**
 * CurriculumSidebar — Collapsible sidebar listing course modules & lessons.
 *
 * Desktop: 350px sidebar that can collapse.
 * Mobile:  Full-screen slide-out drawer.
 *
 * Features:
 *  - Accordion modules with smooth expand/collapse (framer-motion)
 *  - Lesson icons by type (video, reading, assessment)
 *  - Completion checkmarks, current-lesson highlighting
 *  - Mini progress summary at top
 *
 * @param {Array}    modules          - courseDetail.modules
 * @param {number}   totalLessons     - Total lesson count
 * @param {number}   completedLessons - Completed lesson count
 * @param {number}   progress         - Percentage 0-100
 * @param {string}   activeLessonId   - Currently selected lesson id
 * @param {function} onLessonSelect   - Callback when a lesson is clicked
 * @param {boolean}  isCollapsed      - Whether sidebar is collapsed (desktop)
 * @param {function} onToggle         - Toggle collapse state
 * @param {boolean}  isMobileOpen     - Whether mobile drawer is open
 * @param {function} onMobileClose    - Close mobile drawer
 *
 * TODO: Persist expand/collapse state in localStorage
 * TODO: Connect completion status to backend
 */
import React, { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import {
  ChevronDown,
  ChevronRight,
  Play,
  BookOpen,
  FileCheck,
  CheckCircle2,
  Circle,
  X,
  PanelLeftClose,
  PanelLeft,
  GraduationCap,
  Lock,
} from 'lucide-react';
import ProgressBar from '../../components/ui/ProgressBar';

/** Map lesson type → icon */
const LESSON_TYPE_ICONS = {
  video: Play,
  reading: BookOpen,
  assessment: FileCheck,
};

/**
 * Single Module Accordion
 */
function ModuleAccordion({
  module,
  index,
  activeLessonId,
  onLessonSelect,
  onToggleLessonCompletion,
  expandedMap,
  toggleExpand,
  unlockedLessonIds,
  lockedLessonReasons,
  onLockedLessonClick,
  isAdmin = false,
  allowManualCompletion = false,
}) {
  const isExpanded = expandedMap[module.id] ?? true;
  const completedCount = module.lessons.filter((l) => l.completed).length;
  const totalCount = module.lessons.length;
  const allComplete = completedCount === totalCount;

  return (
    <div className="border-b border-sand-200 last:border-b-0">
      {/* Module header */}
      <button
        onClick={() => toggleExpand(module.id)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left
                   hover:bg-sand-100 transition-colors cursor-pointer group"
        aria-expanded={isExpanded}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <motion.span
            animate={{ rotate: isExpanded ? 0 : -90 }}
            transition={{ duration: 0.2 }}
            className="flex-shrink-0 text-ink-400"
          >
            <ChevronDown size={16} />
          </motion.span>
          <span className="text-sm font-semibold text-ink-800 truncate">
            {/^module\s+\d+/i.test(String(module.title || '').trim())
              ? module.title
              : `Module ${index + 1}: ${module.title}`}
          </span>
        </div>
        <span
          className={clsx(
            'flex-shrink-0 text-xs font-bold px-2 py-0.5 rounded-full',
            allComplete
              ? 'bg-primary-100 text-primary-700'
              : 'bg-sand-200 text-ink-500'
          )}
        >
          {completedCount}/{totalCount}
          {allComplete && ' ✓'}
        </span>
      </button>

      {/* Lesson list */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            key={module.id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <ul className="pb-2">
              {module.lessons.map((lesson) => {
                const isActive = lesson.id === activeLessonId;
                const isUnlocked = unlockedLessonIds ? unlockedLessonIds.has(lesson.id) : true;
                const isLocked = !isUnlocked;
                const lockReason = lockedLessonReasons?.[lesson.id] || 'Complete earlier lessons first to unlock';
                const Icon = LESSON_TYPE_ICONS[lesson.type] || Play;

                return (
                  <li key={lesson.id}>
                    <button
                      onClick={() => {
                        if (isLocked && !isAdmin) {
                          onLockedLessonClick?.(lesson, lockReason);
                          return;
                        }
                        onLessonSelect(lesson);
                      }}
                      className={clsx(
                        'w-full flex items-center gap-3 px-4 pl-10 py-2.5 text-left transition-colors',
                        isLocked && !isAdmin
                          ? 'opacity-60 bg-sand-50/50 cursor-not-allowed border-l-3 border-transparent select-none'
                          : isActive
                          ? 'bg-primary-50 border-l-3 border-primary-500 cursor-pointer'
                          : 'hover:bg-sand-50 border-l-3 border-transparent cursor-pointer'
                      )}
                      title={isLocked && !isAdmin ? 'Locked • Complete earlier lessons to unlock' : lesson.title}
                    >
                      {/* Type icon */}
                      <Icon
                        size={15}
                        className={clsx(
                          'flex-shrink-0',
                          isLocked && !isAdmin
                            ? 'text-ink-300'
                            : isActive
                            ? 'text-primary-600'
                            : 'text-ink-400'
                        )}
                      />

                      {/* Title + duration */}
                      <div className="flex-1 min-w-0">
                        <p
                          className={clsx(
                            'text-sm truncate',
                            isLocked && !isAdmin
                              ? 'text-ink-400 font-normal'
                              : isActive
                              ? 'font-semibold text-primary-800'
                              : 'text-ink-700'
                          )}
                        >
                          {lesson.title}
                        </p>
                        <p className="text-xs text-ink-400 mt-0.5">
                          {lesson.duration}
                        </p>
                      </div>

                      {/* Completion Toggle or Single Sleek Lock Icon */}
                      {isLocked && !isAdmin ? (
                        <span
                          className="p-1 -m-1 text-ink-300 cursor-not-allowed flex-shrink-0"
                          title={lockReason}
                          onClick={(e) => {
                            e.stopPropagation();
                            onLockedLessonClick?.(lesson, lockReason);
                          }}
                        >
                          <Lock size={15} className="text-ink-300" />
                        </span>
                      ) : (() => {
                        const isManualToggleDisabled =
                          !isAdmin &&
                          !allowManualCompletion &&
                          !lesson.isOptional &&
                          (lesson.type === 'assessment' || lesson.type === 'video');
                        return (
                          <span
                            role={isManualToggleDisabled ? undefined : 'button'}
                            tabIndex={isManualToggleDisabled ? undefined : 0}
                            onClick={(e) => {
                              if (isManualToggleDisabled) return;
                              e.stopPropagation();
                              onToggleLessonCompletion?.(lesson.id);
                            }}
                            onKeyDown={(e) => {
                              if (isManualToggleDisabled) return;
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                onToggleLessonCompletion?.(lesson.id);
                              }
                            }}
                            className={`p-1 -m-1 flex-shrink-0 focus:outline-none ${
                              isManualToggleDisabled ? 'cursor-default' : 'hover:scale-115 transition-transform cursor-pointer'
                            }`}
                            title={
                              isManualToggleDisabled
                                ? lesson.completed
                                  ? 'Completed'
                                  : lesson.type === 'assessment'
                                  ? 'Complete assessment to mark done'
                                  : 'Watch 90% of video to complete'
                                : lesson.completed
                                ? 'Mark lesson as incomplete'
                                : 'Mark lesson as completed'
                            }
                          >
                            {lesson.completed ? (
                              <CheckCircle2
                                size={18}
                                className="text-primary-600 transition-colors"
                              />
                            ) : (
                              <Circle
                                size={18}
                                className="text-ink-300 hover:text-primary-600 transition-colors"
                              />
                            )}
                          </span>
                        );
                      })()}
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Main CurriculumSidebar
 */
export { ModuleAccordion };
export default function CurriculumSidebar({
  modules = [],
  totalLessons = 0,
  completedLessons = 0,
  progress = 0,
  activeLessonId,
  onLessonSelect,
  onToggleLessonCompletion,
  isCollapsed = false,
  onToggle,
  isMobileOpen = false,
  onMobileClose,
  unlockedLessonIds,
  lockedLessonReasons,
  onLockedLessonClick,
  isAdmin = false,
  allowManualCompletion = false,
}) {
  /* Track which modules are expanded — all modules open by default */
  const [expandedMap, setExpandedMap] = useState(() => {
    const map = {};
    modules.forEach((mod) => {
      map[mod.id] = true;
    });
    return map;
  });

  const toggleExpand = useCallback((moduleId) => {
    setExpandedMap((prev) => ({ ...prev, [moduleId]: !(prev[moduleId] ?? true) }));
  }, []);

  /** Sidebar inner content */
  const sidebarContent = (
    <div className="flex flex-col h-full min-h-0">
      {/* ---- Header ---- */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-sand-200 shrink-0">
        <div className="flex items-center gap-2">
          <GraduationCap size={20} className="text-primary-600" />
          <h2 className="text-base font-heading font-bold text-ink-800">
            Course Curriculum
          </h2>
        </div>

        {/* Collapse / close buttons */}
        <div className="flex items-center gap-1">
          {/* Desktop collapse */}
          <button
            onClick={onToggle}
            className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg hover:bg-sand-100 transition-colors cursor-pointer"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose size={18} className="text-ink-500" />
          </button>
          {/* Mobile close */}
          <button
            onClick={onMobileClose}
            className="lg:hidden flex items-center justify-center w-8 h-8 rounded-lg hover:bg-sand-100 transition-colors cursor-pointer"
            aria-label="Close curriculum"
          >
            <X size={18} className="text-ink-500" />
          </button>
        </div>
      </div>

      {/* ---- Progress summary ---- */}
      <div className="px-4 py-3 border-b border-sand-200 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between text-xs text-ink-600">
          <span className="font-semibold text-ink-700">
            {completedLessons}/{totalLessons} Lessons
          </span>
          <span className="font-bold text-primary-900">{progress}%</span>
        </div>
        <ProgressBar value={progress} showLabel={false} size="sm" />
      </div>

      {/* ---- Module list (scrollable) ---- */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-2">
        {modules.map((mod, idx) => (
          <ModuleAccordion
            key={mod.id}
            module={mod}
            index={idx}
            activeLessonId={activeLessonId}
            onLessonSelect={onLessonSelect}
            onToggleLessonCompletion={onToggleLessonCompletion}
            expandedMap={expandedMap}
            toggleExpand={toggleExpand}
            unlockedLessonIds={unlockedLessonIds}
            lockedLessonReasons={lockedLessonReasons}
            onLockedLessonClick={onLockedLessonClick}
            isAdmin={isAdmin}
            allowManualCompletion={allowManualCompletion}
          />
        ))}
      </div>
    </div>
  );

  return (
    <>
      {/* ====== Desktop Sidebar ====== */}
      <motion.aside
        initial={false}
        animate={{ width: isCollapsed ? 0 : 350, opacity: isCollapsed ? 0 : 1 }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className="hidden lg:flex lg:flex-col flex-shrink-0 bg-white border border-sand-200 rounded-2xl shadow-card overflow-hidden sticky top-24 max-h-[calc(100vh-8rem)]"
        aria-label="Course curriculum sidebar"
      >
        <div className="w-[350px] flex-1 min-h-0 flex flex-col overflow-hidden">{sidebarContent}</div>
      </motion.aside>

      {/* Collapsed toggle button (desktop) */}
      {isCollapsed && (
        <button
          onClick={onToggle}
          className="hidden lg:flex items-center gap-2 px-3.5 py-2.5 rounded-xl
                     bg-white border border-sand-200 shadow-card
                     hover:bg-sand-50 text-ink-700 text-xs font-semibold transition-colors cursor-pointer
                     sticky top-24 z-20 shrink-0"
          aria-label="Expand sidebar"
        >
          <PanelLeft size={16} className="text-primary-700" />
          Show Curriculum
        </button>
      )}

      {/* ====== Mobile Drawer ====== */}
      <AnimatePresence>
        {isMobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              key="sidebar-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden fixed inset-0 bg-black/50 z-40"
              onClick={onMobileClose}
            />
            {/* Drawer */}
            <motion.div
              key="sidebar-drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="lg:hidden fixed inset-y-0 left-0 w-full max-w-sm z-50 bg-white shadow-elevated"
            >
              {sidebarContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
