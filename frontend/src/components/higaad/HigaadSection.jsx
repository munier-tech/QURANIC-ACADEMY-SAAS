import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, CalendarDays, Check, ClipboardList, LoaderCircle, Plus, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import axios from '../../config/axios';
import useAuthStore from '../../store/authStore';
import RecordExportActions from '../common/RecordExportActions';
import { guardHoliday } from '../../utils/holidayGuard';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const today = () => new Date().toLocaleDateString('en-CA');
const resultOptions = ['Gartay', 'Garanwaayay', 'Lama Waydiin'];

const presetRange = (preset) => {
  const end = new Date();
  const start = new Date(end);
  if (preset === 'Daily') start.setDate(end.getDate());
  else if (preset === 'Weekly') start.setDate(end.getDate() - 6);
  else if (preset === 'Monthly') start.setMonth(end.getMonth() - 1);
  else if (['3 Months', '6 Months', '9 Months'].includes(preset)) {
    start.setMonth(end.getMonth() - Number(preset.split(' ')[0]));
  } else if (preset === 'Yearly') start.setFullYear(end.getFullYear() - 1);
  const toInput = (date) => {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 10);
  };
  return { startDate: toInput(start), endDate: toInput(end) };
};

const getInitials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

/* ----------------------------- shared styles ----------------------------- */
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const fieldClass =
  'w-full min-h-[52px] min-w-0 rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:cursor-not-allowed disabled:opacity-60';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

const STATUS_STYLES = {
  Gartay: {
    active: 'border-[#6D4AA8] bg-[#6D4AA8] text-white shadow-md shadow-[#6D4AA8]/30',
    idle: 'hover:border-[#6D4AA8]/40 hover:bg-[#F3EFFA]',
    badge: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]',
    tile: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]',
    row: 'border-l-[#6D4AA8]',
  },
  Garanwaayay: {
    active: 'border-rose-500 bg-rose-500 text-white shadow-md shadow-rose-500/30',
    idle: 'hover:border-rose-300 hover:bg-rose-50',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
    tile: 'bg-rose-50 text-rose-800 ring-rose-200',
    row: 'border-l-rose-500',
  },
  'Lama Waydiin': {
    active: 'border-slate-600 bg-slate-600 text-white shadow-md shadow-slate-500/30',
    idle: 'hover:border-slate-400 hover:bg-slate-100',
    badge: 'bg-[#F7F5FA] text-[#6E6782] ring-[#E9E4F2]',
    tile: 'bg-[#F7F5FA] text-[#1F1B2E] ring-[#E9E4F2]',
    row: 'border-l-slate-300',
  },
};

const Card = ({ children, className = '' }) => (
  <section className={`${cardCls} ${className}`}>{children}</section>
);

const Field = ({ label, children, className = '' }) => (
  <label className={`grid min-w-0 gap-1.5 text-base font-semibold text-[#1F1B2E] ${className}`}>
    {label}
    {children}
  </label>
);

const Tile = ({ label, value, tone }) => (
  <div className={`rounded-2xl p-4 ring-1 ${tone}`}>
    <p className="text-sm font-semibold opacity-80">{label}</p>
    <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
  </div>
);

const TOTAL_TONE = 'bg-[#6D4AA8] text-white ring-transparent shadow-lg shadow-[#6D4AA8]/30';

const getStatusLabel = (status, t) => {
  const normalized = String(status || '').trim().toLowerCase();
  if (normalized === 'gartay') return t('higaadUnderstood');
  if (normalized === 'garanwaayay' || normalized === 'garan waayay') return t('higaadNotUnderstood');
  if (normalized === 'lama waydiin') return t('higaadNotAsked');
  return status || '—';
};

const StatusBadge = ({ status, t }) => (
  <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold ring-1 ${STATUS_STYLES[status]?.badge || 'bg-[#F7F5FA] text-[#6E6782] ring-[#E9E4F2]'}`}>
    {getStatusLabel(status, t)}
  </span>
);

const EmptyState = ({ children }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-14 text-center text-[#6E6782]">
    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
      <ClipboardList className="h-7 w-7" aria-hidden="true" />
    </span>
    <p className="text-base font-semibold text-[#1F1B2E]">{children}</p>
  </div>
);

const SectionHeader = ({ icon: Icon, title, subtitle, actions }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E4F2] px-4 py-4 sm:px-6">
    <div className="flex min-w-0 items-center gap-3">
      {Icon && (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <h2 className="truncate text-xl font-bold text-[#1F1B2E]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm font-medium text-[#6E6782]">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

const ROW_GRID = 'lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,2fr)]';

const AssessmentRow = memo(function AssessmentRow({ student, row, onChange, t }) {
  const status = row.status || 'Lama Waydiin';
  const complete = Boolean(row.startingPoint && row.endingPoint);
  return (
    <article
      className={`grid gap-3 rounded-2xl border-l-4 bg-white p-4 shadow-sm ring-1 ring-[#E9E4F2] lg:items-center lg:gap-4 ${ROW_GRID} ${STATUS_STYLES[status]?.row || 'border-l-slate-300'}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-base font-bold text-white">
          {getInitials(student.fullname) || '?'}
        </span>
        <span className="truncate text-base font-bold text-[#1F1B2E]">{student.fullname}</span>
        {complete && <Check className="ml-auto h-5 w-5 shrink-0 text-[#6D4AA8] lg:ml-0" aria-label="Dhammaystiran" />}
      </div>

      <div>
        <span className="mb-1 block text-sm font-semibold text-[#6E6782] lg:hidden">{t('higaadStartPoint')}</span>
        <input
          aria-label={`Halka laga bilaabay ${student.fullname}`}
          list="higaad-learning-points"
          className={fieldClass}
          type="text"
          autoComplete="off"
          maxLength={200}
          placeholder="Geli barta bilowga"
          value={row.startingPoint || ''}
          onChange={(event) => onChange(student._id, 'startingPoint', event.target.value)}
          required
        />
      </div>

      <div>
        <span className="mb-1 block text-sm font-semibold text-[#6E6782] lg:hidden">{t('higaadEndPoint')}</span>
        <input
          aria-label={`Halka lagu joojiyey ${student.fullname}`}
          list="higaad-learning-points"
          className={fieldClass}
          type="text"
          autoComplete="off"
          maxLength={200}
          placeholder="Geli barta dhammaadka"
          value={row.endingPoint || ''}
          onChange={(event) => onChange(student._id, 'endingPoint', event.target.value)}
          required
        />
      </div>

      <fieldset>
        <legend className="mb-1 block text-sm font-semibold text-[#6E6782] lg:sr-only">{t('higaadStatus')}</legend>
        <div className="grid grid-cols-3 gap-2">
          {resultOptions.map((option) => {
            const active = status === option;
            return (
              <label
                key={option}
                className={`flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border-2 px-1 text-center text-sm font-bold leading-tight transition focus-within:ring-4 focus-within:ring-[#6D4AA8]/20 ${
                  active ? STATUS_STYLES[option].active : `border-[#E9E4F2] bg-white text-[#6E6782] ${STATUS_STYLES[option].idle}`
                }`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name={`status-${student._id}`}
                  value={option}
                  checked={active}
                  onChange={() => onChange(student._id, 'status', option)}
                />
                {getStatusLabel(option, t)}
              </label>
            );
          })}
        </div>
      </fieldset>
    </article>
  );
});

const HigaadSection = ({ mode = 'create' }) => {
  const { t, language } = useTeacherLanguage();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [points, setPoints] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [recordDate, setRecordDate] = useState(today);
  const [assessments, setAssessments] = useState({});
  const [records, setRecords] = useState([]);
  const [studentRecords, setStudentRecords] = useState([]);
  const [rangePreset, setRangePreset] = useState('Monthly');
  const [dateRange, setDateRange] = useState(() => presetRange('Monthly'));
  const [learningPointName, setLearningPointName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [classResponse, pointResponse] = await Promise.all([
          axios.get('/classes/getAll'),
          axios.get('/higaad/learning-points'),
        ]);
        setClasses(classResponse.data.classes || []);
        setPoints(pointResponse.data.points || []);
      } catch (error) {
        toast.error(t('higaadLoadError'));
      } finally {
        setLoading(false);
      }
    };
    loadInitial();
  }, []);

  const classStudents = async (classId) => {
    if (!classId) {
      setStudents([]);
      setAssessments({});
      return;
    }
    try {
      const response = await axios.get(`/higaad/classes/${classId}/students`);
      const rows = response.data.students || [];
      setStudents(rows);
      setAssessments(Object.fromEntries(rows.map((student) => [student._id, {
        date: recordDate,
        startingPoint: '',
        endingPoint: '',
        status: 'Lama Waydiin',
      }])));
    } catch (error) {
      setStudents([]);
      setAssessments({});
      toast.error(t('higaadLoadError'));
    }
  };

  const updateAssessment = useCallback((studentId, field, value) => {
    setAssessments((current) => ({
      ...current,
      [studentId]: { ...current[studentId], [field]: value },
    }));
  }, []);

  const summary = useMemo(() => ({
    total: students.length,
    understood: Object.values(assessments).filter((value) => value.status === 'Gartay').length,
    notUnderstood: Object.values(assessments).filter((value) => value.status === 'Garanwaayay').length,
    notAsked: Object.values(assessments).filter((value) => value.status === 'Lama Waydiin').length,
    completed: students.filter((student) => assessments[student._id]?.startingPoint && assessments[student._id]?.endingPoint).length,
  }), [students, assessments]);

  const loadClassReport = async () => {
    if (!selectedClassId) return toast.error('Select a class first.');
    if (!dateRange.startDate || !dateRange.endDate) return toast.error('Select both a start date and an end date.');
    if (dateRange.endDate < dateRange.startDate) return toast.error('End date cannot be earlier than start date.');
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (dateRange.startDate) params.set('startDate', dateRange.startDate);
      if (dateRange.endDate) params.set('endDate', dateRange.endDate);
      const response = await axios.get(`/higaad/classes/${selectedClassId}/reports?${params}`);
      setRecords(response.data.records || []);
    } catch (error) {
      toast.error(t('higaadLoadError'));
    } finally {
      setLoading(false);
    }
  };

  const loadStudentReport = async () => {
    if (!selectedStudentId) return toast.error('Select a student first.');
    if (!dateRange.startDate || !dateRange.endDate) return toast.error('Select both a start date and an end date.');
    if (dateRange.endDate < dateRange.startDate) return toast.error('End date cannot be earlier than start date.');
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (dateRange.startDate) params.set('startDate', dateRange.startDate);
      if (dateRange.endDate) params.set('endDate', dateRange.endDate);
      const response = await axios.get(`/higaad/students/${selectedStudentId}/reports?${params}`);
      setStudentRecords(response.data.records || []);
    } catch (error) {
      toast.error(t('higaadLoadError'));
    } finally {
      setLoading(false);
    }
  };

  const saveRecord = async (event) => {
    event.preventDefault();
    if (!selectedClassId || !recordDate) return toast.error(t('higaadClassPicker'));
    if (students.length === 0) return toast.error(t('higaadNoStudentsInClass'));
    if (students.some((student) => {
      const entry = assessments[student._id];
      return !entry?.date || !entry?.startingPoint || !entry?.endingPoint || !entry?.status;
    })) return toast.error('Complete the date, learning range, and assessment for every student.');
    const proceed = await guardHoliday({ date: recordDate, classId: selectedClassId });
    if (!proceed) return;
    try {
      setSaving(true);
      await axios.post('/higaad/records', {
        classId: selectedClassId,
        assessments: students.map((student) => ({
          student: student._id,
          ...assessments[student._id],
          date: recordDate,
        })),
      });
      toast.success(t('higaadSaveSuccess'));
      setSelectedClassId('');
      setStudents([]);
      setAssessments({});
      setRecordDate(today());
    } catch (error) {
      toast.error(t('higaadSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const addLearningPoint = async (event) => {
    event.preventDefault();
    try {
      const response = await axios.post('/higaad/learning-points', { name: learningPointName, order: points.length });
      setPoints((current) => [...current, response.data.point]);
      setLearningPointName('');
      toast.success('Learning point added.');
    } catch (error) {
      toast.error(apiErr(error, 'Failed to add learning point.'));
    }
  };

  const selectClass = (classId) => {
    setSelectedClassId(classId);
    setRecords([]);
    setStudents([]);
    if (mode === 'create' || mode === 'student-report') classStudents(classId);
  };

  const setPreset = (preset) => {
    setRangePreset(preset);
    if (preset !== 'Custom Date Range') setDateRange(presetRange(preset));
  };

  const resetReportFilters = () => {
    setRangePreset('Monthly');
    setDateRange(presetRange('Monthly'));
    setRecords([]);
    setStudentRecords([]);
  };

  const higaadDateText = (value) => (value ? new Date(value).toLocaleDateString(language === 'ar' ? 'ar' : language === 'so' ? 'so-SO' : 'en-GB') : '—');
  const higaadRowDate = (record, assessment) => {
    const value = new Date(assessment?.date || record?.date);
    return Number.isNaN(value.getTime()) ? 'record' : value.toISOString().slice(0, 10);
  };
  const higaadPointText = (point, pointText, recordPoint, recordPointText) => point?.name || pointText || recordPoint?.name || recordPointText || '—';
  const higaadPeriodText = `${dateRange.startDate} — ${dateRange.endDate}`;
  const higaadReportSubtitle = `${classes.find((item) => item._id === selectedClassId)?.name || t('class')} · ${higaadPeriodText}`;
  const higaadSelectedStudent = students.find((student) => student._id === selectedStudentId);
  const higaadClassName = classes.find((item) => item._id === selectedClassId)?.name || t('class');
  const higaadClassNameForStudent = higaadSelectedStudent?.class?.name || classes.find((item) => item._id === selectedClassId)?.name || t('class');
  const higaadStudentName = higaadSelectedStudent?.fullname || t('student');
  const higaadStudentReportSubtitle = `${higaadStudentName} · ${higaadPeriodText}`;
  const higaadClassRows = useMemo(() => records.flatMap((record) => record.assessments.map((assessment) => ({
    date: assessment.date || record.date,
    studentName: assessment.student?.fullname || '—',
    startingPoint: higaadPointText(assessment.startingPoint, assessment.startingPointText, record.startingPoint, record.startingPointText),
    endingPoint: higaadPointText(assessment.endingPoint, assessment.endingPointText, record.endingPoint, record.endingPointText),
    status: assessment.status || '—',
  }))), [records]);
  const heading = {
    create: t('higaadDailyRecords'),
    'class-report': t('higaadClassReport'),
    'student-report': t('higaadStudentReport'),
    students: t('higaadStudents'),
    'learning-points': t('higaadManageLevels'),
  }[mode] || t('higaadTitle');

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin' || user?.role === 'school_owner';

  if (loading && classes.length === 0) {
    return (
      <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="flex min-h-screen items-center justify-center bg-[#F7F5FA]" role="status">
        <LoaderCircle className="mr-2 h-5 w-5 animate-spin text-[#6D4AA8]" aria-hidden="true" />
        <span className="text-base text-[#6E6782]">{t('higaadLoading')}</span>
      </div>
    );
  }

   return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen rounded-lg w-full bg-[#F7F5FA]">
      {/* Header — flat white band with side padding */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-4 rounded-lg">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <BookOpenCheck className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{heading}</h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">{t('higaadPageDescription')}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-xl bg-[#F3EFFA] px-4 py-2.5 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <Users className="h-4 w-4" aria-hidden="true" />
                {t('higaadStudentsCount', { count: students.length })}
              </span>
              {mode === 'create' && (
                <button
                  type="button"
                  onClick={() => navigate('/teacher/dashboard')}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#6D4AA8] transition hover:bg-[#EDE7F8]"
                >
                  {t('higaadBack')}
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-5 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        {mode === 'create' && (
          <form className="space-y-5" onSubmit={saveRecord}>
            <Card>
              <div className="p-4 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t('higaadClassPicker')}>
                    <select className={fieldClass} value={selectedClassId} onChange={(event) => selectClass(event.target.value)} required>
                      <option value="">{t('higaadSelectClass')}</option>
                      {classes.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.name}{item.level ? ` · ${item.level}` : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={t('higaadRecordDate')}>
                    <input className={fieldClass} type="date" value={recordDate} onChange={(event) => setRecordDate(event.target.value)} required />
                  </Field>
                </div>
                {points.length === 0 && (
                  <p className="mt-4 rounded-2xl bg-[#F3EFFA] p-3 text-base font-medium text-[#6D4AA8] ring-1 ring-[#E9E4F2]">{t('higaadNoPointsHint')}</p>
                )}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <SectionHeader
                icon={Users}
                title={t('higaadAssessment')}
                actions={(
                  <>
                    <span className="rounded-full bg-[#F3EFFA] px-3 py-1 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                      {t('higaadStudentsCount', { count: students.length })}
                    </span>
                    {students.length > 0 && (
                      <span className={`rounded-full px-3 py-1 text-sm font-bold ring-1 ${summary.completed === students.length ? 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]' : 'bg-amber-50 text-amber-800 ring-amber-200'}`}>
                        {summary.completed} / {students.length}
                      </span>
                    )}
                  </>
                )}
              />
              {students.length === 0 ? (
                <EmptyState>{t('higaadChooseClassHint')}</EmptyState>
              ) : (
                <div className="p-3 sm:p-5">
                  <datalist id="higaad-learning-points">
                    {points.map((point) => <option key={point._id} value={point.name} />)}
                  </datalist>

                  <div className={`mb-2 hidden gap-4 px-5 text-sm font-semibold text-[#6E6782] lg:grid ${ROW_GRID}`}>
                    <span>{t('higaadStudent')}</span>
                    <span>{t('higaadStartPoint')}</span>
                    <span>{t('higaadEndPoint')}</span>
                    <span>{t('higaadStatus')}</span>
                  </div>

                  <div className="space-y-3">
                    {students.filter((student) => student.isActive === true).map((student) => (
                      <AssessmentRow
                        key={student._id}
                        student={student}
                        row={assessments[student._id] || {}}
                        onChange={updateAssessment}
                        t={t}
                      />
                    ))}
                  </div>
                </div>
              )}
            </Card>

            <Card className="overflow-hidden">
              <SectionHeader icon={ClipboardList} title={t('higaadSummary')} />
              <div className="p-4 sm:p-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Tile label={t('higaadTotal')} value={summary.total} tone={TOTAL_TONE} />
                  <Tile label={t('higaadUnderstood')} value={summary.understood} tone={STATUS_STYLES.Gartay.tile} />
                  <Tile label={t('higaadNotUnderstood')} value={summary.notUnderstood} tone={STATUS_STYLES.Garanwaayay.tile} />
                  <Tile label={t('higaadNotAsked')} value={summary.notAsked} tone={STATUS_STYLES['Lama Waydiin'].tile} />
                </div>
              </div>
            </Card>

            <div className="sticky bottom-0 z-30 flex items-center justify-end gap-3 border-t border-[#E9E4F2] bg-white/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:px-6 lg:px-8">
              <button
                type="button"
                onClick={() => navigate('/teacher/dashboard')}
                className={secondaryBtnCls}
              >
                {t('higaadBack')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`${primaryBtnCls} flex-1 sm:flex-none`}
              >
                {saving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                {t('higaadSaveRecord')}
              </button>
            </div>
          </form>
        )}

        {mode === 'class-report' && (
          <>
            <ReportFilters
              classes={classes}
              selectedClassId={selectedClassId}
              onSelectClass={selectClass}
              rangePreset={rangePreset}
              onPresetChange={setPreset}
              dateRange={dateRange}
              onDateRangeChange={setDateRange}
              onReset={resetReportFilters}
              onLoad={loadClassReport}
              loading={loading}
            />
            <Card className="overflow-hidden">
              <SectionHeader
                icon={ClipboardList}
                title={higaadClassName}
                subtitle={higaadPeriodText}
                actions={(
                  <>
                    <span className="rounded-full bg-[#F7F5FA] px-3 py-1 text-sm font-bold text-[#6E6782] ring-1 ring-[#E9E4F2]">
                      {t('higaadRecordsCount', { count: higaadClassRows.length })}
                    </span>
                    <RecordExportActions
                      title={t('higaadExportTitle')}
                      subtitle={higaadReportSubtitle}
                      fileName={`higaad-class-${selectedClassId}-${dateRange.startDate}-${dateRange.endDate}`}
                      fields={[
                        { label: t('class'), value: higaadClassName },
                        { label: t('higaadReportPeriod'), value: higaadPeriodText },
                        { label: t('higaadTahdiidRecords'), value: String(higaadClassRows.length) },
                      ]}
                      dataTable={{
                        headers: [t('higaadDate'), t('higaadStudent'), t('higaadStartPoint'), t('higaadEndPoint'), t('higaadStatus')],
                        rows: higaadClassRows.map((row) => [higaadDateText(row.date), row.studentName, row.startingPoint, row.endingPoint, getStatusLabel(row.status, t)]),
                      }}
                    />
                  </>
                )}
              />
              <div className="overflow-x-auto">
                <table className="qa-table w-full min-w-[850px] text-left text-base">
                  <thead className="bg-[#F3EFFA] text-sm uppercase tracking-wide text-[#6E6782]">
                    <tr>
                      {[t('higaadDate'), t('class'), t('higaadStudent'), t('higaadStartPoint'), t('higaadEndPoint'), t('higaadStatus'), t('viewDetails')].map((heading) => (
                        <th key={heading} className="px-4 py-3 font-bold">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E4F2]">
                    {records.flatMap((record) => record.assessments.map((assessment) => (
                      <tr key={`${record._id}-${assessment.student?._id}`} className="transition-colors hover:bg-[#F3EFFA]/60">
                        <td className="whitespace-nowrap px-4 py-3 text-[#6E6782]">{new Date(assessment.date || record.date).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-[#6E6782]">{record.class?.name || '—'}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-xs font-bold text-white">
                              {getInitials(assessment.student?.fullname) || '?'}
                            </span>
                            <span className="font-bold text-[#1F1B2E]">{assessment.student?.fullname || '—'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#6E6782]">
                          {assessment.startingPoint?.name || assessment.startingPointText || record.startingPoint?.name || record.startingPointText || '—'}
                        </td>
                        <td className="px-4 py-3 text-[#6E6782]">
                          {assessment.endingPoint?.name || assessment.endingPointText || record.endingPoint?.name || record.endingPointText || '—'}
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={assessment.status} t={t} /></td>
                        <td className="px-4 py-3">
                          <RecordExportActions
                            title={t('higaadExportDetails')}
                            subtitle={higaadReportSubtitle}
                            fileName={`higaad-${assessment.student?.fullname || 'student'}-${higaadRowDate(record, assessment)}`}
                            fields={[
                              { label: t('higaadStudent'), value: assessment.student?.fullname || '—' },
                              { label: t('class'), value: record.class?.name || '—' },
                              { label: t('higaadDate'), value: higaadDateText(assessment.date || record.date) },
                              { label: t('higaadStartPoint'), value: higaadPointText(assessment.startingPoint, assessment.startingPointText, record.startingPoint, record.startingPointText) },
                              { label: t('higaadEndPoint'), value: higaadPointText(assessment.endingPoint, assessment.endingPointText, record.endingPoint, record.endingPointText) },
                              { label: t('higaadStatus'), value: getStatusLabel(assessment.status, t) },
                              { label: t('higaadReportPeriod'), value: higaadPeriodText },
                            ]}
                          />
                        </td>
                      </tr>
                    )))}
                    {!records.some((record) => record.assessments.length) && (
                      <tr><td colSpan="7"><EmptyState>{t('higaadNoRecords')}</EmptyState></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {mode === 'student-report' && (
          <>
            <ReportFilters
              classes={classes}
              selectedClassId={selectedClassId}
              onSelectClass={(classId) => { setSelectedStudentId(''); setStudentRecords([]); selectClass(classId); }}
              rangePreset={rangePreset}
              onPresetChange={setPreset}
              dateRange={dateRange}
              onDateRangeChange={setDateRange}
              onReset={resetReportFilters}
              onLoad={loadStudentReport}
              loading={loading}
            >
              <Field label={t('higaadStudents')}>
                <select
                  className={fieldClass}
                  value={selectedStudentId}
                  onChange={(event) => { setSelectedStudentId(event.target.value); setStudentRecords([]); }}
                  disabled={!students.length}
                >
                  <option value="">{t('higaadStudentOption')}</option>
                  {students.filter((student) => student.isActive === true).map((student) => (
                    <option key={student._id} value={student._id}>{student.fullname}</option>
                  ))}
                </select>
              </Field>
            </ReportFilters>

            <Card className="overflow-hidden">
              <SectionHeader icon={ClipboardList} title={t('higaadPeriodProgress')} />
              <div className="p-4 sm:p-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Tile label="Total" value={studentRecords.length} tone={TOTAL_TONE} />
                  <Tile label={t('higaadUnderstood')} value={studentRecords.filter((record) => record.assessments[0]?.status === 'Gartay').length} tone={STATUS_STYLES.Gartay.tile} />
                  <Tile label={t('higaadNotUnderstood')} value={studentRecords.filter((record) => record.assessments[0]?.status === 'Garanwaayay').length} tone={STATUS_STYLES.Garanwaayay.tile} />
                  <Tile label={t('higaadNotAsked')} value={studentRecords.filter((record) => record.assessments[0]?.status === 'Lama Waydiin').length} tone={STATUS_STYLES['Lama Waydiin'].tile} />
                </div>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <SectionHeader
                icon={Users}
                title={higaadStudentName}
                subtitle={`${higaadClassNameForStudent} · ${higaadPeriodText}`}
                actions={(
                  <>
                    <span className="rounded-full bg-[#F7F5FA] px-3 py-1 text-sm font-bold text-[#6E6782] ring-1 ring-[#E9E4F2]">
                      {t('higaadRecordsCount', { count: studentRecords.length })}
                    </span>
                    <RecordExportActions
                      title={t('higaadExportTitle')}
                      subtitle={higaadStudentReportSubtitle}
                      fileName={`higaad-student-${higaadStudentName}-${dateRange.startDate}-${dateRange.endDate}`}
                      fields={[
                        { label: t('higaadStudent'), value: higaadStudentName },
                        { label: t('class'), value: higaadClassNameForStudent },
                        { label: t('higaadReportPeriod'), value: higaadPeriodText },
                        { label: t('higaadTahdiidRecords'), value: String(studentRecords.length) },
                      ]}
                      dataTable={{
                        headers: [t('higaadDate'), t('higaadStartPoint'), t('higaadEndPoint'), t('higaadStatus')],
                        rows: studentRecords.map((record) => [
                          higaadDateText(record.assessments[0]?.date || record.date),
                          higaadPointText(record.assessments[0]?.startingPoint, record.assessments[0]?.startingPointText, record.startingPoint, record.startingPointText),
                          higaadPointText(record.assessments[0]?.endingPoint, record.assessments[0]?.endingPointText, record.endingPoint, record.endingPointText),
                          getStatusLabel(record.assessments[0]?.status, t),
                        ]),
                      }}
                    />
                  </>
                )}
              />
              <div className="overflow-x-auto">
                <table className="qa-table w-full min-w-[720px] text-left text-base">
                  <thead className="bg-[#F3EFFA] text-sm uppercase tracking-wide text-[#6E6782]">
                    <tr>
                      {[t('higaadDate'), t('higaadStartPoint'), t('higaadEndPoint'), t('higaadStatus'), t('viewDetails')].map((heading) => (
                        <th key={heading} className="px-4 py-3 font-bold">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E4F2]">
                    {studentRecords.map((record) => (
                      <tr key={record._id} className="transition-colors hover:bg-[#F3EFFA]/60">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#1F1B2E]">
                          {new Date(record.assessments[0]?.date || record.date).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-[#6E6782]">
                          {record.assessments[0]?.startingPoint?.name || record.assessments[0]?.startingPointText || record.startingPoint?.name || record.startingPointText || '—'}
                        </td>
                        <td className="px-4 py-3 text-[#6E6782]">
                          {record.assessments[0]?.endingPoint?.name || record.assessments[0]?.endingPointText || record.endingPoint?.name || record.endingPointText || '—'}
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={record.assessments[0]?.status} t={t} /></td>
                        <td className="px-4 py-3">
                          <RecordExportActions
                            title={t('higaadExportDetails')}
                            subtitle={higaadStudentReportSubtitle}
                            fileName={`higaad-${higaadStudentName}-${higaadRowDate(record, record.assessments[0])}`}
                            fields={[
                              { label: t('higaadStudent'), value: higaadStudentName },
                              { label: t('class'), value: record.class?.name || students.find((student) => student._id === selectedStudentId)?.class?.name || '—' },
                              { label: t('higaadDate'), value: higaadDateText(record.assessments[0]?.date || record.date) },
                              { label: t('higaadStartPoint'), value: higaadPointText(record.assessments[0]?.startingPoint, record.assessments[0]?.startingPointText, record.startingPoint, record.startingPointText) },
                              { label: t('higaadEndPoint'), value: higaadPointText(record.assessments[0]?.endingPoint, record.assessments[0]?.endingPointText, record.endingPoint, record.endingPointText) },
                              { label: t('higaadStatus'), value: getStatusLabel(record.assessments[0]?.status, t) },
                              { label: t('higaadReportPeriod'), value: higaadPeriodText },
                            ]}
                          />
                        </td>
                      </tr>
                    ))}
                    {!studentRecords.length && (
                      <tr><td colSpan="5"><EmptyState>{t('higaadNoStudentRecords')}</EmptyState></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {mode === 'students' && <HigaadStudentList classes={classes} />}

        {(mode === 'learning-points' || (isAdmin && mode === 'create')) && (
          <Card className="overflow-hidden">
            <SectionHeader icon={Plus} title={t('higaadAddPoint')} />
            <div className="p-4 sm:p-6">
              <form onSubmit={addLearningPoint} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field label={t('higaadAddPoint')} className="flex-1">
                  <input
                    className={fieldClass}
                    value={learningPointName}
                    onChange={(event) => setLearningPointName(event.target.value)}
                    placeholder={t('higaadLearningPoints')}
                  />
                </Field>
                <button
                  className={primaryBtnCls}
                  type="submit"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" /> {t('higaadAddButton')}
                </button>
              </form>
              {mode === 'learning-points' && (
                <ol className="mt-5 divide-y divide-[#E9E4F2] rounded-2xl ring-1 ring-[#E9E4F2]">
                  {points.map((point, index) => (
                    <li key={point._id} className="flex items-center gap-3 px-4 py-3 text-base font-medium text-[#1F1B2E]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3EFFA] text-sm font-bold text-[#6D4AA8]">
                        {index + 1}
                      </span>
                      {point.name}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Card>
        )}
      </main>
    </div>
  );
};

const ReportFilters = ({ classes, selectedClassId, onSelectClass, rangePreset, onPresetChange, dateRange, onDateRangeChange, onReset, onLoad, loading, children }) => {
  const { t } = useTeacherLanguage();
  const presets = [
    ['Daily', t('daily')], ['Weekly', t('weekly')], ['Monthly', t('monthly')],
    ['3 Months', t('threeMonths')], ['6 Months', t('sixMonths')], ['9 Months', t('nineMonths')],
    ['Yearly', t('yearly')], ['Custom Date Range', t('customRange')],
  ];
  return (
    <Card>
      <SectionHeader icon={CalendarDays} title={t('higaadReportPeriod')} />
      <div className="p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('higaadClassPicker')}>
            <select className={fieldClass} value={selectedClassId} onChange={(event) => onSelectClass(event.target.value)}>
              <option value="">{t('higaadSelectClass')}</option>
              {classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </Field>
          {children}
          <Field label={t('higaadReportPeriod')}>
            <select className={fieldClass} value={rangePreset} onChange={(event) => onPresetChange(event.target.value)}>
              {presets.map(([preset, label]) => <option key={preset} value={preset}>{label}</option>)}
            </select>
          </Field>
          <Field label={t('startDate')}>
            <input
              className={fieldClass}
              type="date"
              required
              value={dateRange.startDate}
              onChange={(event) => {
                onPresetChange('Custom Date Range');
                onDateRangeChange((current) => ({ ...current, startDate: event.target.value }));
              }}
            />
          </Field>
          <Field label={t('endDate')}>
            <input
              className={fieldClass}
              type="date"
              required
              min={dateRange.startDate || undefined}
              value={dateRange.endDate}
              onChange={(event) => {
                onPresetChange('Custom Date Range');
                onDateRangeChange((current) => ({ ...current, endDate: event.target.value }));
              }}
            />
          </Field>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <button
              type="button"
              onClick={onReset}
              disabled={loading}
              className={secondaryBtnCls}
            >
              {t('higaadReset')}
            </button>
            <button
              type="button"
              onClick={onLoad}
              disabled={loading || !selectedClassId}
              className={primaryBtnCls}
            >
              {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CalendarDays className="h-4 w-4" aria-hidden="true" />}
              {t('higaadLoadRecords')}
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
};

const HigaadStudentList = ({ classes }) => {
  const { t } = useTeacherLanguage();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [classId, setClassId] = useState('');

  const loadStudents = async (value) => {
    setClassId(value);
    if (!value) {
      setRows([]);
      return;
    }
    try {
      setLoading(true);
      const response = await axios.get(`/higaad/classes/${value}/students`);
      setRows(response.data.students || []);
    } catch (error) {
      toast.error(apiErr(error, 'Failed to load Higaad students.'));
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <SectionHeader icon={Users} title={t('higaadStudents')} />
      <div className="p-4 sm:p-6">
        <div className="mb-4 max-w-md">
          <Field label={t('higaadClassPicker')}>
            <select className={fieldClass} value={classId} onChange={(event) => loadStudents(event.target.value)}>
              <option value="">{t('higaadSelectClass')}</option>
              {classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </Field>
        </div>
        {loading ? (
          <p className="flex items-center gap-2 text-[#6E6782]" role="status">
            <LoaderCircle className="h-4 w-4 animate-spin text-[#6D4AA8]" aria-hidden="true" /> {t('higaadLoading')}
          </p>
        ) : (
          <div className="divide-y divide-[#E9E4F2]">
            {rows.map((student) => (
              <div key={student._id} className="flex items-center gap-3 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-sm font-bold text-white">
                  {getInitials(student.fullname) || '?'}
                </span>
                <span className="text-base font-semibold text-[#1F1B2E]">{student.fullname}</span>
                <span className="ml-auto rounded-full bg-[#F3EFFA] px-3 py-1 text-xs font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  {t('higaad')}
                </span>
              </div>
            ))}
            {classId && !rows.length && <p className="py-5 text-base text-[#6E6782]">{t('higaadNoStudentsInClass')}</p>}
          </div>
        )}
      </div>
    </Card>
  );
};

export default HigaadSection;