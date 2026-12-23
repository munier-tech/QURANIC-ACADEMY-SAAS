import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import axios from '../../config/axios';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import DateRangeFilter from '../common/DateRangeFilter';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { Pencil, X, LoaderCircle } from 'lucide-react';
import { QURAN_SURAHS } from '../../data/quranSurahs';
import RecordExportActions from '../common/RecordExportActions';

const config = {
  subcis: { endpoint: 'subcis' },
  tahdiid: { endpoint: 'quran' },
  discipline: { endpoint: 'discipline' },
};

const TeacherAdditionalReport = ({ moduleType, reportMode }) => {
  const { classes, fetchClasses } = useClassesStore();
  const { students, fetchStudents } = useStudentsStore();
  const { t } = useTeacherLanguage();
  const [selectedId, setSelectedId] = useState('');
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
    () => students.find((student) => student._id === selectedId),
    [students, selectedId]
  );
  const selectedClass = useMemo(
    () => classes.find((item) => item._id === selectedId),
    [classes, selectedId]
  );

  const applyRange = async (dateRange) => {
    setRange(dateRange);
    setError('');
    setRecords([]);
    if (!selectedId) {
      setError(isClassReport ? t('selectClassFirst') : t('selectStudentFirst'));
      return;
    }

    setLoading(true);
    try {
      const url = moduleType === 'discipline'
        ? `/discipline/report/${reportMode}/${selectedId}`
        : `/lesson-records/report/${module.endpoint}/${reportMode}/${selectedId}`;
      const response = await axios.get(url, {
        params: { startDate: dateRange.startDate, endDate: dateRange.endDate },
      });
      setRecords(response.data.records || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || t('couldNotLoadReport'));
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
      if (['garanwaayay', 'garan waayay', 'garanwaaye'].includes(normalized)) return 'Garanwaayay';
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
    if (moduleType === 'tahdiid') {
      const invalidPerformance = editForm.studentPerformances.find((performance) => {
        if (!performance.currentSurah && !performance.fromVerse
          && !performance.endingSurah && !performance.endingAyah) return false;
        const startSurah = QURAN_SURAHS.find((surah) => (
          surah.name.toLowerCase() === performance.currentSurah.toLowerCase()
        ));
        const endSurah = QURAN_SURAHS.find((surah) => (
          surah.name.toLowerCase() === performance.endingSurah.toLowerCase()
        ));
        return !startSurah || !endSurah
          || !Number.isInteger(Number(performance.fromVerse))
          || !Number.isInteger(Number(performance.endingAyah))
          || Number(performance.fromVerse) < 1
          || Number(performance.fromVerse) > startSurah.ayahCount
          || Number(performance.endingAyah) < 1
          || Number(performance.endingAyah) > endSurah.ayahCount;
      });
      if (invalidPerformance) {
        setError('Hubi suuradda iyo aayadaha arday kasta.');
        return;
      }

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
        setError(requestError.response?.data?.message || 'Diiwaanka lama cusboonaysiin karin.');
      } finally {
        setSavingEdit(false);
      }
      return;
    }

    const startSurah = QURAN_SURAHS.find((item) => String(item.number) === editForm.startingSurah);
    const endSurah = QURAN_SURAHS.find((item) => String(item.number) === editForm.endingSurah);
    const from = Number(editForm.fromVerse);
    const to = Number(editForm.toVerse);
    if (!startSurah || !endSurah) {
      setError('Dooro suuradda laga bilaabay iyo tan lagu joojiyey.');
      return;
    }
    if (!Number.isInteger(from) || from < 1 || from > startSurah.ayahCount
      || !Number.isInteger(to) || to < 1 || to > endSurah.ayahCount) {
      setError('Dooro aayado sax ah oo ku dhex jira suuradaha la doortay.');
      return;
    }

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
      setError(requestError.response?.data?.message || 'Diiwaanka lama cusboonaysiin karin.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{reportTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {isClassReport ? selectedClass?.name : selectedStudent?.fullname}
            {range ? ` · ${range.label}` : ''}
          </p>
        </div>
        <Link to="/teacher/dashboard" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          {t('returnPanel')}
        </Link>
      </header>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <label className="mb-4 block max-w-xl text-sm font-semibold text-slate-700">
          {isClassReport ? t('selectClass') : t('selectStudent')}
          <select
            value={selectedId}
            onChange={(event) => {
              setSelectedId(event.target.value);
              setRange(null);
              setRecords([]);
              setError('');
            }}
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
          >
            <option value="">{isClassReport ? t('selectClass') : t('selectStudent')}</option>
            {(isClassReport ? classes : students.filter((student) => student.isActive !== false)).map((item) => (
              <option key={item._id} value={item._id}>
                {isClassReport ? item.name : `${item.fullname}${item.class?.name ? ` — ${item.class.name}` : ''}`}
              </option>
            ))}
          </select>
        </label>
        <DateRangeFilter
          title={t('reportingPeriod')}
          onApply={applyRange}
          disabled={loading}
          languageAware
        />
      </section>

      {loading && <p className="text-sm text-emerald-600" role="status">{t('loadingReport')}</p>}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}

      {range && selectedId && !loading && !error && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
            <h2 className="font-semibold text-slate-900">{reportTitle}</h2>
            <span className="text-sm text-slate-600">{range.label} · {records.length} {t('records')}</span>
          </div>
          {rows.length === 0 ? (
            <p className="p-5 text-sm text-slate-600">{t('noRecords')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="qa-table min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">{t('date')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">{t('student')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">{t('classOrHalaqa')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Faah-faahin</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">{t('ayahs')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">{t('remarks')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Edit</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">{dayjs(row.record.date).format('YYYY-MM-DD')}</td>
                      <td className="px-4 py-3 text-sm">{row.student?.fullname || selectedStudent?.fullname || '—'}</td>
                      <td className="px-4 py-3 text-sm">{row.record.class?.name || row.record.halaqa?.name || row.student?.class?.name || '—'}</td>
                      <td className="px-4 py-3 text-sm">
                        <button
                          type="button"
                          onClick={() => setDetailRecord(row.record)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          Faah-faahin
                        </button>
                      </td>
                      <td className="px-4 py-3 text-sm">{row.verses || '—'}</td>
                      <td className="px-4 py-3 text-sm">{row.notes || '—'}</td>
                      <td className="px-4 py-3 text-sm">
                        {moduleType !== 'discipline' && (
                          <button
                            type="button"
                            onClick={() => openEdit(row.record)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil size={14} /> Edit
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm">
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

      {detailRecord && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
          role="presentation"
          onMouseDown={(event) => event.target === event.currentTarget && setDetailRecord(null)}
        >
          <section role="dialog" aria-modal="true" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Faahfaahinta {moduleType === 'tahdiid' ? 'Tahdiid' : 'xalaqada'}</h2>
                <p className="mt-1 text-sm text-slate-500">{detailRecord.class?.name || detailRecord.halaqa?.name || '—'} · {dayjs(detailRecord.date).format('YYYY-MM-DD')}</p>
              </div>
              <button type="button" onClick={() => setDetailRecord(null)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Xir">
                <X size={20} />
              </button>
            </header>
            <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              {moduleType === 'subcis' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase text-slate-500">Laga Bilaabay</p>
                    <p className="mt-1 font-bold text-slate-900">
                      {detailRecord.subci?.startingSurah || '—'} · Aayad {detailRecord.subci?.fromVerse || '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase text-slate-500">Lagu Joojiyey</p>
                    <p className="mt-1 font-bold text-slate-900">
                      {detailRecord.subci?.endingSurah || detailRecord.subci?.startingSurah || '—'} · Aayad {detailRecord.subci?.toVerse || '—'}
                    </p>
                  </div>
                </div>
              )}
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="qa-table w-full">
                  <thead className="bg-slate-50">
                    <tr className="text-left text-xs font-bold uppercase text-slate-500">
                      <th className="px-4 py-3">Magaca Ardayga</th>
                      {moduleType === 'tahdiid' && (
                        <>
                          <th className="px-4 py-3">Halka Laga Bilaabay</th>
                          <th className="px-4 py-3">Halka Lagu Dhammeeyey</th>
                        </>
                      )}
                      <th className="px-4 py-3">Xaaladda</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detailRecord.studentPerformances || []).map((performance, index) => (
                      <tr key={performance.student?._id || performance.student || index} className="border-t border-slate-100">
                        <td className="px-4 py-3 text-sm font-medium text-slate-800">{performance.student?.fullname || '—'}</td>
                        {moduleType === 'tahdiid' && (
                          <>
                            <td className="px-4 py-3 text-sm text-slate-700">
                              {performance.currentSurah || '—'} · Aayad {performance.fromVerse || '—'}
                            </td>
                            <td className="px-4 py-3 text-sm text-slate-700">
                              {performance.endingSurah || performance.currentSurah || '—'} · Aayad {performance.endingAyah || performance.toVerse || '—'}
                            </td>
                          </>
                        )}
                        <td className="px-4 py-3 text-sm">
                          {moduleType === 'subcis' && String(performance.studentStatus || '').toLowerCase() === 'gartay'
                            ? <span className="font-bold text-emerald-700">Gartay</span>
                            : moduleType === 'subcis' && ['garanwaayay', 'garan waayay'].includes(String(performance.studentStatus || '').trim().toLowerCase())
                              ? <span className="font-bold text-rose-700">Garanwaayy</span>
                              : moduleType === 'tahdiid'
                                ? <span className="font-bold text-slate-700">{performance.studentStatus || '—'}</span>
                                : <span className="text-slate-500">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}

      {editRecord && editForm && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
          role="presentation"
          onMouseDown={(event) => event.target === event.currentTarget && !savingEdit && setEditRecord(null)}
        >
          <section role="dialog" aria-modal="true" className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Wax ka beddel {moduleType === 'tahdiid' ? 'Tahdiid' : 'Diiwaanka xalaqada'}</h2>
                <p className="mt-1 text-sm text-slate-500">{editRecord.class?.name || editRecord.halaqa?.name || '—'} · {dayjs(editRecord.date).format('YYYY-MM-DD')}</p>
              </div>
              <button type="button" onClick={() => setEditRecord(null)} disabled={savingEdit} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Xir">
                <X size={20} />
              </button>
            </header>
            <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
              {moduleType === 'subcis' && <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {[
                  { title: 'Halka Laga Bilaabay', surahKey: 'startingSurah', ayahKey: 'fromVerse' },
                  { title: 'Halka Lagu Joojiyey', surahKey: 'endingSurah', ayahKey: 'toVerse' },
                ].map((position) => {
                  const surah = QURAN_SURAHS.find((item) => String(item.number) === editForm[position.surahKey]);
                  return (
                    <div key={position.surahKey} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <h3 className="mb-3 font-bold text-slate-900">{position.title}</h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="text-sm font-semibold text-slate-700">
                          Suuradda
                          <select
                            value={editForm[position.surahKey]}
                            onChange={(event) => setEditForm((current) => ({
                              ...current,
                              [position.surahKey]: event.target.value,
                              [position.ayahKey]: '',
                            }))}
                            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5"
                          >
                            <option value="">-- Dooro --</option>
                            {QURAN_SURAHS.map((item) => (
                              <option key={item.number} value={item.number}>{item.number}. {item.name} — {item.arabic}</option>
                            ))}
                          </select>
                        </label>
                        <label className="text-sm font-semibold text-slate-700">
                          Aayadda
                          <select
                            value={editForm[position.ayahKey]}
                            onChange={(event) => setEditForm((current) => ({ ...current, [position.ayahKey]: event.target.value }))}
                            disabled={!surah}
                            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100"
                          >
                            <option value="">-- Dooro --</option>
                            {surah && Array.from({ length: surah.ayahCount }, (_, index) => (
                              <option key={index + 1} value={index + 1}>{index + 1}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>}

              {moduleType === 'subcis' ? <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="qa-table w-full">
                  <thead className="bg-slate-50">
                    <tr className="text-left text-xs font-bold uppercase text-slate-500">
                      <th className="px-4 py-3">Magaca Ardayga</th>
                      <th className="px-4 py-3 text-center">Gartay</th>
                      <th className="px-4 py-3 text-center">Garanwaayay</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(editRecord.studentPerformances || []).map((performance) => {
                      const studentId = performance.student?._id || performance.student;
                      const result = editForm.studentPerformances.find((item) =>
                        String(item.student) === String(studentId)
                      )?.studentStatus || '';
                      return (
                        <tr key={studentId} className="border-t border-slate-100">
                          <td className="px-4 py-3 text-sm font-medium text-slate-800">{performance.student?.fullname || '—'}</td>
                          <td className="px-4 py-3 text-center">
                            <button type="button" onClick={() => updateEditResult(studentId, 'Gartay')} className={`h-7 w-7 rounded-md border ${result === 'Gartay' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white'}`}>
                              {result === 'Gartay' && '✓'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button type="button" onClick={() => updateEditResult(studentId, 'Garanwaayay')} className={`h-7 w-7 rounded-md border ${result === 'Garanwaayay' ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-300 bg-white'}`}>
                              {result === 'Garanwaayay' && '✓'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div> : <div className="space-y-4">
                {editRecord.studentPerformances.map((performance) => {
                  const studentId = performance.student?._id || performance.student;
                  const edited = editForm.studentPerformances.find((item) =>
                    String(item.student) === String(studentId)
                  );
                  const startSurah = QURAN_SURAHS.find((item) => item.name === edited?.currentSurah);
                  const endSurah = QURAN_SURAHS.find((item) => item.name === edited?.endingSurah);
                  return (
                    <section key={studentId} className="rounded-xl border border-slate-200 p-4">
                      <h3 className="mb-3 font-semibold text-slate-900">{performance.student?.fullname || '—'}</h3>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {[
                          { title: 'Halka Laga Bilaabay', surahKey: 'currentSurah', ayahKey: 'fromVerse', surahData: startSurah },
                          { title: 'Halka Lagu Dhammeeyey', surahKey: 'endingSurah', ayahKey: 'endingAyah', surahData: endSurah },
                        ].map((position) => (
                          <div key={position.surahKey} className="rounded-xl bg-slate-50 p-3">
                            <h4 className="mb-2 text-sm font-bold text-slate-800">{position.title}</h4>
                            <label className="text-sm font-semibold text-slate-700">
                              Suuradda
                              <select
                                value={edited?.[position.surahKey] || ''}
                                onChange={(event) => updateTahdiidPerformance(studentId, position.surahKey, event.target.value)}
                                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5"
                              >
                                <option value="">-- Dooro --</option>
                                {QURAN_SURAHS.map((item) => (
                                  <option key={item.number} value={item.name}>{item.number}. {item.name} — {item.arabic}</option>
                                ))}
                              </select>
                            </label>
                            <label className="mt-3 block text-sm font-semibold text-slate-700">
                              Aayadda
                              <select
                                value={edited?.[position.ayahKey] || ''}
                                onChange={(event) => updateTahdiidPerformance(studentId, position.ayahKey, event.target.value)}
                                disabled={!position.surahData}
                                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100"
                              >
                                <option value="">-- Dooro --</option>
                                {position.surahData && Array.from({ length: position.surahData.ayahCount }, (_, index) => (
                                  <option key={index + 1} value={index + 1}>{index + 1}</option>
                                ))}
                              </select>
                            </label>
                          </div>
                        ))}
                        <label className="text-sm font-semibold text-slate-700">
                          Xaaladda
                          <select
                            value={edited?.studentStatus || 'dhexda_maraya'}
                            onChange={(event) => updateTahdiidPerformance(studentId, 'studentStatus', event.target.value)}
                            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5"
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
              </div>}
            </div>
            <footer className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
              <button type="button" onClick={() => setEditRecord(null)} disabled={savingEdit} className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-700">
                Ka Noqo
              </button>
              <button type="button" onClick={saveEdit} disabled={savingEdit} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white disabled:opacity-60">
                {savingEdit && <LoaderCircle className="animate-spin" size={17} />}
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
