import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import axios from '../../config/axios';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import DateRangeFilter from '../common/DateRangeFilter';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';
import { Pencil, X, LoaderCircle, FileBarChart2 } from 'lucide-react';
import { QURAN_SURAHS } from '../../data/quranSurahs';
import RecordExportActions from '../common/RecordExportActions';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const config = {
  subcis: { endpoint: 'subcis' },
  tahdiid: { endpoint: 'quran' },
  discipline: { endpoint: 'discipline' },
};

/* ----------------------------- shared styles ----------------------------- */
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:bg-[#F7F5FA] disabled:opacity-60';
const thCls = 'px-4 py-3 text-left text-sm font-bold uppercase tracking-wide text-[#6E6782]';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

const TeacherAdditionalReport = ({ moduleType, reportMode }) => {
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();
  const { t } = useTeacherLanguage();
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [range, setRange] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detailRecord, setDetailRecord] = useState(null);
  const [editRecord, setEditRecord] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const module = config[moduleType];
  const isClassReport = reportMode === 'class';

  useEffect(() => {
    fetchClasses();
    fetchStudents();
  }, [fetchClasses, fetchStudents]);

  const selectedStudent = useMemo(
    () => students.find((student) => student._id === selectedStudentId),
    [students, selectedStudentId]
  );
  const selectedClass = useMemo(
    () => classes.find((item) => item._id === selectedClassId),
    [classes, selectedClassId]
  );

  const classStudents = useMemo(
    () => students.filter(
      (student) => student.isActive !== false
        && String(student.class?._id || student.class) === String(selectedClassId)
    ),
    [students, selectedClassId]
  );

  const targetId = isClassReport ? selectedClassId : selectedStudentId;

  const applyRange = async (dateRange) => {
    setRange(dateRange);
    setError('');
    setRecords([]);
    if (!targetId) {
      setError(
        isClassReport
          ? t('selectClassFirst')
          : (!selectedClassId ? t('selectClassFirst') : t('selectStudentFirst'))
      );
      return;
    }
    setLoading(true);
    try {
      const url = moduleType === 'discipline'
        ? `/discipline/report/${reportMode}/${targetId}`
        : `/lesson-records/report/${module.endpoint}/${reportMode}/${targetId}`;
      const response = await axios.get(url, {
        params: { startDate: dateRange.startDate, endDate: dateRange.endDate },
      });
      setRecords(response.data.records || []);
    } catch (requestError) {
      setError(apiErr(requestError, t('couldNotLoadReport')));
    } finally {
      setLoading(false);
    }
  };

  const getRows = (record) => moduleType === 'discipline'
    ? [{ student: record.student, reason: record.reason, type: record.type, notes: record.note }]
    : (record.studentPerformances || []).map((performance) => ({
      student: performance.student,
      reason: moduleType === 'subcis'
        ? `${record.subci?.startingSurah || ''} ${record.subci?.taxdiid || ''}`.trim()
        : [
          `${performance.currentSurah || record.quran?.currentSurah || ''} ${performance.fromVerse || ''}`.trim(),
          `${performance.endingSurah || performance.currentSurah || ''} ${performance.endingAyah || performance.toVerse || ''}`.trim(),
        ].filter(Boolean).join(' → '),
      type: performance.studentStatus || '',
      notes: performance.notes || record.subci?.notes || record.quran?.notes || '',
      verses: moduleType === 'tahdiid'
        ? [
          `${performance.currentSurah || record.quran?.currentSurah || ''} ${performance.fromVerse || ''}`.trim(),
          `${performance.endingSurah || performance.currentSurah || record.quran?.currentSurah || ''} ${performance.endingAyah || performance.toVerse || ''}`.trim(),
        ].filter(Boolean).join(' → ')
        : [performance.fromVerse || record.subci?.fromVerse || record.quran?.fromVerse,
          performance.toVerse || record.subci?.toVerse || record.quran?.toVerse].filter(Boolean).join('–'),
    }));

  const rows = records.flatMap((record) =>
    getRows(record).map((row, index) => ({
      key: `${record._id}-${row.student?._id || index}`,
      record,
      ...row,
    }))
  );

  const reportTitle = `${t(moduleType)} — ${isClassReport ? t('classReport') : t('studentReport')}`;

  const getSubcisExportTable = (record) => ({
    headers: ['Magaca Ardayga', 'Xaaladda'],
    rows: (record.studentPerformances || []).map((performance) => {
      const normalizedStatus = String(performance.studentStatus || '').trim().toLowerCase();
      const status = normalizedStatus === 'gartay'
        ? 'Gartay'
        : ['garanwaayay', 'garan waayay', 'garanwaaye'].includes(normalizedStatus)
          ? 'Garanwaayy'
          : performance.studentStatus || '—';
      return [performance.student?.fullname || '—', status];
    }),
  });

  const getAllStudentsExportTable = () => ({
    headers: [
      t('date'),
      t('student'),
      t('classOrHalaqa'),
      t('details'),
      t('ayahs'),
      t('remarks'),
    ],
    rows: rows.map((row) => [
      dayjs(row.record.date).format('YYYY-MM-DD'),
      row.student?.fullname || '—',
      row.record.class?.name || row.record.halaqa?.name || row.student?.class?.name || '—',
      row.reason || row.type || '—',
      row.verses || '—',
      row.notes || '—',
    ]),
  });

  const getSurahNumber = (value) => {
    const normalized = String(value || '').trim().toLowerCase();
    const surah = QURAN_SURAHS.find((item) =>
      String(item.number) === normalized
      || item.name.toLowerCase() === normalized
      || item.arabic === normalized
    );
    return surah?.number ? String(surah.number) : '';
  };

  const getSurahName = (value) => {
    const number = getSurahNumber(value);
    return QURAN_SURAHS.find((surah) => String(surah.number) === number)?.name || value || '';
  };

  // Look up the surah object by its number (as stored in editForm for subcis).
  const surahByNumber = (num) => QURAN_SURAHS.find((item) => String(item.number) === String(num));

  // Clamp/sanitize ayah input: strips non-digits and caps to the surah's ayahCount.
  const sanitizeAyahInput = (raw, surah) => {
    const digits = String(raw || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    if (!surah) return digits;
    const n = Number(digits);
    if (!Number.isFinite(n) || n < 1) return '';
    if (n > surah.ayahCount) return String(surah.ayahCount);
    return String(n);
  };

  // Validation for the whole form before save. Returns error string or null.
  const validateEditForm = () => {
    if (!editForm) return null;

    if (moduleType === 'tahdiid') {
      for (const perf of editForm.studentPerformances) {
        const hasAny = perf.currentSurah || perf.fromVerse || perf.endingSurah || perf.endingAyah;
        if (!hasAny) continue;
        const startSurah = QURAN_SURAHS.find((s) => s.name.toLowerCase() === String(perf.currentSurah || '').toLowerCase());
        const endSurah = QURAN_SURAHS.find((s) => s.name.toLowerCase() === String(perf.endingSurah || '').toLowerCase());
        if (!startSurah || !endSurah) return 'Hubi suuradda iyo aayadaha arday kasta.';
        const from = Number(perf.fromVerse);
        const to = Number(perf.endingAyah);
        if (!Number.isInteger(from) || from < 1 || from > startSurah.ayahCount) {
          return `Aayadda bilowga waa inay u dhexeeyso 1–${startSurah.ayahCount} (suuradda ${startSurah.name}).`;
        }
        if (!Number.isInteger(to) || to < 1 || to > endSurah.ayahCount) {
          return `Aayadda dhammaadka waa inay u dhexeeyso 1–${endSurah.ayahCount} (suuradda ${endSurah.name}).`;
        }
      }
      return null;
    }

    // subcis
    const startSurah = surahByNumber(editForm.startingSurah);
    const endSurah = surahByNumber(editForm.endingSurah);
    if (!startSurah || !endSurah) return 'Dooro suuradda laga bilaabay iyo tan lagu joojiyey.';
    const from = Number(editForm.fromVerse);
    const to = Number(editForm.toVerse);
    if (!Number.isInteger(from) || from < 1 || from > startSurah.ayahCount) {
      return `Aayadda bilowga waa inay u dhexeeyso 1–${startSurah.ayahCount} (suuradda ${startSurah.name}).`;
    }
    if (!Number.isInteger(to) || to < 1 || to > endSurah.ayahCount) {
      return `Aayadda dhammaadka waa inay u dhexeeyso 1–${endSurah.ayahCount} (suuradda ${endSurah.name}).`;
    }
    return null;
  };

  const openEdit = (record) => {
    setError('');
    setEditRecord(record);
    if (moduleType === 'tahdiid') {
      setEditForm({
        studentPerformances: (record.studentPerformances || []).map((performance) => ({
          student: performance.student?._id || performance.student,
          dailyLessonHint: performance.dailyLessonHint || '',
          currentSurah: getSurahName(performance.currentSurah),
          fromVerse: performance.fromVerse || '',
          endingSurah: getSurahName(performance.endingSurah || performance.currentSurah),
          endingAyah: performance.endingAyah || performance.toVerse || '',
          studentStatus: performance.studentStatus || 'dhexda_maraya',
          notes: performance.notes || '',
        })),
      });
      return;
    }

    const normalizeStatus = (status) => {
      const normalized = String(status || '').trim().toLowerCase();
      if (normalized === 'gartay') return 'Gartay';
      if (['garanwaayay', 'garan waayay', 'garan waaye'].includes(normalized)) return 'Garanwaayay';
      return '';
    };
    setEditForm({
      startingSurah: getSurahNumber(record.subci?.startingSurah),
      endingSurah: getSurahNumber(record.subci?.endingSurah || record.subci?.startingSurah),
      fromVerse: record.subci?.fromVerse || '',
      toVerse: record.subci?.toVerse || '',
      studentPerformances: (record.studentPerformances || []).map((performance) => ({
        student: performance.student?._id || performance.student,
        studentStatus: normalizeStatus(performance.studentStatus),
      })),
    });
  };

  const updateEditResult = (studentId, status) => {
    setEditForm((current) => ({
      ...current,
      studentPerformances: current.studentPerformances.map((performance) =>
        String(performance.student) === String(studentId)
          ? { ...performance, studentStatus: performance.studentStatus === status ? '' : status }
          : performance
      ),
    }));
  };

  const updateTahdiidPerformance = (studentId, field, value) => {
    setEditForm((current) => ({
      ...current,
      studentPerformances: current.studentPerformances.map((performance) =>
        String(performance.student) === String(studentId)
          ? {
            ...performance,
            [field]: value,
            ...(field === 'currentSurah' ? { fromVerse: '' } : {}),
            ...(field === 'endingSurah' ? { endingAyah: '' } : {}),
          }
          : performance
      ),
    }));
  };

  const saveEdit = async () => {
    if (!editRecord || !editForm) return;

    const validationError = validateEditForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    if (moduleType === 'tahdiid') {
      setSavingEdit(true);
      setError('');
      try {
        const { data } = await axios.put(`/lesson-records/update/${editRecord._id}`, {
          studentPerformances: editForm.studentPerformances,
        });
        setRecords((current) => current.map((record) => (
          record._id === editRecord._id ? data : record
        )));
        setEditRecord(null);
        setEditForm(null);
      } catch (requestError) {
        setError(apiErr(requestError, 'Diiwaanka lama cusboonaysiin karin.'));
      } finally {
        setSavingEdit(false);
      }
      return;
    }

    const startSurah = surahByNumber(editForm.startingSurah);
    const endSurah = surahByNumber(editForm.endingSurah);
    const from = Number(editForm.fromVerse);
    const to = Number(editForm.toVerse);

    setSavingEdit(true);
    setError('');
    try {
      await axios.put(`/lesson-records/update/${editRecord._id}`, {
        subci: {
          startingSurah: startSurah.name,
          endingSurah: endSurah.name,
          fromVerse: String(from),
          toVerse: String(to),
          taxdiid: editRecord.subci?.taxdiid || '',
          notes: editRecord.subci?.notes || '',
        },
        studentPerformances: editForm.studentPerformances,
      });
      const refreshed = records.map((record) =>
        record._id === editRecord._id
          ? {
            ...record,
            subci: {
              ...record.subci,
              startingSurah: startSurah.name,
              endingSurah: endSurah.name,
              fromVerse: String(from),
              toVerse: String(to),
            },
            studentPerformances: record.studentPerformances.map((performance) => {
              const updated = editForm.studentPerformances.find((item) =>
                String(item.student) === String(performance.student?._id || performance.student)
              );
              return updated ? { ...performance, studentStatus: updated.studentStatus } : performance;
            }),
          }
          : record
      );
      setRecords(refreshed);
      setEditRecord(null);
      setEditForm(null);
    } catch (requestError) {
      setError(apiErr(requestError, 'Diiwaanka lama cusboonsiin karin.'));
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <FileBarChart2 className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{reportTitle}</h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">
                  {isClassReport ? selectedClass?.name : selectedStudent?.fullname}
                  {range ? ` · ${range.label}` : ''}
                </p>
              </div>
            </div>
            <Link
              to="/teacher/dashboard"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#6D4AA8] transition hover:bg-[#EDE7F8] sm:w-auto"
            >
              {t('returnPanel')}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        {/* Filter card */}
        <section className={`${cardCls} p-4 sm:p-6`}>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="report-class" className={labelCls}>
                {t('selectClass')}
              </label>
              <select
                id="report-class"
                value={selectedClassId}
                onChange={(event) => {
                  setSelectedClassId(event.target.value);
                  setSelectedStudentId('');
                  setRange(null);
                  setRecords([]);
                  setError('');
                }}
                className={inputCls}
              >
                <option value="">{t('selectClass')}</option>
                {classes.map((cls) => (
                  <option key={cls._id} value={cls._id}>{cls.name}</option>
                ))}
              </select>
            </div>

            {!isClassReport && (
              <div>
                <label htmlFor="report-student" className={labelCls}>
                  {t('selectStudent')}
                </label>
                <select
                  id="report-student"
                  value={selectedStudentId}
                  onChange={(event) => {
                    setSelectedStudentId(event.target.value);
                    setRange(null);
                    setRecords([]);
                    setError('');
                  }}
                  disabled={!selectedClassId}
                  className={inputCls}
                >
                  <option value="">{t('selectStudent')}</option>
                  {classStudents.map((student) => (
                    <option key={student._id} value={student._id}>{student.fullname}</option>
                  ))}
                </select>
                {selectedClassId && classStudents.length === 0 && (
                  <p className="mt-2 text-sm font-medium text-[#6E6782]">
                    {t('noStudentsInClass') || 'No students in this class.'}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-4">
            <DateRangeFilter
              title={t('reportingPeriod')}
              onApply={applyRange}
              disabled={loading}
              languageAware
            />
          </div>
        </section>

        {loading && (
          <div className={`${cardCls} flex items-center justify-center gap-3 py-14 text-[#6E6782]`} role="status">
            <LoaderCircle className="h-5 w-5 animate-spin text-[#6D4AA8]" aria-hidden="true" />
            <span className="text-base font-medium">{t('loadingReport')}</span>
          </div>
        )}

        {error && !editRecord && (
          <p className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-base font-medium text-rose-700" role="alert">
            {error}
          </p>
        )}

        {range && targetId && !loading && !error && (
          <section className={`${cardCls} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E4F2] px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-[#1F1B2E]">{reportTitle}</h2>
                <span className="rounded-full bg-[#F3EFFA] px-3 py-1 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  {range.label} · {records.length} {t('records')}
                </span>
              </div>
              {rows.length > 0 && (
                <RecordExportActions
                  title={`${reportTitle} — ${t('allStudents') || 'All Students'}`}
                  subtitle={`${selectedClass?.name || ''} · ${range.label}`}
                  fileName={`${moduleType}-all-students-${range.startDate}-${range.endDate}`}
                  fields={[
                    { label: t('class'), value: selectedClass?.name || '—' },
                    { label: t('student'), value: isClassReport ? (t('allStudents') || 'All Students') : (selectedStudent?.fullname || '—') },
                    { label: t('reportingPeriod'), value: range.label },
                    { label: t('records'), value: String(records.length) },
                    { label: t('rows'), value: String(rows.length) },
                  ]}
                  dataTable={getAllStudentsExportTable()}
                />
              )}
            </div>
            {rows.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  <FileBarChart2 className="h-7 w-7" aria-hidden="true" />
                </span>
                <p className="text-base font-semibold text-[#6E6782]">{t('noRecords')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="qa-table w-full text-left text-base">
                  <thead className="bg-[#F3EFFA]">
                    <tr>
                      <th className={thCls}>{t('date')}</th>
                      <th className={thCls}>{t('student')}</th>
                      <th className={thCls}>{t('classOrHalaqa')}</th>
                      <th className={thCls}>Faah-faahin</th>
                      <th className={thCls}>{t('ayahs')}</th>
                      <th className={thCls}>{t('remarks')}</th>
                      <th className={thCls}>Edit</th>
                      <th className={thCls}>Report</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E4F2]">
                    {rows.map((row) => (
                      <tr key={row.key} className="transition hover:bg-[#F3EFFA]/60">
                        <td className="whitespace-nowrap px-4 py-3 text-base text-[#6E6782]">{dayjs(row.record.date).format('YYYY-MM-DD')}</td>
                        <td className="px-4 py-3 text-base font-semibold text-[#1F1B2E]">{row.student?.fullname || selectedStudent?.fullname || '—'}</td>
                        <td className="px-4 py-3 text-base text-[#6E6782]">{row.record.class?.name || row.record.halaqa?.name || row.student?.class?.name || '—'}</td>
                        <td className="px-4 py-3 text-base">
                          <button
                            type="button"
                            onClick={() => setDetailRecord(row.record)}
                            className="rounded-xl border border-[#E9E4F2] bg-[#F3EFFA] px-3 py-1.5 text-sm font-bold text-[#6D4AA8] transition hover:bg-[#EDE7F8]"
                          >
                            Faah-faahin
                          </button>
                        </td>
                        <td className="px-4 py-3 text-base text-[#6E6782]">{row.verses || '—'}</td>
                        <td className="px-4 py-3 text-base text-[#6E6782]">{row.notes || '—'}</td>
                        <td className="px-4 py-3 text-base">
                          {moduleType !== 'discipline' && (
                            <button
                              type="button"
                              onClick={() => openEdit(row.record)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E4F2] bg-white px-3 py-1.5 text-sm font-bold text-[#1F1B2E] transition hover:bg-[#F3EFFA]"
                            >
                              <Pencil size={14} aria-hidden="true" /> Edit
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-base">
                          <RecordExportActions
                            title={moduleType === 'subcis' ? 'Faahfaahinta xalaqada' : reportTitle}
                            subtitle={moduleType === 'subcis'
                              ? `${row.record.halaqa?.name || 'Xalaqo'} · ${dayjs(row.record.date).format('YYYY-MM-DD')}`
                              : undefined}
                            fileName={`${moduleType}-${row.student?.fullname || selectedStudent?.fullname || 'record'}-${dayjs(row.record.date).format('YYYY-MM-DD')}`}
                            fields={moduleType === 'subcis'
                              ? [
                                {
                                  label: 'Laga Bilaabay',
                                  value: `${row.record.subci?.startingSurah || '—'} · Aayad ${row.record.subci?.fromVerse || '—'}`,
                                },
                                {
                                  label: 'Lagu Joojiyey',
                                  value: `${row.record.subci?.endingSurah || row.record.subci?.startingSurah || '—'} · Aayad ${row.record.subci?.toVerse || '—'}`,
                                },
                              ]
                              : [
                                { label: t('date'), value: dayjs(row.record.date).format('YYYY-MM-DD') },
                                { label: t('student'), value: row.student?.fullname || selectedStudent?.fullname || '—' },
                                { label: t('classOrHalaqa'), value: row.record.class?.name || row.record.halaqa?.name || row.student?.class?.name || '—' },
                                { label: t('details'), value: row.reason || row.type || '—' },
                                { label: t('ayahs'), value: row.verses || '—' },
                                { label: t('remarks'), value: row.notes || '—' },
                              ]}
                            dataTable={moduleType === 'subcis' ? getSubcisExportTable(row.record) : undefined}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Detail modal */}
      {detailRecord && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-6"
          role="presentation"
          onMouseDown={(event) => event.target === event.currentTarget && setDetailRecord(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-[#E9E4F2] bg-white shadow-2xl sm:rounded-2xl"
          >
            <header className="flex items-center justify-between bg-[#6D4AA8] px-5 py-4 text-white sm:px-7">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold">Faahfaahinta {moduleType === 'tahdiid' ? 'Tahdiid' : 'xalaqada'}</h2>
                <p className="mt-0.5 truncate text-sm text-white/80">
                  {detailRecord.class?.name || detailRecord.halaqa?.name || '—'} · {dayjs(detailRecord.date).format('YYYY-MM-DD')}
                </p>
              </div>
              <button type="button" onClick={() => setDetailRecord(null)} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15" aria-label="Xir">
                <X size={20} />
              </button>
            </header>
            <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              {moduleType === 'subcis' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
                    <p className="text-sm font-semibold uppercase tracking-wide text-[#6E6782]">Laga Bilaabay</p>
                    <p className="mt-1 text-base font-bold text-[#1F1B2E]">
                      {detailRecord.subci?.startingSurah || '—'} · Aayad {detailRecord.subci?.fromVerse || '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
                    <p className="text-sm font-semibold uppercase tracking-wide text-[#6E6782]">Lagu Joojiyey</p>
                    <p className="mt-1 text-base font-bold text-[#1F1B2E]">
                      {detailRecord.subci?.endingSurah || detailRecord.subci?.startingSurah || '—'} · Aayad {detailRecord.subci?.toVerse || '—'}
                    </p>
                  </div>
                </div>
              )}
              <div className="overflow-hidden rounded-2xl border border-[#E9E4F2]">
                <div className="overflow-x-auto">
                  <table className="qa-table w-full text-base">
                    <thead className="bg-[#F3EFFA] text-sm uppercase tracking-wide text-[#6E6782]">
                      <tr>
                        <th className={thCls}>Magaca Ardayga</th>
                        {moduleType === 'tahdiid' && (
                          <>
                            <th className={thCls}>Halka Laga Bilaabay</th>
                            <th className={thCls}>Halka Lagu Dhammeeyey</th>
                          </>
                        )}
                        <th className={thCls}>Xaaladda</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9E4F2]">
                      {(detailRecord.studentPerformances || []).map((performance, index) => (
                        <tr key={performance.student?._id || performance.student || index} className="hover:bg-[#F3EFFA]/60">
                          <td className="px-4 py-3 text-base font-semibold text-[#1F1B2E]">{performance.student?.fullname || '—'}</td>
                          {moduleType === 'tahdiid' && (
                            <>
                              <td className="px-4 py-3 text-base text-[#6E6782]">
                                {performance.currentSurah || '—'} · Aayad {performance.fromVerse || '—'}
                              </td>
                              <td className="px-4 py-3 text-base text-[#6E6782]">
                                {performance.endingSurah || performance.currentSurah || '—'} · Aayad {performance.endingAyah || performance.toVerse || '—'}
                              </td>
                            </>
                          )}
                          <td className="px-4 py-3 text-base">
                            {moduleType === 'subcis' && String(performance.studentStatus || '').toLowerCase() === 'gartay'
                              ? <span className="inline-flex rounded-full bg-[#F3EFFA] px-2.5 py-1 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">Gartay</span>
                              : moduleType === 'subcis' && ['garanwaayay', 'garan waayay'].includes(String(performance.studentStatus || '').trim().toLowerCase())
                                ? <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-1 text-sm font-bold text-rose-700 ring-1 ring-rose-200">Garanwaayy</span>
                                : moduleType === 'tahdiid'
                                  ? <span className="font-semibold text-[#1F1B2E]">{performance.studentStatus || '—'}</span>
                                  : <span className="text-[#6E6782]">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Edit modal */}
      {editRecord && editForm && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-6"
          role="presentation"
          onMouseDown={(event) => event.target === event.currentTarget && !savingEdit && setEditRecord(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-[#E9E4F2] bg-white shadow-2xl sm:rounded-2xl"
          >
            <header className="flex items-center justify-between bg-[#6D4AA8] px-5 py-4 text-white sm:px-7">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold">Wax ka beddel {moduleType === 'tahdiid' ? 'Tahdiid' : 'Diiwaanka xalaqada'}</h2>
                <p className="mt-0.5 truncate text-sm text-white/80">
                  {editRecord.class?.name || editRecord.halaqa?.name || '—'} · {dayjs(editRecord.date).format('YYYY-MM-DD')}
                </p>
              </div>
              <button type="button" onClick={() => setEditRecord(null)} disabled={savingEdit} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15 disabled:opacity-50" aria-label="Xir">
                <X size={20} />
              </button>
            </header>

            <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              {error && <p className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-base font-medium text-rose-700" role="alert">{error}</p>}

              {moduleType === 'subcis' && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {[
                    { title: 'Halka Laga Bilaabay', surahKey: 'startingSurah', ayahKey: 'fromVerse' },
                    { title: 'Halka Lagu Joojiyey', surahKey: 'endingSurah', ayahKey: 'toVerse' },
                  ].map((position) => {
                    const surah = surahByNumber(editForm[position.surahKey]);
                    const ayahValue = editForm[position.ayahKey] || '';
                    return (
                      <div key={position.surahKey} className="rounded-xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
                        <h3 className="mb-3 text-base font-bold text-[#1F1B2E]">{position.title}</h3>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label className="block text-base font-semibold text-[#1F1B2E]">
                            Suuradda
                            <select
                              value={editForm[position.surahKey]}
                              onChange={(event) => setEditForm((current) => ({
                                ...current,
                                [position.surahKey]: event.target.value,
                                [position.ayahKey]: '',
                              }))}
                              className={`${inputCls} mt-2`}
                            >
                              <option value="">-- Dooro --</option>
                              {QURAN_SURAHS.map((item) => (
                                <option key={item.number} value={item.number}>{item.number}. {item.name} — {item.arabic}</option>
                              ))}
                            </select>
                          </label>
                          <label className="block text-base font-semibold text-[#1F1B2E]">
                            Aayadda
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={surah ? surah.ayahCount : undefined}
                              step={1}
                              value={ayahValue}
                              disabled={!surah}
                              placeholder={surah ? `1 – ${surah.ayahCount}` : '-- Dooro suuradda --'}
                              onChange={(event) => {
                                const clean = sanitizeAyahInput(event.target.value, surah);
                                setEditForm((current) => ({ ...current, [position.ayahKey]: clean }));
                              }}
                              className={`${inputCls} mt-2`}
                            />
                            {surah && (
                              <span className="mt-1.5 block text-sm text-[#6E6782]">
                                Suuradda {surah.name} waxay leedahay {surah.ayahCount} aayadood (1–{surah.ayahCount}).
                              </span>
                            )}
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {moduleType === 'subcis' ? (
                <div className="overflow-hidden rounded-2xl border border-[#E9E4F2]">
                  <table className="qa-table w-full text-base">
                    <thead className="bg-[#F3EFFA] text-sm uppercase tracking-wide text-[#6E6782]">
                      <tr>
                        <th className={thCls}>Magaca Ardayga</th>
                        <th className={`${thCls} text-center`}>Gartay</th>
                        <th className={`${thCls} text-center`}>Garanwaayay</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9E4F2]">
                      {(editRecord.studentPerformances || []).map((performance) => {
                        const studentId = performance.student?._id || performance.student;
                        const result = editForm.studentPerformances.find((item) =>
                          String(item.student) === String(studentId)
                        )?.studentStatus || '';
                        return (
                          <tr key={studentId} className="hover:bg-[#F3EFFA]/60">
                            <td className="px-4 py-3 text-base font-semibold text-[#1F1B2E]">{performance.student?.fullname || '—'}</td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => updateEditResult(studentId, 'Gartay')}
                                className={`h-10 w-10 rounded-xl border-2 text-base font-bold transition ${result === 'Gartay' ? 'border-[#6D4AA8] bg-[#6D4AA8] text-white shadow-lg shadow-[#6D4AA8]/30' : 'border-[#E9E4F2] bg-white text-[#6E6782] hover:bg-[#F3EFFA]'}`}
                              >
                                {result === 'Gartay' ? '✓' : ''}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => updateEditResult(studentId, 'Garanwaayay')}
                                className={`h-10 w-10 rounded-xl border-2 text-base font-bold transition ${result === 'Garanwaayay' ? 'border-rose-600 bg-rose-600 text-white shadow-lg shadow-rose-500/30' : 'border-[#E9E4F2] bg-white text-[#6E6782] hover:bg-rose-50'}`}
                              >
                                {result === 'Garanwaayay' ? '✓' : ''}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-4">
                  {editRecord.studentPerformances.map((performance) => {
                    const studentId = performance.student?._id || performance.student;
                    const edited = editForm.studentPerformances.find((item) =>
                      String(item.student) === String(studentId)
                    );
                    const startSurah = QURAN_SURAHS.find((item) => item.name === edited?.currentSurah);
                    const endSurah = QURAN_SURAHS.find((item) => item.name === edited?.endingSurah);
                    return (
                      <section key={studentId} className="rounded-xl border border-[#E9E4F2] p-4">
                        <h3 className="mb-3 text-base font-bold text-[#1F1B2E]">{performance.student?.fullname || '—'}</h3>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {[
                            { title: 'Halka Laga Bilaabay', surahKey: 'currentSurah', ayahKey: 'fromVerse', surahData: startSurah },
                            { title: 'Halka Lagu Dhammeeyey', surahKey: 'endingSurah', ayahKey: 'endingAyah', surahData: endSurah },
                          ].map((position) => (
                            <div key={position.surahKey} className="rounded-xl bg-[#F7F5FA] p-3">
                              <h4 className="mb-2 text-sm font-bold text-[#1F1B2E]">{position.title}</h4>
                              <label className="block text-base font-semibold text-[#1F1B2E]">
                                Suuradda
                                <select
                                  value={edited?.[position.surahKey] || ''}
                                  onChange={(event) => updateTahdiidPerformance(studentId, position.surahKey, event.target.value)}
                                  className={`${inputCls} mt-2`}
                                >
                                  <option value="">-- Dooro --</option>
                                  {QURAN_SURAHS.map((item) => (
                                    <option key={item.number} value={item.name}>{item.number}. {item.name} — {item.arabic}</option>
                                  ))}
                                </select>
                              </label>
                              <label className="mt-3 block text-base font-semibold text-[#1F1B2E]">
                                Aayadda
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  max={position.surahData ? position.surahData.ayahCount : undefined}
                                  step={1}
                                  value={edited?.[position.ayahKey] || ''}
                                  disabled={!position.surahData}
                                  placeholder={position.surahData ? `1 – ${position.surahData.ayahCount}` : '-- Dooro suuradda --'}
                                  onChange={(event) => {
                                    const clean = sanitizeAyahInput(event.target.value, position.surahData);
                                    updateTahdiidPerformance(studentId, position.ayahKey, clean);
                                  }}
                                  className={`${inputCls} mt-2`}
                                />
                                {position.surahData && (
                                  <span className="mt-1.5 block text-sm text-[#6E6782]">
                                    Suuradda {position.surahData.name} waxay leedahay {position.surahData.ayahCount} aayadood (1–{position.surahData.ayahCount}).
                                  </span>
                                )}
                              </label>
                            </div>
                          ))}
                          <label className="block text-base font-semibold text-[#1F1B2E]">
                            Xaaladda
                            <select
                              value={edited?.studentStatus || 'dhexda_maraya'}
                              onChange={(event) => updateTahdiidPerformance(studentId, 'studentStatus', event.target.value)}
                              className={`${inputCls} mt-2`}
                            >
                              <option value="gaadhay">Gaadhay</option>
                              <option value="wuu_dhaafay">Wuu dhaafay</option>
                              <option value="dhexda_maraya">Dhexda maraya</option>
                              <option value="aad_uga_fog">Aad uga fog</option>
                            </select>
                          </label>
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>

            <footer className="grid grid-cols-2 gap-2 border-t border-[#E9E4F2] bg-[#F7F5FA] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:gap-3 sm:px-7">
              <button
                type="button"
                onClick={() => setEditRecord(null)}
                disabled={savingEdit}
                className={secondaryBtnCls}
              >
                Ka Noqo
              </button>
              <button
                type="button"
                onClick={saveEdit}
                disabled={savingEdit}
                className={primaryBtnCls}
              >
                {savingEdit && <LoaderCircle className="animate-spin" size={17} aria-hidden="true" />}
                Kaydi
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
};

export default TeacherAdditionalReport;