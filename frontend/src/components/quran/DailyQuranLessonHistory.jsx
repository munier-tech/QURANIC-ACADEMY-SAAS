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
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white';
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]';
const inputCls =
  'w-full min-h-[52px] rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:cursor-not-allowed disabled:bg-[#F7F5FA] disabled:opacity-60';
const thCls = 'px-4 py-3 text-left text-sm font-bold uppercase tracking-wide text-[#6E6782]';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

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
    if (record.status === 'gartay') return 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]';
    if (record.status === 'garan waayay') return 'bg-rose-50 text-rose-700 ring-rose-200';
    return 'bg-amber-50 text-amber-800 ring-amber-200';
  };

  return (
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <FiEye className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
                  {translations.heading}
                </h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">
                  Eeg casharrada quraanka ee fasalka iyo taariikhda aad dooratay.
                </p>
              </div>
            </div>
            <Link
              to="/CreateDailyQuranSession"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#6D4AA8] transition hover:bg-[#EDE7F8] sm:w-auto"
            >
              <FiArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" /> {translations.back}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-6xl space-y-6">
          {/* Filters card */}
          <section className={`${cardCls} p-4 sm:p-6`}>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Class picker */}
              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-2">
                    <FiUsers className="h-4 w-4 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                    {translations.selectClass}
                  </span>
                </label>
                <div className="relative">
                  <FiSearch className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={translations.searchClass}
                    className={`${inputCls} pl-12`}
                  />
                </div>
                <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                  {loadingClasses ? (
                    <div className="flex items-center gap-2 rounded-xl bg-[#F7F5FA] px-4 py-3 text-[#6E6782]" role="status">
                      <FiLoader className="animate-spin" aria-hidden="true" /> {translations.loading}
                    </div>
                  ) : filteredClasses.length === 0 ? (
                    <div className="rounded-xl bg-[#F7F5FA] px-4 py-3 text-sm text-[#6E6782]">Lama helin fasalo.</div>
                  ) : (
                    filteredClasses.map((cls) => {
                      const active = selectedClassId === cls._id;
                      return (
                        <button
                          key={cls._id}
                          type="button"
                          onClick={() => handleClassSelect(cls._id)}
                          className={`w-full rounded-2xl border px-4 py-3 text-left transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/20 ${
                            active
                              ? 'border-[#6D4AA8] bg-[#F3EFFA] ring-2 ring-[#6D4AA8]/40'
                              : 'border-[#E9E4F2] bg-white hover:bg-[#F3EFFA]/60'
                          }`}
                        >
                          <div className="text-base font-semibold text-[#1F1B2E]">{cls.name}</div>
                          {cls.level && (
                            <div className="mt-0.5 text-sm text-[#6E6782]">Darajo: {cls.level}</div>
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
                    <FiCalendar className="h-4 w-4 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                    {translations.selectDate}
                  </span>
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className={inputCls}
                />
                <p className="mt-2 text-base font-medium text-[#6E6782]">
                  {formatDateForDisplay(selectedDate)}
                </p>
              </div>
            </div>
          </section>

          {/* Selected class header + load button */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold text-[#1F1B2E]">
                {selectedClass?.name || 'Fasalka aan la dooran'}
              </h2>
              <p className="mt-0.5 text-base text-[#6E6782]">{formatDateForDisplay(selectedDate)}</p>
            </div>
            <button
              onClick={() => loadHistory(selectedClassId, selectedDate)}
              disabled={!selectedClassId || loading || isLoadingHistory}
              className={primaryBtnCls}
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
          <section className={`${cardCls} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E4F2] px-5 py-4">
              <h3 className="flex items-center gap-2 text-xl font-bold text-[#1F1B2E]">
                <FiBook className="h-5 w-5 shrink-0 text-[#6D4AA8]" aria-hidden="true" />
                {translations.recordsFound}
              </h3>
              <span className="rounded-full bg-[#F3EFFA] px-3 py-1 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                {sessions.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              {loading || isLoadingHistory ? (
                <div className="flex items-center justify-center gap-2 px-4 py-14 text-[#6E6782]" role="status">
                  <FiLoader className="h-5 w-5 animate-spin text-[#6D4AA8]" aria-hidden="true" />
                  {translations.loading}
                </div>
              ) : sessions.length === 0 ? (
                <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                    <FiBook className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="text-base font-semibold text-[#6E6782]">{translations.noRecords}</p>
                </div>
              ) : (
                <table className="qa-table w-full text-left text-base">
                  <thead className="bg-[#F3EFFA]">
                    <tr>
                      <th className={thCls}>#</th>
                      <th className={thCls}>{translations.studentName}</th>
                      <th className={thCls}>{translations.studentId}</th>
                      <th className={thCls}>{translations.startRange}</th>
                      <th className={thCls}>{translations.endRange}</th>
                      <th className={thCls}>{translations.notes}</th>
                      <th className={thCls}>{translations.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E4F2]">
                    {sessions.map((record, index) => {
                      const student = record.student || {};
                      return (
                        <tr
                          key={`${student._id || student.studentId || index}-${index}`}
                          className="transition-colors hover:bg-[#F3EFFA]/60"
                        >
                          <td className="px-4 py-3 text-base text-[#6E6782]">{index + 1}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-base font-bold text-white">
                                {(student.fullname || student.name || '?').charAt(0)}
                              </span>
                              <span className="truncate text-base font-semibold text-[#1F1B2E]">
                                {student.fullname || student.name || '-'}
                              </span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-[#6E6782]">
                            {student.studentId || '-'}
                          </td>
                          <td className="px-4 py-3 text-base text-[#6E6782]">
                            {record.surah || '-'}{record.fromVerse ? ` · Aayad ${record.fromVerse}` : ''}
                          </td>
                          <td className="px-4 py-3 text-base text-[#6E6782]">
                            {record.endSurah || record.surah || '-'}{record.toVerse ? ` · Aayad ${record.toVerse}` : ''}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-base text-[#6E6782]" title={record.notes || ''}>
                            {record.notes || '-'}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold ring-1 ${statusTone(record)}`}>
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