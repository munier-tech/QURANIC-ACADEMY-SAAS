import { memo, useCallback, useEffect, useState } from 'react'
import useClassesStore from '../../store/classesStore'
import axios from '../../config/axios'
import { LessonRecordsAPI } from '../../api/lessonRecords'
import {
  Calendar, BookOpen, Users, AlertCircle, CheckCircle, RefreshCw,
  ArrowRight, PlusCircle,
} from 'lucide-react'
import { toast } from 'react-toastify'
import { getSurah, QURAN_SURAHS_REVERSED } from '../../data/quranSurahs'
import { useTeacherLanguage } from '../../context/TeacherLanguageContext'
import { useFocusRefresh } from '../../utils/useFocusRefresh'

const QURAN_TOAST_IDS = { save: 'quran-section-save' }

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6'
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700'
const fieldCls =
  'min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:text-sm'

const getTodayDateValue = () => {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

const SURAH_OPTIONS = QURAN_SURAHS_REVERSED.map((item) => (
  <option key={item.number} value={item.name}>
    {item.number}. {item.name} — {item.arabic}
  </option>
))

const makeEmptyRow = (student) => ({
  student: student._id,
  dailyLessonHint: '',
  currentSurah: '',
  fromVerse: '',
  endingSurah: '',
  endingAyah: '',
  studentStatus: 'dhexda_maraya',
  notes: '',
})

const isRowComplete = (row) => {
  if (!row) return false
  const startCount = getSurah(row.currentSurah)?.ayahCount
  const endCount = getSurah(row.endingSurah)?.ayahCount
  return !!(
    startCount && endCount &&
    Number.isInteger(Number(row.fromVerse)) &&
    Number.isInteger(Number(row.endingAyah)) &&
    Number(row.fromVerse) >= 1 && Number(row.fromVerse) <= startCount &&
    Number(row.endingAyah) >= 1 && Number(row.endingAyah) <= endCount
  )
}

const selectClass =
  'min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-50'

const ROW_GRID = 'lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2.4fr)_1.5rem_minmax(0,2.4fr)]'

const PositionPicker = ({ label, dot, surah, ayah, onSurah, onAyah, t }) => {
  const selected = getSurah(surah)
  return (
    <div>
      <span className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-500 lg:hidden">
        <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
        {label}
      </span>
      <div className="flex gap-2">
        <select
          aria-label={`${label}: Suuradda`}
          value={surah || ''}
          onChange={(event) => onSurah(event.target.value)}
          className={`${selectClass} min-w-0 flex-1`}
        >
          <option value="">{t('surahPlaceholder')}</option>
          {SURAH_OPTIONS}
        </select>
        <select
          aria-label={`${label}: Aayadda`}
          value={ayah || ''}
          onChange={(event) => onAyah(event.target.value)}
          disabled={!selected}
          className={`${selectClass} w-24 shrink-0`}
        >
          <option value="">{t('ayahPlaceholder')}</option>
          {selected &&
            Array.from({ length: selected.ayahCount }, (_, index) => (
              <option key={index + 1} value={index + 1}>{index + 1}</option>
            ))}
        </select>
      </div>
    </div>
  )
}

const StudentLineRow = memo(function StudentLineRow({ student, idx, row, onChange, t }) {
  const complete = isRowComplete(row)
  return (
    <li
      className={`grid grid-cols-1 gap-3 rounded-2xl border-l-4 bg-white p-3 shadow-sm ring-1 ring-slate-200 transition-colors lg:items-center lg:gap-4 lg:px-4 ${ROW_GRID} ${
        complete ? 'border-l-emerald-500' : 'border-l-slate-200'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">
          {student.fullname?.charAt(0) || '?'}
        </span>
        <span className="truncate text-base font-bold text-slate-900">{student.fullname}</span>
        {complete && <CheckCircle className="ml-auto h-5 w-5 shrink-0 text-emerald-500 lg:ml-0" aria-label="Dhammaystiran" />}
      </div>

      <PositionPicker
        label={t('quranStartSurah')}
        dot="bg-emerald-500"
        surah={row?.currentSurah}
        ayah={row?.fromVerse}
        onSurah={(value) =>
          onChange(idx, {
            currentSurah: value,
            fromVerse: '',
            ...(!row?.endingSurah ? { endingSurah: value, endingAyah: '' } : {}),
          })
        }
        onAyah={(value) => onChange(idx, { fromVerse: value })}
        t={t}
      />

      <ArrowRight className="hidden h-5 w-5 justify-self-center text-emerald-400 lg:block" aria-hidden="true" />

      <PositionPicker
        label={t('quranEndSurah')}
        dot="bg-emerald-500"
        surah={row?.endingSurah}
        ayah={row?.endingAyah}
        onSurah={(value) => onChange(idx, { endingSurah: value, endingAyah: '' })}
        onAyah={(value) => onChange(idx, { endingAyah: value })}
        t={t}
      />
    </li>
  )
})

function QuranSection() {
  const { t } = useTeacherLanguage()
  const { classes, fetchClasses } = useClassesStore()
  const [selectedClassId, setSelectedClassId] = useState('')
  const [recordDate, setRecordDate] = useState(getTodayDateValue)
  const [saving, setSaving] = useState(false)
  const [students, setStudents] = useState([])
  const [studentRows, setStudentRows] = useState([])
  const [refreshKey, setRefreshKey] = useState(0)

  const rowsAreDirty = studentRows.some(
    (row) => row.studentStatus !== 'dhexda_maraya' || row.notes || row.currentSurah || row.endingSurah,
  )
  useFocusRefresh(() => setRefreshKey((key) => key + 1), () => !rowsAreDirty)

  useEffect(() => { fetchClasses() }, [fetchClasses])

  useEffect(() => {
    if (selectedClassId) loadClassStudents(selectedClassId)
    else { setStudents([]); setStudentRows([]) }
  }, [selectedClassId, refreshKey])

  const loadClassStudents = async (classId) => {
    try {
      const res = await axios.get(`/classes/getStudents/${classId}`, { params: { educationCategory: 'QURAN' } })
      const data = res.data
      setStudents(data.students || [])
      setStudentRows((data.students || []).map(makeEmptyRow))
    } catch (error) {
      console.error('Failed to load Tahdiid class students:', error)
      toast.error(t('quranLoadError'))
    }
  }

  const updateRow = useCallback((idx, patch) => {
    setStudentRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }, [])

  const saveRecord = async (e) => {
    e.preventDefault()
    if (!selectedClassId) return toast.error(t('quranSelectClassError'))
    if (studentRows.some((row) => !isRowComplete(row))) return toast.error(t('quranCompleteAllError'))
    setSaving(true)
    try {
      toast.loading(t('quranSaving'), { toastId: QURAN_TOAST_IDS.save })
      await LessonRecordsAPI.createQuran({
        classId: selectedClassId,
        date: recordDate,
        studentPerformances: studentRows,
      })
      toast.dismiss(QURAN_TOAST_IDS.save)
      setStudentRows(students.map(makeEmptyRow))
      toast.success(t('quranSaveSuccess'))
    } catch (error) {
      console.error('Failed to save Tahdiid record:', error)
      toast.dismiss(QURAN_TOAST_IDS.save)
      toast.error(t('quranSaveError'))
    } finally { setSaving(false) }
  }

  const preventEnterSubmitWhileTyping = (e) => {
    const tagName = e.target.tagName?.toLowerCase()
    const isTextField = tagName === 'input' || tagName === 'select' || tagName === 'textarea'
    if (e.key === 'Enter' && isTextField) e.preventDefault()
  }

  const completedCount = studentRows.filter(isRowComplete).length
  const allComplete = students.length > 0 && completedCount === students.length

  return (
    <div className="min-h-screen w-full bg-slate-50">
      {/* Compact sticky header — intentionally NOT a full-bleed hero for this dense form */}
      <header className="sticky top-0 z-30 overflow-hidden border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600">
          <div className="pointer-events-none absolute -left-24 -top-24 h-48 w-48 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-24 right-0 h-56 w-56 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

          <div className="relative mx-auto flex w-full max-w-full items-center gap-3 px-4 py-3 text-white sm:px-6 lg:px-8">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-12 sm:w-12">
              <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                {t('quranDailyTitle')}
              </h1>
              <p className="truncate text-xs text-emerald-100 sm:text-sm">
                {t('quranDailySubtitle')}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="w-full space-y-4 px-3 pb-10 pt-4 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-7xl space-y-4">

          {/* Filters card */}
          <section className={cardCls}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="quran-class" className={labelCls}>
                  {t('quranClassLabel')}
                </label>
                <div className="relative">
                  <Users className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                  <select
                    id="quran-class"
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className={`${selectClass} w-full pl-11`}
                  >
                    <option value="">{t('quranClassPlaceholder')}</option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setRefreshKey((key) => key + 1)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" /> {t('refresh')}
                </button>
              </div>

              <div>
                <label htmlFor="quran-date" className={labelCls}>
                  {t('quranDateLabel')}
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" aria-hidden="true" />
                  <input
                    id="quran-date"
                    type="date"
                    value={recordDate}
                    onChange={(event) => setRecordDate(event.target.value)}
                    required
                    className={`${fieldCls} pl-11`}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Empty state */}
          {students.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 px-4 py-12 text-center" role="status">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
                <AlertCircle className="h-7 w-7" aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold text-slate-700">
                {selectedClassId ? t('quranNoStudentsClass') : t('quranSelectClass')}
              </p>
            </div>
          )}

          {/* Form */}
          {students.length > 0 && (
            <form
              onSubmit={saveRecord}
              onKeyDown={preventEnterSubmitWhileTyping}
              className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-emerald-700 to-amber-600 px-4 py-3 sm:px-6">
                <h2 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base">
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  {t('quranAddRecord')}
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/25">
                    <Users className="h-3 w-3" aria-hidden="true" />
                    {students.length}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${
                      allComplete
                        ? 'bg-emerald-400 text-emerald-950 ring-emerald-300'
                        : 'bg-white/15 text-white ring-white/25'
                    }`}
                  >
                    <CheckCircle className="h-3 w-3" aria-hidden="true" />
                    {completedCount} / {students.length}
                  </span>
                </div>
              </div>

              <div className="p-3 sm:p-5">
                <div className={`mb-2 hidden gap-4 px-4 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:grid ${ROW_GRID}`}>
                  <span>{t('student')}</span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    {t('quranStartSurah')}
                  </span>
                  <span />
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    {t('quranEndSurah')}
                  </span>
                </div>

                <ul className="space-y-2">
                  {students.map((student, idx) => (
                    <StudentLineRow
                      key={student._id}
                      student={student}
                      idx={idx}
                      row={studentRows[idx]}
                      onChange={updateRow}
                      t={t}
                    />
                  ))}
                </ul>
              </div>

              <div className="sticky bottom-0 z-10 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:px-6">
                <p className="hidden text-sm font-semibold text-slate-600 sm:block">
                  {allComplete ? t('quranAllComplete') : `${students.length - completedCount} ${t('quranRemaining')}`}
                </p>
                <button
                  disabled={saving || !selectedClassId}
                  type="submit"
                  aria-label={t('quranSaveButton')}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-amber-600 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {saving
                    ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                    : <PlusCircle className="h-4 w-4" aria-hidden="true" />}
                  {t('quranSaveButton')}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}

export default QuranSection