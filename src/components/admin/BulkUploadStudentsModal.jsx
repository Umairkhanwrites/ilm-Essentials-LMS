import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  UploadCloud,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Users,
  Video,
  MapPin,
  CheckSquare,
  Square,
  BookOpen,
  Loader2,
  Info,
  Pencil,
  Trash2,
  Check,
  X,
  Mail,
} from 'lucide-react';
import { generateTemporaryPassword, saveStudent } from '../../services/courseStorage';
import { bulkEnrollStudentsCoursesSupabase } from '../../hooks/useSupabaseData';
import { logAdminActivity } from '../../services/activityHistory';
import { sendLmsEmail } from '../../services/messageTemplates';
import { resolveTimezoneFromLocation } from '../../utils/timezoneResolver';

const TEMPLATE_HEADERS = [
  'full_name',
  'email',
  'phone',
  'gender',
  'city',
  'country',
  'timezone',
  'age',
  'date_of_birth',
  'cnic',
  'guardian_name',
  'guardian_phone',
  'delivery_mode',
  'password',
];

const TEMPLATE_SAMPLE_ROWS = [
  [
    'Ibrahim Qasim',
    'ibrahim.qasim@example.com',
    '+92 300 1234567',
    'male',
    'Lahore',
    'Pakistan',
    'PKT (UTC+5)',
    '25',
    '2001-05-14',
    '35202-1234567-1',
    'Muhammad Qasim',
    '+92 300 7654321',
    'onsite',
    '',
  ],
  [
    'Aisha Siddiqui',
    'aisha.siddiqui@example.com',
    '+92 321 9876543',
    'female',
    'Karachi',
    'Pakistan',
    'PKT (UTC+5)',
    '24',
    '2002-09-22',
    '',
    'Tariq Siddiqui',
    '+92 321 1122334',
    'online',
    '',
  ],
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * RFC-4180 compliant CSV parser (handles quoted commas, escaped quotes, UTF-8 BOM, CRLF/LF)
 */
function parseCsvText(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell !== ''));
}

function normalizeHeaderKey(rawHeader) {
  const h = String(rawHeader || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  const aliases = {
    full_name: 'full_name',
    name: 'full_name',
    student_name: 'full_name',
    email: 'email',
    email_address: 'email',
    phone: 'phone',
    whatsapp: 'phone',
    mobile: 'phone',
    whatsapp_number: 'phone',
    mobile_number: 'phone',
    phone_number: 'phone',
    gender: 'gender',
    sex: 'gender',
    section: 'gender',
    city: 'city',
    country: 'country',
    timezone: 'timezone',
    time_zone: 'timezone',
    age: 'age',
    student_age: 'age',
    years: 'age',
    date_of_birth: 'date_of_birth',
    dob: 'date_of_birth',
    birth_date: 'date_of_birth',
    cnic: 'cnic',
    national_id: 'cnic',
    id_number: 'cnic',
    guardian_name: 'guardian_name',
    emergency_contact_name: 'guardian_name',
    guardian: 'guardian_name',
    guardian_phone: 'guardian_phone',
    emergency_contact_phone: 'guardian_phone',
    emergency_phone: 'guardian_phone',
    delivery_mode: 'delivery_mode',
    mode: 'delivery_mode',
    group: 'delivery_mode',
    attendance_mode: 'delivery_mode',
    format: 'delivery_mode',
    password: 'password',
    temp_password: 'password',
    notes: 'notes',
    note: 'notes',
    comments: 'notes',
    remarks: 'notes',
  };

  return aliases[h] || h;
}

const KNOWN_TEMPLATE_KEYS = new Set([
  'full_name',
  'email',
  'phone',
  'gender',
  'city',
  'country',
  'timezone',
  'age',
  'date_of_birth',
  'cnic',
  'guardian_name',
  'guardian_phone',
  'delivery_mode',
  'password',
  'notes',
]);

const MAPPING_FIELD_OPTIONS = [
  { value: 'full_name', label: 'Full Name *' },
  { value: 'email', label: 'Email Address *' },
  { value: 'phone', label: 'WhatsApp / Phone' },
  { value: 'gender', label: 'Gender' },
  { value: 'age', label: 'Age' },
  { value: 'date_of_birth', label: 'Date of Birth' },
  { value: 'cnic', label: 'CNIC / National ID' },
  { value: 'city', label: 'City' },
  { value: 'country', label: 'Country' },
  { value: 'timezone', label: 'Timezone' },
  { value: 'guardian_name', label: 'Guardian Name' },
  { value: 'guardian_phone', label: 'Guardian Phone' },
  { value: 'delivery_mode', label: 'Delivery Group (Online/On-site)' },
  { value: 'password', label: 'Password' },
  { value: 'notes', label: 'Save to Student Notes' },
  { value: '__ignore__', label: 'Ignore Column' },
];

function inferFieldFromHeader(rawHeader) {
  const exact = normalizeHeaderKey(rawHeader);
  if (KNOWN_TEMPLATE_KEYS.has(exact)) return exact;

  const text = String(rawHeader || '').toLowerCase();
  if (!text.trim()) return '__ignore__';

  // Guardian / emergency checks FIRST so "guardian phone" / "guardian name" don't match student phone/name
  if (/(guardian|parent|father|emergency)/.test(text)) {
    if (/(phone|mobile|whatsapp|contact|number|cell|tel)/.test(text)) return 'guardian_phone';
    if (/(name|person)/.test(text)) return 'guardian_name';
  }
  if (/(e-?mail)/.test(text)) return 'email';
  if (/(full.?name|student.?name|your.?name|applicant.?name|\bname\b)/.test(text)) return 'full_name';
  if (/(whatsapp|mobile|phone|cell|contact.?no|contact.?number|tel)/.test(text)) return 'phone';
  if (/(gender|sex|brother|sister)/.test(text)) return 'gender';
  if (/(date.?of.?birth|\bdob\b|birth.?date|birthday)/.test(text)) return 'date_of_birth';
  if (/(\bage\b|years.?old)/.test(text)) return 'age';
  if (/(cnic|nic\b|national.?id|identity.?no|b-?form|passport)/.test(text)) return 'cnic';
  if (/(time.?zone|\btz\b)/.test(text)) return 'timezone';
  if (/(\bcity\b|town|residence)/.test(text)) return 'city';
  if (/(country|nation)/.test(text)) return 'country';
  if (/(delivery|online|on-?site|campus|attendance.?mode|class.?mode|study.?mode|\bmode\b|\bgroup\b|\bformat\b)/.test(text)) {
    return 'delivery_mode';
  }
  if (/(password|passcode)/.test(text)) return 'password';
  if (/(\bnotes?\b|remarks?|comments?)/.test(text)) return 'notes';

  // Any unrecognized extra column defaults to saving into Student Notes
  return 'notes';
}

function autoDetectColumnMapping(rawHeaders, dataRows) {
  const usedSingleFields = new Set();
  const mapping = rawHeaders.map((h) => {
    const inferred = inferFieldFromHeader(h);
    if (inferred === 'notes' || inferred === '__ignore__') return inferred;
    if (usedSingleFields.has(inferred)) return 'notes';
    usedSingleFields.add(inferred);
    return inferred;
  });

  // Fallback content-based detection: if email wasn't matched by header, scan sample values
  if (!usedSingleFields.has('email') && Array.isArray(dataRows) && dataRows.length > 0) {
    const sample = dataRows.slice(0, 8);
    for (let colIdx = 0; colIdx < rawHeaders.length; colIdx++) {
      if (mapping[colIdx] !== 'notes') continue;
      const nonEmpty = sample.map((r) => String(r[colIdx] || '').trim()).filter(Boolean);
      if (nonEmpty.length > 0 && nonEmpty.filter((v) => EMAIL_REGEX.test(v)).length >= Math.ceil(nonEmpty.length * 0.6)) {
        mapping[colIdx] = 'email';
        usedSingleFields.add('email');
        break;
      }
    }
  }

  return mapping;
}

function buildRowsFromMapping(rawHeaders, dataRows, mapping, existingStudentByEmail) {
  const batchStamp = Date.now();
  const rawRows = (dataRows || []).map((cells, idx) => {
    const obj = {};
    const noteLines = [];

    mapping.forEach((fieldKey, colIdx) => {
      if (!fieldKey || fieldKey === '__ignore__') return;
      const val = String(cells[colIdx] ?? '').trim();
      if (!val) return;

      if (fieldKey === 'notes') {
        const rawLabel = String(rawHeaders[colIdx] || '').trim();
        const normLabel = normalizeHeaderKey(rawLabel);
        if (normLabel === 'notes') {
          noteLines.push(val);
        } else if (rawLabel) {
          noteLines.push(`${rawLabel}: ${val}`);
        } else {
          noteLines.push(val);
        }
      } else if (!obj[fieldKey]) {
        obj[fieldKey] = val;
      }
    });

    const rowNumber = idx + 2;
    const rawDob = String(obj.date_of_birth || '').trim();
    const validDob = /^\d{4}-\d{2}-\d{2}$/.test(rawDob) ? rawDob : '';
    const rawAge = String(obj.age || '').trim().replace(/[^0-9.]/g, '');
    const parsedAge =
      rawAge && !isNaN(Number(rawAge))
        ? Math.max(1, Math.min(120, Math.round(Number(rawAge))))
        : null;

    return {
      uid: `row_${batchStamp}_${idx}`,
      rowNumber,
      fullName: String(obj.full_name || '').trim(),
      email: String(obj.email || '').trim().toLowerCase(),
      phone: String(obj.phone || '').trim(),
      gender: normalizeGenderValue(obj.gender),
      city: String(obj.city || '').trim(),
      country: String(obj.country || '').trim(),
      timezone:
        String(obj.timezone || '').trim() ||
        resolveTimezoneFromLocation(obj.city, obj.country),
      age: parsedAge,
      dateOfBirth: validDob,
      cnic: String(obj.cnic || '').trim(),
      guardianName: String(obj.guardian_name || '').trim(),
      guardianPhone: String(obj.guardian_phone || '').trim(),
      rawDeliveryMode: String(obj.delivery_mode || '').trim(),
      password: String(obj.password || '').trim(),
      notes: noteLines.join('\n'),
    };
  });

  return revalidateRows(rawRows, existingStudentByEmail);
}

function normalizeGenderValue(val) {
  const v = String(val || '').trim().toLowerCase();
  if (!v) return '';
  if (['male', 'm', 'brother', 'brothers'].includes(v)) return 'male';
  if (['female', 'f', 'sister', 'sisters'].includes(v)) return 'female';
  return '';
}

function normalizeDeliveryModeValue(val, fallback = 'online') {
  const v = String(val || '').trim().toLowerCase();
  if (!v) return fallback;
  if (['onsite', 'on-site', 'on site', 'campus', 'in-person', 'in person'].includes(v)) {
    return 'onsite';
  }
  if (['online', 'live-online', 'remote', 'zoom', 'meet'].includes(v)) {
    return 'online';
  }
  return fallback;
}

function revalidateRows(rawRows, existingStudentByEmail) {
  const seenEmails = new Set();
  return rawRows.map((row) => {
    const fullName = String(row.fullName || '').trim();
    const email = String(row.email || '').trim().toLowerCase();
    const errors = [];

    if (!fullName) errors.push('Missing full_name');
    if (!email) errors.push('Missing email');
    else if (!EMAIL_REGEX.test(email)) errors.push('Invalid email format');
    else if (seenEmails.has(email)) errors.push('Duplicate email in sheet');

    if (email) seenEmails.add(email);

    const existingStudent = email ? existingStudentByEmail.get(email) || null : null;

    return {
      ...row,
      fullName,
      email,
      existingStudent,
      alreadyExists: Boolean(existingStudent),
      errors,
      isValid: errors.length === 0,
    };
  });
}

export default function BulkUploadStudentsModal({
  isOpen,
  onClose,
  existingStudents = [],
  pathways = [],
  courses = [],
  batches = [],
  academicYears = [],
  onEnrollStudent,
  onComplete,
}) {
  const fileInputRef = useRef(null);

  const [fileName, setFileName] = useState('');
  const [csvRawHeaders, setCsvRawHeaders] = useState([]);
  const [csvRawDataRows, setCsvRawDataRows] = useState([]);
  const [columnMapping, setColumnMapping] = useState([]);
  const [parsedRows, setParsedRows] = useState([]);
  const [parseError, setParseError] = useState('');

  // Staging review controls (filter, inline edit)
  const [reviewFilter, setReviewFilter] = useState('all'); // 'all' | 'new' | 'overlap' | 'invalid'
  const [editingRowUid, setEditingRowUid] = useState(null);
  const [editDraft, setEditDraft] = useState(null);

  // Optional auto-enrollment & automated email settings
  const [autoEnroll, setAutoEnroll] = useState(true);
  const [sendWelcomeEmails, setSendWelcomeEmails] = useState(true);
  const [retryingEmails, setRetryingEmails] = useState(false);
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedPathwayId, setSelectedPathwayId] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);
  const [defaultDeliveryMode, setDefaultDeliveryMode] = useState('');

  // Import execution state
  const [isImporting, setIsImporting] = useState(false);
  const [importPhase, setImportPhase] = useState(''); // 'accounts' | 'enrolling' | 'emails'
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [importSummary, setImportSummary] = useState(null); // { created, existingMatched, enrolled, failed, credentialsRows, errors }

  // Warn admin before accidentally closing or refreshing tab while bulk import is running
  useEffect(() => {
    if (!isImporting) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isImporting]);

  useEffect(() => {
    if (!isOpen) return;
    setFileName('');
    setCsvRawHeaders([]);
    setCsvRawDataRows([]);
    setColumnMapping([]);
    setParsedRows([]);
    setParseError('');
    setReviewFilter('all');
    setEditingRowUid(null);
    setEditDraft(null);
    setImportSummary(null);
    setImportPhase('');
    setProgress({ done: 0, total: 0 });
    setIsImporting(false);
    setSelectedYear('');
    setSelectedPathwayId('');
    setSelectedCohortId('');
    setSelectedSemester('');
    setSelectedCourseIds([]);
    setDefaultDeliveryMode('');
  }, [isOpen]);

  const existingStudentByEmail = useMemo(() => {
    const map = new Map();
    (existingStudents || []).forEach((s) => {
      const em = String(s.email || '').trim().toLowerCase();
      if (em) map.set(em, s);
    });
    return map;
  }, [existingStudents]);

  // Re-evaluate overlap matches if existingStudents list updates while page is open
  useEffect(() => {
    setParsedRows((prev) => (prev.length > 0 ? revalidateRows(prev, existingStudentByEmail) : prev));
  }, [existingStudentByEmail]);

  const activePathwayObj = useMemo(
    () => pathways.find((p) => p.id === selectedPathwayId || p.slug === selectedPathwayId) || null,
    [pathways, selectedPathwayId]
  );

  const isCohortPathway = useMemo(() => {
    if (!selectedPathwayId) return false;
    if (!activePathwayObj) return selectedPathwayId === 'foundations';
    return (
      activePathwayObj.type === 'cohort' ||
      activePathwayObj.programStructure === 'multi_semester' ||
      activePathwayObj.id === 'foundations' ||
      activePathwayObj.slug === 'foundations'
    );
  }, [activePathwayObj, selectedPathwayId]);

  const availableYears = useMemo(() => {
    const yrs = new Set();
    (academicYears || []).forEach((y) => {
      const n = Number(y);
      if (!isNaN(n) && n > 2000) yrs.add(n);
    });
    (courses || []).forEach((c) => {
      const y = Number(c.academic_year || c.year);
      if (!isNaN(y) && y > 2000) yrs.add(y);
    });
    (batches || []).forEach((b) => {
      const y = Number(b.academic_year || b.year);
      if (!isNaN(y) && y > 2000) yrs.add(y);
    });
    if (yrs.size === 0) yrs.add(2026);
    return Array.from(yrs).sort((a, b) => a - b);
  }, [academicYears, courses, batches]);

  const matchesSelectedYear = (item) => {
    if (!selectedYear) return true;
    const target = Number(selectedYear);
    const y = item?.academic_year || item?.year;
    if (y) return Number(y) === target;
    if (item?.startDate || item?.start_date) {
      const dy = new Date(item.startDate || item.start_date).getFullYear();
      if (!isNaN(dy)) return dy === target;
    }
    if (item?.name) {
      const match = String(item.name).match(/\b(20\d{2})\b/);
      if (match) return Number(match[1]) === target;
    }
    return target === 2026;
  };

  const pathwayCourses = useMemo(() => {
    if (!selectedPathwayId) return [];
    const pid = selectedPathwayId.toLowerCase();
    const pSlug = (activePathwayObj?.slug || '').toLowerCase();
    return courses.filter((c) => {
      const cid = (c.pathway_id || c.category || '').toLowerCase();
      const matchesPath = cid === pid || (pSlug && cid === pSlug);
      return matchesPath && matchesSelectedYear(c);
    });
  }, [courses, selectedPathwayId, activePathwayObj, selectedYear]);

  const availableSemesters = useMemo(() => {
    if (!selectedPathwayId) return [];
    const semSet = new Set();
    const declaredCount = Number(activePathwayObj?.semesters) || 1;
    for (let i = 1; i <= declaredCount; i++) semSet.add(i);
    pathwayCourses.forEach((c) => {
      const n = Number(c.semester_number) || parseInt(String(c.semester || '1').replace(/\D/g, ''), 10) || 1;
      semSet.add(n);
    });
    return Array.from(semSet).sort((a, b) => a - b);
  }, [selectedPathwayId, activePathwayObj, pathwayCourses]);

  const cohortSemesterCourses = useMemo(() => {
    if (!isCohortPathway || !selectedSemester) return [];
    return pathwayCourses.filter((c) => {
      const n = Number(c.semester_number) || parseInt(String(c.semester || '1').replace(/\D/g, ''), 10) || 1;
      return n === Number(selectedSemester);
    });
  }, [isCohortPathway, pathwayCourses, selectedSemester]);

  const effectiveCourseIds = !selectedPathwayId
    ? []
    : isCohortPathway
    ? cohortSemesterCourses.map((c) => c.id)
    : selectedCourseIds;

  const pathwayBatches = useMemo(() => {
    if (!selectedPathwayId) return [];
    const pid = selectedPathwayId.toLowerCase();
    return (batches || []).filter(
      (b) =>
        (b.pathway_id || '').toLowerCase() === pid &&
        b.status !== 'archived' &&
        b.status !== 'completed' &&
        matchesSelectedYear(b)
    );
  }, [batches, selectedPathwayId, selectedYear]);

  useEffect(() => {
    setSelectedCohortId('');
    setSelectedSemester('');
    setSelectedCourseIds([]);
  }, [selectedPathwayId, selectedYear]);

  const handleDownloadTemplate = () => {
    downloadCsvFile('ilm_students_upload_template.csv', TEMPLATE_HEADERS, TEMPLATE_SAMPLE_ROWS);
  };

  const handleFileSelected = (file) => {
    if (!file) return;
    setParseError('');
    setImportSummary(null);

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setParseError('Please upload a .csv file. In Excel or Google Sheets, choose "Download / Save As → CSV (.csv)".');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const matrix = parseCsvText(ev.target?.result || '');
        if (matrix.length < 2) {
          setParseError('The CSV file appears empty or only contains headers. Please add at least one student row.');
          setParsedRows([]);
          return;
        }

        const rawHeaders = matrix[0].map((h) => String(h || '').trim());
        const dataRows = matrix.slice(1);
        const detectedMapping = autoDetectColumnMapping(rawHeaders, dataRows);

        setFileName(file.name);
        setCsvRawHeaders(rawHeaders);
        setCsvRawDataRows(dataRows);
        setColumnMapping(detectedMapping);
        setReviewFilter('all');
        setEditingRowUid(null);
        setEditDraft(null);
        setParsedRows(buildRowsFromMapping(rawHeaders, dataRows, detectedMapping, existingStudentByEmail));
      } catch (err) {
        setParseError(`Failed to parse CSV file: ${err?.message || 'Unknown error'}`);
        setParsedRows([]);
        setCsvRawHeaders([]);
        setCsvRawDataRows([]);
        setColumnMapping([]);
      }
    };
    reader.readAsText(file);
  };

  const handleChangeColumnMapping = (colIdx, nextField) => {
    const nextMapping = columnMapping.map((field, idx) => {
      if (idx === colIdx) return nextField;
      // Ensure single-value LMS fields aren't mapped to two columns simultaneously
      if (nextField !== 'notes' && nextField !== '__ignore__' && field === nextField) {
        return 'notes';
      }
      return field;
    });
    setColumnMapping(nextMapping);
    setEditingRowUid(null);
    setEditDraft(null);
    setParsedRows(buildRowsFromMapping(csvRawHeaders, csvRawDataRows, nextMapping, existingStudentByEmail));
  };

  const missingRequiredMappings = useMemo(() => {
    if (csvRawHeaders.length === 0) return [];
    const missing = [];
    if (!columnMapping.includes('full_name')) missing.push('Full Name');
    if (!columnMapping.includes('email')) missing.push('Email Address');
    return missing;
  }, [csvRawHeaders, columnMapping]);

  const notesMappedHeaders = useMemo(() => {
    return csvRawHeaders.filter((_, idx) => columnMapping[idx] === 'notes');
  }, [csvRawHeaders, columnMapping]);

  const validRows = useMemo(() => parsedRows.filter((r) => r.isValid), [parsedRows]);
  const newRows = useMemo(() => validRows.filter((r) => !r.alreadyExists), [validRows]);
  const overlappingRows = useMemo(() => validRows.filter((r) => r.alreadyExists), [validRows]);
  const invalidRows = useMemo(() => parsedRows.filter((r) => !r.isValid), [parsedRows]);

  const displayedRows = useMemo(() => {
    if (reviewFilter === 'new') return newRows;
    if (reviewFilter === 'overlap') return overlappingRows;
    if (reviewFilter === 'invalid') return invalidRows;
    return parsedRows;
  }, [parsedRows, newRows, overlappingRows, invalidRows, reviewFilter]);

  // Rows that will actually be processed when Import is clicked
  const actionableRows = autoEnroll ? validRows : newRows;

  // Inline edit / delete handlers for staged rows before final import
  const handleStartEditRow = (row) => {
    setEditingRowUid(row.uid);
    setEditDraft({
      fullName: row.fullName || '',
      email: row.email || '',
      phone: row.phone || '',
      rawDeliveryMode: row.rawDeliveryMode || '',
    });
  };

  const handleCancelEditRow = () => {
    setEditingRowUid(null);
    setEditDraft(null);
  };

  const handleSaveEditRow = (uid) => {
    if (!editDraft) return;
    setParsedRows((prev) =>
      revalidateRows(
        prev.map((r) =>
          r.uid === uid
            ? {
                ...r,
                fullName: editDraft.fullName,
                email: editDraft.email,
                phone: editDraft.phone,
                rawDeliveryMode: editDraft.rawDeliveryMode,
              }
            : r
        ),
        existingStudentByEmail
      )
    );
    setEditingRowUid(null);
    setEditDraft(null);
  };

  const handleDeleteRow = (uid) => {
    if (editingRowUid === uid) {
      setEditingRowUid(null);
      setEditDraft(null);
    }
    setParsedRows((prev) => revalidateRows(prev.filter((r) => r.uid !== uid), existingStudentByEmail));
  };

  const handleRemoveAllInvalid = () => {
    setEditingRowUid(null);
    setEditDraft(null);
    setParsedRows((prev) => revalidateRows(prev.filter((r) => r.isValid), existingStudentByEmail));
    if (reviewFilter === 'invalid') setReviewFilter('all');
  };

  const toggleCourse = (courseId) => {
    setSelectedCourseIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const allPathwayCoursesSelected =
    pathwayCourses.length > 0 && pathwayCourses.every((c) => selectedCourseIds.includes(c.id));

  const handleToggleAllPathwayCourses = () => {
    const allIds = pathwayCourses.map((c) => c.id);
    setSelectedCourseIds(allPathwayCoursesSelected ? [] : allIds);
  };

  const handleStartImport = async () => {
    if (actionableRows.length === 0) return;
    if (autoEnroll) {
      if (!selectedPathwayId) {
        setParseError('Please select an Academic Pathway, or uncheck "Also enroll uploaded students".');
        return;
      }
      if (effectiveCourseIds.length === 0) {
        setParseError(
          isCohortPathway
            ? !selectedSemester
              ? 'Please select a Semester to enroll students into.'
              : `No courses exist in Semester ${selectedSemester} of this pathway yet.`
            : 'Please select at least one course to enroll students into, or uncheck "Also enroll uploaded students".'
        );
        return;
      }
      if (!defaultDeliveryMode && actionableRows.some((r) => !r.rawDeliveryMode)) {
        setParseError('Please select a Default Student Group (Online or On-site) for rows without a delivery_mode.');
        return;
      }
    }
    setEditingRowUid(null);
    setEditDraft(null);
    setParseError('');
    setIsImporting(true);
    setProgress({ done: 0, total: actionableRows.length });

    const selectedCourseTitles = isCohortPathway
      ? `${activePathwayObj?.name || 'Ilm Foundations'} — Semester ${selectedSemester} (${effectiveCourseIds.length} courses)`
      : courses
          .filter((c) => effectiveCourseIds.includes(c.id))
          .map((c) => c.title)
          .join('; ');

    let created = 0;
    let existingMatched = 0;
    let enrolled = 0;
    let failed = 0;
    let emailsSent = 0;
    const failedEmailPayloads = [];
    const errors = [];
    const credentialsRows = [];
    const createdStudentIds = [];
    const createdEnrollmentIds = [];
    const provisionedForEnroll = []; // { studentId, deliveryMode }
    const queuedEmails = [];
    const portalUrl = `${window.location.origin}/login`;

    // ========================================================================
    // PHASE 1: Provision new accounts / match existing accounts (concurrency 5)
    // ========================================================================
    setImportPhase('accounts');
    setProgress({ done: 0, total: actionableRows.length });

    const ACCOUNT_BATCH_SIZE = 5;
    for (let i = 0; i < actionableRows.length; i += ACCOUNT_BATCH_SIZE) {
      const slice = actionableRows.slice(i, i + ACCOUNT_BATCH_SIZE);
      await Promise.all(
        slice.map(async (row) => {
          const effectiveMode = normalizeDeliveryModeValue(row.rawDeliveryMode, defaultDeliveryMode);

          try {
            let studentId = null;
            let rollNo = '';
            let credPasswordText = '';
            let displayName = row.fullName;
            let displayPhone = row.phone;

            if (row.alreadyExists && row.existingStudent?.id) {
              // Overlapping account: DO NOT create a duplicate or overwrite existing profile/password — only enroll
              studentId = row.existingStudent.id;
              rollNo = row.existingStudent.rollNumber || row.existingStudent.roll_number || '';
              displayName = row.existingStudent.name || row.fullName;
              displayPhone = row.existingStudent.phone || row.phone;
              credPasswordText = '(Existing account — password unchanged)';
              existingMatched++;
            } else {
              const tempPass =
                row.password && row.password.length >= 6
                  ? row.password
                  : generateTemporaryPassword();

              const saved = await saveStudent({
                name: row.fullName,
                email: row.email,
                phone: row.phone,
                gender: row.gender || null,
                city: row.city || null,
                country: row.country || null,
                timezone:
                  row.timezone ||
                  resolveTimezoneFromLocation(row.city, row.country) ||
                  null,
                age: row.age ?? null,
                date_of_birth: row.dateOfBirth || null,
                cnic: row.cnic || null,
                guardian_name: row.guardianName || null,
                guardian_phone: row.guardianPhone || null,
                notes: row.notes || null,
                password: tempPass,
                mustChangePassword: true,
              });

              studentId = saved?.id;
              if (!studentId) {
                throw new Error('Account provisioning did not return a valid student ID.');
              }
              rollNo = saved?.rollNumber || saved?.roll_number || '';
              credPasswordText = saved?.temporaryPassword || tempPass;
              created++;
              createdStudentIds.push(studentId);
            }

            if (autoEnroll && effectiveCourseIds.length > 0) {
              provisionedForEnroll.push({ studentId, deliveryMode: effectiveMode });
            }

            credentialsRows.push([
              rollNo,
              displayName,
              row.email,
              displayPhone,
              credPasswordText,
              autoEnroll ? (effectiveMode === 'onsite' ? 'On-site' : 'Online') : 'Unenrolled',
              autoEnroll ? selectedCourseTitles : '',
              portalUrl,
            ]);

            if (sendWelcomeEmails && row.email) {
              const isExisting = Boolean(row.alreadyExists && row.existingStudent?.id);
              queuedEmails.push({
                to: row.email,
                templateKey: isExisting ? 'email_enrollment_confirmation' : 'email_student_welcome',
                variables: {
                  student_name: displayName,
                  roll_number: rollNo || 'Assigned',
                  email: row.email,
                  temporary_password: isExisting ? '' : credPasswordText,
                  program_name: autoEnroll ? (selectedCourseTitles || activePathwayObj?.name || 'Ilm Essentials') : 'Ilm Essentials',
                  course_title: autoEnroll ? selectedCourseTitles : '',
                  delivery_group: autoEnroll ? (effectiveMode === 'onsite' ? 'On-site Group' : 'Online Group') : 'Student Portal',
                  portal_url: portalUrl,
                },
              });
            }
          } catch (err) {
            failed++;
            errors.push(`Row ${row.rowNumber} (${row.email}): ${err?.message || 'Failed'}`);
          } finally {
            setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
          }
        })
      );
    }

    // ========================================================================
    // PHASE 2: Bulk enroll all provisioned students in 1 batched DB upsert
    // ========================================================================
    if (autoEnroll && effectiveCourseIds.length > 0 && provisionedForEnroll.length > 0) {
      setImportPhase('enrolling');
      setProgress({ done: 0, total: provisionedForEnroll.length });
      const bulkEnrRes = await bulkEnrollStudentsCoursesSupabase({
        items: provisionedForEnroll,
        pathwayId: activePathwayObj?.id || selectedPathwayId,
        courseIds: effectiveCourseIds,
        cohortId: selectedCohortId || null,
      });
      if (bulkEnrRes?.success) {
        enrolled = provisionedForEnroll.length;
        if (Array.isArray(bulkEnrRes.enrollments)) {
          bulkEnrRes.enrollments.forEach((e) => {
            if (e?.id) createdEnrollmentIds.push(e.id);
          });
        }
      } else {
        // Fallback to individual enroll if bulk call failed unexpectedly
        for (const item of provisionedForEnroll) {
          if (!onEnrollStudent) continue;
          const singleRes = await onEnrollStudent({
            studentId: item.studentId,
            pathwayId: activePathwayObj?.id || selectedPathwayId,
            courseIds: effectiveCourseIds,
            cohortId: selectedCohortId || null,
            deliveryMode: item.deliveryMode,
            skipActivityLog: true,
          });
          if (singleRes?.success !== false) {
            enrolled++;
            if (Array.isArray(singleRes?.enrollments)) {
              singleRes.enrollments.forEach((e) => {
                if (e?.id) createdEnrollmentIds.push(e.id);
              });
            }
          } else {
            errors.push(`Enrollment failed for ${item.studentId}: ${singleRes?.error || 'Error'}`);
          }
        }
      }
      setProgress({ done: provisionedForEnroll.length, total: provisionedForEnroll.length });
    }

    // Record a single grouped, reversible batch entry in Admin Activity History BEFORE sending emails
    // so accounts + enrollments are 100% persisted even if email delivery is interrupted
    if (created > 0 || existingMatched > 0 || createdEnrollmentIds.length > 0) {
      await logAdminActivity({
        category: 'students',
        actionType: 'bulk_import',
        entityType: 'bulk_students',
        summary: `Bulk CSV import (${fileName || 'sheet'}): ${created} new${
          existingMatched > 0 ? `, ${existingMatched} existing enrolled` : ''
        }${
          autoEnroll && createdEnrollmentIds.length > 0
            ? `, ${createdEnrollmentIds.length} enrollments in ${selectedCourseTitles || 'selected courses'}`
            : ''
        }`,
        metadata: {
          fileName: fileName || '',
          createdCount: created,
          existingMatchedCount: existingMatched,
          enrolledStudentsCount: enrolled,
          enrollmentRowsCount: createdEnrollmentIds.length,
          courses: selectedCourseTitles,
        },
        afterSnapshot: {
          created_student_ids: createdStudentIds,
          created_enrollment_ids: createdEnrollmentIds,
        },
        isReversible: createdStudentIds.length > 0 || createdEnrollmentIds.length > 0,
      });
    }

    // ========================================================================
    // PHASE 3: Send welcome emails in gentle paced batches (protects SMTP)
    // ========================================================================
    if (queuedEmails.length > 0) {
      setImportPhase('emails');
      setProgress({ done: 0, total: queuedEmails.length });
      const EMAIL_BATCH_SIZE = 2;
      for (let i = 0; i < queuedEmails.length; i += EMAIL_BATCH_SIZE) {
        const emailSlice = queuedEmails.slice(i, i + EMAIL_BATCH_SIZE);
        await Promise.all(
          emailSlice.map(async (emailPayload) => {
            try {
              const emailRes = await sendLmsEmail(emailPayload);
              if (emailRes?.success) {
                if (!emailRes.skipped) emailsSent++;
              } else {
                failedEmailPayloads.push({
                  ...emailPayload,
                  error: emailRes?.error || 'Email delivery failed',
                });
              }
            } catch (emailErr) {
              failedEmailPayloads.push({
                ...emailPayload,
                error: emailErr?.message || 'Email delivery failed',
              });
            } finally {
              setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
            }
          })
        );
        if (i + EMAIL_BATCH_SIZE < queuedEmails.length) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    }

    setImportSummary({
      created,
      existingMatched,
      enrolled,
      failed,
      emailsSent,
      failedEmailPayloads,
      credentialsRows,
      errors,
    });
    setImportPhase('');
    setIsImporting(false);
    if (onComplete) {
      await onComplete();
    }
  };

  const handleRetryFailedEmails = async () => {
    if (!importSummary?.failedEmailPayloads?.length || retryingEmails) return;
    setRetryingEmails(true);
    let newlySent = 0;
    const stillFailed = [];

    for (const item of importSummary.failedEmailPayloads) {
      const res = await sendLmsEmail({
        to: item.to,
        templateKey: item.templateKey,
        variables: item.variables,
      });
      if (res?.success) {
        newlySent++;
      } else {
        stillFailed.push({ ...item, error: res?.error || 'Email delivery failed' });
      }
    }

    setImportSummary((prev) =>
      prev
        ? {
            ...prev,
            emailsSent: (prev.emailsSent || 0) + newlySent,
            failedEmailPayloads: stillFailed,
          }
        : prev
    );
    setRetryingEmails(false);
  };

  const handleDownloadCredentials = () => {
    if (!importSummary?.credentialsRows?.length) return;
    const today = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
      `ilm_student_credentials_${today}.csv`,
      [
        'Roll Number',
        'Full Name',
        'Email',
        'WhatsApp / Phone',
        'Temporary Password',
        'Delivery Group',
        'Enrolled Courses',
        'Portal Login URL',
      ],
      importSummary.credentialsRows
    );
  };

  if (isOpen === false) return null;

  return (
    <div className="bg-white rounded-2xl border border-sand-200 shadow-xs overflow-hidden">
      {/* Page Header */}
      <div className="px-6 py-5 bg-sand-50/70 border-b border-sand-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-primary-900 mb-2 cursor-pointer disabled:opacity-40 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Students</span>
          </button>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary-100 text-primary-900 flex items-center justify-center shrink-0">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-heading font-bold text-ink-900 tracking-tight">
                Bulk Upload Students (CSV Sheet)
              </h2>
              <p className="text-xs text-ink-500 mt-0.5">
                Import dozens of students at once, auto-generate Roll Numbers &amp; passwords, and optionally enroll them.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Page Body */}
      <div className="p-6 space-y-6">
          {/* Step 1: Instructions & Download Template */}
          <div className="p-4 rounded-xl bg-primary-50/50 border border-primary-200/70 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <Info size={15} className="text-primary-800 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-primary-950">Step 1: Prepare Your Student Sheet (CSV Format)</h4>
                  <p className="text-[11px] text-primary-900/80 mt-0.5">
                    Download the template below, open it in Excel or Google Sheets, replace the 2 sample rows with your students, and save/export as <strong>.csv</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-primary-900 text-primary-900 hover:text-white border border-primary-300 text-xs font-bold transition-colors shrink-0 cursor-pointer shadow-2xs"
              >
                <Download size={13} />
                Download CSV Template
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] bg-white/80 rounded-lg p-3 border border-primary-100">
              <div>
                <span className="font-bold text-ink-800 block mb-0.5">Required Columns:</span>
                <code className="text-[10px] bg-sand-100 px-1.5 py-0.5 rounded font-semibold text-primary-900">full_name</code>{' '}
                <code className="text-[10px] bg-sand-100 px-1.5 py-0.5 rounded font-semibold text-primary-900">email</code>
              </div>
              <div>
                <span className="font-bold text-ink-800 block mb-0.5">Optional Columns:</span>
                <span className="text-ink-600">
                  <code>phone</code>, <code>gender</code> (<code>male</code>/<code>female</code>), <code>city</code>, <code>country</code>, <code>timezone</code>, <code>age</code>, <code>date_of_birth</code> (<code>YYYY-MM-DD</code>), <code>cnic</code>, <code>guardian_name</code>, <code>guardian_phone</code>, <code>delivery_mode</code> (<code>online</code>/<code>onsite</code>), <code>password</code> (auto-generated if blank), <code>notes</code>.
                </span>
                <span className="block text-[10px] text-primary-800 font-semibold mt-1">
                  Any additional columns in your sheet are automatically saved inside each student&apos;s Notes.
                </span>
              </div>
            </div>
          </div>

          {parseError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Completion Summary View */}
          {importSummary ? (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={22} className="text-emerald-700" />
                  <div>
                    <h4 className="text-sm font-bold text-emerald-950">Bulk Import Completed</h4>
                    <p className="text-xs text-emerald-800">
                      Download the credentials sheet below to share Roll Numbers &amp; temporary passwords with your students.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  <div className="bg-white rounded-xl p-3 border border-emerald-200/70">
                    <div className="text-[10px] font-bold uppercase text-ink-400">New Accounts</div>
                    <div className="text-lg font-bold text-emerald-800">{importSummary.created}</div>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-emerald-200/70">
                    <div className="text-[10px] font-bold uppercase text-ink-400">Existing (Enrolled Only)</div>
                    <div className="text-lg font-bold text-amber-700">{importSummary.existingMatched || 0}</div>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-emerald-200/70">
                    <div className="text-[10px] font-bold uppercase text-ink-400">Enrolled</div>
                    <div className="text-lg font-bold text-primary-800">{importSummary.enrolled}</div>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-emerald-200/70">
                    <div className="text-[10px] font-bold uppercase text-ink-400">Emails Sent</div>
                    <div className="text-lg font-bold text-emerald-700">{importSummary.emailsSent || 0}</div>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-emerald-200/70">
                    <div className="text-[10px] font-bold uppercase text-ink-400">Failed</div>
                    <div className={`text-lg font-bold ${importSummary.failed > 0 ? 'text-red-600' : 'text-ink-400'}`}>
                      {importSummary.failed}
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-2.5 flex-wrap">
                  {importSummary.credentialsRows.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDownloadCredentials}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                    >
                      <Download size={14} />
                      Download Credentials Sheet ({importSummary.credentialsRows.length} Students)
                    </button>
                  )}
                  {importSummary.failedEmailPayloads?.length > 0 && (
                    <button
                      type="button"
                      disabled={retryingEmails}
                      onClick={handleRetryFailedEmails}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                    >
                      {retryingEmails ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                      Retry {importSummary.failedEmailPayloads.length} Failed Email{importSummary.failedEmailPayloads.length === 1 ? '' : 's'}
                    </button>
                  )}
                </div>
              </div>

              {importSummary.errors.length > 0 && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-1.5">
                  <div className="text-xs font-bold text-red-900">Errors ({importSummary.errors.length})</div>
                  <ul className="text-[11px] text-red-700 list-disc pl-4 max-h-32 overflow-y-auto space-y-0.5">
                    {importSummary.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Step 2: File Upload Dropzone */}
              <div>
                <label className="text-xs font-bold text-ink-800 block mb-2">
                  Step 2: Upload Filled CSV Sheet
                </label>
                <div
                  onClick={() => !isImporting && fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!isImporting && e.dataTransfer.files?.[0]) {
                      handleFileSelected(e.dataTransfer.files[0]);
                    }
                  }}
                  className="border-2 border-dashed border-sand-300 hover:border-primary-500 rounded-2xl p-6 text-center bg-sand-50/50 hover:bg-primary-50/30 transition-colors cursor-pointer"
                >
                  <UploadCloud size={26} className="mx-auto text-primary-700 mb-2" />
                  <div className="text-xs font-bold text-ink-900">
                    {fileName ? `Loaded: ${fileName}` : 'Click to choose a .csv file or drag and drop here'}
                  </div>
                  <div className="text-[11px] text-ink-500 mt-0.5">
                    Supports Excel / Google Sheets CSV exports (UTF-8)
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleFileSelected(e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              {/* Step 3: Optional Auto-Enroll Settings */}
              <div className="p-4 rounded-xl bg-sand-50/80 border border-sand-200 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoEnroll}
                    disabled={isImporting}
                    onChange={(e) => setAutoEnroll(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-700 accent-emerald-700 cursor-pointer"
                  />
                  <span className="text-xs font-bold text-ink-900">
                    Step 3 (Optional): Also enroll uploaded students into a Pathway &amp; Course(s)
                  </span>
                </label>

                {autoEnroll && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-ink-700 block mb-1">Academic Year</label>
                        <select
                          value={selectedYear}
                          disabled={isImporting}
                          onChange={(e) => setSelectedYear(e.target.value)}
                          className={`w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white ${
                            selectedYear ? 'font-semibold text-ink-900' : 'text-ink-500'
                          }`}
                        >
                          <option value="">Select Year...</option>
                          {availableYears.map((yr) => (
                            <option key={yr} value={String(yr)}>
                              {yr}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-ink-700 block mb-1">Academic Pathway *</label>
                        <select
                          value={selectedPathwayId}
                          disabled={isImporting}
                          onChange={(e) => setSelectedPathwayId(e.target.value)}
                          className={`w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white ${
                            selectedPathwayId ? 'font-semibold text-ink-900' : 'text-ink-500'
                          }`}
                        >
                          <option value="">Select Academic Pathway...</option>
                          {pathways.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-ink-700 block mb-1">Intake / Batch</label>
                        <select
                          value={selectedCohortId}
                          disabled={isImporting || !selectedPathwayId || pathwayBatches.length === 0}
                          onChange={(e) => setSelectedCohortId(e.target.value)}
                          className={`w-full px-3 py-2 text-xs border border-sand-300 rounded-xl bg-white disabled:bg-sand-100 ${
                            selectedCohortId ? 'text-ink-900 font-medium' : 'text-ink-500'
                          }`}
                        >
                          <option value="">
                            {!selectedPathwayId
                              ? 'Select Intake / Batch...'
                              : pathwayBatches.length === 0
                              ? 'No active batches for this selection'
                              : 'Select Intake / Batch...'}
                          </option>
                          {pathwayBatches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {!selectedPathwayId ? (
                      <div className="p-3 rounded-xl bg-white/80 border border-dashed border-sand-300 text-[11px] text-ink-500">
                        Select an <strong>Academic Pathway</strong> above to choose a Semester or Course(s).
                      </div>
                    ) : isCohortPathway ? (
                      <div className="space-y-2 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-bold text-emerald-950 flex items-center gap-1">
                            <BookOpen size={12} className="text-emerald-700" />
                            Semester * (Full Program Bundle)
                          </label>
                          <select
                            value={selectedSemester}
                            disabled={isImporting}
                            onChange={(e) => setSelectedSemester(e.target.value ? Number(e.target.value) : '')}
                            className={`px-2.5 py-1 text-xs border border-emerald-300 rounded-lg bg-white ${
                              selectedSemester ? 'font-bold text-emerald-950' : 'text-ink-500'
                            }`}
                          >
                            <option value="">Select Semester...</option>
                            {availableSemesters.map((sem) => (
                              <option key={sem} value={sem}>
                                Semester {sem}
                              </option>
                            ))}
                          </select>
                        </div>
                        <p className="text-[11px] text-emerald-900/80">
                          {selectedSemester ? (
                            <>
                              Automatically enrolls all uploaded students into all <strong>{cohortSemesterCourses.length}</strong> course(s) of <strong>{activePathwayObj?.name || 'Ilm Foundations'} — Semester {selectedSemester}</strong>.
                            </>
                          ) : (
                            <>Choose a <strong>Semester</strong> to automatically include all courses in that semester.</>
                          )}
                        </p>
                      </div>
                    ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-ink-700 flex items-center gap-1">
                          <BookOpen size={12} className="text-primary-700" />
                          Select Course(s) * ({selectedCourseIds.length} selected)
                        </label>
                        {pathwayCourses.length > 0 && (
                          <button
                            type="button"
                            disabled={isImporting}
                            onClick={handleToggleAllPathwayCourses}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-800 hover:text-primary-950 cursor-pointer"
                          >
                            {allPathwayCoursesSelected ? <CheckSquare size={12} /> : <Square size={12} />}
                            {allPathwayCoursesSelected ? 'Clear' : 'Select All in Pathway'}
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto pr-1">
                        {pathwayCourses.map((c) => {
                          const isChecked = selectedCourseIds.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                isChecked
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                  : 'bg-white border-sand-200 text-ink-700 hover:bg-sand-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                disabled={isImporting}
                                onChange={() => toggleCourse(c.id)}
                                className="rounded accent-emerald-700 cursor-pointer"
                              />
                              <span className="truncate">{c.title}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    )}

                    {(() => {
                      const onlineCount = actionableRows.filter(
                        (r) => r.rawDeliveryMode && normalizeDeliveryModeValue(r.rawDeliveryMode, '') === 'online'
                      ).length;
                      const onsiteCount = actionableRows.filter(
                        (r) => r.rawDeliveryMode && normalizeDeliveryModeValue(r.rawDeliveryMode, '') === 'onsite'
                      ).length;
                      const blankCount = actionableRows.filter((r) => !r.rawDeliveryMode).length;

                      return (
                        <div className="space-y-2">
                          {(onlineCount > 0 || onsiteCount > 0) && (
                            <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-950">
                              <span className="font-bold">Detected from CSV:</span>
                              {onlineCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 font-semibold">
                                  <Video size={11} /> {onlineCount} Online
                                </span>
                              )}
                              {onsiteCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-semibold">
                                  <MapPin size={11} /> {onsiteCount} On-site
                                </span>
                              )}
                              {blankCount === 0 ? (
                                <span className="text-emerald-800 font-medium">
                                  — using each student&apos;s mode from the CSV (no fallback needed)
                                </span>
                              ) : (
                                <span className="text-amber-900 font-semibold">
                                  · {blankCount} blank row{blankCount !== 1 ? 's' : ''}
                                </span>
                              )}
                            </div>
                          )}

                          {blankCount > 0 && (
                            <div>
                              <label className="text-[11px] font-bold text-ink-700 flex items-center gap-1 mb-1.5">
                                <Users size={12} className="text-primary-700" />
                                Default Student Group for {blankCount === actionableRows.length ? 'uploaded students' : `the ${blankCount} blank row${blankCount !== 1 ? 's' : ''}`} (does not override CSV values)
                              </label>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isImporting}
                                  onClick={() => setDefaultDeliveryMode('online')}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                                    defaultDeliveryMode === 'online'
                                      ? 'bg-sky-50 border-sky-400 text-sky-900'
                                      : 'bg-white border-sand-200 text-ink-600'
                                  }`}
                                >
                                  <Video size={13} />
                                  Online Group
                                </button>
                                <button
                                  type="button"
                                  disabled={isImporting}
                                  onClick={() => setDefaultDeliveryMode('onsite')}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                                    defaultDeliveryMode === 'onsite'
                                      ? 'bg-amber-50 border-amber-400 text-amber-900'
                                      : 'bg-white border-sand-200 text-ink-600'
                                  }`}
                                >
                                  <MapPin size={13} />
                                  On-site Group
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Automated Welcome Email Toggle */}
              <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex items-start justify-between gap-3">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sendWelcomeEmails}
                    disabled={isImporting}
                    onChange={(e) => setSendWelcomeEmails(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded accent-emerald-700 cursor-pointer"
                  />
                  <div>
                    <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                      <Mail size={13} className="text-emerald-700" />
                      <span>Automatically email login details &amp; enrollment confirmation to students</span>
                    </div>
                    <p className="text-[11px] text-emerald-900/80 mt-0.5">
                      Uses your live templates from <strong>Communications</strong> — new students receive their Roll Number &amp; temporary password; existing students receive an enrollment confirmation without changing their password.
                    </p>
                  </div>
                </label>
              </div>

              {/* Interactive Review & Staging Table (Edit / Delete before creating accounts) */}
              {parsedRows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-ink-900">
                        Step 4: Review &amp; Edit Students Before Importing ({parsedRows.length} total)
                      </h4>
                      <p className="text-[11px] text-ink-500">
                        Edit any typo or remove rows below before creating accounts. Nothing is saved until you click Import.
                      </p>
                    </div>
                    {invalidRows.length > 0 && !isImporting && (
                      <button
                        type="button"
                        onClick={handleRemoveAllInvalid}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 size={12} />
                        Remove {invalidRows.length} Invalid Row{invalidRows.length === 1 ? '' : 's'}
                      </button>
                    )}
                  </div>

                  {/* Smart Column Mapping Review Strip */}
                  {csvRawHeaders.length > 0 && (
                    <div className="p-4 rounded-xl bg-sand-50/80 border border-sand-200 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-ink-900">
                            Smart Column Mapping ({csvRawHeaders.length} columns detected)
                          </div>
                          <p className="text-[11px] text-ink-500">
                            Columns are matched automatically by header name (in any order). Adjust any dropdown below if needed — unmapped columns save to <strong>Student Notes</strong>.
                          </p>
                        </div>
                        {missingRequiredMappings.length > 0 && (
                          <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-800 text-[11px] font-bold shrink-0">
                            Map required: {missingRequiredMappings.join(' & ')}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {csvRawHeaders.map((header, colIdx) => {
                          const mapped = columnMapping[colIdx] || 'notes';
                          const isRequiredMapped = mapped === 'full_name' || mapped === 'email';
                          const isNotes = mapped === 'notes';
                          const isIgnored = mapped === '__ignore__';
                          return (
                            <div
                              key={`${header}_${colIdx}`}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                                isRequiredMapped
                                  ? 'bg-emerald-50/70 border-emerald-200'
                                  : isIgnored
                                  ? 'bg-sand-100/70 border-sand-200 opacity-70'
                                  : isNotes
                                  ? 'bg-primary-50/40 border-primary-200/70'
                                  : 'bg-white border-sand-200'
                              }`}
                            >
                              <span className="font-semibold text-ink-800 truncate" title={header || `Column ${colIdx + 1}`}>
                                {header || `Column ${colIdx + 1}`}
                              </span>
                              <select
                                value={mapped}
                                disabled={isImporting}
                                onChange={(e) => handleChangeColumnMapping(colIdx, e.target.value)}
                                className="px-2 py-1 rounded-md border border-sand-300 bg-white text-[11px] font-semibold text-ink-900 shrink-0 max-w-[165px]"
                              >
                                {MAPPING_FIELD_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>

                      {notesMappedHeaders.length > 0 && (
                        <div className="text-[11px] text-primary-900/90 pt-0.5">
                          <span className="font-bold">Saving to Student Notes:</span> {notesMappedHeaders.join(', ')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Overlapping Emails Notice Banner */}
                  {overlappingRows.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950">
                      <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">
                          {overlappingRows.length} overlapping email{overlappingRows.length === 1 ? '' : 's'} detected:
                        </span>{' '}
                        {autoEnroll ? (
                          <span>
                            No new account will be created for {overlappingRows.length === 1 ? 'this student' : 'these students'}, and their existing profile &amp; password will stay untouched. They will automatically be enrolled into the selected course(s).
                          </span>
                        ) : (
                          <span>
                            Because Step 3 (Enroll into Pathway &amp; Course) is unchecked, these existing accounts will be skipped.
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Quick Filter Pills */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { id: 'all', label: `All (${parsedRows.length})`, activeCls: 'bg-ink-900 text-white' },
                      { id: 'new', label: `New Accounts (${newRows.length})`, activeCls: 'bg-emerald-700 text-white' },
                      { id: 'overlap', label: `Overlapping (${overlappingRows.length})`, activeCls: 'bg-amber-600 text-white' },
                      { id: 'invalid', label: `Invalid (${invalidRows.length})`, activeCls: 'bg-red-600 text-white' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setReviewFilter(tab.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          reviewFilter === tab.id
                            ? tab.activeCls
                            : 'bg-sand-100 text-ink-600 hover:bg-sand-200/80'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-sand-200 max-h-[28rem] overflow-y-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-sand-100 text-ink-700 font-bold uppercase sticky top-0 z-10 border-b border-sand-200">
                        <tr>
                          <th className="py-2.5 px-3">Row</th>
                          <th className="py-2.5 px-3">Full Name</th>
                          <th className="py-2.5 px-3">Email</th>
                          <th className="py-2.5 px-3">Phone</th>
                          <th className="py-2.5 px-3">Group</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-100">
                        {displayedRows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-ink-400">
                              No rows in this category.
                            </td>
                          </tr>
                        ) : (
                          displayedRows.map((r) => {
                            const isEditing = editingRowUid === r.uid;
                            const effMode = normalizeDeliveryModeValue(r.rawDeliveryMode, defaultDeliveryMode);
                            const existingRoll =
                              r.existingStudent?.rollNumber || r.existingStudent?.roll_number || '';

                            return (
                              <tr
                                key={r.uid}
                                className={
                                  !r.isValid
                                    ? 'bg-red-50/60'
                                    : r.alreadyExists
                                    ? 'bg-amber-50/40'
                                    : 'bg-white hover:bg-sand-50/40'
                                }
                              >
                                <td className="py-2 px-3 text-ink-400 font-mono">#{r.rowNumber}</td>

                                {/* Full Name */}
                                <td className="py-2 px-3">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      value={editDraft.fullName}
                                      onChange={(e) => setEditDraft((d) => ({ ...d, fullName: e.target.value }))}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveEditRow(r.uid);
                                        if (e.key === 'Escape') handleCancelEditRow();
                                      }}
                                      className="w-full min-w-[130px] px-2 py-1 rounded-lg border border-primary-400 bg-white text-xs text-ink-900 focus:outline-none"
                                      autoFocus
                                    />
                                  ) : (
                                    <div>
                                      <div className="font-semibold text-ink-900">{r.fullName || '—'}</div>
                                      {r.alreadyExists && existingRoll && (
                                        <span className="text-[10px] font-mono text-amber-800">
                                          {existingRoll}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </td>

                                {/* Email */}
                                <td className="py-2 px-3">
                                  {isEditing ? (
                                    <input
                                      type="email"
                                      value={editDraft.email}
                                      onChange={(e) => setEditDraft((d) => ({ ...d, email: e.target.value }))}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveEditRow(r.uid);
                                        if (e.key === 'Escape') handleCancelEditRow();
                                      }}
                                      className="w-full min-w-[170px] px-2 py-1 rounded-lg border border-primary-400 bg-white text-xs text-ink-900 focus:outline-none"
                                    />
                                  ) : (
                                    <span className="text-ink-700">{r.email || '—'}</span>
                                  )}
                                </td>

                                {/* Phone */}
                                <td className="py-2 px-3">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      value={editDraft.phone}
                                      onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveEditRow(r.uid);
                                        if (e.key === 'Escape') handleCancelEditRow();
                                      }}
                                      className="w-full min-w-[110px] px-2 py-1 rounded-lg border border-primary-400 bg-white text-xs text-ink-900 focus:outline-none"
                                    />
                                  ) : (
                                    <span className="text-ink-500">{r.phone || '—'}</span>
                                  )}
                                </td>

                                {/* Group */}
                                <td className="py-2 px-3">
                                  {isEditing ? (
                                    <select
                                      value={editDraft.rawDeliveryMode}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, rawDeliveryMode: e.target.value }))
                                      }
                                      className="px-2 py-1 rounded-lg border border-primary-400 bg-white text-xs text-ink-900 focus:outline-none"
                                    >
                                      <option value="">
                                        Default ({defaultDeliveryMode ? (defaultDeliveryMode === 'onsite' ? 'On-site' : 'Online') : 'Not selected'})
                                      </option>
                                      <option value="online">Online</option>
                                      <option value="onsite">On-site</option>
                                    </select>
                                  ) : autoEnroll ? (
                                    effMode ? (
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                          effMode === 'onsite'
                                            ? 'bg-amber-100 text-amber-900'
                                            : 'bg-sky-100 text-sky-900'
                                        }`}
                                      >
                                        {effMode === 'onsite' ? 'On-site' : 'Online'}
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-ink-400 italic">Select group</span>
                                    )
                                  ) : (
                                    <span className="text-ink-400">—</span>
                                  )}
                                </td>

                                {/* Status */}
                                <td className="py-2 px-3">
                                  {!r.isValid ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold text-[10px]">
                                      {r.errors.join(', ')}
                                    </span>
                                  ) : r.alreadyExists ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold text-[10px]">
                                      {autoEnroll ? 'Existing — Enroll Only' : 'Existing — Will Skip'}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                                      New Account
                                    </span>
                                  )}
                                </td>

                                {/* Row Actions: Edit / Delete */}
                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                  {isEditing ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleSaveEditRow(r.uid)}
                                        title="Save row changes"
                                        className="p-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                                      >
                                        <Check size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleCancelEditRow}
                                        title="Cancel editing"
                                        className="p-1.5 rounded-lg bg-sand-200 hover:bg-sand-300 text-ink-700 cursor-pointer"
                                      >
                                        <X size={12} />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={isImporting}
                                        onClick={() => handleStartEditRow(r)}
                                        title="Edit student row"
                                        className="p-1.5 rounded-lg text-ink-500 hover:text-primary-900 hover:bg-sand-100 cursor-pointer disabled:opacity-40"
                                      >
                                        <Pencil size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isImporting}
                                        onClick={() => handleDeleteRow(r.uid)}
                                        title="Remove row from import"
                                        className="p-1.5 rounded-lg text-ink-400 hover:text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-40"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Live 3-Phase Progress Bar */}
              {isImporting && (
                <div className="p-4 rounded-xl bg-primary-50 border border-primary-200 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-primary-950">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin text-primary-700" />
                      {importPhase === 'accounts'
                        ? 'Step 1/3: Creating student accounts...'
                        : importPhase === 'enrolling'
                        ? 'Step 2/3: Enrolling all students in selected courses...'
                        : importPhase === 'emails'
                        ? 'Step 3/3: Sending welcome emails (all accounts & enrollments already saved)...'
                        : 'Processing bulk import...'}
                    </span>
                    <span>
                      {progress.done} / {progress.total}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-primary-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-700 transition-all duration-300"
                      style={{
                        width: `${progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-primary-800/80">
                    Please keep this tab open until finished.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Page Footer */}
        <div className="px-6 py-4 bg-sand-50/70 border-t border-sand-200 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-ink-600 hover:text-ink-900 bg-white hover:bg-sand-100 border border-sand-200 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
          >
            <ArrowLeft size={13} />
            {importSummary ? 'Back to Students' : 'Cancel'}
          </button>
          {!importSummary && (
            <div className="flex items-center gap-3 flex-wrap justify-end">
              {parsedRows.length > 0 && (
                <span className="text-[11px] text-ink-500">
                  {newRows.length > 0 && (
                    <>
                      <strong className="text-emerald-800">{newRows.length}</strong> new
                    </>
                  )}
                  {newRows.length > 0 && overlappingRows.length > 0 && ' · '}
                  {overlappingRows.length > 0 && (
                    <>
                      <strong className="text-amber-800">{overlappingRows.length}</strong>{' '}
                      {autoEnroll ? 'existing (enroll only)' : 'existing (skip)'}
                    </>
                  )}
                </span>
              )}
              <button
                type="button"
                disabled={
                  isImporting ||
                  actionableRows.length === 0 ||
                  (autoEnroll &&
                    (!selectedPathwayId ||
                      effectiveCourseIds.length === 0 ||
                      (!defaultDeliveryMode && actionableRows.some((r) => !r.rawDeliveryMode))))
                }
                onClick={handleStartImport}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-primary-900 hover:bg-primary-800 disabled:opacity-40 rounded-xl shadow-sm transition-all cursor-pointer"
              >
                {isImporting ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                {isImporting
                  ? `Importing (${progress.done}/${progress.total})...`
                  : autoEnroll
                  ? newRows.length > 0 && overlappingRows.length > 0
                    ? `Create ${newRows.length} New & Enroll ${actionableRows.length} Students`
                    : newRows.length === 0 && overlappingRows.length > 0
                    ? `Enroll ${overlappingRows.length} Existing Student${overlappingRows.length === 1 ? '' : 's'}`
                    : `Create & Enroll ${newRows.length} Student${newRows.length === 1 ? '' : 's'}`
                  : `Create ${newRows.length} New Student${newRows.length === 1 ? '' : 's'}`}
              </button>
            </div>
          )}
        </div>
    </div>
  );
}
