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
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white'
const labelCls = 'mb-2 block text-base font-semibold text-[#1F1B2E]'
const fieldCls =
  'min-h-[52px] w-full rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15'
const selectClass =
  'min-h-[52px] rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none transition focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 disabled:cursor-not-allowed disabled:opacity-50'
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50'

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

const ROW_GRID = 'lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2.4fr)_1.5rem_minmax(0,2.4fr)]'

const PositionPicker = ({ label, dot, surah, ayah, onSurah, onAyah, t }) => {
  const selected = getSurah(surah)
  return (
    <div>
      <span className="mb-1 flex items-center gap-2 text-sm font-semibold text-[#6E6782] lg:hidden">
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
      className={`grid grid-cols-1 gap-3 rounded-2xl border-l-4 bg-white p-3 shadow-sm ring-1 ring-[#E9E4F2] transition-colors lg:items-center lg:gap-4 lg:px-4 ${ROW_GRID} ${
        complete ? 'border-l-[#6D4AA8]' : 'border-l-[#E9E4F2]'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-sm font-bold text-white">
          {student.fullname?.charAt(0) || '?'}
        </span>
        <span className="truncate text-base font-bold text-[#1F1B2E]">{student.fullname}</span>
        {complete && <CheckCircle className="ml-auto h-5 w-5 shrink-0 text-[#6D4AA8] lg:ml-0" aria-label="Dhammaystiran" />}
      </div>

      <PositionPicker
        label={t('quranStartSurah')}
        dot="bg-[#6D4AA8]"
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

      <ArrowRight className="hidden h-5 w-5 justify-self-center text-[#6D4AA8]/60 lg:block" aria-hidden="true" />

      <PositionPicker
        label={t('quranEndSurah')}
        dot="bg-[#6D4AA8]"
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
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <BookOpen className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
                {t('quranDailyTitle')}
              </h1>
              <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">
                {t('quranDailySubtitle')}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-4 px-4 pb-10 pt-6 sm:px-6 lg:px-8">

        {/* Filters card */}
        <section className={`${cardCls} p-4 sm:p-6`}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="quran-class" className={labelCls}>
                {t('quranClassLabel')}
              </label>
              <div className="relative">
                <Users className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" aria-hidden="true" />
                <select
                  id="quran-class"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className={`${selectClass} w-full pl-12`}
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
                className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#F3EFFA] px-3 py-1.5 text-sm font-semibold text-[#6D4AA8] ring-1 ring-[#E9E4F2] transition hover:bg-[#EDE7F8]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> {t('refresh')}
              </button>
            </div>

            <div>
              <label htmlFor="quran-date" className={labelCls}>
                {t('quranDateLabel')}
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" aria-hidden="true" />
                <input
                  id="quran-date"
                  type="date"
                  value={recordDate}
                  onChange={(event) => setRecordDate(event.target.value)}
                  required
                  className={`${fieldCls} pl-12`}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Empty state */}
        {students.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[#E9E4F2] bg-white px-4 py-12 text-center" role="status">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
              <AlertCircle className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-[#6E6782]">
              {selectedClassId ? t('quranNoStudentsClass') : t('quranSelectClass')}
            </p>
          </div>
        )}

        {/* Form */}
        {students.length > 0 && (
          <form
            onSubmit={saveRecord}
            onKeyDown={preventEnterSubmitWhileTyping}
            className={`${cardCls} overflow-hidden`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E4F2] bg-[#F3EFFA] px-4 py-3 sm:px-6">
              <h2 className="flex items-center gap-2 text-xl font-bold text-[#1F1B2E]">
                <PlusCircle className="h-5 w-5 text-[#6D4AA8]" aria-hidden="true" />
                {t('quranAddRecord')}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {students.length}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ring-1 ${
                    allComplete
                      ? 'bg-[#6D4AA8] text-white ring-[#6D4AA8]'
                      : 'bg-white text-[#6E6782] ring-[#E9E4F2]'
                  }`}
                >
                  <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {completedCount} / {students.length}
                </span>
              </div>
            </div>

            <div className="p-3 sm:p-5">
              <div className={`mb-2 hidden gap-4 px-4 text-sm font-semibold uppercase tracking-wide text-[#6E6782] lg:grid ${ROW_GRID}`}>
                <span>{t('student')}</span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#6D4AA8]" aria-hidden="true" />
                  {t('quranStartSurah')}
                </span>
                <span />
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#6D4AA8]" aria-hidden="true" />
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

            <div className="sticky bottom-0 z-10 flex items-center justify-between gap-3 border-t border-[#E9E4F2] bg-white/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:px-6">
              <p className="hidden text-base font-semibold text-[#6E6782] sm:block">
                {allComplete ? t('quranAllComplete') : `${students.length - completedCount} ${t('quranRemaining')}`}
              </p>
              <button
                disabled={saving || !selectedClassId}
                type="submit"
                aria-label={t('quranSaveButton')}
                className={`${primaryBtnCls} w-full sm:w-auto`}
              >
                {saving
                  ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  : <PlusCircle className="h-4 w-4" aria-hidden="true" />}
                {t('quranSaveButton')}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}

export default QuranSection