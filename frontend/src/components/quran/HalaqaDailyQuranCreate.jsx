import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Check, LoaderCircle, Save, Users, X } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from '../../config/axios';
import { HalaqaAPI } from '../../api/halaqa';
import { getSurah, QURAN_SURAHS_REVERSED } from '../../data/quranSurahs';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const todayLocal = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

const getId = (value) => String(value?._id || value || '');
const initialStudentRecord = (student) => ({
  studentId: getId(student),
  attendanceStatus: 'present',
  result: 'gartay',
  notes: '',
});
const getInitials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

// Inputs are deliberately easy to see: filled background, 2px border, dark text.
const fieldClass =
  'min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 shadow-sm outline-none transition ' +
  'placeholder:font-normal placeholder:text-slate-500 hover:border-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 ' +
  'disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60';

// Full class strings so Tailwind can detect them at build time.
const ATTENDANCE_OPTIONS = [
  { value: 'present', label: 'Jooga', active: 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' },
  { value: 'absent', label: 'Maqan', active: 'bg-rose-500 text-white shadow-md shadow-rose-500/30' },
  { value: 'excused', label: 'Fasax', active: 'bg-teal-500 text-white shadow-md shadow-teal-500/30' },
  { value: 'late', label: 'Daahay', active: 'bg-amber-400 text-amber-950 shadow-md shadow-amber-400/40' },
];
const RESULT_OPTIONS = [
  { value: 'gartay', label: 'Gartay', icon: Check, active: 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' },
  { value: 'garan waayay', label: 'Garan waayay', icon: X, active: 'bg-rose-500 text-white shadow-md shadow-rose-500/30' },
];

const Segmented = ({ label, value, options, onChange }) => (
  <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-2xl bg-slate-100 p-1">
    {options.map((option) => {
      const active = value === option.value;
      const Icon = option.icon;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={active}
          onClick={() => onChange(option.value)}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            active ? option.active : 'text-slate-600 hover:bg-white/80'
          }`}
        >
          {Icon && <Icon size={16} aria-hidden="true" />}
          <span className="truncate">{option.label}</span>
        </button>
      );
    })}
  </div>
);

const Tile = ({ label, value, tone, children }) => (
  <div className={`rounded-2xl p-4 ring-1 ${tone}`}>
    <p className="text-sm font-semibold opacity-80">{label}</p>
    {children || <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>}
  </div>
);

const ROW_GRID = 'lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(0,1.4fr)]';

// One student = one line: name, attendance, result, note.
const StudentRow = memo(function StudentRow({ student, index, record, onChange }) {
  const id = getId(student);
  const result = record?.result || 'gartay';
  return (
    <li
      className={`grid grid-cols-1 gap-3 rounded-2xl border-l-4 bg-white p-3 shadow-sm ring-1 ring-slate-200 transition-colors lg:items-center lg:gap-4 lg:px-4 ${ROW_GRID} ${
        result === 'gartay' ? 'border-l-emerald-500' : 'border-l-rose-500'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">
          {getInitials(student.fullname) || index + 1}
        </span>
        <span dir="auto" className="min-w-0 break-words text-base font-bold text-slate-900">
          <span className="mr-1.5 text-slate-400">{index + 1}.</span>
          {student.fullname}
        </span>
      </div>

      <div>
        <span className="mb-1 block text-xs font-semibold text-slate-500 lg:hidden">Xaaladda</span>
        <Segmented label={`Xaaladda ${student.fullname}`} value={record?.attendanceStatus || 'present'} options={ATTENDANCE_OPTIONS} onChange={(value) => onChange(id, 'attendanceStatus', value)} />
      </div>

      <div>
        <span className="mb-1 block text-xs font-semibold text-slate-500 lg:hidden">Natiijada</span>
        <Segmented label={`Natiijada ${student.fullname}`} value={result} options={RESULT_OPTIONS} onChange={(value) => onChange(id, 'result', value)} />
      </div>

      <div>
        <span className="mb-1 block text-xs font-semibold text-slate-500 lg:hidden">Note</span>
        <input
          aria-label={`Note ${student.fullname}`}
          value={record?.notes || ''}
          onChange={(event) => onChange(id, 'notes', event.target.value)}
          className={fieldClass}
          placeholder="Qoraal ikhtiyaari ah"
          dir="auto"
        />
      </div>
    </li>
  );
});

const HalaqaDailyQuranCreate = () => {
  const { halaqaId } = useParams();
  const navigate = useNavigate();
  const [halaqa, setHalaqa] = useState(null);
  const [date, setDate] = useState(todayLocal);
  const [startSurah, setStartSurah] = useState('');
  const [startAyah, setStartAyah] = useState('');
  const [endSurah, setEndSurah] = useState('');
  const [endAyah, setEndAyah] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingDateRecords, setLoadingDateRecords] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const loadHalaqa = async () => {
      try {
        setLoading(true);
        const { data } = await HalaqaAPI.getById(halaqaId);
        if (!active) return;
        setHalaqa(data);
        setRecords((data.students || []).map(initialStudentRecord));
      } catch (error) {
        if (active) {
          toast.error(apiErr(error, 'Xalaqada lama soo gelin karin.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadHalaqa();
    return () => { active = false; };
  }, [halaqaId]);

  const students = useMemo(() => halaqa?.students || [], [halaqa]);
  useEffect(() => {
    if (!halaqa?.class?._id || !date || students.length === 0) return undefined;
    let active = true;
    const loadExistingRecords = async () => {
      setLoadingDateRecords(true);
      try {
        const { data } = await axios.get(`/dailyQuran/class/${halaqa.class._id}/date/${date}`);
        if (!active) return;
        const sessions = data.data?.sessions || [];
        const sessionByStudent = new Map(
          sessions.map((session) => [getId(session.student), session])
        );
        setRecords(students.map((student) => {
          const existing = sessionByStudent.get(getId(student));
          const legacyResult = existing?.status;
          return {
            studentId: getId(student),
            attendanceStatus: existing?.attendanceStatus
              || (legacyResult === 'majoogo' || legacyResult === 'absent' ? 'absent' : 'present'),
            result: ['gartay', 'garan waayay'].includes(legacyResult) ? legacyResult : 'gartay',
            notes: existing?.notes || '',
          };
        }));
        const firstSession = sessions.find((session) => students.some(
          (student) => getId(student) === getId(session.student)
        ));
        if (firstSession) {
          const startValue = getSurah(firstSession.surah)?.number;
          const endValue = getSurah(firstSession.endSurah)?.number || startValue;
          setStartSurah(startValue ? String(startValue) : '');
          setStartAyah(firstSession.fromVerse || '');
          setEndSurah(endValue ? String(endValue) : '');
          setEndAyah(firstSession.toVerse || '');
        } else {
          setStartSurah('');
          setStartAyah('');
          setEndSurah('');
          setEndAyah('');
        }
      } catch (error) {
        if (active) {
          toast.error(apiErr(error, 'Diiwaannada taariikhdan lama soo gelin karin.'));
        }
      } finally {
        if (active) setLoadingDateRecords(false);
      }
    };
    loadExistingRecords();
    return () => { active = false; };
  }, [halaqa, date, students]);

  const recordById = useMemo(
    () => new Map(records.map((record) => [record.studentId, record])),
    [records]
  );
  const summary = useMemo(() => ({
    total: students.length,
    gartay: records.filter((record) => record.result === 'gartay').length,
    garanWaayay: records.filter((record) => record.result === 'garan waayay').length,
    absent: records.filter((record) => record.attendanceStatus === 'absent').length,
    excused: records.filter((record) => record.attendanceStatus === 'excused').length,
  }), [students.length, records]);

  // Stable callback so memoised rows only re-render when their own data changes.
  const updateStudent = useCallback((studentId, field, value) => {
    setRecords((current) => current.map((record) => (
      record.studentId === studentId ? { ...record, [field]: value } : record
    )));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    if (!halaqa) return;
    if (!date) {
      toast.error('Fadlan dooro taariikhda.');
      return;
    }
    if (!startSurah || !startAyah || !endSurah || !endAyah) {
      toast.error('Dooro suuradda iyo aayadda laga bilaabay iyo tan lagu joojiyey.');
      return;
    }
    const startSurahData = QURAN_SURAHS_REVERSED.find((surah) => surah.number === Number(startSurah));
    const endSurahData = QURAN_SURAHS_REVERSED.find((surah) => surah.number === Number(endSurah));
    if (!startSurahData || !endSurahData) {
      toast.error('Dooro suuraddo sax ah oo laga bilaabo iyo lagu joojiyo.');
      return;
    }
    if (Number(startAyah) < 1 || Number(startAyah) > startSurahData.ayahCount
      || Number(endAyah) < 1 || Number(endAyah) > endSurahData.ayahCount) {
      toast.error('Hubi in aayaduhu ku jiraan suuradaha la doortay.');
      return;
    }
    if (records.length !== students.length) {
      toast.error('Diiwaanka ardayda lama dhammaystirin. Dib u soo geli bogga.');
      return;
    }

    setSaving(true);
    try {
      const { data } = await axios.post(`/dailyQuran/halaqa/${halaqa._id}/create`, {
        date,
        startSurah: startSurahData.name,
        endSurah: endSurahData.name,
        fromVerse: startAyah,
        toVerse: endAyah,
        students: records,
      });
      toast.success(data.message || 'Diiwaanka Quraanka waa la kaydiyay.');
      navigate('/teacher/subcis/halaqas');
    } catch (error) {
      toast.error(apiErr(error, 'Diiwaanka lama kaydin karin.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center text-emerald-600">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    );
  }

  if (!halaqa) {
    return (
      <div className="mx-3 mt-6 rounded-3xl bg-white p-10 text-center shadow-sm ring-1 ring-slate-200 sm:mx-5 lg:mx-8">
        <p className="text-lg font-bold text-slate-800">Xalaqada lama helin.</p>
        <Link to="/teacher/subcis/halaqas" className="mt-4 inline-flex items-center gap-2 font-semibold text-emerald-700 hover:text-emerald-900">
          <ArrowLeft size={17} /> Ku noqo xalaqooyinka
        </Link>
      </div>
    );
  }

  const startSurahMax = QURAN_SURAHS_REVERSED.find((surah) => surah.number === Number(startSurah))?.ayahCount;
  const endSurahMax = QURAN_SURAHS_REVERSED.find((surah) => surah.number === Number(endSurah))?.ayahCount;

  return (
    // Full width: no max-w / mx-auto / rounded wrapper, so the page runs edge to edge.
    <form onSubmit={save} className="min-h-full w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-10 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '22px 22px' }}
          aria-hidden="true"
        />
        <Link to="/teacher/subcis/halaqas" className="relative mb-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/25 backdrop-blur transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <ArrowLeft size={17} aria-hidden="true" /> Ku noqo xalaqooyinka
        </Link>
        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <BookOpen className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold tracking-wide ring-1 ring-white/25 backdrop-blur">Quraan Maalinle · Diiwaanka xalaqada</span>
            <h1 dir="auto" className="mt-1 break-words text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">{halaqa.name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-base text-emerald-100 sm:text-lg">
              <span><strong>Fasalka:</strong> {halaqa.class?.name || 'Fasal lama hayo'}</span>
              <span className="inline-flex items-center gap-1.5"><Users size={17} aria-hidden="true" /> {students.length} arday</span>
            </p>
          </div>
        </div>
      </header>

      <div className="w-full space-y-5 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Date (overlaps the hero) */}
        <section className="-mt-12 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-slate-200 sm:-mt-14 sm:p-6">
          <label className="block w-full md:max-w-xs">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">Taariikh</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass} required />
          </label>
        </section>

        {/* Quran range */}
        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900">
            <BookOpen className="text-emerald-600" size={22} aria-hidden="true" /> Xadka Quraanka
          </h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-3 w-3 rounded-full bg-emerald-500" aria-hidden="true" /> Halka Laga Bilaabay</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
                  Suuradda
                  <select
                    value={startSurah}
                    onChange={(event) => {
                      setStartSurah(event.target.value);
                      setStartAyah('');
                    }}
                    className={fieldClass}
                    required
                  >
                    <option value="">Dooro suuradda...</option>
                    {QURAN_SURAHS_REVERSED.map((surah) => (
                      <option key={surah.number} value={surah.number}>
                        {surah.number}. {surah.name} — {surah.arabic}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
                  Aayadda laga bilaabay
                  <input
                    type="number"
                    min="1"
                    max={startSurahMax || undefined}
                    value={startAyah}
                    onChange={(event) => setStartAyah(event.target.value)}
                    className={fieldClass}
                    required
                    disabled={!startSurah}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-3 w-3 rounded-full bg-emerald-500" aria-hidden="true" /> Halka Lagu Joojiyey</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
                  Suuradda
                  <select
                    value={endSurah}
                    onChange={(event) => {
                      setEndSurah(event.target.value);
                      setEndAyah('');
                    }}
                    className={fieldClass}
                    required
                  >
                    <option value="">Dooro suuradda...</option>
                    {QURAN_SURAHS_REVERSED.map((surah) => (
                      <option
                        key={surah.number}
                        value={surah.number}
                        disabled={Boolean(startSurah) && surah.number < Number(startSurah)}
                      >
                        {surah.number}. {surah.name} — {surah.arabic}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-semibold text-slate-700">
                  Aayadda lagu joojiyey
                  <input
                    type="number"
                    min="1"
                    max={endSurahMax || undefined}
                    value={endAyah}
                    onChange={(event) => setEndAyah(event.target.value)}
                    className={fieldClass}
                    required
                    disabled={!endSurah}
                  />
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* Students */}
        <section className="rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="text-xl font-bold text-slate-900">Diiwaanka ardayda xalaqadan</h2>
            <p className="mt-1 text-sm text-slate-500">Waxaa halkan ku jira oo keliya ardayda hadda xalaqadan ku qoran.</p>
          </div>
          {loadingDateRecords && (
            <div className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800">
              <LoaderCircle className="animate-spin" size={16} /> Diiwaannadii taariikhdan waa la soo gelinayaa...
            </div>
          )}
          {students.length ? (
            <div className="p-3 sm:p-5">
              {/* Column header (desktop) */}
              <div className={`mb-2 hidden gap-4 px-5 text-sm font-semibold text-slate-500 lg:grid ${ROW_GRID}`}>
                <span>Magaca Ardayga</span>
                <span>Xaaladda</span>
                <span>Natiijada</span>
                <span>Note</span>
              </div>
              <ul className="space-y-2">
                {students.map((student, index) => (
                  <StudentRow
                    key={getId(student)}
                    student={student}
                    index={index}
                    record={recordById.get(getId(student))}
                    onChange={updateStudent}
                  />
                ))}
              </ul>
            </div>
          ) : (
            <p className="px-6 py-12 text-center text-slate-500">Xalaqadan arday kuma jiraan. Marka hore arday ku dar.</p>
          )}
        </section>

        {/* Summary */}
        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
          <h2 className="text-xl font-bold text-slate-900">Soo-koobid</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            <Tile label="Total" value={summary.total} tone="bg-gradient-to-br from-emerald-600 to-emerald-600 text-white ring-transparent shadow-lg shadow-emerald-500/30" />
            <Tile label="Gartay" value={summary.gartay} tone="bg-emerald-50 text-emerald-800 ring-emerald-200" />
            <Tile label="Garan waayay" value={summary.garanWaayay} tone="bg-rose-50 text-rose-800 ring-rose-200" />
            <Tile label="Maqan" value={summary.absent} tone="bg-amber-50 text-amber-800 ring-amber-200" />
            <Tile label="Fasax" value={summary.excused} tone="bg-teal-50 text-teal-800 ring-teal-200" />
          </div>
        </section>

        {/* Sticky action bar */}
        <footer className="sticky bottom-0 z-20 -mx-3 flex items-center justify-end gap-3 border-t border-slate-200 bg-white/90 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/teacher/subcis/halaqas')}
            disabled={saving}
            className="inline-flex min-h-12 items-center justify-center rounded-2xl border-2 border-slate-300 bg-white px-6 font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            Ka Noqo
          </button>
          <button
            type="submit"
            disabled={saving || loadingDateRecords || students.length === 0}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
          >
            {saving ? <LoaderCircle className="animate-spin" size={18} /> : <Save size={18} />}
            Save
          </button>
        </footer>
      </div>
    </form>
  );
};

export default HalaqaDailyQuranCreate;