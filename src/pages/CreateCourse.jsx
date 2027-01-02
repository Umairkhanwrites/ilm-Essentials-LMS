/**
 * CreateCourse — Dedicated Admin Course Creation & Curriculum Builder Page
 *
 * Supports both CREATE mode (/admin/courses/new) and EDIT mode (/admin/courses/edit/:id)
 * Features:
 *  - Interactive Class Schedule & Timings Configurator (Days, Timings, Presets)
 *  - Ilm Foundations Bundled Program rules (no individual charge, auto-enrolled cohort)
 *  - Reliable 1-click Lesson Addition (no duplicate additions)
 *  - Detailed Content Editor per Lesson: Video URL, Reading text, Quiz Question Builder
 *  - Unsaved Changes Leave Prompt (Publish, Save Draft, Discard, Cancel)
 *  - Seamless Course Updates & Persistence
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  X,
  GripVertical,
  Plus,
  Trash2,
  Users,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Shield,
  GraduationCap,
  FileText,
  Check,
  BookOpen,
  Calendar,
  Clock,
  Layers,
  MapPin,
  Video,
  FileCheck,
  AlertCircle,
  Link as LinkIcon,
  HelpCircle,
  Edit2,
  Save,
  ExternalLink,
  Search,
  UserPlus,
  CheckSquare,
  Square,
  UserCheck,
  Download,
  Upload,
  FileSpreadsheet,
  FileImage,
  File,
  Lock,
  Key,
  Eye,
  EyeOff,
  Compass,
  Loader2,
} from 'lucide-react';

import Layout from '../components/layout/Layout';
import BunnyVideoUploader from '../components/admin/BunnyVideoUploader';
import { useAuth } from '../context/AuthContext';
import {
  saveCourse,
  getCourseDetailById,
  getAllCourses,
  getAllPathways,
  savePathway,
} from '../services/courseStorage';
import {
  saveCourseSupabase,
  savePathwaySupabase,
  uploadLessonHandoutSupabase,
  useSupabaseCourses,
  useSupabasePathways,
  useSupabaseInstructors,
} from '../hooks/useSupabaseData';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { DEFAULT_BUNNY_VIDEO_URL } from '../data/mockData';
import logoWhite from '../assets/logo-white.png';

const PRESET_INSTRUCTORS = [
  {
    name: 'Ustadh Khalil Ahmad',
    title: "Instructor of Qur'anic Sciences & Classical Tafsir",
    bio: 'Graduate of Al-Azhar University with specialization in classical Tafsir methodology. Teaching for over 10 years.',
  },
  {
    name: 'Sheikh Abdullah Nasir',
    title: 'Senior Faculty in Islamic Jurisprudence (Fiqh)',
    bio: 'Specialist in classical Hanbali and comparative jurisprudence with classical Ijazah in legal maxims.',
  },
  {
    name: 'Ustadha Fatima Zahra',
    title: "Head of Classical Qur'anic Arabic & Morphology",
    bio: 'Master of Arts in Arabic Linguistics. Dedicated to equipping seekers with direct access to sacred scripture.',
  },
  {
    name: 'Sheikh Yasir Faheem',
    title: 'Instructor in Spiritual Purification (Tazkiyah)',
    bio: 'Traditional scholar focused on inner ethical development, classical Ghazalian spiritual psychology, and Hadith.',
  },
  {
    name: 'Muhammad Ali',
    title: 'Senior Researcher in Prophetic Biography (Sirah)',
    bio: 'Doctorate in Islamic History with extensive published monographs on the Madinan political landscape.',
  },
  {
    name: 'Raja Zia ul Haq',
    title: 'Instructor in Contemporary Ideologies & Youth Dawah',
    bio: 'Global speaker and youth mentor addressing modern philosophical currents and atheistic challenges.',
  },
];

const THEME_COLORS = [
  { name: 'Emerald', value: '#0B4A3F', bg: 'bg-[#0B4A3F]' },
  { name: 'Navy', value: '#102A43', bg: 'bg-[#102A43]' },
  { name: 'Warm Gold', value: '#8C6D3F', bg: 'bg-[#8C6D3F]' },
  { name: 'Burgundy', value: '#4A1525', bg: 'bg-[#4A1525]' },
  { name: 'Forest', value: '#134E4A', bg: 'bg-[#134E4A]' },
];

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const SCHEDULE_PRESETS = [
  {
    label: 'Weekday Evenings (Tue & Thu, 6:00 PM – 8:30 PM PKT)',
    days: ['Tue', 'Thu'],
    startTime: '06:00 PM',
    endTime: '08:30 PM',
  },
  {
    label: 'Weekend Mornings (Sat & Sun, 10:00 AM – 1:00 PM PKT)',
    days: ['Sat', 'Sun'],
    startTime: '10:00 AM',
    endTime: '01:00 PM',
  },
  {
    label: 'Friday & Saturday Intensives (6:30 PM – 9:00 PM PKT)',
    days: ['Fri', 'Sat'],
    startTime: '06:30 PM',
    endTime: '09:00 PM',
  },
  {
    label: 'Self-Paced / On-Demand Access',
    days: [],
    startTime: 'Flexible',
    endTime: 'On-Demand',
  },
];

// 3 Delivery Categories for Classes (Online, Onsite, Online & Onsite)
const CLASS_CATEGORIES = [
  {
    id: 'online',
    label: 'Online',
    tagline: 'Live Interactive Virtual Class',
    desc: 'Interactive live sessions via Google Meet or Zoom. Accessible globally.',
    icon: Video,
    color: 'emerald',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    activeClass: 'border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-500/20 shadow-xs',
  },
  {
    id: 'onsite',
    label: 'Onsite',
    tagline: 'Physical Campus Attendance',
    desc: 'In-person classroom lectures held at Ilm Essentials DHA Phase 6 Campus, Lahore.',
    icon: MapPin,
    color: 'amber',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    activeClass: 'border-amber-600 bg-amber-50/40 ring-2 ring-amber-500/20 shadow-xs',
  },
  {
    id: 'hybrid',
    label: 'Online & Onsite (both)',
    tagline: 'Dual Hybrid Delivery',
    desc: 'Students may attend in-person on campus or join live remotely via meeting link.',
    icon: Layers,
    color: 'gold',
    badgeClass: 'bg-gold-50 text-gold-900 border-gold-300',
    activeClass: 'border-gold-600 bg-gold-50/50 ring-2 ring-gold-500/20 shadow-xs',
  },
];

const MEETING_PLATFORMS = [
  'Google Meet',
  'Zoom',
  'Microsoft Teams',
  'Custom Streaming Link',
];

const normalizeExternalUrl = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

// Helper to compute course duration from start and end dates
const calculateCourseDuration = (startStr, endStr) => {
  if (!startStr || !endStr) return '';
  try {
    const start = new Date(startStr);
    const end = new Date(endStr);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.round(diffTime / (1000 * 3600 * 24));
    if (diffDays <= 0) return 'Same Day Intensive';
    const weeks = Math.round(diffDays / 7);
    if (weeks <= 0) return `${diffDays} Days`;
    if (weeks === 1) return '1 Week';
    if (weeks < 4) return `${weeks} Weeks (${diffDays} Days)`;
    const months = Math.round(diffDays / 30);
    if (months >= 1 && diffDays % 30 < 5) {
      return `${months} ${months === 1 ? 'Month' : 'Months'} (${weeks} Weeks)`;
    }
    return `${weeks} Weeks`;
  } catch {
    return '';
  }
};

export default function CreateCourse() {
  const navigate = useNavigate();
  const { id } = useParams(); // If present, we are in EDIT mode
  const [searchParams] = useSearchParams();
  const queryCategory = searchParams.get('category');
  const querySemester = searchParams.get('semester');
  const queryYear = searchParams.get('year') || searchParams.get('academic_year');
  const { user } = useAuth();

  const isEditMode = Boolean(id);

  const [currentStep, setCurrentStep] = useState(1);
  const [expandedModules, setExpandedModules] = useState({ 0: true });
  const [activeLessonEditor, setActiveLessonEditor] = useState(null); // { modIdx, lesIdx }
  const [draggedLesson, setDraggedLesson] = useState(null); // { modIdx, lesIdx }
  const [dragOverLesson, setDragOverLesson] = useState(null); // { modIdx, lesIdx }
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // Live Supabase hooks for Courses, Pathways, and Faculty Instructors
  const { courses: sbCourses, hasLoaded: sbCoursesLoaded } = useSupabaseCourses();
  const { pathways: sbPathways, hasLoaded: sbPathwaysLoaded, refetch: refetchSbPathways } = useSupabasePathways();
  const { instructors: sbInstructors, hasLoaded: sbInstructorsLoaded } = useSupabaseInstructors();

  const facultyChoices = useMemo(() => {
    if (sbInstructorsLoaded && Array.isArray(sbInstructors) && sbInstructors.length > 0) {
      return sbInstructors;
    }
    return PRESET_INSTRUCTORS;
  }, [sbInstructors, sbInstructorsLoaded]);

  const [hasInitializedEditCourse, setHasInitializedEditCourse] = useState(false);

  // Downloadable Handouts & Reading Materials State
  const [isAddResourceOpen, setIsAddResourceOpen] = useState(false);
  const [editingResourceId, setEditingResourceId] = useState(null);
  const [uploadingResourceFile, setUploadingResourceFile] = useState(false);
  const [saveErrorBanner, setSaveErrorBanner] = useState('');
  const [newResourceData, setNewResourceData] = useState({
    title: '',
    sectionName: 'General Resources',
    type: 'pdf',
    size: '',
    downloadUrl: '',
    storagePath: '',
    fileSizeBytes: 0,
    description: '',
  });

  // Dynamic Academic Pathways State (Synced from PostgreSQL)
  const [pathways, setPathways] = useState(() => getAllPathways());
  useEffect(() => {
    if (sbPathwaysLoaded && Array.isArray(sbPathways)) {
      setPathways(sbPathways);
    }
  }, [sbPathways, sbPathwaysLoaded]);
  const [isPathwayModalOpen, setIsPathwayModalOpen] = useState(false);
  const [pathwayForm, setPathwayForm] = useState({
    name: '',
    subtitle: '',
    description: '',
    programStructure: 'multi_semester', // 'multi_semester' | 'course_group' | 'single_course'
    type: 'cohort',
    duration: '8 Months (2 Semesters)',
    semesters: 2,
    tuitionModel: 'bundled',
    defaultTuitionFee: 30000,
    color: 'emerald',
    icon: 'GraduationCap',
  });
  const [pathwayFormError, setPathwayFormError] = useState('');

  const handleCreatePathway = async (e) => {
    e.preventDefault();
    if (!pathwayForm.name.trim()) {
      setPathwayFormError('Pathway name is required.');
      return;
    }
    const isMultiSem = pathwayForm.programStructure === 'multi_semester' || pathwayForm.type === 'cohort';
    const feeVal = Number(pathwayForm.defaultTuitionFee) || Number(pathwayForm.semesterFee) || 30000;
    const slug = pathwayForm.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const payload = {
      ...pathwayForm,
      id: slug,
      slug,
      academic_year: Number(formData.academic_year) || 2026,
      defaultTuitionFee: isMultiSem ? feeVal : (pathwayForm.defaultTuitionFee || 0),
      semesterFee: isMultiSem ? feeVal : null,
      tuitionModel: isMultiSem ? 'bundled' : 'per_course',
    };
    const sbRes = await savePathwaySupabase(payload);
    if (!sbRes.success) {
      setPathwayFormError(sbRes.error || 'Failed to save pathway to database.');
      return;
    }
    if (refetchSbPathways) await refetchSbPathways();
    const created = savePathway(payload);
    const refreshed = getAllPathways();
    setPathways(refreshed);
    setFormData((prev) => ({
      ...prev,
      category: created.slug || created.id,
      fee: isMultiSem ? `PKR ${feeVal.toLocaleString()}` : prev.fee,
      semester: isMultiSem ? 'Semester 1' : '',
    }));
    setIsPathwayModalOpen(false);
    setPathwayForm({
      name: '',
      subtitle: '',
      description: '',
      programStructure: 'multi_semester',
      type: 'cohort',
      duration: '8 Months (2 Semesters)',
      semesters: 2,
      tuitionModel: 'bundled',
      defaultTuitionFee: 30000,
      semesterFee: 30000,
      color: 'emerald',
      icon: 'GraduationCap',
    });
    setPathwayFormError('');
  };

  // Default dates: Today and 8 weeks out
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const defaultEndStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 56); // 8 weeks
    return d.toISOString().split('T')[0];
  }, []);

  // Stable course ID for new drafts + publish lock to prevent duplicate course creation
  const draftCourseIdRef = useRef(id || `crs_${Date.now()}`);
  const publishingRef = useRef(false);
  const [isPublishing, setIsPublishing] = useState(false);

  // Form State (Clean slate for new courses — no dummy modules, objectives, handouts, or pre-filled rates)
  const [formData, setFormData] = useState({
    title: '',
    subtitle: '',
    category: queryCategory || 'foundations',
    semester: querySemester ? `Semester ${String(querySemester).replace(/\D/g, '')}` : 'Semester 1',
    academic_year: queryYear ? Number(queryYear) : 2026,
    format: 'live-online',
    classCategory: 'online', // 'online' | 'onsite' | 'hybrid'
    level: 'Beginner',
    description: '',
    color: '#0B4A3F',
    instructorType: 'preset',
    selectedPresetInstructor: PRESET_INSTRUCTORS[0].name,
    customInstructorName: '',
    customInstructorTitle: '',
    customInstructorBio: '',
    startDate: todayStr,
    endDate: defaultEndStr,
    duration: '',
    selectedDays: [],
    startTime: '',
    endTime: '',
    scheduleNotes: '',
    meetingLink: '',
    meetingPlatform: 'Google Meet',
    meetingPasscode: '',
    meetingInstructions: '',
    campusLocation: '',
    campusRoom: '',
    venue: '',
    fee: '',
    capacity: 150,
    status: 'Active',
    trackAttendance: true,
    allowManualCompletion: false,
    enableLiveMeet: true,
    meetVisibility: 'online_only',
    learningObjectives: [],
    resources: [],
    modules: [],
  });

  const [formErrors, setFormErrors] = useState({});

  // Load existing course from PostgreSQL (including real schedule_slots & courseResources) if in EDIT mode
  useEffect(() => {
    if (!isEditMode || !id || hasInitializedEditCourse) return;
    if (!sbCoursesLoaded || !sbInstructorsLoaded) return;

    let cancelled = false;

    const hydrateEditCourse = async () => {
      // Always fetch fresh directly from PostgreSQL (never trust stale localStorage cache!)
      let sbMatch = Array.isArray(sbCourses) ? sbCourses.find((c) => c.id === id) : null;
      const localExisting = !sbMatch ? getCourseDetailById(id) : null;

      // Fetch real schedule slots for this course from PostgreSQL so days, times, Meet link & room are exact
      let dbSlots = [];
      if (isSupabaseConfigured) {
        try {
          const { data: slotRows } = await supabase
            .from('schedule_slots')
            .select('*')
            .eq('course_id', id);
          if (Array.isArray(slotRows)) dbSlots = slotRows;
        } catch (_) {}
      }

      if (cancelled) return;

      const DAY_SHORT_MAP = {
        monday: 'Mon', mon: 'Mon',
        tuesday: 'Tue', tue: 'Tue',
        wednesday: 'Wed', wed: 'Wed',
        thursday: 'Thu', thu: 'Thu',
        friday: 'Fri', fri: 'Fri',
        saturday: 'Sat', sat: 'Sat',
        sunday: 'Sun', sun: 'Sun',
      };

      const to12Hour = (t) => {
        if (!t) return '';
        const str = String(t).trim();
        if (/am|pm/i.test(str)) return str;
        const m = str.match(/^(\d{1,2}):(\d{2})/);
        if (!m) return str;
        let h = parseInt(m[1], 10);
        const min = m[2];
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        return `${String(h).padStart(2, '0')}:${min} ${ampm}`;
      };

      const dbDays = Array.from(
        new Set(
          dbSlots
            .map((s) => DAY_SHORT_MAP[String(s.day_of_week || '').trim().toLowerCase()])
            .filter(Boolean)
        )
      );
      const firstSlot = dbSlots[0] || null;
      const dbStartTime = firstSlot?.start_time ? to12Hour(firstSlot.start_time) : '';
      const dbEndTime = firstSlot?.end_time ? to12Hour(firstSlot.end_time) : '';
      const dbMeetLink = dbSlots.find((s) => s.meet_link)?.meet_link || '';
      const dbCampusRoom = dbSlots.find((s) => s.campus_room)?.campus_room || '';

      const existing = sbMatch
        ? {
            ...sbMatch,
            instructor: sbMatch.instructorObj || {
              id: sbMatch.instructor_id,
              name: sbMatch.instructor,
              title: 'Instructor of Islamic Sciences',
              bio: '',
            },
            modules: Array.isArray(sbMatch.modules) ? sbMatch.modules : [],
          }
        : localExisting;

      if (!existing) {
        setHasInitializedEditCourse(true);
        return;
      }

      const isFoundations = existing.category === 'foundations';
      const existingClassCat =
        existing.classCategory ||
        (existing.format === 'on-site' || existing.format === 'onsite'
          ? 'onsite'
          : existing.format === 'hybrid'
          ? 'hybrid'
          : 'online');

      const instName =
        existing.instructor?.name ||
        (typeof existing.instructor === 'string' ? existing.instructor : '');
      const matchesFacultyList = facultyChoices.some((i) => i.name === instName);

      // Hydrate real course-wide resources from PostgreSQL (lesson_resources where lesson_id IS NULL)
      const dbResources = Array.isArray(sbMatch?.courseResources)
        ? sbMatch.courseResources.map((r) => ({
            id: r.id,
            title: r.title,
            sectionName: r.sectionName || r.section_name || 'General Resources',
            type: r.fileType || 'pdf',
            size: r.fileSizeBytes
              ? r.fileSizeBytes >= 1024 * 1024
                ? `${(r.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
                : `${Math.max(1, Math.round(r.fileSizeBytes / 1024))} KB`
              : '',
            storagePath: r.storagePath,
            fileSizeBytes: Number(r.fileSizeBytes) || 0,
            downloadUrl: r.storagePath || '',
            description: '',
          }))
        : [];

      const resolvedDays = dbDays;
      const resolvedStartTime = dbStartTime;
      const resolvedEndTime = dbEndTime;
      const resolvedScheduleNotes =
        existing.schedule ||
        (resolvedDays.length > 0 && resolvedStartTime && resolvedEndTime
          ? `${resolvedDays.join(' & ')}, ${resolvedStartTime} – ${resolvedEndTime} PKT`
          : '');

      const resolvedFee = isFoundations
        ? 'Ilm Foundations'
        : Number(existing.tuition_fee) > 0
        ? `PKR ${Number(existing.tuition_fee).toLocaleString()}`
        : '';

      setFormData({
        title: existing.title || '',
        subtitle: existing.subtitle || '',
        category: existing.category || 'foundations',
        semester: existing.semester
          ? typeof existing.semester === 'number'
            ? `Semester ${existing.semester}`
            : existing.semester
          : 'Semester 1',
        academic_year: Number(existing.academic_year || existing.academicYear || existing.year || 2026),
        format:
          existing.format ||
          (existingClassCat === 'onsite'
            ? 'on-site'
            : existingClassCat === 'hybrid'
            ? 'hybrid'
            : 'live-online'),
        classCategory: existingClassCat,
        level: existing.level || 'Beginner',
        description: existing.description || '',
        color: existing.color || '#0B4A3F',
        instructorType: matchesFacultyList ? 'preset' : 'custom',
        selectedPresetInstructor: matchesFacultyList
          ? instName
          : (facultyChoices[0]?.name || ''),
        customInstructorName: instName,
        customInstructorTitle: existing.instructor?.title || '',
        customInstructorBio: existing.instructor?.bio || '',
        startDate: existing.startDate || '',
        endDate: existing.endDate || '',
        duration: existing.duration || '',
        selectedDays: resolvedDays,
        startTime: resolvedStartTime,
        endTime: resolvedEndTime,
        scheduleNotes: resolvedScheduleNotes,
        meetingLink: existing.meetingLink || dbMeetLink || '',
        meetingPlatform: existing.meetingPlatform || 'Google Meet',
        meetingPasscode: existing.meetingPasscode || '',
        meetingInstructions: existing.meetingInstructions || '',
        campusLocation: existing.campusLocation || '',
        campusRoom: existing.campusRoom || dbCampusRoom || '',
        venue: existing.venue || '',
        fee: resolvedFee,
        capacity: existing.capacity || (isFoundations ? 150 : 100),
        status: existing.status || 'Active',
        trackAttendance: existing.trackAttendance !== false && existing.track_attendance !== false,
        allowManualCompletion: Boolean(existing.allowManualCompletion ?? existing.allow_manual_completion),
        enableLiveMeet: existing.enableLiveMeet !== false && existing.enable_live_meet !== false,
        meetVisibility:
          existing.meetVisibility === 'all_students' || existing.meet_visibility === 'all_students'
            ? 'all_students'
            : 'online_only',
        learningObjectives:
          Array.isArray(existing.learningObjectives) && existing.learningObjectives.length > 0
            ? existing.learningObjectives
            : Array.isArray(existing.learning_objectives)
            ? existing.learning_objectives
            : [],
        resources: dbResources,
        modules: existing.modules || [],
      });

      setHasInitializedEditCourse(true);
    };

    hydrateEditCourse();
    return () => {
      cancelled = true;
    };
  }, [
    isEditMode,
    id,
    sbCourses,
    sbCoursesLoaded,
    sbInstructorsLoaded,
    facultyChoices,
    hasInitializedEditCourse,
    todayStr,
    defaultEndStr,
  ]);

  // Adjust tuition & capacity automatically based on Pathway (only for bundled multi-semester pathways; never overwrite saved fees in Edit mode)
  useEffect(() => {
    if (isEditMode) return;
    const selectedPathway = pathways.find((p) => (p.slug || p.id) === formData.category);
    if (!selectedPathway) return;

    const isMultiSem = selectedPathway.programStructure === 'multi_semester' || selectedPathway.type === 'cohort' || Number(selectedPathway.semesters) > 1;

    setFormData((prev) => {
      if (isMultiSem) {
        const selectedBatch = selectedPathway?.batches?.find((b) => b.id === prev.batchId || b.name === prev.batch) || null;
        const semesterFeeVal = selectedBatch?.tuition_fee ?? selectedBatch?.tuitionFee ?? selectedPathway.semesterFee ?? selectedPathway.defaultTuitionFee ?? 30000;
        return {
          ...prev,
          fee: `PKR ${Number(semesterFeeVal).toLocaleString()}`,
          capacity: prev.capacity || 150,
        };
      }
      return prev;
    });
  }, [formData.category, pathways, isEditMode]);

  // Warn on browser tab close when dirty
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Helper to mark form as modified
  const updateFormField = useCallback((field, value) => {
    setIsDirty(true);
    setFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  // Compute Instructor details
  const activeInstructor = useMemo(() => {
    if (formData.instructorType === 'preset') {
      return (
        facultyChoices.find((i) => i.name === formData.selectedPresetInstructor) ||
        facultyChoices[0] ||
        PRESET_INSTRUCTORS[0]
      );
    }
    return {
      name: formData.customInstructorName || 'Faculty Scholar',
      title: formData.customInstructorTitle || 'Instructor of Islamic Sciences',
      bio: formData.customInstructorBio || 'Specialized scholar at Ilm Essentials.',
    };
  }, [facultyChoices, formData.instructorType, formData.selectedPresetInstructor, formData.customInstructorName, formData.customInstructorTitle, formData.customInstructorBio]);

  // Schedule Days Toggle
  const toggleScheduleDay = (day) => {
    setIsDirty(true);
    setFormData((prev) => {
      const exists = prev.selectedDays.includes(day);
      const updatedDays = exists
        ? prev.selectedDays.filter((d) => d !== day)
        : [...prev.selectedDays, day];

      const daysLabel = updatedDays.length > 0 ? updatedDays.join(' & ') : 'Flexible';
      const autoSchedule = `${daysLabel}, ${prev.startTime} – ${prev.endTime} PKT`;

      return {
        ...prev,
        selectedDays: updatedDays,
        scheduleNotes: autoSchedule,
      };
    });
  };

  const applySchedulePreset = (preset) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      selectedDays: preset.days,
      startTime: preset.startTime,
      endTime: preset.endTime,
      scheduleNotes: preset.label,
    }));
  };

  // Step Validation
  const validateStep = (step) => {
    const errors = {};
    if (step === 1) {
      if (!formData.title.trim()) errors.title = 'Course title is required';
      if (!formData.description.trim()) errors.description = 'Description is required';
    } else if (step === 2) {
      if (formData.instructorType === 'custom' && !formData.customInstructorName.trim()) {
        errors.customInstructorName = 'Instructor name is required';
      }
    } else if (step === 3) {
      const selectedPathway = pathways.find((p) => (p.slug || p.id) === formData.category);
      const isMultiSem = selectedPathway?.programStructure === 'multi_semester' || selectedPathway?.type === 'cohort' || Number(selectedPathway?.semesters) > 1;

      if (!isMultiSem && !formData.fee) {
        errors.fee = 'Tuition fee is required';
      }
      if (!formData.capacity || Number(formData.capacity) <= 0) {
        errors.capacity = 'Capacity must be greater than 0';
      }
    } else if (step === 4) {
      if (!formData.modules || formData.modules.length === 0) {
        errors.modules = 'At least one module is required';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 6));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Module Management
  const handleAddModule = () => {
    setIsDirty(true);
    const newMod = {
      id: `mod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: `Module ${formData.modules.length + 1}: New Curriculum Module`,
      lessons: [
        {
          id: `les_${Date.now()}_1`,
          title: 'Lesson 1: Introduction to Topic',
          type: 'video',
          duration: '40 min',
          videoUrl: DEFAULT_BUNNY_VIDEO_URL,
          content: '',
          quizQuestions: [],
        },
      ],
    };
    setFormData((prev) => ({
      ...prev,
      modules: [...prev.modules, newMod],
    }));
    setExpandedModules((prev) => ({ ...prev, [formData.modules.length]: true }));
  };

  const handleDeleteModule = (index) => {
    if (formData.modules.length <= 1) {
      alert('A course must have at least one module.');
      return;
    }
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      modules: prev.modules.filter((_, i) => i !== index),
    }));
  };

  const handleModuleTitleChange = (index, value) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      modules: prev.modules.map((m, i) => (i === index ? { ...m, title: value } : m)),
    }));
  };

  // Lesson Management — Guaranteed exactly 1 lesson or assignment added (pure immutable update)
  const handleAddLesson = (moduleIndex, initialType = 'video') => {
    setIsDirty(true);
    const isAssignment = initialType === 'assignment';
    const newLesson = {
      id: `les_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: isAssignment ? 'Module Assignment' : 'New Lesson',
      type: initialType,
      duration: isAssignment ? 'Assignment' : '',
      videoUrl: '',
      lectureNotes: '',
      content: '',
      passingScore: '70%',
      quizQuestions: [],
      assignmentInstructions: '',
      assignmentDueDate: '',
      assignmentMaxPoints: 100,
    };

    const nextIdx = (formData.modules[moduleIndex]?.lessons || []).length;
    setFormData((prev) => ({
      ...prev,
      modules: prev.modules.map((mod, idx) => {
        if (idx === moduleIndex) {
          return {
            ...mod,
            lessons: [...mod.lessons, newLesson],
          };
        }
        return mod;
      }),
    }));
    if (isAssignment) {
      setActiveLessonEditor({ modIdx: moduleIndex, lesIdx: nextIdx });
    }
  };

  const handleDeleteLesson = (moduleIndex, lessonIndex) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      modules: prev.modules.map((mod, idx) => {
        if (idx === moduleIndex) {
          return {
            ...mod,
            lessons: mod.lessons.filter((_, lIdx) => lIdx !== lessonIndex),
          };
        }
        return mod;
      }),
    }));
  };

  // Reorder lessons within a module via Move Up / Move Down buttons
  const handleMoveLesson = (moduleIndex, lessonIndex, direction) => {
    setIsDirty(true);
    const targetIndex = direction === 'up' ? lessonIndex - 1 : lessonIndex + 1;

    setFormData((prev) => {
      const targetModule = prev.modules[moduleIndex];
      if (!targetModule) return prev;
      if (targetIndex < 0 || targetIndex >= targetModule.lessons.length) return prev;

      const newLessons = [...targetModule.lessons];
      const temp = newLessons[lessonIndex];
      newLessons[lessonIndex] = newLessons[targetIndex];
      newLessons[targetIndex] = temp;

      return {
        ...prev,
        modules: prev.modules.map((mod, mIdx) =>
          mIdx === moduleIndex ? { ...mod, lessons: newLessons } : mod
        ),
      };
    });

    // Keep activeLessonEditor pointed at the moved lesson
    setActiveLessonEditor((prev) => {
      if (!prev || prev.modIdx !== moduleIndex) return prev;
      if (prev.lesIdx === lessonIndex) return { ...prev, lesIdx: targetIndex };
      if (prev.lesIdx === targetIndex) return { ...prev, lesIdx: lessonIndex };
      return prev;
    });
  };

  // Drag and drop lesson reordering handlers
  const handleDragStartLesson = (e, modIdx, lesIdx) => {
    setDraggedLesson({ modIdx, lesIdx });
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify({ modIdx, lesIdx }));
    } catch (err) {}
  };

  const handleDragOverLesson = (e, modIdx, lesIdx) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!draggedLesson) return;
    if (dragOverLesson?.modIdx !== modIdx || dragOverLesson?.lesIdx !== lesIdx) {
      setDragOverLesson({ modIdx, lesIdx });
    }
  };

  const handleDropLesson = (e, targetModIdx, targetLesIdx) => {
    e.preventDefault();
    if (!draggedLesson) return;
    const sourceModIdx = draggedLesson.modIdx;
    const sourceLesIdx = draggedLesson.lesIdx;

    if (sourceModIdx === targetModIdx && sourceLesIdx === targetLesIdx) {
      setDraggedLesson(null);
      setDragOverLesson(null);
      return;
    }

    setIsDirty(true);
    setFormData((prev) => {
      const sourceModule = prev.modules[sourceModIdx];
      const targetModule = prev.modules[targetModIdx];
      if (!sourceModule || !targetModule) return prev;

      const movingLesson = sourceModule.lessons[sourceLesIdx];
      if (!movingLesson) return prev;

      if (sourceModIdx === targetModIdx) {
        // Reordering within the same module
        const updatedLessons = [...sourceModule.lessons];
        updatedLessons.splice(sourceLesIdx, 1);
        updatedLessons.splice(targetLesIdx, 0, movingLesson);

        return {
          ...prev,
          modules: prev.modules.map((m, idx) =>
            idx === sourceModIdx ? { ...m, lessons: updatedLessons } : m
          ),
        };
      } else {
        // Moving lesson across modules
        const updatedSourceLessons = sourceModule.lessons.filter((_, idx) => idx !== sourceLesIdx);
        const updatedTargetLessons = [...targetModule.lessons];
        updatedTargetLessons.splice(targetLesIdx, 0, movingLesson);

        return {
          ...prev,
          modules: prev.modules.map((m, idx) => {
            if (idx === sourceModIdx) return { ...m, lessons: updatedSourceLessons };
            if (idx === targetModIdx) return { ...m, lessons: updatedTargetLessons };
            return m;
          }),
        };
      }
    });

    setDraggedLesson(null);
    setDragOverLesson(null);
    setActiveLessonEditor(null);
  };

  // Reorder modules via Move Up / Move Down
  const handleMoveModule = (moduleIndex, direction) => {
    setIsDirty(true);
    const targetIndex = direction === 'up' ? moduleIndex - 1 : moduleIndex + 1;
    if (targetIndex < 0 || targetIndex >= formData.modules.length) return;

    setFormData((prev) => {
      const newModules = [...prev.modules];
      const temp = newModules[moduleIndex];
      newModules[moduleIndex] = newModules[targetIndex];
      newModules[targetIndex] = temp;
      return { ...prev, modules: newModules };
    });

    setExpandedModules((prev) => {
      const nextExpanded = { ...prev };
      const curVal = nextExpanded[moduleIndex];
      nextExpanded[moduleIndex] = nextExpanded[targetIndex];
      nextExpanded[targetIndex] = curVal;
      return nextExpanded;
    });

    setActiveLessonEditor(null);
  };

  const autoDetectVideoDuration = useCallback((url, moduleIndex, lessonIndex) => {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl) return;

    const applyDetectedMinutes = (seconds) => {
      if (!seconds || isNaN(seconds) || seconds <= 0) return;
      const mins = Math.max(1, Math.round(seconds / 60));
      setFormData((prev) => ({
        ...prev,
        modules: prev.modules.map((mod, mIdx) =>
          mIdx === moduleIndex
            ? {
                ...mod,
                lessons: mod.lessons.map((les, lIdx) =>
                  lIdx === lessonIndex ? { ...les, duration: `${mins} min` } : les
                ),
              }
            : mod
        ),
      }));
    };

    // 1. Direct video file (.mp4 / .webm / .mov / .ogg / .m4v) via browser metadata
    if (/\.(mp4|webm|mov|ogg|m4v)(\?.*)?$/i.test(cleanUrl)) {
      try {
        const vid = document.createElement('video');
        vid.preload = 'metadata';
        vid.crossOrigin = 'anonymous';
        vid.onloadedmetadata = () => {
          applyDetectedMinutes(vid.duration);
          vid.src = '';
        };
        vid.onerror = () => {
          vid.src = '';
        };
        vid.src = cleanUrl;
      } catch (_) {}
      return;
    }

    // 2. Vimeo public oEmbed (returns duration in seconds)
    if (/vimeo\.com/i.test(cleanUrl)) {
      fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(cleanUrl)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.duration) applyDetectedMinutes(data.duration);
        })
        .catch(() => {});
    }
  }, []);

  const handleLessonFieldChange = (moduleIndex, lessonIndex, field, value) => {
    setIsDirty(true);
    let finalValue = value;
    if (field === 'videoUrl' && typeof value === 'string' && value.includes('<iframe')) {
      const match = value.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
      if (match) {
        finalValue = match[1];
      }
    }

    setFormData((prev) => ({
      ...prev,
      modules: prev.modules.map((mod, mIdx) => {
        if (mIdx === moduleIndex) {
          return {
            ...mod,
            lessons: mod.lessons.map((les, lIdx) => {
              if (lIdx === lessonIndex) {
                const updated = { ...les, [field]: finalValue };
                // Clear stale quiz questions if lesson type is switched away from assessment/quiz
                if (field === 'type' && finalValue !== 'assessment') {
                  updated.quizQuestions = [];
                }
                return updated;
              }
              return les;
            }),
          };
        }
        return mod;
      }),
    }));

    if (field === 'videoUrl' && finalValue) {
      autoDetectVideoDuration(finalValue, moduleIndex, lessonIndex);
    }
  };

  // Quiz Question Helpers
  const handleAddQuizQuestion = (moduleIndex, lessonIndex) => {
    setIsDirty(true);
    const newQ = {
      id: `q_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      question: 'New question prompt...',
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctIndex: 0,
    };
    setFormData((prev) => ({
      ...prev,
      modules: prev.modules.map((mod, mIdx) => {
        if (mIdx === moduleIndex) {
          return {
            ...mod,
            lessons: mod.lessons.map((les, lIdx) => {
              if (lIdx === lessonIndex) {
                return {
                  ...les,
                  quizQuestions: [...(les.quizQuestions || []), newQ],
                };
              }
              return les;
            }),
          };
        }
        return mod;
      }),
    }));
  };

  const handleUpdateQuizQuestion = (moduleIndex, lessonIndex, qIndex, field, value) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      modules: prev.modules.map((mod, mIdx) => {
        if (mIdx === moduleIndex) {
          return {
            ...mod,
            lessons: mod.lessons.map((les, lIdx) => {
              if (lIdx === lessonIndex) {
                const updatedQ = [...(les.quizQuestions || [])];
                updatedQ[qIndex] = { ...updatedQ[qIndex], [field]: value };
                return { ...les, quizQuestions: updatedQ };
              }
              return les;
            }),
          };
        }
        return mod;
      }),
    }));
  };

  const handleDeleteQuizQuestion = (moduleIndex, lessonIndex, qIndex) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      modules: prev.modules.map((mod, mIdx) => {
        if (mIdx === moduleIndex) {
          return {
            ...mod,
            lessons: mod.lessons.map((les, lIdx) => {
              if (lIdx === lessonIndex) {
                return {
                  ...les,
                  quizQuestions: (les.quizQuestions || []).filter((_, qi) => qi !== qIndex),
                };
              }
              return les;
            }),
          };
        }
        return mod;
      }),
    }));
  };

  // Objectives Management
  const handleAddObjective = () => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      learningObjectives: [...prev.learningObjectives, ''],
    }));
  };

  const handleObjectiveChange = (index, value) => {
    setIsDirty(true);
    setFormData((prev) => {
      const updated = [...prev.learningObjectives];
      updated[index] = value;
      return { ...prev, learningObjectives: updated };
    });
  };

  const handleDeleteObjective = (index) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      learningObjectives: prev.learningObjectives.filter((_, i) => i !== index),
    }));
  };

  // Downloadable Handouts & Reading Materials Management
  const handleOpenAddResource = () => {
    setEditingResourceId(null);
    setNewResourceData({
      title: '',
      sectionName: 'General Resources',
      type: 'pdf',
      size: '1.5 MB',
      downloadUrl: '',
      storagePath: '',
      fileSizeBytes: 0,
      description: '',
    });
    setIsAddResourceOpen(true);
  };

  const handleOpenEditResource = (res) => {
    setEditingResourceId(res.id);
    setNewResourceData({
      title: res.title || '',
      sectionName: res.sectionName || res.section_name || 'General Resources',
      type: res.type || 'pdf',
      size: res.size || '1.0 MB',
      downloadUrl: res.downloadUrl || '',
      storagePath: res.storagePath || '',
      fileSizeBytes: Number(res.fileSizeBytes) || 0,
      description: res.description || '',
    });
    setIsAddResourceOpen(true);
  };

  const handleSaveResource = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newResourceData.title.trim()) return;

    const cleanSection = String(newResourceData.sectionName || 'General Resources').trim() || 'General Resources';

    setIsDirty(true);
    if (editingResourceId) {
      setFormData((prev) => ({
        ...prev,
        resources: (prev.resources || []).map((res) =>
          res.id === editingResourceId
            ? {
                ...res,
                title: newResourceData.title.trim(),
                sectionName: cleanSection,
                type: newResourceData.type,
                size: newResourceData.size || '',
                storagePath: newResourceData.storagePath || res.storagePath || '',
                fileSizeBytes: Number(newResourceData.fileSizeBytes) || res.fileSizeBytes || 0,
                downloadUrl: newResourceData.storagePath || newResourceData.downloadUrl || '#',
                description: newResourceData.description || '',
              }
            : res
        ),
      }));
    } else {
      const newEntry = {
        id: `res_${Date.now()}`,
        title: newResourceData.title.trim(),
        sectionName: cleanSection,
        type: newResourceData.type || 'pdf',
        size: newResourceData.size || '',
        storagePath: newResourceData.storagePath || '',
        fileSizeBytes: Number(newResourceData.fileSizeBytes) || 0,
        downloadUrl: newResourceData.storagePath || newResourceData.downloadUrl || '#',
        description: newResourceData.description || '',
      };
      setFormData((prev) => ({
        ...prev,
        resources: [...(prev.resources || []), newEntry],
      }));
    }

    setIsAddResourceOpen(false);
    setEditingResourceId(null);
  };

  const handleDeleteResource = (resId) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      resources: (prev.resources || []).filter((r) => r.id !== resId),
    }));
  };

  const handleFileUploadSimulated = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingResourceFile(true);
    try {
      const targetCourseId = id || draftCourseIdRef.current;
      const up = await uploadLessonHandoutSupabase(file, targetCourseId);
      if (!up.success) {
        alert(up.error || 'Failed to upload handout file to cloud storage.');
        return;
      }

      const formattedSize =
        up.fileSizeBytes >= 1024 * 1024
          ? `${(up.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(up.fileSizeBytes / 1024))} KB`;

      setNewResourceData((prev) => ({
        ...prev,
        title: prev.title.trim() ? prev.title : up.title,
        size: formattedSize,
        type: up.fileType || 'pdf',
        storagePath: up.storagePath,
        fileSizeBytes: up.fileSizeBytes,
        downloadUrl: up.storagePath,
      }));
    } finally {
      setUploadingResourceFile(false);
    }
  };

  // Final Submit / Save Course (locked against double-clicks & duplicate creation)
  const handleFinalSubmit = async (statusOverride) => {
    if (publishingRef.current) return;
    publishingRef.current = true;
    setIsPublishing(true);

    try {
      const selectedPathway = pathways.find((p) => (p.slug || p.id) === formData.category);
      const isMultiSem = selectedPathway?.programStructure === 'multi_semester' || selectedPathway?.type === 'cohort' || Number(selectedPathway?.semesters) > 1;
      const isFoundations = formData.category === 'foundations';
      const selectedBatch = selectedPathway?.batches?.find((b) => b.id === formData.batchId || b.name === formData.batch) || null;
      const semesterFeeVal = selectedBatch?.tuition_fee ?? selectedBatch?.tuitionFee ?? selectedPathway?.semesterFee ?? selectedPathway?.defaultTuitionFee ?? 0;
      const isOnline = formData.classCategory === 'online';
      const isOnsite = formData.classCategory === 'onsite';
      const isHybrid = formData.classCategory === 'hybrid';
      const cleanFeeStr = String(formData.fee || '').trim();

      const courseToSave = {
        id: id || draftCourseIdRef.current,
        title: formData.title,
        subtitle: formData.subtitle || `${isFoundations ? 'Ilm Foundations' : (selectedPathway?.name || 'Certificate')}`,
        category: formData.category,
        semester: formData.semester || '',
        format: isOnline ? 'live-online' : (isOnsite ? 'on-site' : 'hybrid'),
        classCategory: formData.classCategory,
        level: formData.level,
        description: formData.description,
        color: formData.color,
        instructor: activeInstructor,
        academic_year: Number(formData.academic_year) || 2026,
        year: Number(formData.academic_year) || 2026,
        // Multi-semester courses inherit pathway semester fee; standalone courses use admin-entered fee only
        fee: isFoundations
          ? 'Ilm Foundations'
          : isMultiSem
          ? (selectedPathway?.name || (semesterFeeVal ? `PKR ${Number(semesterFeeVal).toLocaleString()}` : ''))
          : cleanFeeStr
          ? (cleanFeeStr.startsWith('PKR') ? cleanFeeStr : `PKR ${cleanFeeStr}`)
          : '',
        semester_fee: isMultiSem && semesterFeeVal ? Number(semesterFeeVal) : null,
        capacity: Number(formData.capacity) || (isFoundations ? 150 : 100),
        status: statusOverride || formData.status,
        trackAttendance: formData.trackAttendance !== false,
        allowManualCompletion: Boolean(formData.allowManualCompletion),
        enableLiveMeet: formData.enableLiveMeet !== false,
        meetVisibility: formData.meetVisibility === 'all_students' ? 'all_students' : 'online_only',
        startDate: formData.startDate,
        endDate: formData.endDate,
        duration: formData.duration,
        schedule: formData.scheduleNotes,
        selectedDays: formData.selectedDays || [],
        startTime: formData.startTime || '',
        endTime: formData.endTime || '',
        meetingLink: (isOnline || isHybrid) && formData.enableLiveMeet !== false ? normalizeExternalUrl(formData.meetingLink) : '',
        meetingPlatform: formData.enableLiveMeet !== false ? formData.meetingPlatform : '',
        meetingPasscode: formData.enableLiveMeet !== false ? formData.meetingPasscode : '',
        meetingInstructions: formData.enableLiveMeet !== false ? formData.meetingInstructions : '',
        campusLocation: (isOnsite || isHybrid) ? formData.campusLocation : '',
        campusRoom: formData.campusRoom,
        venue: isOnline
          ? `Live Online (${formData.meetingPlatform})`
          : isHybrid
          ? `${formData.campusLocation || 'Campus'} & Live Online`
          : formData.campusLocation,
        modules: formData.modules,
        resources: formData.resources,
        learningObjectives: formData.learningObjectives.filter((o) => o.trim().length > 0),
      };

      // 1. Sync to Supabase PostgreSQL (courses, modules, lessons, schedule_slots, course handouts)
      setSaveErrorBanner('');
      let res = await saveCourseSupabase(courseToSave, formData.modules);
      if (!res.success && /jwt|expired|unauthorized/i.test(String(res.error || ''))) {
        await supabase.auth.refreshSession().catch(() => {});
        res = await saveCourseSupabase(courseToSave, formData.modules);
      }
      if (!res.success) {
        const msg = res.error || 'Could not save course to database. Please check your connection and try again.';
        setSaveErrorBanner(msg);
        alert(`Save failed: ${msg}`);
        publishingRef.current = false;
        setIsPublishing(false);
        return;
      }

      // 2. Persist local cache, notify live listeners & navigate
      saveCourse(courseToSave);
      window.dispatchEvent(new CustomEvent('ilm-course-progress-updated'));
      setIsDirty(false);
      navigate('/admin');
    } catch (sbErr) {
      console.error('Error saving course to Supabase:', sbErr);
      const msg = sbErr?.message || 'Unexpected error while saving course.';
      setSaveErrorBanner(msg);
      alert(`Save failed: ${msg}`);
      publishingRef.current = false;
      setIsPublishing(false);
    }
  };

  // Handle attempt to exit page
  const handleAttemptExit = () => {
    if (isDirty) {
      setIsExitModalOpen(true);
    } else {
      navigate('/admin');
    }
  };

  const steps = [
    { number: 1, title: 'Overview', desc: 'Title, Pathway & Format' },
    { number: 2, title: 'Faculty & Schedule', desc: 'Scholar & Timings' },
    { number: 3, title: 'Tuition & Seats', desc: 'Pricing & Enrollment' },
    { number: 4, title: 'Curriculum', desc: 'Modules, Lessons & Media' },
    { number: 5, title: 'Objectives', desc: 'Outcomes & Downloads' },
    { number: 6, title: 'Review & Publish', desc: 'Verification & Launch' },
  ];

  const totalLessonsCount = formData.modules.flatMap((m) => m.lessons).length;

  return (
    <Layout fullWidth hideNav>
      <div className="min-h-screen bg-sand-50 pb-20">
        {/* Dedicated Admin Header */}
        <header className="bg-primary-950 text-white border-b border-primary-900 sticky top-0 z-40 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Link to="/admin" className="shrink-0 hover:opacity-90 transition-opacity">
                  <img src={logoWhite} alt="ilm essentials" className="h-7 w-auto object-contain" />
                </Link>
              </div>

              {/* Actions & Exit */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleAttemptExit}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold border border-white/15 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  Back to Dashboard
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
          {/* Header Title Banner */}
          <div className="bg-white rounded-2xl border border-sand-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-primary-700 uppercase tracking-wider mb-1">
                <GraduationCap size={15} />
                <span>{isEditMode ? 'Edit Existing Course' : 'New Academic Program'}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-heading font-bold text-ink-900 leading-tight">
                {isEditMode ? `Edit Course: ${formData.title || 'Course'}` : 'Course & Curriculum Builder'}
              </h1>
            </div>

            <div className="flex items-center gap-2 self-start md:self-auto">
              <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-sand-100 text-ink-700 border border-sand-200">
                Step {currentStep} of 6
              </span>
            </div>
          </div>

          {/* Stepper Navigation Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {steps.map((step) => {
              const isActive = currentStep === step.number;
              const isPast = currentStep > step.number;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => {
                    if (step.number < currentStep || validateStep(currentStep)) {
                      setCurrentStep(step.number);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[72px] ${
                    isActive
                      ? 'bg-primary-900 text-white border-primary-950 shadow-sm ring-2 ring-primary-500/20'
                      : isPast
                      ? 'bg-white text-ink-800 border-primary-200 hover:border-primary-400'
                      : 'bg-white/60 text-ink-400 border-sand-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        isActive
                          ? 'bg-gold-400 text-primary-950'
                          : isPast
                          ? 'bg-primary-600 text-white'
                          : 'bg-sand-200 text-ink-500'
                      }`}
                    >
                      {isPast ? <Check size={11} strokeWidth={3} /> : step.number}
                    </span>
                    {isActive && <span className="h-2 w-2 rounded-full bg-gold-400 animate-pulse" />}
                  </div>
                  <div className="mt-2">
                    <span className={`block text-xs font-bold leading-tight ${isActive ? 'text-white' : 'text-ink-900'}`}>
                      {step.title}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Step Form Container */}
          <div className="bg-white rounded-2xl border border-sand-200 shadow-soft p-6 sm:p-8 space-y-6">
            {/* STEP 1: GENERAL OVERVIEW */}
            {currentStep === 1 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="border-b border-sand-100 pb-4">
                  <h2 className="text-lg font-heading font-bold text-ink-900">1. Course General Overview</h2>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                      Course Title *
                    </label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => updateFormField('title', e.target.value)}
                      className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 ${
                        formErrors.title ? 'border-red-400 bg-red-50/20' : 'border-sand-200 focus:border-primary-600'
                      }`}
                    />
                    {formErrors.title && <p className="text-red-500 text-xs mt-1">{formErrors.title}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                      Subtitle / Track Specification
                    </label>
                    <input
                      type="text"
                      value={formData.subtitle}
                      onChange={(e) => updateFormField('subtitle', e.target.value)}
                      className="w-full px-4 py-3 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600"
                    />
                  </div>

                  {/* Class Delivery Mode — 3 Categories */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-2">
                      Class Delivery Category (3 Categories) *
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {CLASS_CATEGORIES.map((cat) => {
                        const isSelected = formData.classCategory === cat.id;
                        const Icon = cat.icon;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              updateFormField('classCategory', cat.id);
                              if (cat.id === 'online') {
                                updateFormField('format', 'live-online');
                                updateFormField('venue', 'Live Online via Google Meet');
                              } else if (cat.id === 'onsite') {
                                updateFormField('format', 'on-site');
                                updateFormField('venue', formData.campusLocation || 'DHA Phase 6 Campus, Lahore');
                              } else {
                                updateFormField('format', 'hybrid');
                                updateFormField('venue', `${formData.campusLocation || 'DHA Phase 6 Campus'} & Live Online`);
                              }
                            }}
                            className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? cat.activeClass
                                : 'border-sand-200 bg-white hover:border-sand-300 hover:bg-sand-50/50'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${cat.badgeClass}`}>
                                  <Icon size={13} />
                                  {cat.label}
                                </span>
                                <span className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                                  isSelected ? 'border-primary-800 bg-primary-800 text-white' : 'border-sand-300'
                                }`}>
                                  {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-ink-900">{cat.tagline}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold uppercase tracking-wider text-ink-700">
                          Academic Program / Pathway
                        </label>
                        <button
                          type="button"
                          onClick={() => setIsPathwayModalOpen(true)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-800 hover:text-primary-950 hover:underline cursor-pointer"
                        >
                          <Plus size={12} />
                          <span>New Program</span>
                        </button>
                      </div>
                      <select
                        value={formData.category}
                        onChange={(e) => updateFormField('category', e.target.value)}
                        className="w-full px-3.5 py-3 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 bg-white"
                      >
                        {pathways.map((p) => (
                          <option key={p.id || p.slug} value={p.slug || p.id}>
                            {p.name} {p.subtitle ? `(${p.subtitle})` : ''}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-ink-500 mt-1">
                        Select the pathway for this course. It will automatically update and appear under that pathway card in Academic Pathways.
                      </p>
                    </div>

                    {/* Program Semester (if multi-semester like Ilm Foundations) or Program Type display */}
                    {(() => {
                      const currentSelected = pathways.find((p) => (p.slug || p.id) === formData.category);
                      const isMultiSemester = currentSelected?.programStructure === 'multi_semester' || currentSelected?.type === 'cohort';

                      if (isMultiSemester) {
                        return (
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                              Program Semester *
                            </label>
                            <select
                              value={formData.semester || 'Semester 1'}
                              onChange={(e) => updateFormField('semester', e.target.value)}
                              className="w-full px-3.5 py-3 border border-emerald-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-emerald-50/20 font-bold text-ink-900"
                            >
                              {(currentSelected?.semesterNames && currentSelected.semesterNames.length > 0
                                ? currentSelected.semesterNames
                                : ['Semester 1', 'Semester 2']
                              ).map((sem) => (
                                <option key={sem} value={sem}>{sem}</option>
                              ))}
                            </select>
                          </div>
                        );
                      }

                      return (
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                            Program Structure
                          </label>
                          <div className="px-3.5 py-3 border border-sand-200 rounded-xl text-sm bg-sand-50/80 text-ink-700 flex items-center justify-between">
                            <span className="font-semibold text-xs text-amber-900">
                              {currentSelected?.programStructure === 'single_course' ? '📖 Single Standalone Course' : '⚡ Non-Semester Masterclasses'}
                            </span>
                            <span className="text-[11px] text-ink-500">Individual Course Offering</span>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Academic Session / Year Selection */}
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                        Academic Year *
                      </label>
                      <select
                        value={formData.academic_year || 2026}
                        onChange={(e) => updateFormField('academic_year', Number(e.target.value))}
                        className="w-full px-3.5 py-3 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 bg-white font-medium text-ink-900"
                      >
                        {[2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-ink-500 mt-1">
                        Associates this course offering with the selected Academic Year on the pathway dashboard.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                        Academic Level
                      </label>
                      <select
                        value={formData.level}
                        onChange={(e) => updateFormField('level', e.target.value)}
                        className="w-full px-3.5 py-3 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 bg-white"
                      >
                        <option value="Beginner">Beginner / Introductory</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced / Scholarly Track</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                      Course Visual Theme Accent
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {THEME_COLORS.map((col) => (
                        <button
                          key={col.value}
                          type="button"
                          onClick={() => updateFormField('color', col.value)}
                          className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 border transition-all cursor-pointer ${
                            formData.color === col.value
                              ? 'border-primary-900 ring-2 ring-primary-500/30 shadow-xs'
                              : 'border-sand-200 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-full ${col.bg}`} />
                          <span>{col.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                      Detailed Course Description *
                    </label>
                    <textarea
                      rows={5}
                      value={formData.description}
                      onChange={(e) => updateFormField('description', e.target.value)}
                      placeholder="Provide a comprehensive academic summary covering syllabus scope, core classical texts examined, methodology, and relevance to the modern student..."
                      className={`w-full px-4 py-3 border rounded-xl text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-500/20 ${
                        formErrors.description ? 'border-red-400 bg-red-50/20' : 'border-sand-200 focus:border-primary-600'
                      }`}
                    />
                    {formErrors.description && <p className="text-red-500 text-xs mt-1">{formErrors.description}</p>}
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 2: FACULTY & INTERACTIVE CLASS SCHEDULE */}
            {currentStep === 2 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="border-b border-sand-100 pb-4">
                  <h2 className="text-lg font-heading font-bold text-ink-900">2. Faculty Assignment &amp; Class Schedule</h2>
                </div>

                {/* Faculty Selection */}
                <div className="p-5 rounded-2xl bg-sand-50/70 border border-sand-200 space-y-4">
                  <label className="block text-xs font-bold uppercase tracking-wider text-ink-800">
                    Lead Scholar / Instructor Selection
                  </label>
                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 text-xs font-bold text-ink-800 cursor-pointer">
                      <input
                        type="radio"
                        name="instructorType"
                        checked={formData.instructorType === 'preset'}
                        onChange={() => updateFormField('instructorType', 'preset')}
                        className="text-primary-700 focus:ring-primary-500"
                      />
                      Select Existing Faculty
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-ink-800 cursor-pointer">
                      <input
                        type="radio"
                        name="instructorType"
                        checked={formData.instructorType === 'custom'}
                        onChange={() => updateFormField('instructorType', 'custom')}
                        className="text-primary-700 focus:ring-primary-500"
                      />
                      Add Custom Scholar
                    </label>
                  </div>

                  {formData.instructorType === 'preset' ? (
                    <div className="space-y-3">
                      <select
                        value={formData.selectedPresetInstructor}
                        onChange={(e) => updateFormField('selectedPresetInstructor', e.target.value)}
                        className="w-full px-4 py-3 border border-sand-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      >
                        {facultyChoices.map((inst) => (
                          <option key={inst.name} value={inst.name}>
                            {inst.name} — {inst.title}
                          </option>
                        ))}
                      </select>
                      <div className="p-3.5 bg-white rounded-xl border border-sand-200 text-xs text-ink-600 space-y-1">
                        <span className="font-bold text-primary-900 block">{activeInstructor.name} ({activeInstructor.title})</span>
                        <p className="leading-relaxed">{activeInstructor.bio}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-2">
                      <input
                        type="text"
                        value={formData.customInstructorName}
                        onChange={(e) => updateFormField('customInstructorName', e.target.value)}
                        className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                      <input
                        type="text"
                        value={formData.customInstructorTitle}
                        onChange={(e) => updateFormField('customInstructorTitle', e.target.value)}
                        className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                      <textarea
                        rows={3}
                        placeholder="Brief scholar background, teaching experience, and classical Ijazahs..."
                        value={formData.customInstructorBio}
                        onChange={(e) => updateFormField('customInstructorBio', e.target.value)}
                        className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  )}
                </div>

                {/* 1. Course Specific Dates & Duration */}
                <div className="p-5 rounded-2xl bg-white border border-sand-300 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between border-b border-sand-200 pb-3">
                    <div className="flex items-center gap-2">
                      <Calendar size={16} className="text-primary-700" />
                      <h3 className="text-sm font-bold text-ink-900 uppercase tracking-wider">
                        Course Academic Dates &amp; Duration
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                        Starting Date *
                      </label>
                      <input
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => {
                          const newStart = e.target.value;
                          updateFormField('startDate', newStart);
                          if (formData.endDate) {
                            const autoDur = calculateCourseDuration(newStart, formData.endDate);
                            if (autoDur) updateFormField('duration', autoDur);
                          }
                        }}
                        className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                        Ending Date *
                      </label>
                      <input
                        type="date"
                        value={formData.endDate}
                        onChange={(e) => {
                          const newEnd = e.target.value;
                          updateFormField('endDate', newEnd);
                          if (formData.startDate) {
                            const autoDur = calculateCourseDuration(formData.startDate, newEnd);
                            if (autoDur) updateFormField('duration', autoDur);
                          }
                        }}
                        className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                        Duration (Weeks / Months)
                      </label>
                      <input
                        type="text"
                        value={formData.duration}
                        onChange={(e) => updateFormField('duration', e.target.value)}
                        className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm font-semibold text-primary-950 bg-sand-50/50 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Interactive Schedule & Timings Configurator */}
                <div className="p-5 rounded-2xl bg-white border border-sand-300 space-y-5">
                  <div className="flex items-center justify-between border-b border-sand-200 pb-3">
                    <div className="flex items-center gap-2">
                      <Clock size={16} className="text-primary-700" />
                      <h3 className="text-sm font-bold text-ink-900 uppercase tracking-wider">
                        Interactive Class Schedule &amp; Timings
                      </h3>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sand-100 text-ink-600">
                      PKT (UTC+5)
                    </span>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div>
                    <label className="block text-xs font-semibold text-ink-600 mb-2">
                      Quick Schedule Presets:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SCHEDULE_PRESETS.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applySchedulePreset(preset)}
                          className="px-3 py-2 rounded-xl border border-sand-200 hover:border-primary-400 hover:bg-primary-50/50 text-left text-xs font-medium text-ink-800 transition-all cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Day Chooser */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-2">
                      Select Class Days:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((day) => {
                        const isSelected = formData.selectedDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleScheduleDay(day)}
                            className={`w-12 h-10 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                              isSelected
                                ? 'bg-primary-900 text-white border-primary-950 shadow-xs'
                                : 'bg-sand-50 text-ink-600 border-sand-200 hover:bg-sand-100'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Time Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                        Session Start Time
                      </label>
                      <input
                        type="text"
                        value={formData.startTime}
                        onChange={(e) => {
                          updateFormField('startTime', e.target.value);
                          updateFormField(
                            'scheduleNotes',
                            `${formData.selectedDays.join(' & ')}, ${e.target.value} – ${formData.endTime} PKT`
                          );
                        }}
                        className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                        Session End Time
                      </label>
                      <input
                        type="text"
                        value={formData.endTime}
                        onChange={(e) => {
                          updateFormField('endTime', e.target.value);
                          updateFormField(
                            'scheduleNotes',
                            `${formData.selectedDays.join(' & ')}, ${formData.startTime} – ${e.target.value} PKT`
                          );
                        }}
                        className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>

                  {/* Formatted Schedule Summary Preview */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                      Formatted Schedule Description (Shown to Students)
                    </label>
                    <input
                      type="text"
                      value={formData.scheduleNotes}
                      onChange={(e) => updateFormField('scheduleNotes', e.target.value)}
                      className="w-full px-4 py-2.5 border border-sand-200 rounded-xl text-sm font-semibold bg-sand-50/50 text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                {/* 3. Delivery Details: Meeting Link (Online/Hybrid) & Venue (Onsite/Hybrid) */}
                {(formData.classCategory === 'online' || formData.classCategory === 'hybrid') && (
                  <div className={`p-5 rounded-2xl border space-y-4 transition-colors ${formData.enableLiveMeet !== false ? 'bg-emerald-50/50 border-emerald-200' : 'bg-sand-50/70 border-sand-200'}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sand-200/80 pb-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Video size={16} className={formData.enableLiveMeet !== false ? 'text-emerald-700' : 'text-ink-400'} />
                          <h3 className={`text-sm font-bold uppercase tracking-wider ${formData.enableLiveMeet !== false ? 'text-emerald-950' : 'text-ink-800'}`}>
                            Live Online Classes (Google Meet / Zoom)
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              formData.enableLiveMeet !== false
                                ? 'bg-emerald-100/80 text-emerald-900 border-emerald-200'
                                : 'bg-sand-200/80 text-ink-600 border-sand-300'
                            }`}
                          >
                            {formData.enableLiveMeet !== false ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        <p className="text-xs text-ink-600">
                          {formData.enableLiveMeet !== false
                            ? 'Students will see the Join Meet link in their Course Header, Timetable, and Upcoming Schedule.'
                            : 'No live online classes for this course — Google Meet links are skipped and hidden everywhere for students.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={formData.enableLiveMeet !== false}
                        onClick={() => updateFormField('enableLiveMeet', formData.enableLiveMeet === false)}
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          formData.enableLiveMeet !== false ? 'bg-primary-900' : 'bg-sand-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                            formData.enableLiveMeet !== false ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {formData.enableLiveMeet !== false && (
                      <>
                    <div className="p-3.5 rounded-xl bg-white/90 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-ink-900">
                          Who Can Access This Google Meet Link?
                        </div>
                        <p className="text-[11px] text-ink-500 mt-0.5">
                          {formData.meetVisibility === 'all_students'
                            ? 'Both Online and On-site enrolled students will see the Join Meet link.'
                            : 'Only Online enrolled students will see Join Meet; On-site students see their campus venue only.'}
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-1.5 bg-sand-100 p-1 rounded-xl shrink-0">
                        <button
                          type="button"
                          onClick={() => updateFormField('meetVisibility', 'online_only')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            formData.meetVisibility !== 'all_students'
                              ? 'bg-primary-900 text-white shadow-2xs'
                              : 'text-ink-600 hover:text-ink-900'
                          }`}
                        >
                          Online Students Only
                        </button>
                        <button
                          type="button"
                          onClick={() => updateFormField('meetVisibility', 'all_students')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            formData.meetVisibility === 'all_students'
                              ? 'bg-primary-900 text-white shadow-2xs'
                              : 'text-ink-600 hover:text-ink-900'
                          }`}
                        >
                          All Students
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                          Live Class Meeting Link (Google Meet / Zoom URL) *
                        </label>
                        <div className="relative">
                          <LinkIcon size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                          <input
                            type="text"
                            value={formData.meetingLink}
                            onChange={(e) => updateFormField('meetingLink', e.target.value)}
                            onBlur={(e) => {
                              const norm = normalizeExternalUrl(e.target.value);
                              if (norm !== e.target.value) updateFormField('meetingLink', norm);
                            }}
                            placeholder=""
                            className="w-full pl-9 pr-24 py-2.5 border border-sand-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                          {formData.meetingLink && (
                            <a
                              href={normalizeExternalUrl(formData.meetingLink)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1"
                            >
                              Test <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                          Meeting Platform
                        </label>
                        <select
                          value={formData.meetingPlatform}
                          onChange={(e) => updateFormField('meetingPlatform', e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-sand-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        >
                          {MEETING_PLATFORMS.map((plat) => (
                            <option key={plat} value={plat}>
                              {plat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                          Meeting Passcode / PIN (Optional)
                        </label>
                        <input
                          type="text"
                          value={formData.meetingPasscode}
                          onChange={(e) => updateFormField('meetingPasscode', e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-sand-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                          Class Join Instructions for Students
                        </label>
                        <input
                          type="text"
                          value={formData.meetingInstructions}
                          onChange={(e) => updateFormField('meetingInstructions', e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-sand-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>
                    </div>
                      </>
                    )}
                  </div>
                )}

                {(formData.classCategory === 'onsite' || formData.classCategory === 'hybrid') && (
                  <div className="p-5 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-4">
                    <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
                      <div className="flex items-center gap-2">
                        <MapPin size={16} className="text-amber-800" />
                        <h3 className="text-sm font-bold text-amber-950 uppercase tracking-wider">
                          Physical Campus Classroom Venue &amp; Location
                        </h3>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                        On-Campus DHA Lahore
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                          Campus Location / Building Address *
                        </label>
                        <input
                          type="text"
                          value={formData.campusLocation}
                          onChange={(e) => updateFormField('campusLocation', e.target.value)}
                          className="w-full px-4 py-2.5 border border-sand-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                          Classroom / Lecture Hall Specification
                        </label>
                        <input
                          type="text"
                          value={formData.campusRoom}
                          onChange={(e) => updateFormField('campusRoom', e.target.value)}
                          className="w-full px-4 py-2.5 border border-sand-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* LIVE ROLL-CALL ATTENDANCE TRACKING TOGGLE */}
                <div className="p-4 sm:p-5 rounded-2xl border border-sand-200 bg-sand-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-ink-900">
                        Live Roll-Call Attendance Tracking
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          formData.trackAttendance !== false
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-sand-200/80 text-ink-600 border-sand-300'
                        }`}
                      >
                        {formData.trackAttendance !== false ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-600 leading-relaxed max-w-2xl">
                      {formData.trackAttendance !== false
                        ? 'Manual roll-call is active for this course. It appears in Admin → Attendance, and enrolled students see their Attendance tab.'
                        : 'Manual attendance is turned off for this course. Student activity is tracked automatically via video lessons, quizzes, and assignments.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formData.trackAttendance !== false}
                    onClick={() => updateFormField('trackAttendance', formData.trackAttendance === false)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      formData.trackAttendance !== false ? 'bg-primary-900' : 'bg-sand-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                        formData.trackAttendance !== false ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* ALLOW MANUAL "MARK AS COMPLETED" TOGGLE */}
                <div className="p-4 sm:p-5 rounded-2xl border border-sand-200 bg-sand-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-ink-900">
                        Allow Manual &ldquo;Mark as Completed&rdquo; (Skippable Lessons)
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          formData.allowManualCompletion
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-sand-200/80 text-ink-600 border-sand-300'
                        }`}
                      >
                        {formData.allowManualCompletion ? 'Enabled' : 'Strict Mode'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-600 leading-relaxed max-w-2xl">
                      {formData.allowManualCompletion
                        ? 'Students see a "Mark as Completed" button on Videos, Readings, and Quizzes so they can mark lessons done and move straight to the next lesson anytime.'
                        : 'Strict Mode: Videos unlock automatically after watching 90% and Quizzes unlock upon passing (individual lessons can still be marked Optional / Skippable in Admin → Lessons).'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(formData.allowManualCompletion)}
                    onClick={() => updateFormField('allowManualCompletion', !formData.allowManualCompletion)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      formData.allowManualCompletion ? 'bg-primary-900' : 'bg-sand-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                        formData.allowManualCompletion ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 3: TUITION & SEAT CAPACITY */}
            {currentStep === 3 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="border-b border-sand-100 pb-4">
                  <h2 className="text-lg font-heading font-bold text-ink-900">3. Tuition &amp; Enrollment Settings</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(() => {
                    const selectedPathway = pathways.find((p) => (p.slug || p.id) === formData.category);
                    const isMultiSem = selectedPathway?.programStructure === 'multi_semester' || selectedPathway?.type === 'cohort' || Number(selectedPathway?.semesters) > 1;

                    if (isMultiSem) {
                      const selectedBatch = selectedPathway?.batches?.find((b) => b.id === formData.batchId || b.name === formData.batch) || null;
    const semesterFeeVal = selectedBatch?.tuition_fee ?? selectedBatch?.tuitionFee ?? selectedPathway?.semesterFee ?? selectedPathway?.defaultTuitionFee ?? 30000;
                      return (
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-bold uppercase tracking-wider text-ink-700">
                              Semester Tuition Fee (PKR)
                            </label>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-900 bg-primary-50 px-2 py-0.5 rounded-md border border-primary-200/80">
                              <Lock size={11} />
                              <span>Defined by {selectedPathway?.name || 'Academic Pathway'}</span>
                            </span>
                          </div>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-ink-400">
                              PKR
                            </span>
                            <input
                              type="text"
                              value={Number(semesterFeeVal).toLocaleString()}
                              readOnly
                              disabled
                              className="w-full pl-14 pr-4 py-3 border border-sand-200 rounded-xl text-sm font-bold bg-sand-50/90 text-ink-700 cursor-not-allowed select-none shadow-2xs"
                            />
                          </div>
                          <p className="text-[11px] text-ink-500 mt-1.5 flex items-center gap-1">
                            <span>This fee is defined at the pathway level (PKR {Number(semesterFeeVal).toLocaleString()} / semester) and is not editable per course.</span>
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                          Course Tuition Fee (PKR) *
                        </label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-ink-500">
                            PKR
                          </span>
                          <input
                            type="text"
                            value={formData.fee}
                            onChange={(e) => updateFormField('fee', e.target.value.replace(/[^0-9,]/g, ''))}
                            placeholder=""
                            className="w-full pl-14 pr-4 py-3 border border-sand-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                          />
                        </div>
                        {formErrors.fee && <p className="text-red-500 text-xs mt-1">{formErrors.fee}</p>}
                      </div>
                    );
                  })()}

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                      Maximum Student Capacity *
                    </label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-400">
                          <Users size={16} />
                        </span>
                        <input
                          type="number"
                          value={formData.capacity}
                          onChange={(e) => updateFormField('capacity', e.target.value)}
                          placeholder=""
                          className="w-full pl-11 pr-4 py-3 border border-sand-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>
                      {formErrors.capacity && <p className="text-red-500 text-xs mt-1">{formErrors.capacity}</p>}
                    </div>
                  </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1.5">
                    Publication Status
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { key: 'Active', title: 'Active & Open', desc: 'Accepting student enrollments immediately' },
                      { key: 'Upcoming', title: 'Upcoming', desc: 'Listed on schedules, admissions opening soon' },
                      { key: 'Draft', title: 'Draft Mode', desc: 'Staged for faculty review, hidden from students' },
                    ].map((st) => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => updateFormField('status', st.key)}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                          formData.status === st.key
                            ? 'border-primary-900 bg-primary-50/70 ring-1 ring-primary-700 shadow-xs'
                            : 'border-sand-200 hover:bg-sand-50'
                        }`}
                      >
                        <span className="block text-xs font-bold text-ink-900">{st.title}</span>
                        <span className="block text-[11px] text-ink-500 mt-1 leading-relaxed">{st.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 4: CURRICULUM BUILDER & LESSON CONTENT (VIDEO, READING, QUIZ) */}
            {currentStep === 4 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sand-100 pb-4">
                  <div>
                    <h2 className="text-lg font-heading font-bold text-ink-900">4. Interactive Curriculum Builder &amp; Lesson Media</h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddModule}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-900 text-white text-xs font-bold hover:bg-primary-800 transition-colors cursor-pointer self-start sm:self-auto"
                  >
                    <Plus size={14} />
                    Add Module
                  </button>
                </div>

                <div className="space-y-5">
                  {formData.modules.map((mod, modIdx) => {
                    const isExpanded = expandedModules[modIdx] ?? false;
                    return (
                      <div key={mod.id} className="border border-sand-300 rounded-2xl bg-white overflow-hidden shadow-xs">
                        {/* Module Accordion Bar */}
                        <div className="flex items-center justify-between px-5 py-4 bg-sand-50/80 border-b border-sand-200">
                          <div className="flex items-center gap-3 flex-1 mr-3">
                            <button
                              type="button"
                              onClick={() => setExpandedModules({ ...expandedModules, [modIdx]: !isExpanded })}
                              className="text-ink-500 hover:text-ink-900 cursor-pointer p-0.5"
                            >
                              {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                            </button>
                            <input
                              type="text"
                              value={mod.title}
                              onChange={(e) => handleModuleTitleChange(modIdx, e.target.value)}
                              className="flex-1 font-bold text-sm text-ink-900 bg-transparent border-b border-transparent hover:border-sand-300 focus:border-primary-600 focus:outline-none py-0.5"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Module Reordering Controls */}
                            {formData.modules.length > 1 && (
                              <div className="flex items-center gap-0.5 bg-sand-200/60 p-0.5 rounded-lg mr-1">
                                <button
                                  type="button"
                                  disabled={modIdx === 0}
                                  onClick={() => handleMoveModule(modIdx, 'up')}
                                  className={`p-1 rounded transition-colors ${
                                    modIdx === 0
                                      ? 'text-sand-300 cursor-not-allowed'
                                      : 'text-ink-600 hover:text-primary-900 hover:bg-sand-300 cursor-pointer'
                                  }`}
                                  title="Move Module Up"
                                >
                                  <ChevronUp size={14} />
                                </button>
                                <button
                                  type="button"
                                  disabled={modIdx === formData.modules.length - 1}
                                  onClick={() => handleMoveModule(modIdx, 'down')}
                                  className={`p-1 rounded transition-colors ${
                                    modIdx === formData.modules.length - 1
                                      ? 'text-sand-300 cursor-not-allowed'
                                      : 'text-ink-600 hover:text-primary-900 hover:bg-sand-300 cursor-pointer'
                                  }`}
                                  title="Move Module Down"
                                >
                                  <ChevronDown size={14} />
                                </button>
                              </div>
                            )}

                            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-sand-200 text-ink-700">
                              {mod.lessons.length} Lessons
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteModule(modIdx)}
                              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete Module"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>

                        {/* Lessons inside Module */}
                        {isExpanded && (
                          <div className="p-5 space-y-4 bg-sand-50/30">
                            {mod.lessons.map((lesson, lesIdx) => {
                              const isEditorOpen =
                                activeLessonEditor?.modIdx === modIdx &&
                                activeLessonEditor?.lesIdx === lesIdx;

                              const isDragOver =
                                dragOverLesson?.modIdx === modIdx &&
                                dragOverLesson?.lesIdx === lesIdx;

                              const isBeingDragged =
                                draggedLesson?.modIdx === modIdx &&
                                draggedLesson?.lesIdx === lesIdx;

                              return (
                                <div
                                  key={lesson.id}
                                  onDragOver={(e) => handleDragOverLesson(e, modIdx, lesIdx)}
                                  onDrop={(e) => handleDropLesson(e, modIdx, lesIdx)}
                                  className={`rounded-xl bg-white border text-xs shadow-xs overflow-hidden transition-all ${
                                    isDragOver
                                      ? 'border-primary-600 ring-2 ring-primary-500/30 bg-primary-50/20'
                                      : isBeingDragged
                                      ? 'opacity-40 border-dashed border-sand-400'
                                      : 'border-sand-200'
                                  }`}
                                >
                                  {/* Lesson Header Row */}
                                  <div className="p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                      {/* Drag Handle & Up/Down Arrangement Controls */}
                                      <div className="flex items-center gap-1 shrink-0">
                                        <div
                                          draggable
                                          onDragStart={(e) => handleDragStartLesson(e, modIdx, lesIdx)}
                                          onDragEnd={() => {
                                            setDraggedLesson(null);
                                            setDragOverLesson(null);
                                          }}
                                          className="cursor-grab active:cursor-grabbing text-ink-300 hover:text-ink-700 p-1 rounded hover:bg-sand-100 transition-colors"
                                          title="Drag to change arrangement of lesson"
                                        >
                                          <GripVertical size={16} />
                                        </div>

                                        <div className="flex flex-col gap-0.5">
                                          <button
                                            type="button"
                                            disabled={lesIdx === 0}
                                            onClick={() => handleMoveLesson(modIdx, lesIdx, 'up')}
                                            className={`p-0.5 rounded transition-colors ${
                                              lesIdx === 0
                                                ? 'text-sand-300 cursor-not-allowed'
                                                : 'text-ink-400 hover:text-primary-800 hover:bg-sand-100 cursor-pointer'
                                            }`}
                                            title="Move lesson up"
                                          >
                                            <ChevronUp size={12} />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={lesIdx === mod.lessons.length - 1}
                                            onClick={() => handleMoveLesson(modIdx, lesIdx, 'down')}
                                            className={`p-0.5 rounded transition-colors ${
                                              lesIdx === mod.lessons.length - 1
                                                ? 'text-sand-300 cursor-not-allowed'
                                                : 'text-ink-400 hover:text-primary-800 hover:bg-sand-100 cursor-pointer'
                                            }`}
                                            title="Move lesson down"
                                          >
                                            <ChevronDown size={12} />
                                          </button>
                                        </div>

                                        <span className="font-bold text-ink-400 w-5 text-center text-xs">
                                          {lesIdx + 1}.
                                        </span>
                                      </div>

                                      <input
                                        type="text"
                                        value={lesson.title}
                                        onChange={(e) =>
                                          handleLessonFieldChange(modIdx, lesIdx, 'title', e.target.value)
                                        }
                                        placeholder="Lesson Title"
                                        className="flex-1 font-semibold text-ink-900 border-none bg-transparent focus:outline-none text-xs sm:text-sm"
                                      />
                                    </div>

                                    <div className="flex items-center gap-2 self-end sm:self-auto">
                                      <div className="relative">
                                        <select
                                          value={lesson.type}
                                          onChange={(e) =>
                                            handleLessonFieldChange(modIdx, lesIdx, 'type', e.target.value)
                                          }
                                          className="appearance-none pl-2.5 pr-7 py-1 rounded-md border border-sand-200 bg-white hover:border-sand-300 text-xs font-medium text-ink-700 focus:outline-none focus:border-primary-600 transition-colors cursor-pointer"
                                        >
                                          <option value="video">Video</option>
                                          <option value="reading">Reading</option>
                                          <option value="assessment">Quiz</option>
                                          <option value="assignment">Assignment</option>
                                        </select>
                                        <ChevronDown
                                          size={12}
                                          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-ink-400"
                                        />
                                      </div>

                                      <input
                                        type="text"
                                        value={lesson.duration || ''}
                                        onChange={(e) =>
                                          handleLessonFieldChange(modIdx, lesIdx, 'duration', e.target.value)
                                        }
                                        placeholder="Auto"
                                        title="Auto-calculated from video when available (optional manual override)"
                                        className="w-20 px-2.5 py-1.5 rounded-lg border border-sand-200 bg-sand-50 text-xs font-semibold text-center focus:outline-none"
                                      />

                                      {/* Content Drawer Toggle */}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setActiveLessonEditor(
                                            isEditorOpen ? null : { modIdx, lesIdx }
                                          )
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                                          isEditorOpen
                                            ? 'bg-primary-900 text-white'
                                            : 'bg-sand-100 hover:bg-sand-200 text-ink-700'
                                        }`}
                                      >
                                        <Edit2 size={12} />
                                        <span>Content</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleDeleteLesson(modIdx, lesIdx)}
                                        className="p-1.5 text-ink-400 hover:text-red-500 transition-colors cursor-pointer"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Detailed Content Configuration Drawer */}
                                  {isEditorOpen && (
                                    <div className="border-t border-sand-200 p-4 bg-sand-50/60 space-y-4">
                                      {/* OPTIONAL / SKIPPABLE LESSON TOGGLE */}
                                      <div className="p-3 rounded-xl bg-white border border-sand-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-ink-900">
                                              Optional / Skippable Lesson
                                            </span>
                                            <span
                                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                                lesson.isOptional
                                                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                                                  : 'bg-sand-100 text-ink-600 border-sand-200'
                                              }`}
                                            >
                                              {lesson.isOptional ? 'Skippable' : 'Required'}
                                            </span>
                                          </div>
                                          <p className="text-[11px] text-ink-500 mt-0.5">
                                            {lesson.isOptional
                                              ? 'Students can click "Mark as Completed" or "Skip to Next" without waiting.'
                                              : 'Required to unlock the next lesson (videos auto-unlock at 90% watched, quizzes on passing).'}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          role="switch"
                                          aria-checked={Boolean(lesson.isOptional)}
                                          onClick={() =>
                                            handleLessonFieldChange(modIdx, lesIdx, 'isOptional', !lesson.isOptional)
                                          }
                                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                            lesson.isOptional ? 'bg-primary-900' : 'bg-sand-300'
                                          }`}
                                        >
                                          <span
                                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                                              lesson.isOptional ? 'translate-x-6' : 'translate-x-1'
                                            }`}
                                          />
                                        </button>
                                      </div>

                                      {/* LIVE CLASS MEETING LINK (Inherited automatically from Course Step 2 Schedule) */}
                                      {(formData.classCategory === 'online' || formData.classCategory === 'hybrid') &&
                                        formData.enableLiveMeet !== false && (
                                        <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                                            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                                              <Video size={13} className="text-emerald-700" />
                                              <span>Live Class Schedule &amp; Meeting Link</span>
                                            </div>
                                            {formData.scheduleNotes && (
                                              <span className="text-[11px] font-semibold text-emerald-800 bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                                                Synced: {formData.scheduleNotes}
                                              </span>
                                            )}
                                          </div>
                                          <div className="text-[11px] text-emerald-800">
                                            {formData.meetingLink ? (
                                              <span>
                                                Automatically uses your course meeting link from Step 2 (
                                                <span className="font-mono text-[10px]">{formData.meetingLink}</span>).
                                              </span>
                                            ) : (
                                              <span>
                                                Set your course meeting link &amp; timings in <strong>Step 2 (Faculty &amp; Schedule)</strong> to apply automatically to all live classes.
                                              </span>
                                            )}
                                          </div>
                                          <div>
                                            <label className="block text-[10px] font-semibold text-emerald-900/80 mb-1">
                                              Optional: Custom Meeting Link Override (only if this specific lesson uses a different link)
                                            </label>
                                            <input
                                              type="url"
                                              value={lesson.meetingLink || ''}
                                              onChange={(e) => handleLessonFieldChange(modIdx, lesIdx, 'meetingLink', e.target.value)}
                                              placeholder="Leave blank to use course meeting link"
                                              className="w-full px-2.5 py-1.5 border border-emerald-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                            />
                                          </div>
                                        </div>
                                      )}

                                      {/* VIDEO LECTURE CONTENT */}
                                      {lesson.type === 'video' && (
                                        <div className="space-y-3">
                                          <div className="flex items-center gap-2 text-xs font-bold text-primary-900">
                                            <Video size={14} />
                                            <span>Video Lecture Details &amp; Streaming Link</span>
                                          </div>
                                          <BunnyVideoUploader
                                            compact
                                            lessonTitle={lesson.title || ''}
                                            courseTitle={formData.title || ''}
                                            onUploaded={({ embedUrl, durationMinutes }) => {
                                              handleLessonFieldChange(modIdx, lesIdx, 'videoUrl', embedUrl);
                                              if (durationMinutes > 0) {
                                                handleLessonFieldChange(modIdx, lesIdx, 'duration', `${durationMinutes} min`);
                                              }
                                            }}
                                          />
                                          <div>
                                            <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                                              Or Paste Video Stream / Embed URL (Bunny.net Stream, YouTube, Vimeo, or MP4)
                                            </label>
                                            <input
                                              type="text"
                                              value={lesson.videoUrl || ''}
                                              onChange={(e) =>
                                                handleLessonFieldChange(modIdx, lesIdx, 'videoUrl', e.target.value)
                                              }
                                              placeholder=""
                                              className="w-full px-3 py-2 border border-sand-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                            />
                                            <div className="flex items-center justify-between text-[11px] text-ink-500 mt-1">
                                              <span>Paste either the full <strong>&lt;iframe&gt;</strong> code or the direct video link.</span>
                                              {lesson.videoUrl?.includes('mediadelivery.net') && (
                                                <span className="text-primary-800 font-semibold bg-primary-50 px-2 py-0.5 rounded border border-primary-200">
                                                  ✓ Bunny.net Stream
                                                </span>
                                              )}
                                              {lesson.videoUrl?.includes('youtu') && (
                                                <span className="text-red-700 font-semibold bg-red-50 px-2 py-0.5 rounded border border-red-200">
                                                  ✓ YouTube Video
                                                </span>
                                              )}
                                              {lesson.videoUrl?.includes('vimeo') && (
                                                <span className="text-blue-700 font-semibold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                                  ✓ Vimeo Video
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                          <div>
                                            <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                                              Lecture Synopsis / Classical Commentary Timestamps
                                            </label>
                                            <textarea
                                              rows={3}
                                              value={lesson.lectureNotes || ''}
                                              onChange={(e) =>
                                                handleLessonFieldChange(modIdx, lesIdx, 'lectureNotes', e.target.value)
                                              }
                                              placeholder="Summary of topics covered, classical references, and key timestamps..."
                                              className="w-full px-3 py-2 border border-sand-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                            />
                                          </div>
                                        </div>
                                      )}

                                      {/* READING TEXT CONTENT */}
                                      {lesson.type === 'reading' && (
                                        <div className="space-y-3">
                                          <div className="flex items-center gap-2 text-xs font-bold text-primary-900">
                                            <BookOpen size={14} />
                                            <span>Full Reading Text &amp; Scholarly Exegesis</span>
                                          </div>
                                          <div>
                                            <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                                              Reading Material / Text Content (Shown in Student Room)
                                            </label>
                                            <textarea
                                              rows={6}
                                              value={lesson.content || ''}
                                              onChange={(e) =>
                                                handleLessonFieldChange(modIdx, lesIdx, 'content', e.target.value)
                                              }
                                              placeholder="Paste or write the complete reading text, classical Arabic citations, English translations, and explanatory notes for students..."
                                              className="w-full px-3.5 py-2.5 border border-sand-300 rounded-lg text-xs leading-relaxed bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-sans"
                                            />
                                          </div>
                                        </div>
                                      )}

                                      {/* ASSESSMENT / QUIZ BUILDER */}
                                      {lesson.type === 'assessment' && (
                                        <div className="space-y-4">
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2 text-xs font-bold text-primary-900">
                                              <FileCheck size={14} />
                                              <span>Quiz Assessment Questions</span>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => handleAddQuizQuestion(modIdx, lesIdx)}
                                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary-900 text-white text-[11px] font-bold hover:bg-primary-800 transition-colors cursor-pointer"
                                            >
                                              <Plus size={11} />
                                              Add Question
                                            </button>
                                          </div>

                                          {/* Quiz Questions List */}
                                          {(!lesson.quizQuestions || lesson.quizQuestions.length === 0) ? (
                                            <div className="p-3 text-center border border-dashed border-sand-300 rounded-lg text-ink-500 text-xs">
                                              No quiz questions added yet. Click &quot;Add Question&quot; to build the assessment.
                                            </div>
                                          ) : (
                                            lesson.quizQuestions.map((q, qIdx) => (
                                              <div
                                                key={q.id || qIdx}
                                                className="p-3.5 bg-white border border-sand-200 rounded-xl space-y-3"
                                              >
                                                <div className="flex items-center justify-between gap-2">
                                                  <span className="font-bold text-ink-800 text-xs">
                                                    Question {qIdx + 1}
                                                  </span>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleDeleteQuizQuestion(modIdx, lesIdx, qIdx)}
                                                    className="p-1 text-ink-400 hover:text-red-500 transition-colors cursor-pointer"
                                                  >
                                                    <Trash2 size={13} />
                                                  </button>
                                                </div>

                                                <input
                                                  type="text"
                                                  value={q.question}
                                                  onChange={(e) =>
                                                    handleUpdateQuizQuestion(modIdx, lesIdx, qIdx, 'question', e.target.value)
                                                  }
                                                  placeholder="Enter question text..."
                                                  className="w-full px-3 py-1.5 border border-sand-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary-500"
                                                />

                                                <div className="space-y-1.5">
                                                  <span className="text-[10px] font-bold text-ink-500 uppercase block">
                                                    Answer Options (Select the correct answer):
                                                  </span>
                                                  {q.options.map((opt, optIdx) => (
                                                    <div key={optIdx} className="flex items-center gap-2">
                                                      <input
                                                        type="radio"
                                                        name={`correct_${modIdx}_${lesIdx}_${qIdx}`}
                                                        checked={q.correctIndex === optIdx}
                                                        onChange={() =>
                                                          handleUpdateQuizQuestion(modIdx, lesIdx, qIdx, 'correctIndex', optIdx)
                                                        }
                                                        className="text-primary-700 focus:ring-primary-500 cursor-pointer"
                                                        title="Mark as correct answer"
                                                      />
                                                      <input
                                                        type="text"
                                                        value={opt}
                                                        onChange={(e) => {
                                                          const newOpts = [...q.options];
                                                          newOpts[optIdx] = e.target.value;
                                                          handleUpdateQuizQuestion(modIdx, lesIdx, qIdx, 'options', newOpts);
                                                        }}
                                                        placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                                                        className="flex-1 px-2.5 py-1 border border-sand-200 rounded-md text-xs focus:outline-none"
                                                      />
                                                    </div>
                                                  ))}
                                                </div>
                                              </div>
                                            ))
                                          )}
                                        </div>
                                      )}

                                      {/* COURSE ASSIGNMENT CONTENT */}
                                      {lesson.type === 'assignment' && (
                                        <div className="space-y-3">
                                          <div className="flex items-center justify-between gap-2 text-xs font-bold text-primary-900">
                                            <div className="flex items-center gap-2">
                                              <FileText size={14} />
                                              <span>Course Assignment Instructions &amp; Deadline</span>
                                            </div>
                                            <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                              Syncs to Student Dashboard &amp; Grading Inbox
                                            </span>
                                          </div>
                                          <div>
                                            <label className="block text-[11px] font-semibold text-ink-700 mb-1">
                                              Assignment Prompt / Instructions
                                            </label>
                                            <textarea
                                              rows={3}
                                              value={lesson.assignmentInstructions ?? lesson.readingNotes ?? ''}
                                              onChange={(e) =>
                                                handleLessonFieldChange(modIdx, lesIdx, 'assignmentInstructions', e.target.value)
                                              }
                                              placeholder="Describe what students need to write, research, or upload before moving to the next lesson..."
                                              className="w-full px-3 py-2 rounded-lg border border-sand-200 bg-white text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                            />
                                          </div>
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                              <label className="block text-[11px] font-semibold text-ink-700 mb-1">
                                                Due Date (optional)
                                              </label>
                                              <input
                                                type="date"
                                                value={lesson.assignmentDueDate || ''}
                                                onChange={(e) =>
                                                  handleLessonFieldChange(modIdx, lesIdx, 'assignmentDueDate', e.target.value)
                                                }
                                                className="w-full px-3 py-1.5 rounded-lg border border-sand-200 bg-white text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[11px] font-semibold text-ink-700 mb-1">
                                                Max Points
                                              </label>
                                              <input
                                                type="number"
                                                min="0"
                                                value={lesson.assignmentMaxPoints ?? 100}
                                                onChange={(e) =>
                                                  handleLessonFieldChange(modIdx, lesIdx, 'assignmentMaxPoints', e.target.value)
                                                }
                                                className="w-full px-3 py-1.5 rounded-lg border border-sand-200 bg-white text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                              />
                                            </div>
                                          </div>
                                          <p className="text-[11px] text-ink-500">
                                            Students will submit their response/file directly in this step of the course. Submitting automatically marks this assignment complete and unlocks the next lesson.
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}

                            {/* Add Lesson Button */}
                            <button
                              type="button"
                              onClick={() => handleAddLesson(modIdx, 'video')}
                              className="w-full py-2.5 border border-dashed border-primary-300 hover:border-primary-500 bg-primary-50/50 text-primary-900 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer mt-3"
                            >
                              <Plus size={14} />
                              Add Lesson to Module {modIdx + 1}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* STEP 5: OBJECTIVES & RESOURCES */}
            {currentStep === 5 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="border-b border-sand-100 pb-4">
                  <h2 className="text-lg font-heading font-bold text-ink-900">5. Learning Objectives &amp; Study Materials</h2>
                </div>

                {/* Learning Objectives */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-ink-700 block">
                      Learning Objectives (Key Takeaways)
                    </label>
                    <button
                      type="button"
                      onClick={handleAddObjective}
                      className="text-xs text-primary-800 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} /> Add Objective
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {formData.learningObjectives.map((obj, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <span className="h-6 w-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-bold shrink-0">
                          ✓
                        </span>
                        <input
                          type="text"
                          value={obj}
                          onChange={(e) => handleObjectiveChange(i, e.target.value)}
                          placeholder={`Objective ${i + 1}`}
                          className="flex-1 px-3.5 py-2.5 border border-sand-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteObjective(i)}
                          className="p-2 text-ink-400 hover:text-red-500 transition-colors cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Downloadable Handouts & Reading Materials */}
                <div className="pt-6 border-t border-sand-200 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-ink-900 block flex items-center gap-1.5">
                        <BookOpen size={14} className="text-primary-800" />
                        Downloadable Handouts &amp; Reading Materials
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenAddResource}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-900 hover:bg-primary-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer self-start sm:self-auto"
                    >
                      <Plus size={14} />
                      Add Handout / Reading Material
                    </button>
                  </div>

                  {/* List of Resources */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(formData.resources || []).map((res) => {
                      const isPdf = res.type === 'pdf';
                      const isDoc = res.type === 'doc';
                      const isXls = res.type === 'xls';
                      const isSlides = res.type === 'slides';
                      const isImg = res.type === 'img';

                      const typeColor = isPdf
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : isDoc
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : isXls
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : isSlides
                        ? 'bg-gold-50 text-gold-800 border-gold-200'
                        : isImg
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-sand-100 text-ink-700 border-sand-200';

                      const TypeIcon = isPdf || isDoc
                        ? FileText
                        : isXls
                        ? FileSpreadsheet
                        : isImg
                        ? FileImage
                        : File;

                      return (
                        <div
                          key={res.id}
                          className="p-3.5 rounded-xl border border-sand-200 bg-white hover:border-sand-300 hover:shadow-xs transition-all flex flex-col justify-between gap-3 group"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className={`p-2 rounded-lg border shrink-0 ${typeColor}`}>
                                <TypeIcon size={18} />
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-xs font-bold text-ink-900 leading-snug line-clamp-1">
                                  {res.title}
                                </h4>
                                {res.description && (
                                  <p className="text-[11px] text-ink-500 line-clamp-1 mt-0.5">
                                    {res.description}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${typeColor}`}>
                                    {res.type?.toUpperCase() || 'FILE'}
                                  </span>
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sand-100 text-ink-600 border border-sand-200">
                                    {res.sectionName || res.section_name || 'General Resources'}
                                  </span>
                                  <span className="text-[11px] text-ink-400">
                                    {res.size || '1.0 MB'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleOpenEditResource(res)}
                                className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-100 transition-colors cursor-pointer"
                                title="Edit handout details"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteResource(res.id)}
                                className="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                title="Remove this handout"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          {res.downloadUrl && res.downloadUrl !== '#' && (
                            <div className="pt-2 border-t border-sand-100 flex items-center justify-between text-[11px]">
                              <span className="text-ink-400 truncate max-w-[200px]" title={res.downloadUrl}>
                                {res.downloadUrl.startsWith('blob:') ? 'Local file attached' : res.downloadUrl.replace('https://', '')}
                              </span>
                              <a
                                href={res.downloadUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-primary-800 hover:underline font-semibold inline-flex items-center gap-1 shrink-0"
                              >
                                Preview / Test Link <ExternalLink size={10} />
                              </a>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {(!formData.resources || formData.resources.length === 0) && (
                      <div className="col-span-full py-8 px-4 rounded-xl border border-dashed border-sand-300 text-center space-y-2 bg-sand-50/50">
                        <FileText size={24} className="mx-auto text-ink-300" />
                        <div className="text-xs font-semibold text-ink-700">
                          No downloadable handouts or reading materials added yet
                        </div>
                        <p className="text-[11px] text-ink-400 max-w-sm mx-auto">
                          Click "+ Add Handout / Reading Material" above to attach syllabus PDFs, classical texts, or lecture notes for this course.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 6: REVIEW & LIVE PREVIEW */}
            {currentStep === 6 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="border-b border-sand-100 pb-4">
                  <h2 className="text-lg font-heading font-bold text-ink-900">6. Final Review &amp; Publication</h2>
                </div>

                <div className="bg-sand-50 border border-sand-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-sand-200 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-xs font-bold text-ink-900 uppercase tracking-wider">
                        Live Student Catalog Preview
                      </span>
                    </div>
                    <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                      formData.classCategory === 'hybrid'
                        ? 'bg-gold-100 text-gold-900 border-gold-300'
                        : formData.classCategory === 'onsite'
                        ? 'bg-amber-100 text-amber-900 border-amber-200'
                        : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                    }`}>
                      {formData.classCategory === 'hybrid'
                        ? 'ONLINE & ONSITE (BOTH)'
                        : formData.classCategory === 'onsite'
                        ? 'ONSITE CAMPUS'
                        : 'ONLINE'}
                    </span>
                  </div>

                  {/* Simulated Student Course Card */}
                  <div className="rounded-2xl border border-sand-200 bg-white p-6 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-primary-800">
                      <GraduationCap size={16} />
                      <span>{formData.subtitle || 'Ilm Essentials Classical Sciences Curriculum'}</span>
                    </div>

                    <h3 className="font-heading text-2xl font-bold text-ink-900 leading-tight">
                      {formData.title || 'Course Title Preview'}
                    </h3>

                    <p className="text-sm text-ink-600 line-clamp-2 leading-relaxed">
                      {formData.description || 'Course overview details...'}
                    </p>

                    {/* Course Specific Duration & Dates */}
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sand-100 text-xs font-semibold text-ink-800 border border-sand-200">
                        <Calendar size={13} className="text-primary-700" />
                        <span>
                          {formData.startDate} {formData.endDate ? `– ${formData.endDate}` : ''} ({formData.duration})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sand-100 text-xs font-semibold text-ink-800 border border-sand-200">
                        <Clock size={13} className="text-primary-700" />
                        <span>{formData.scheduleNotes}</span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-sand-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                      <div>
                        <span className="text-[10px] text-ink-400 block font-bold uppercase">INSTRUCTOR</span>
                        <span className="font-bold text-ink-900 text-sm">{activeInstructor.name}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-ink-400 block font-bold uppercase">CURRICULUM</span>
                        <span className="font-bold text-ink-900 text-sm">
                          {formData.modules.length} Modules • {totalLessonsCount} Lessons
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-ink-400 block font-bold uppercase">TUITION</span>
                        <span className="font-bold text-primary-900 text-sm">
                          PKR {formData.fee ? formData.fee.replace(/^PKR\s*/i, '') : '0'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-ink-400 block font-bold uppercase">CAPACITY</span>
                        <span className="font-bold text-emerald-800 text-sm">
                          {formData.capacity} Seats
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Delivery Mode & Meeting / Campus details review */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {(formData.classCategory === 'online' || formData.classCategory === 'hybrid') && (
                    <div className={`p-4 rounded-xl border space-y-1.5 ${formData.enableLiveMeet !== false ? 'bg-emerald-50 border-emerald-200' : 'bg-sand-50 border-sand-200'}`}>
                      <div className="flex items-center justify-between">
                        <span className={`font-bold uppercase tracking-wider text-[10px] flex items-center gap-1 ${formData.enableLiveMeet !== false ? 'text-emerald-900' : 'text-ink-700'}`}>
                          <Video size={12} />
                          {formData.enableLiveMeet !== false
                            ? `Live Class Meeting Link (${formData.meetingPlatform || 'Google Meet'})`
                            : 'Live Online Classes (Google Meet)'}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${formData.enableLiveMeet !== false ? 'text-emerald-800 bg-emerald-100' : 'text-ink-600 bg-sand-200'}`}>
                          {formData.enableLiveMeet !== false
                            ? formData.meetVisibility === 'all_students'
                              ? 'Enabled · All Students'
                              : 'Enabled · Online Only'
                            : 'Disabled'}
                        </span>
                      </div>
                      <div className="text-primary-950 truncate text-xs font-semibold bg-white p-2 rounded-lg border border-sand-200">
                        {formData.enableLiveMeet !== false
                          ? (formData.meetingLink || 'No link configured')
                          : 'Skipped — No live Google Meet links will be shown to students'}
                      </div>
                      {formData.enableLiveMeet !== false && formData.meetingInstructions && (
                        <p className="text-[11px] text-emerald-800">{formData.meetingInstructions}</p>
                      )}
                    </div>
                  )}

                  {(formData.classCategory === 'onsite' || formData.classCategory === 'hybrid') && (
                    <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 space-y-1.5">
                      <span className="text-amber-900 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1">
                        <MapPin size={12} />
                        Physical Campus Classroom Venue
                      </span>
                      <div className="font-bold text-amber-950 text-xs bg-white p-2 rounded-lg border border-amber-200">
                        {formData.campusLocation}
                        {formData.campusRoom && <span className="block text-ink-600 font-normal">{formData.campusRoom}</span>}
                      </div>
                    </div>
                  )}
                </div>

                {/* Handouts & Reading Materials Review */}
                <div className="p-4 bg-sand-50 rounded-xl border border-sand-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-900 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                      <FileText size={13} className="text-primary-800" />
                      Course Handouts &amp; Reading Materials ({formData.resources?.length || 0})
                    </span>
                    <span className="text-[11px] text-ink-500">
                      Downloadable in Student Room
                    </span>
                  </div>
                  {formData.resources?.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {formData.resources.map((r) => (
                        <div key={r.id} className="p-2.5 rounded-lg bg-white border border-sand-200 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 truncate">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-sand-100 text-ink-700">
                              {r.type}
                            </span>
                            <span className="font-medium text-ink-900 truncate">{r.title}</span>
                          </div>
                          <span className="text-[11px] text-ink-400 shrink-0">{r.size}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-500 italic">No downloadable handouts attached.</p>
                  )}
                </div>
              </motion.div>
            )}

            {/* Stepper Footer Controls */}
            <div className="pt-6 border-t border-sand-200 flex items-center justify-between">
              <button
                type="button"
                disabled={currentStep === 1}
                onClick={handleBack}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  currentStep === 1
                    ? 'opacity-30 cursor-not-allowed text-ink-400'
                    : 'text-ink-700 hover:bg-sand-100 border border-sand-200'
                }`}
              >
                <ChevronLeft size={16} />
                Previous Step
              </button>

              <div className="flex items-center gap-3">
                {currentStep < 6 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                  >
                    Continue to Next Step
                    <ChevronRight size={16} />
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={isPublishing}
                      onClick={() => handleFinalSubmit('Draft')}
                      className="px-5 py-3 rounded-xl border border-sand-300 text-ink-700 hover:bg-sand-100 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold transition-colors cursor-pointer"
                    >
                      {isPublishing ? 'Saving...' : 'Save as Draft'}
                    </button>
                    <button
                      type="button"
                      disabled={isPublishing}
                      onClick={() => handleFinalSubmit('Active')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gold-500 hover:bg-gold-400 disabled:opacity-60 disabled:cursor-not-allowed text-primary-950 text-xs font-bold transition-all shadow-md cursor-pointer"
                    >
                      {isPublishing ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                      {isPublishing
                        ? isEditMode
                          ? 'Updating Course...'
                          : 'Publishing Course...'
                        : isEditMode
                        ? 'Update & Save Course'
                        : 'Publish & Launch Course'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Unsaved Changes Confirmation Modal */}
        <AnimatePresence>
          {isExitModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl max-w-md w-full border border-sand-200 p-6 shadow-elevated space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-gold-100 text-gold-800 flex items-center justify-center shrink-0">
                    <AlertCircle size={22} />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-ink-900 text-base">
                      Unsaved Course Changes
                    </h3>
                    <p className="text-xs text-ink-500 mt-0.5">
                      You have changes in progress. How would you like to proceed?
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleFinalSubmit('Active')}
                    className="w-full py-2.5 px-4 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles size={14} />
                    Publish &amp; Leave
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFinalSubmit('Draft')}
                    className="w-full py-2.5 px-4 rounded-xl bg-gold-500 hover:bg-gold-400 text-primary-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Save size={14} />
                    Save as Draft &amp; Leave
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsDirty(false);
                      setIsExitModalOpen(false);
                      navigate('/admin');
                    }}
                    className="w-full py-2 px-4 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    Discard Changes &amp; Leave
                  </button>
                </div>

                <div className="pt-2 border-t border-sand-100 text-center">
                  <button
                    type="button"
                    onClick={() => setIsExitModalOpen(false)}
                    className="text-xs text-ink-500 hover:text-ink-800 font-semibold cursor-pointer"
                  >
                    Cancel, Keep Editing
                  </button>
                </div>
              </motion.div>
            </div>
          )}

          {/* Add / Edit Downloadable Handout & Reading Material Modal */}
          {isAddResourceOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl max-w-lg w-full border border-sand-200 p-6 shadow-elevated space-y-4"
              >
                <div className="flex items-center justify-between border-b border-sand-200 pb-3">
                  <div className="flex items-center gap-2 text-primary-950 font-bold text-base">
                    <FileText size={18} className="text-primary-700" />
                    <span>
                      {editingResourceId
                        ? 'Edit Study Material / Handout'
                        : 'Add Downloadable Handout or Reading Material'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddResourceOpen(false)}
                    className="p-1 rounded-lg text-ink-400 hover:text-ink-800 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveResource} className="space-y-4">
                  {/* Document Title */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1">
                      Handout / Document Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={newResourceData.title}
                      onChange={(e) =>
                        setNewResourceData({ ...newResourceData, title: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 border border-sand-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>

                  {/* Resource Section Heading */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1">
                      Section Heading
                    </label>
                    <input
                      type="text"
                      value={newResourceData.sectionName || ''}
                      onChange={(e) =>
                        setNewResourceData({ ...newResourceData, sectionName: e.target.value })
                      }
                      placeholder="Type a section name or pick one below"
                      className="w-full px-3.5 py-2 border border-sand-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {Array.from(
                        new Set([
                          ...(formData.resources || [])
                            .map((r) => (r.sectionName || r.section_name || '').trim())
                            .filter(Boolean),
                          'Lectures',
                          'Grammar Notes',
                          'Vocabulary',
                          'General Resources',
                        ])
                      ).map((sec) => {
                        const active = (newResourceData.sectionName || '').trim() === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            onClick={() =>
                              setNewResourceData({ ...newResourceData, sectionName: sec })
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-primary-900 text-white'
                                : 'bg-sand-50 border border-sand-200 text-ink-700 hover:bg-sand-100'
                            }`}
                          >
                            {sec}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Format & Size Row */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1">
                        Material Format
                      </label>
                      <select
                        value={newResourceData.type}
                        onChange={(e) =>
                          setNewResourceData({ ...newResourceData, type: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 border border-sand-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      >
                        <option value="pdf">PDF Document (.pdf)</option>
                        <option value="doc">Word Document (.docx / .doc)</option>
                        <option value="slides">Presentation Slides (.pptx / slides)</option>
                        <option value="xls">Spreadsheet / Reference Matrix (.xlsx)</option>
                        <option value="img">Manuscript / Diagram Image (.png / .jpg)</option>
                        <option value="default">Other Reading Material</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1">
                        File Size
                      </label>
                      <input
                        type="text"
                        value={newResourceData.size}
                        onChange={(e) =>
                          setNewResourceData({ ...newResourceData, size: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 border border-sand-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>

                  {/* Upload Local File or Enter Cloud Link */}
                  <div className="space-y-3 pt-2 border-t border-sand-100">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1">
                        Attach File from Computer
                      </label>
                      <label className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-sand-300 hover:border-primary-500 rounded-xl cursor-pointer bg-sand-50/60 hover:bg-primary-50/20 transition-all">
                        {uploadingResourceFile ? (
                          <Loader2 size={18} className="text-primary-700 animate-spin mb-1" />
                        ) : (
                          <Upload size={18} className="text-primary-700 mb-1" />
                        )}
                        <span className="text-xs font-semibold text-ink-800">
                          {uploadingResourceFile
                            ? 'Uploading file to cloud storage...'
                            : newResourceData.storagePath
                            ? 'File uploaded — click to replace'
                            : 'Click to browse and upload file'}
                        </span>
                        <span className="text-[10px] text-ink-400">
                          Saves directly to Supabase Storage (Max 15 MB)
                        </span>
                        <input
                          type="file"
                          disabled={uploadingResourceFile}
                          onChange={handleFileUploadSimulated}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1">
                        Or Cloud / Download Link (Google Drive, Dropbox, PDF URL)
                      </label>
                      <div className="relative">
                        <LinkIcon
                          size={14}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
                        />
                        <input
                          type="url"
                          value={newResourceData.downloadUrl}
                          onChange={(e) =>
                            setNewResourceData({
                              ...newResourceData,
                              downloadUrl: e.target.value,
                            })
                          }
                          placeholder=""
                          className="w-full pl-9 pr-3 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-ink-700 mb-1">
                        Reading Notes / Scope (Optional)
                      </label>
                      <input
                        type="text"
                        value={newResourceData.description}
                        onChange={(e) =>
                          setNewResourceData({
                            ...newResourceData,
                            description: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 text-xs border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>

                  {/* Modal Action Buttons */}
                  <div className="pt-2 flex items-center justify-end gap-2 border-t border-sand-200">
                    <button
                      type="button"
                      onClick={() => setIsAddResourceOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-ink-600 hover:bg-sand-100 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      {editingResourceId ? 'Save Changes' : 'Add Handout / Material'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}

          {/* Quick Create Academic Pathway Modal */}
          {isPathwayModalOpen && (
            <div className="fixed inset-0 bg-primary-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl shadow-xl max-w-sm w-full overflow-hidden border border-sand-200"
              >
                <div className="px-5 py-4 border-b border-sand-100 flex items-center justify-between">
                  <h3 className="font-heading font-bold text-ink-900 text-sm">
                    New Academic Pathway
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsPathwayModalOpen(false)}
                    className="p-1 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-sand-100 transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleCreatePathway} className="p-5 space-y-4">
                  {pathwayFormError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                      {pathwayFormError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-ink-600 mb-1">
                      Pathway Name
                    </label>
                    <input
                      type="text"
                      value={pathwayForm.name}
                      onChange={(e) => setPathwayForm({ ...pathwayForm, name: e.target.value })}
                      required
                      className="w-full px-3 py-2 text-xs sm:text-sm border border-sand-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 font-medium text-ink-900 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink-600 mb-1.5">
                      Structure
                    </label>
                    <div className="grid grid-cols-2 p-1 bg-sand-100/90 rounded-xl border border-sand-200/80">
                      <button
                        type="button"
                        onClick={() =>
                          setPathwayForm({
                            ...pathwayForm,
                            programStructure: 'multi_semester',
                            type: 'cohort',
                            semesters: pathwayForm.semesters || 2,
                          })
                        }
                        className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          pathwayForm.programStructure === 'multi_semester' || pathwayForm.type === 'cohort'
                            ? 'bg-white text-ink-900 shadow-2xs font-bold'
                            : 'text-ink-500 hover:text-ink-800'
                        }`}
                      >
                        Multi-Semester
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPathwayForm({
                            ...pathwayForm,
                            programStructure: 'course_group',
                            type: 'modular',
                            semesters: 0,
                          })
                        }
                        className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          pathwayForm.programStructure !== 'multi_semester' && pathwayForm.type !== 'cohort'
                            ? 'bg-white text-ink-900 shadow-2xs font-bold'
                            : 'text-ink-500 hover:text-ink-800'
                        }`}
                      >
                        Modular Track
                      </button>
                    </div>
                  </div>

                  {(pathwayForm.programStructure === 'multi_semester' || pathwayForm.type === 'cohort') && (
                    <div className="space-y-2.5 p-3 rounded-xl bg-sand-50/80 border border-sand-200/70">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-ink-700">Number of Semesters</span>
                        <input
                          type="number"
                          min="1"
                          max="8"
                          value={pathwayForm.semesters || 2}
                          onChange={(e) =>
                            setPathwayForm({
                              ...pathwayForm,
                              semesters: Math.max(1, Math.min(8, Number(e.target.value) || 2)),
                            })
                          }
                          className="w-16 px-2.5 py-1 text-center text-xs font-bold border border-sand-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-sand-200/60">
                        <div>
                          <span className="text-xs font-semibold text-ink-700 block">Semester Fee (PKR)</span>
                          <span className="text-[10px] text-ink-400">Fixed for all courses in this track</span>
                        </div>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-ink-400">
                            PKR
                          </span>
                          <input
                            type="number"
                            step="1000"
                            min="0"
                            value={pathwayForm.defaultTuitionFee ?? 30000}
                            onChange={(e) =>
                              setPathwayForm({
                                ...pathwayForm,
                                defaultTuitionFee: Number(e.target.value) || 0,
                                semesterFee: Number(e.target.value) || 0,
                              })
                            }
                            placeholder=""
                            className="w-28 pl-10 pr-2.5 py-1 text-right text-xs font-bold border border-sand-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 flex items-center justify-end gap-2 border-t border-sand-100">
                    <button
                      type="button"
                      onClick={() => setIsPathwayModalOpen(false)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-ink-600 hover:bg-sand-100 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                    >
                      Create Pathway
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
