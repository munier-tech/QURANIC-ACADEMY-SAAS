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

// Inputs are deliberately easy to see: filled background, 2px border, dark text.
const fieldClass =
  'min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 shadow-sm outline-none transition ' +
  'placeholder:font-normal placeholder:text-slate-500 hover:border-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 ' +
  'disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60';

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
    <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-900">
        <span className={`h-3 w-3 rounded-full ${dot}`} aria-hidden="true" />
        {title}
      </h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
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
        <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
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
    // Full width: no max-w / mx-auto, so the page runs edge to edge.
    <div className="relative min-h-full w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-10 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '22px 22px' }}
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <BookOpen className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">{t('halaqaRecordsTitle')}</h1>
            <p className="mt-2 max-w-2xl text-base text-emerald-100 sm:text-lg">{t('halaqaRecordsSubtitle')}</p>
          </div>
        </div>
      </header>

      <main className="w-full px-3 pb-28 sm:px-5 lg:px-8">
        {loading ? (
          <div className="-mt-10 flex justify-center rounded-3xl bg-white py-16 text-emerald-600 shadow-xl ring-1 ring-slate-200"><LoaderCircle className="animate-spin" size={32} /></div>
        ) : halaqas.length ? (
          <ul className="-mt-12 grid grid-cols-1 gap-6 sm:-mt-14 md:grid-cols-2 2xl:grid-cols-3">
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
                  className="col-span-2 inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-amber-600 px-4 text-lg font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
                >
                  <Plus size={22} aria-hidden="true" /> {t('createHalaqaRecord')}
                </button>
              </HalaqaCard>
            ))}
          </ul>
        ) : (
          <div className="-mt-12 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-emerald-200 bg-white px-5 py-16 text-center shadow-xl sm:-mt-14">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-500"><BookOpen size={32} /></span>
            <h2 className="text-xl font-bold text-slate-900">{t('noHalaqasAvailable')}</h2>
          </div>
        )}
      </main>

      {/* Floating create button */}
      <button
        type="button"
        onClick={() => openModal()}
        aria-label={t('createHalaqaRecord')}
        className="fixed bottom-5 right-5 z-40 inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-6 text-white shadow-xl shadow-emerald-500/40 transition hover:scale-105 hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 motion-reduce:transition-none motion-reduce:hover:scale-100 sm:bottom-8 sm:right-8"
      >
        <Plus size={23} strokeWidth={2.5} aria-hidden="true" />
        <span className="font-extrabold">{t('createHalaqaRecord')}</span>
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
            className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-4 bg-gradient-to-r from-emerald-800 to-amber-600 px-5 py-4 text-white sm:px-7">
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
                  <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="record-halaqa">{t('selectHalaqa')}</label>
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
                      {renderPosition({ title: t('startingPosition'), dot: 'bg-emerald-500', surah: startSurah, setSurah: setStartSurah, ayah: startAyah, setAyah: setStartAyah, surahData: startSurahData })}
                      {renderPosition({ title: t('endingPosition'), dot: 'bg-emerald-500', surah: endSurah, setSurah: setEndSurah, ayah: endAyah, setAyah: setEndAyah, surahData: endSurahData })}
                    </section>

                    {loadingHalaqa ? (
                      <div className="flex justify-center py-10 text-emerald-600"><LoaderCircle className="animate-spin" size={26} /></div>
                    ) : selectedHalaqa && (
                      <section>
                        <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-900">
                          <Users size={20} className="text-emerald-600" aria-hidden="true" />
                          {t('studentName')}
                          <span className="rounded-full bg-emerald-50 px-3 py-0.5 text-sm font-bold text-emerald-700 ring-1 ring-emerald-200">{(selectedHalaqa.students || []).length}</span>
                        </h3>

                        <ul className="space-y-2">
                          {(selectedHalaqa.students || []).map((student) => {
                            const studentId = getId(student);
                            const result = studentResults.find((item) => item.studentId === studentId)?.studentStatus || '';
                            return (
                              <li
                                key={studentId}
                                className={`flex flex-wrap items-center gap-3 rounded-2xl border-l-4 bg-white p-3 shadow-sm ring-1 ring-slate-200 transition-colors sm:px-4 ${
                                  result === 'Gartay' ? 'border-l-emerald-500' : result === 'Garanwaayay' ? 'border-l-rose-500' : 'border-l-slate-200'
                                }`}
                              >
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">
                                  {getInitials(student.fullname) || '?'}
                                </span>
                                <span dir="auto" className="min-w-0 flex-1 basis-40 text-base font-bold text-slate-900">{student.fullname}</span>
                                <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:min-w-[22rem]">
                                  <button
                                    type="button"
                                    onClick={() => updateResult(studentId, 'Gartay')}
                                    aria-label={`${student.fullname}: Gartay`}
                                    aria-pressed={result === 'Gartay'}
                                    className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 text-base font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 ${
                                      result === 'Gartay'
                                        ? 'border-emerald-500 bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                                        : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50'
                                    }`}
                                  >
                                    <Check size={18} aria-hidden="true" /> {t('gartay')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateResult(studentId, 'Garanwaayay')}
                                    aria-label={`${student.fullname}: Garanwaayay`}
                                    aria-pressed={result === 'Garanwaayay'}
                                    className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 text-base font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 ${
                                      result === 'Garanwaayay'
                                        ? 'border-rose-500 bg-rose-500 text-white shadow-md shadow-rose-500/30'
                                        : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:bg-rose-50'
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
                          <p className="rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">{t('noStudentsInHalaqa')}</p>
                        )}

                        <div className="mt-5">
                          <h3 className="mb-3 text-lg font-bold text-slate-900">{t('summary')}</h3>
                          <div className="grid grid-cols-3 gap-3">
                            <Tile label={t('total')} value={summary.total} tone="bg-gradient-to-br from-emerald-600 to-emerald-600 text-white ring-transparent shadow-lg shadow-emerald-500/30" />
                            <Tile label={t('gartay')} value={summary.gartay} tone="bg-emerald-50 text-emerald-800 ring-emerald-200" />
                            <Tile label={t('garanwaayay')} value={summary.garanwaayay} tone="bg-rose-50 text-rose-800 ring-rose-200" />
                          </div>
                        </div>
                      </section>
                    )}
                  </>
                )}
              </div>

              <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-7">
                <button type="button" onClick={closeModal} disabled={saving} className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-6 font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50">
                  {t('cancel')}
                </button>
                <button type="submit" disabled={saving || !selectedHalaqa} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-60">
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