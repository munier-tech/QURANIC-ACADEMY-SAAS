import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, LoaderCircle, Plus, Users, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { HalaqaAPI } from '../../api/halaqa';
import { LessonRecordsAPI } from '../../api/lessonRecords';
import { QURAN_SURAHS } from '../../data/quranSurahs';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};
import HalaqaCard from './HalaqaCard';
import { guardHoliday } from '../../utils/holidayGuard';

const getId = (value) => String(value?._id || value || '');
const todayLocal = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};
const getInitials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

/* ----------------------------- shared styles ----------------------------- */
const fieldClass =
  'min-h-[52px] w-full rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] shadow-sm outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:cursor-not-allowed disabled:bg-[#F7F5FA] disabled:opacity-60';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

const Tile = ({ label, value, tone }) => (
  <div className={`rounded-2xl p-4 ring-1 ${tone}`}>
    <p className="text-sm font-semibold opacity-80">{label}</p>
    <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
  </div>
);

const HalaqaRecordCreate = () => {
  const { t } = useTeacherLanguage();
  const [halaqas, setHalaqas] = useState([]);
  const [selectedHalaqaId, setSelectedHalaqaId] = useState('');
  const [selectedHalaqa, setSelectedHalaqa] = useState(null);
  const [startSurah, setStartSurah] = useState('');
  const [startAyah, setStartAyah] = useState('');
  const [endSurah, setEndSurah] = useState('');
  const [endAyah, setEndAyah] = useState('');
  const [studentResults, setStudentResults] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingHalaqa, setLoadingHalaqa] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadHalaqas = useCallback(async () => {
    setLoading(true);
    try {
      const { data: halaqaData } = await HalaqaAPI.getAll();
      setHalaqas(halaqaData);
    } catch (error) {
      toast.error(apiErr(error, t('couldNotLoadHalaqas')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadHalaqas();
  }, [loadHalaqas]);

  const resetModal = () => {
    setSelectedHalaqaId('');
    setSelectedHalaqa(null);
    setStartSurah('');
    setStartAyah('');
    setEndSurah('');
    setEndAyah('');
    setStudentResults([]);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    resetModal();
  };

  const selectHalaqa = async (halaqaId) => {
    setSelectedHalaqaId(halaqaId);
    setSelectedHalaqa(null);
    setStudentResults([]);
    if (!halaqaId) return;

    setLoadingHalaqa(true);
    try {
      const { data } = await HalaqaAPI.getById(halaqaId);
      setSelectedHalaqa(data);
      setStudentResults((data.students || []).map((student) => ({
        studentId: getId(student),
        studentStatus: '',
      })));
    } catch (error) {
      toast.error(apiErr(error, 'Ardayda xalaqada lama soo gelin karin.'));
    } finally {
      setLoadingHalaqa(false);
    }
  };

  const startSurahData = useMemo(
    () => QURAN_SURAHS.find((surah) => String(surah.number) === startSurah),
    [startSurah]
  );
  const endSurahData = useMemo(
    () => QURAN_SURAHS.find((surah) => String(surah.number) === endSurah),
    [endSurah]
  );

  const updateResult = (studentId, status) => {
    setStudentResults((current) => current.map((item) => (
      item.studentId === studentId
        ? { ...item, studentStatus: item.studentStatus === status ? '' : status }
        : item
    )));
  };

  const summary = useMemo(() => ({
    total: studentResults.length,
    gartay: studentResults.filter((item) => item.studentStatus === 'Gartay').length,
    garanwaayay: studentResults.filter((item) => item.studentStatus === 'Garanwaayay').length,
  }), [studentResults]);

  const saveRecord = async (event) => {
    event.preventDefault();
    if (!selectedHalaqa) return toast.error(t('selectHalaqaError'));
    if (!startSurahData || !endSurahData) return toast.error(t('selectSurahsError'));

    const from = Number(startAyah);
    const to = Number(endAyah);
    if (!Number.isInteger(from) || from < 1 || from > startSurahData.ayahCount
      || !Number.isInteger(to) || to < 1 || to > endSurahData.ayahCount) {
      return toast.error(t('selectValidAyahsError'));
    }
    const proceed = await guardHoliday({ date: todayLocal(), classId: selectedHalaqa?.class?._id || selectedHalaqa?.class });
    if (!proceed) return;
    setSaving(true);
    try {
      await LessonRecordsAPI.createSubci({
        halaqaId: selectedHalaqa._id,
        date: todayLocal(),
        startingSurah: startSurahData.name,
        endingSurah: endSurahData.name,
        fromVerse: String(from),
        toVerse: String(to),
        studentPerformances: studentResults.map((item) => ({
          student: item.studentId,
          studentStatus: item.studentStatus,
        })),
      });
      toast.success(t('recordSaved'));
      closeModal();
    } catch (error) {
      toast.error(apiErr(error, t('recordSaveError')));
    } finally {
      setSaving(false);
    }
  };

  const openModal = (halaqaId = '') => {
    resetModal();
    setModalOpen(true);
    if (halaqaId) void selectHalaqa(halaqaId);
  };

  // One position card (start or end): surah + ayah.
  const renderPosition = ({ title, dot, surah, setSurah, ayah, setAyah, surahData }) => (
    <div className="rounded-2xl border border-[#E9E4F2] bg-[#F7F5FA] p-4">
      <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-[#1F1B2E]">
        <span className={`h-3 w-3 rounded-full ${dot}`} aria-hidden="true" />
        {title}
      </h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <label className="grid gap-1.5 text-base font-semibold text-[#1F1B2E]">
          {t('surah')}
          <select
            value={surah}
            onChange={(event) => { setSurah(event.target.value); setAyah(''); }}
            className={fieldClass}
          >
            <option value="">-- {t('choose')} --</option>
            {QURAN_SURAHS.map((item) => (
              <option key={item.number} value={item.number}>{item.number}. {item.name} — {item.arabic}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-base font-semibold text-[#1F1B2E]">
          {t('ayah')}
          <select
            value={ayah}
            onChange={(event) => setAyah(event.target.value)}
            disabled={!surahData}
            className={fieldClass}
          >
            <option value="">-- {t('choose')} --</option>
            {surahData && Array.from({ length: surahData.ayahCount }, (_, index) => (
              <option key={index + 1} value={index + 1}>{index + 1}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-full w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <BookOpen className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">{t('halaqaRecordsTitle')}</h1>
              <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">{t('halaqaRecordsSubtitle')}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex justify-center rounded-2xl border border-[#E9E4F2] bg-white py-16 text-[#6D4AA8]">
            <LoaderCircle className="animate-spin" size={32} />
          </div>
        ) : halaqas.length ? (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
            {halaqas.map((halaqa, index) => (
              <HalaqaCard
                key={halaqa._id}
                halaqa={halaqa}
                index={index}
                subtitle={`${t('halaqaClass')}: ${halaqa.class?.name || '-'}`}
              >
                <button
                  type="button"
                  onClick={() => openModal(halaqa._id)}
                  className="col-span-2 inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-4 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25"
                >
                  <Plus size={22} aria-hidden="true" /> {t('createHalaqaRecord')}
                </button>
              </HalaqaCard>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[#E9E4F2] bg-white px-5 py-16 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]"><BookOpen size={32} /></span>
            <h2 className="text-xl font-bold text-[#1F1B2E]">{t('noHalaqasAvailable')}</h2>
          </div>
        )}
      </main>

      {/* Floating create button */}
      <button
        type="button"
        onClick={() => openModal()}
        aria-label={t('createHalaqaRecord')}
        className="fixed bottom-5 right-5 z-40 inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[#6D4AA8] px-6 text-white shadow-xl shadow-[#6D4AA8]/40 transition hover:scale-105 hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 motion-reduce:transition-none motion-reduce:hover:scale-100 sm:bottom-8 sm:right-8"
      >
        <Plus size={23} strokeWidth={2.5} aria-hidden="true" />
        <span className="text-base font-extrabold">{t('createHalaqaRecord')}</span>
      </button>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          role="presentation"
          onMouseDown={(event) => event.target === event.currentTarget && closeModal()}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="halaqa-record-modal-title"
            className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-[#E9E4F2] bg-white shadow-2xl sm:rounded-2xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-4 bg-[#6D4AA8] px-5 py-4 text-white sm:px-7">
              <h2 id="halaqa-record-modal-title" className="text-xl font-extrabold sm:text-2xl">
                {t('createHalaqaRecordTitle')}
              </h2>
              <button type="button" onClick={closeModal} disabled={saving} className="-mr-2 rounded-full p-2 transition hover:bg-white/15 disabled:opacity-50" aria-label={t('close')}>
                <X size={22} />
              </button>
            </header>

            <form onSubmit={saveRecord} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7">
                <section>
                  <label className="mb-2 block text-base font-semibold text-[#1F1B2E]" htmlFor="record-halaqa">{t('selectHalaqa')}</label>
                  <select
                    id="record-halaqa"
                    value={selectedHalaqaId}
                    onChange={(event) => selectHalaqa(event.target.value)}
                    className={`${fieldClass} text-lg font-bold`}
                  >
                    <option value="">-- {t('choose')} --</option>
                    {halaqas.map((halaqa) => (
                      <option key={halaqa._id} value={halaqa._id}>
                        {halaqa.name}{halaqa.class?.name ? ` — ${halaqa.class.name}` : ''}
                      </option>
                    ))}
                  </select>
                </section>

                {selectedHalaqaId && (
                  <>
                    <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                      {renderPosition({ title: t('startingPosition'), dot: 'bg-[#6D4AA8]', surah: startSurah, setSurah: setStartSurah, ayah: startAyah, setAyah: setStartAyah, surahData: startSurahData })}
                      {renderPosition({ title: t('endingPosition'), dot: 'bg-[#6D4AA8]', surah: endSurah, setSurah: setEndSurah, ayah: endAyah, setAyah: setEndAyah, surahData: endSurahData })}
                    </section>

                    {loadingHalaqa ? (
                      <div className="flex justify-center py-10 text-[#6D4AA8]"><LoaderCircle className="animate-spin" size={26} /></div>
                    ) : selectedHalaqa && (
                      <section>
                        <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-[#1F1B2E]">
                          <Users size={20} className="text-[#6D4AA8]" aria-hidden="true" />
                          {t('studentName')}
                          <span className="rounded-full bg-[#F3EFFA] px-3 py-0.5 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">{(selectedHalaqa.students || []).length}</span>
                        </h3>

                        <ul className="space-y-2">
                          {(selectedHalaqa.students || []).map((student) => {
                            const studentId = getId(student);
                            const result = studentResults.find((item) => item.studentId === studentId)?.studentStatus || '';
                            return (
                              <li
                                key={studentId}
                                className={`flex flex-wrap items-center gap-3 rounded-2xl border-l-4 bg-white p-3 shadow-sm ring-1 ring-[#E9E4F2] transition-colors sm:px-4 ${
                                  result === 'Gartay' ? 'border-l-[#6D4AA8]' : result === 'Garanwaayay' ? 'border-l-rose-500' : 'border-l-[#E9E4F2]'
                                }`}
                              >
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-sm font-bold text-white">
                                  {getInitials(student.fullname) || '?'}
                                </span>
                                <span dir="auto" className="min-w-0 flex-1 basis-40 text-base font-bold text-[#1F1B2E]">{student.fullname}</span>
                                <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:min-w-[22rem]">
                                  <button
                                    type="button"
                                    onClick={() => updateResult(studentId, 'Gartay')}
                                    aria-label={`${student.fullname}: Gartay`}
                                    aria-pressed={result === 'Gartay'}
                                    className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-base font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/20 ${
                                      result === 'Gartay'
                                        ? 'border-[#6D4AA8] bg-[#6D4AA8] text-white shadow-md shadow-[#6D4AA8]/30'
                                        : 'border-[#E9E4F2] bg-white text-[#6E6782] hover:border-[#6D4AA8]/40 hover:bg-[#F3EFFA]'
                                    }`}
                                  >
                                    <Check size={18} aria-hidden="true" /> {t('gartay')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateResult(studentId, 'Garanwaayay')}
                                    aria-label={`${student.fullname}: Garanwaayay`}
                                    aria-pressed={result === 'Garanwaayay'}
                                    className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-base font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 ${
                                      result === 'Garanwaayay'
                                        ? 'border-rose-500 bg-rose-500 text-white shadow-md shadow-rose-500/30'
                                        : 'border-[#E9E4F2] bg-white text-[#6E6782] hover:border-rose-300 hover:bg-rose-50'
                                    }`}
                                  >
                                    <X size={18} aria-hidden="true" /> {t('garanwaayay')}
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                        {!selectedHalaqa.students?.length && (
                          <p className="rounded-2xl border-2 border-dashed border-[#E9E4F2] p-6 text-center text-base text-[#6E6782]">{t('noStudentsInHalaqa')}</p>
                        )}

                        <div className="mt-5">
                          <h3 className="mb-3 text-lg font-bold text-[#1F1B2E]">{t('summary')}</h3>
                          <div className="grid grid-cols-3 gap-3">
                            <Tile label={t('total')} value={summary.total} tone="bg-[#6D4AA8] text-white ring-transparent shadow-lg shadow-[#6D4AA8]/30" />
                            <Tile label={t('gartay')} value={summary.gartay} tone="bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]" />
                            <Tile label={t('garanwaayay')} value={summary.garanwaayay} tone="bg-rose-50 text-rose-800 ring-rose-200" />
                          </div>
                        </div>
                      </section>
                    )}
                  </>
                )}
              </div>

              <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-[#E9E4F2] bg-[#F7F5FA] px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-7">
                <button type="button" onClick={closeModal} disabled={saving} className={secondaryBtnCls}>
                  {t('cancel')}
                </button>
                <button type="submit" disabled={saving || !selectedHalaqa} className={primaryBtnCls}>
                  {saving && <LoaderCircle className="animate-spin" size={17} />}
                  {t('save')}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default HalaqaRecordCreate;