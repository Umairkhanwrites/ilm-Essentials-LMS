/**
 * QuickStats — Minimal stat cards for the Student Dashboard
 *
 * Displays 4 clean, minimalist metric cards in a responsive grid.
 *
 * @module components/dashboard/QuickStats
 */

import { motion } from 'framer-motion';
import { BookOpen, Clock, FileText, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  useStudentEnrolledCourses,
  useStudentAssignmentsAndQuizzes,
} from '../../hooks/useSupabaseData';

export default function QuickStats({ onOpenAssignments }) {
  const { user } = useAuth();
  const { courses, isLoading: isCoursesLoading } = useStudentEnrolledCourses(user?.id);
  const { pendingCount, nextDeadline, isLoading: isAssignLoading } = useStudentAssignmentsAndQuizzes(user?.id, courses);
  const isLoading = isCoursesLoading && courses.length === 0;

  const totalCompletedLessons = courses.reduce(
    (sum, c) => sum + (Number(c.completedLessons) || 0),
    0
  );

  const totalLessonsCount = courses.reduce(
    (sum, c) => sum + (Number(c.totalLessons) || 0),
    0
  );

  const totalCompletedMinutes = courses.reduce(
    (sum, c) => sum + (Number(c.completedDurationMinutes) || 0),
    0
  );

  // Synchronized Hours Learned from actual completed lesson durations
  const hoursLearned =
    totalCompletedLessons === 0
      ? '0h'
      : `${Math.max(1, Math.round(totalCompletedMinutes / 60))}h`;

  const assignmentSubtext =
    pendingCount === 0
      ? 'No pending deadlines'
      : nextDeadline
      ? `Next due ${new Date(nextDeadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
      : 'Click to view pending';

  const stats = [
    {
      id: 'courses',
      label: 'Enrolled Courses',
      value: courses.length,
      icon: BookOpen,
      subtext: 'Active learning tracks',
    },
    {
      id: 'hours',
      label: 'Hours Learned',
      value: hoursLearned,
      icon: Clock,
      subtext: 'Study time logged',
    },
    {
      id: 'assignments',
      label: 'Assignments Due',
      value: pendingCount,
      icon: FileText,
      subtext: assignmentSubtext,
      onClick: onOpenAssignments,
      highlight: pendingCount > 0,
    },
    {
      id: 'completed',
      label: 'Completed Lessons',
      value: totalCompletedLessons,
      icon: CheckCircle2,
      subtext: totalLessonsCount > 0 ? `${totalCompletedLessons} of ${totalLessonsCount} completed` : 'In progress',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {stats.map((stat, index) => {
        const IconComponent = stat.icon;
        const isClickable = typeof stat.onClick === 'function';

        return (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05, duration: 0.25 }}
            onClick={stat.onClick}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            onKeyDown={
              isClickable
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      stat.onClick();
                    }
                  }
                : undefined
            }
            className={`group rounded-2xl bg-white border p-4 sm:p-4.5 shadow-2xs transition-all duration-200 flex flex-col justify-between ${
              stat.highlight
                ? 'border-amber-300/90 hover:border-amber-400 hover:shadow-card'
                : 'border-sand-200 hover:border-sand-300 hover:shadow-card'
            } ${isClickable ? 'cursor-pointer hover:-translate-y-0.5' : ''}`}
          >
            {/* Top row: Label + subtle minimalist icon */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-500 line-clamp-1">
                {stat.label}
              </span>
              <IconComponent
                size={16}
                className={`transition-colors shrink-0 ${
                  stat.highlight
                    ? 'text-amber-600 group-hover:text-amber-700'
                    : 'text-ink-400 group-hover:text-primary-800'
                }`}
              />
            </div>

            {/* Metric Value + Subtle Context Subtext */}
            <div className="mt-3">
              {isLoading || (stat.id === 'assignments' && isAssignLoading) ? (
                <div className="space-y-1.5 animate-pulse">
                  <div className="h-7 w-14 rounded-lg bg-sand-200" />
                  <div className="h-3 w-24 rounded bg-sand-100" />
                </div>
              ) : (
                <>
                  <p className="font-heading text-2xl sm:text-3xl font-bold text-ink-900 tracking-tight leading-none">
                    {stat.value}
                  </p>
                  {stat.subtext && (
                    <p
                      className={`text-[11px] mt-1 font-normal ${
                        stat.highlight ? 'text-amber-700 font-medium' : 'text-ink-400'
                      }`}
                    >
                      {stat.subtext}
                    </p>
                  )}
                </>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
