import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  BookOpen, Search, Filter, GraduationCap, Zap, Compass,
  Clock, Users, MapPin, Video, PlayCircle, ChevronRight 
} from 'lucide-react';
import Layout from '../components/layout/Layout';
import { courseFormats } from '../data/mockData';
import { useAuth } from '../context/AuthContext';
import { useStudentEnrolledCourses, extractEnrolledPathways } from '../hooks/useSupabaseData';

const PATHWAY_ICON_MAP = {
  GraduationCap,
  Zap,
  Compass,
  BookOpen,
};

/**
 * MyCourses Page — Lists all enrolled courses with filtering.
 * Supports filtering by category (Foundations/Intensives) and format.
 * 
 * TODO: Connect to backend API for course listing
 * TODO: Add pagination for large course lists
 */
export function MyCourses() {
  const { user } = useAuth();
  const { courses, isLoading: isCoursesLoading } = useStudentEnrolledCourses(user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');

  const enrolledPathways = useMemo(() => extractEnrolledPathways(courses), [courses]);

  const [activeCategory, setActiveCategory] = useState(() => categoryParam || 'all');
  const [searchQuery, setSearchQuery] = useState('');

  // Keep active category in sync if URL query parameter or enrolled pathways change
  useEffect(() => {
    if (categoryParam && enrolledPathways.some((p) => p.id === categoryParam)) {
      setActiveCategory(categoryParam);
    } else if (!categoryParam) {
      setActiveCategory('all');
    } else if (enrolledPathways.length > 0 && !enrolledPathways.some((p) => p.id === categoryParam)) {
      setActiveCategory('all');
    }
  }, [categoryParam, enrolledPathways]);

  const handleCategoryChange = (catId) => {
    setActiveCategory(catId);
    if (catId === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ category: catId });
    }
  };

  // --- Filter courses ---
  const filteredCourses = courses.filter((course) => {
    const pathwayId = course.pathway_id || course.category;
    const matchesCategory = activeCategory === 'all' || pathwayId === activeCategory;
    const matchesSearch = course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          course.instructor.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // --- Format icon mapping ---
  const formatIcons = {
    'on-site': MapPin,
    'live-online': Video,
    'self-paced': PlayCircle,
  };

  const categories = useMemo(() => {
    if (enrolledPathways.length <= 1) {
      return enrolledPathways.map((p) => ({
        id: p.id,
        label: p.label,
        icon: PATHWAY_ICON_MAP[p.iconName] || Compass,
        count: p.count,
      }));
    }
    return [
      { id: 'all', label: 'All Courses', icon: BookOpen, count: courses.length },
      ...enrolledPathways.map((p) => ({
        id: p.id,
        label: p.label,
        icon: PATHWAY_ICON_MAP[p.iconName] || Compass,
        count: p.count,
      })),
    ];
  }, [enrolledPathways, courses.length]);

  return (
    <Layout>
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="font-heading text-3xl font-bold text-ink-900">My Courses</h1>
      </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search courses..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-sand-200 bg-white text-sm
                         placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-primary-500/30 
                         focus:border-primary-500 transition-all"
            />
          </div>

          {/* Dynamic Pathway Tabs (shown when student is enrolled in 1+ pathways) */}
          {categories.length > 0 && (
            <div className="flex gap-1 bg-white border border-sand-200 rounded-xl p-1 overflow-x-auto">
              {categories.map((cat) => {
                const isSelected = categories.length === 1 || activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => categories.length > 1 && handleCategoryChange(cat.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 whitespace-nowrap ${
                      categories.length > 1 ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isSelected
                        ? 'bg-primary-900 text-white shadow-sm'
                        : 'text-ink-600 hover:bg-sand-100'
                    }`}
                  >
                    <cat.icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{cat.label}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                      isSelected ? 'bg-white/20' : 'bg-sand-100'
                    }`}>
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Course Grid */}
        {isCoursesLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-sand-200 p-5 animate-pulse space-y-4">
                <div className="flex justify-between gap-3">
                  <div className="space-y-2 flex-1">
                    <div className="h-5 bg-sand-200 rounded w-3/4" />
                    <div className="h-3.5 bg-sand-100 rounded w-1/2" />
                  </div>
                  <div className="w-12 h-12 rounded-full bg-sand-200 shrink-0" />
                </div>
                <div className="h-2 bg-sand-100 rounded-full w-full" />
                <div className="flex justify-between">
                  <div className="h-5 bg-sand-100 rounded-full w-20" />
                  <div className="h-5 bg-sand-100 rounded w-16" />
                </div>
              </div>
            ))}
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course, index) => {
            const effectiveFormatKey =
              course.enrollmentDeliveryMode === 'onsite'
                ? 'on-site'
                : course.enrollmentDeliveryMode === 'online'
                ? 'live-online'
                : course.format;
            const FormatIcon = formatIcons[effectiveFormatKey] || formatIcons[course.format] || BookOpen;
            const format = courseFormats[effectiveFormatKey] || courseFormats[course.format];
            const allCourseLessons = (course.modules || []).flatMap((m) => m.lessons || []);
            const nextAccessibleLesson = allCourseLessons.find((l) => !l.completed);
            const targetUrl = nextAccessibleLesson?.id
              ? `/course/${course.id}?lessonId=${nextAccessibleLesson.id}`
              : `/course/${course.id}`;

            return (
              <motion.div
                key={course.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Link
                  to={targetUrl}
                  className="block bg-white rounded-2xl border border-sand-200 overflow-hidden
                             hover:shadow-soft hover:border-sand-300 transition-all duration-300 group"
                >
                  {/* Course Color Banner */}
                  <div className="h-1.5 bg-[#0B3324]" />

                  <div className="p-5 flex flex-col justify-between flex-1">
                    <div>
                      {/* Title, Instructor & Avatar */}
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-heading text-lg font-semibold text-ink-900 mb-1 group-hover:text-primary-800 transition-colors leading-snug">
                            {course.title}
                          </h3>
                          <p className="text-sm text-ink-500">{course.instructor}</p>
                        </div>
                        {course.instructorAvatar && (
                          <img
                            src={course.instructorAvatar}
                            alt={course.instructor}
                            className="w-12 h-12 rounded-full object-cover object-top border-2 border-sand-200 bg-sand-100 shadow-2xs shrink-0"
                            loading="lazy"
                          />
                        )}
                      </div>

                      {/* Progress */}
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-ink-500">{course.completedLessons}/{course.totalLessons} lessons</span>
                          <span className="font-semibold text-primary-700">{course.progress}%</span>
                        </div>
                        <div className="w-full h-2 bg-sand-100 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full rounded-full bg-gradient-to-r from-primary-600 to-primary-400"
                            initial={{ width: 0 }}
                            animate={{ width: `${course.progress}%` }}
                            transition={{ duration: 1, delay: index * 0.1 + 0.3 }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Row: Format Badge on Bottom Left, Continue on Bottom Right */}
                    <div className="flex items-center justify-between mt-4 pt-1">
                      <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full ${format?.color || 'bg-emerald-100 text-emerald-800'}`}>
                        <FormatIcon className="w-3 h-3" />
                        {format?.label || course.format}
                      </span>
                      <div className="flex items-center text-sm text-primary-600 font-medium group-hover:text-primary-800 transition-colors">
                        Continue
                        <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
        )}

        {/* Empty State */}
        {!isCoursesLoading && filteredCourses.length === 0 && (
          <div className="text-center py-16">
            <BookOpen className="w-12 h-12 text-ink-300 mx-auto mb-4" />
            <h3 className="font-heading text-lg font-semibold text-ink-700 mb-2">No courses found</h3>
            <p className="text-ink-500 text-sm">Try adjusting your search or filter criteria.</p>
          </div>
        )}
    </Layout>
  );
}

export default MyCourses;
