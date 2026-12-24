import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiCalendar, FiUsers, FiSearch, FiArrowLeft, FiLoader, FiEye, FiBook } from 'react-icons/fi';
import useClassesStore from '../../store/classesStore';
import { useDailyQuranStore } from '../../store/dailyQuranStore';
import { toast } from 'react-hot-toast';

const translations = {
  heading: 'Eeg Taariikhda Casharrada Quraanka',
  selectClass: 'Dooro Fasalka',
  selectDate: 'Dooro Taariikhda',
  studentName: 'Magaca Ardayga',
  studentId: 'Lambarka Ardayga',
  status: 'Heerka Casharka',
  startRange: 'Halka Laga Bilaabay',
  endRange: 'Halka Lagu Joojiyey',
  notes: 'Qoraal',
  noRecords: 'Ma jiraan casharro la diiwaangeliyay taariikhdan.',
  loading: 'Soo dejinaya...',
  back: 'Ku Noqo Abuur Cashar',
  searchClass: 'Raadi fasalka...',
  load: 'Soo deji',
  recordsFound: 'Casharro la helay',
};

const HISTORY_TOAST_ID = 'daily-quran-history-load';

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';
const inputCls =
  'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm';

const DailyQuranLessonHistory = () => {
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const { classes, fetchClasses } = useClassesStore();
  const { classSessionsByDate, getClassSessionsByDate, clearDateSessions, loading } = useDailyQuranStore();

  useEffect(() => {
    const loadClasses = async () => {
      setLoadingClasses(true);
      try {
        await fetchClasses();
      } catch (error) {
        toast.error('Khalad ayaa dhacay markii la soo gelinayay fasallada');
      } finally {
        setLoadingClasses(false);
      }
    };

    loadClasses();
    return () => clearDateSessions();
  }, [fetchClasses, clearDateSessions]);

  const filteredClasses = classes.filter(cls =>
    cls.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (cls.level && cls.level.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const formatDateForDisplay = (dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('so-SO', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  const loadHistory = async (classId, date) => {
    if (!classId || !date) return;
    setIsLoadingHistory(true);
    try {
      toast.loading(translations.loading, { id: HISTORY_TOAST_ID });
      const result = await getClassSessionsByDate(classId, date);
      toast.dismiss(HISTORY_TOAST_ID);
      if (!result.success) {
        toast.error(result.error || 'Khalad ayaa dhacay');
      }
    } catch (error) {
      toast.dismiss(HISTORY_TOAST_ID);
      toast.error('Khalad ayaa dhacay markii la soo gelinayay taariikhda');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleClassSelect = async (classId) => {
    setSelectedClassId(classId);
    await loadHistory(classId, selectedDate);
  };

  const handleDateChange = async (date) => {
    setSelectedDate(date);
    if (selectedClassId) {
      await loadHistory(selectedClassId, date);
    }
  };

  const selectedClass = classes.find((cls) => cls._id === selectedClassId);
  const sessions = classSessionsByDate || [];

  const statusLabel = (record) => {
    if (record.status === 'gartay') return 'Gartay';
    if (record.status === 'garan waayay') return 'Garan Waayay';
    if (record.status === 'majoogo' || record.status === 'absent') return 'Maqan';
    return record.status || 'Majoogo';
  };

  const statusTone = (record) => {
    if (record.status === 'gartay') return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
    if (record.status === 'garan waayay') return 'bg-rose-50 text-rose-700 ring-rose-200';
    return 'bg-amber-50 text-amber-800 ring-amber-200';
  };

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <FiEye className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {translations.heading}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-emerald-100 sm:text-base">
                Eeg casharrada quraanka ee fasalka iyo taariikhda aad dooratay.
              </p>
            </div>
          </div>
          <Link
            to="/CreateDailyQuranSession"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 md:w-auto"
          >
            <FiArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" /> {translations.back}
          </Link>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-6xl space-y-6">
          {/* Floating filters card overlapping the hero */}
          <section className={`${cardCls} relative z-10 -mt-12 shadow-xl sm:-mt-14`}>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Class picker */}
              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-2">
                    <FiUsers className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                    {translations.selectClass}
                  </span>
                </label>
                <div className="relative">
                  <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={translations.searchClass}
                    className={`${inputCls} pl-11`}
                  />
                </div>
                <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                  {loadingClasses ? (
                    <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-slate-500" role="status">
                      <FiLoader className="animate-spin" aria-hidden="true" /> {translations.loading}
                    </div>
                  ) : filteredClasses.length === 0 ? (
                    <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Lama helin fasalo.</div>
                  ) : (
                    filteredClasses.map((cls) => {
                      const active = selectedClassId === cls._id;
                      return (
                        <button
                          key={cls._id}
                          type="button"
                          onClick={() => handleClassSelect(cls._id)}
                          className={`w-full rounded-2xl border px-4 py-3 text-left transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 ${
                            active
                              ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/40'
                              : 'border-slate-200 bg-white hover:bg-emerald-50/60'
                          }`}
                        >
                          <div className="font-semibold text-slate-900">{cls.name}</div>
                          {cls.level && (
                            <div className="mt-0.5 text-xs text-slate-500">Darajo: {cls.level}</div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Date picker */}
              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-2">
                    <FiCalendar className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                    {translations.selectDate}
                  </span>
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className={inputCls}
                />
                <p className="mt-2 text-sm font-medium text-slate-500">
                  {formatDateForDisplay(selectedDate)}
                </p>
              </div>
            </div>
          </section>

          {/* Selected class header + load button */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-slate-900">
                {selectedClass?.name || 'Fasalka aan la dooran'}
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">{formatDateForDisplay(selectedDate)}</p>
            </div>
            <button
              onClick={() => loadHistory(selectedClassId, selectedDate)}
              disabled={!selectedClassId || loading || isLoadingHistory}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoadingHistory ? (
                <>
                  <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {translations.loading}
                </>
              ) : (
                <>
                  <FiEye className="h-4 w-4" aria-hidden="true" />
                  {translations.load}
                </>
              )}
            </button>
          </div>

          {/* Table card */}
          <section className={`${cardCls} overflow-hidden p-0 sm:p-0`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <FiBook className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                {translations.recordsFound}
              </h3>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                {sessions.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              {loading || isLoadingHistory ? (
                <div className="flex items-center justify-center gap-2 px-4 py-14 text-slate-500" role="status">
                  <FiLoader className="h-5 w-5 animate-spin text-emerald-600" aria-hidden="true" />
                  {translations.loading}
                </div>
              ) : sessions.length === 0 ? (
                <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
                    <FiBook className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="text-sm font-semibold text-slate-700">{translations.noRecords}</p>
                </div>
              ) : (
                <table className="qa-table w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">{translations.studentName}</th>
                      <th className="px-4 py-3">{translations.studentId}</th>
                      <th className="px-4 py-3">{translations.startRange}</th>
                      <th className="px-4 py-3">{translations.endRange}</th>
                      <th className="px-4 py-3">{translations.notes}</th>
                      <th className="px-4 py-3">{translations.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sessions.map((record, index) => {
                      const student = record.student || {};
                      return (
                        <tr
                          key={`${student._id || student.studentId || index}-${index}`}
                          className="transition-colors hover:bg-emerald-50/40"
                        >
                          <td className="px-4 py-3 text-slate-500">{index + 1}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-xs font-bold text-white">
                                {(student.fullname || student.name || '?').charAt(0)}
                              </span>
                              <span className="truncate font-semibold text-slate-900">
                                {student.fullname || student.name || '-'}
                              </span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                            {student.studentId || '-'}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {record.surah || '-'}{record.fromVerse ? ` · Aayad ${record.fromVerse}` : ''}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {record.endSurah || record.surah || '-'}{record.toVerse ? ` · Aayad ${record.toVerse}` : ''}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-slate-700" title={record.notes || ''}>
                            {record.notes || '-'}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ${statusTone(record)}`}>
                              {statusLabel(record)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default DailyQuranLessonHistory;