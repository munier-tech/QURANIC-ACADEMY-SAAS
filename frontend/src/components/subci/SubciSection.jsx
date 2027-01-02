import React, { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { HalaqaAPI } from '../../api/halaqa'
import { guardHoliday } from '../../utils/holidayGuard'
import useStudentsStore from '../../store/studentsStore'
import { extractApiError, translateError } from '../../utils/saveToast'

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};
import {
  Search,
  PlusCircle,
  Trash2,
  X,
  ChevronLeft,
  Save,
  Edit3,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Users,
  Calendar,
  TrendingUp,
  Award,
  Clock,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Star
} from 'lucide-react'
import { toast } from 'react-toastify'
import { LessonRecordsAPI } from '../../api/lessonRecords'

const SUBCI_TOAST_IDS = {
  createHalaqa: 'subci-section-create-halaqa',
  deleteHalaqa: 'subci-section-delete-halaqa',
  addStudents: 'subci-section-add-students',
  removeStudent: 'subci-section-remove-student',
  saveRecord: 'subci-section-save-record',
  update: 'subci-section-update',
  remove: 'subci-section-delete',
  load: 'subci-section-load'
}
import { Link } from 'react-router-dom'
import PrintButton from '../common/PrintButton'
import QuranVerseFields from '../common/QuranVerseFields'
import { validateQuranVerseRange } from '../../utils/quranVerseValidation'

/* ----------------------------- shared styles ----------------------------- */
const fieldClass =
  'min-h-[52px] w-full rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] shadow-sm outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

const statusConfig = {
  0: { label: 'Wanaagsan', color: 'green', icon: CheckCircle, badge: 'bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]' },
  1: { label: 'Dhexdhexaad', color: 'yellow', icon: Clock, badge: 'bg-amber-50 text-amber-800 ring-amber-200' },
  2: { label: 'Hoose', color: 'orange', icon: AlertCircle, badge: 'bg-orange-50 text-orange-800 ring-orange-200' },
  3: { label: 'Aad u hooseeya', color: 'red', icon: AlertCircle, badge: 'bg-rose-50 text-rose-800 ring-rose-200' }
}

const getDateInputValue = (date = new Date()) => {
  const parsedDate = date ? new Date(date) : new Date()
  if (Number.isNaN(parsedDate.getTime())) return getDateInputValue()

  const timezoneOffset = parsedDate.getTimezoneOffset() * 60000
  return new Date(parsedDate.getTime() - timezoneOffset).toISOString().slice(0, 10)
}

function SubcisSection({ recordOnly = false }) {
  const { fetchStudents } = useStudentsStore()
  const [query, setQuery] = useState('')
  const [halaqas, setHalaqas] = useState([])
  const [selected, setSelected] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [subciPerformances, setSubciPerformances] = useState([])
  const [subciDate, setSubciDate] = useState(getDateInputValue())
  const [subciMeta, setSubciMeta] = useState({ startingSurah: '', fromVerse: '', toVerse: '', taxdiid: '', notes: '' })
  const [records, setRecords] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [editingDate, setEditingDate] = useState('')
  const [editingSubciMeta, setEditingSubciMeta] = useState({ startingSurah: '', fromVerse: '', toVerse: '', taxdiid: '', notes: '' })
  const [editingRows, setEditingRows] = useState([])
  const [mobileView, setMobileView] = useState('list')
  const [expandedRecords, setExpandedRecords] = useState({})
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
  const [activeTab, setActiveTab] = useState('details')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768)
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    fetchStudents()
    loadAll()
  }, [fetchStudents])

  const loadAll = async () => {
    try {
      setLoading(true)
      const res = await HalaqaAPI.getAll()
      setHalaqas(res.data)
    } catch (e) {
      if (e.response?.status === 403) {
        toast.error('You are not authorized to access this Halaqa.')
      } else {
        toast.error('Ku guuldareysatay inaad soo dejiso Xalqooyinka')
      }
    } finally {
      setLoading(false)
    }
  }

  const filtered = useMemo(() => {
    if (!query) return halaqas
    return halaqas.filter(h => h.name.toLowerCase().includes(query.toLowerCase()))
  }, [query, halaqas])

  const openHalaqa = async (name) => {
    try {
      const res = await HalaqaAPI.searchByName(name)
      setSelected(res.data)
      setMobileView('detail')
      setActiveTab('details')
    } catch (e) {
      toast.error('Xalaqo lama helin')
    }
  }

  const deleteHalaqa = async (id) => {
    if (!window.confirm('Ma hubtaa inaad tirtirayso xalaqadan? Xalaqada waa la tirtiri doonaa, ardaydeedana waa laga saari doonaa.')) return
    try {
      toast.loading('Xalaqada waa la tirtiri doonaa…', { toastId: SUBCI_TOAST_IDS.deleteHalaqa })
      await HalaqaAPI.remove(id)
      toast.dismiss(SUBCI_TOAST_IDS.deleteHalaqa)
      setHalaqas(prev => prev.filter(h => h._id !== id))
      if (selected?._id === id) {
        setSelected(null)
        setMobileView('list')
      }
      toast.success('Xalaqada waa la tirtiray')
    } catch (e) {
      toast.dismiss(SUBCI_TOAST_IDS.deleteHalaqa)
      toast.error('Tirtiristu wey fashilantay')
    }
  }

  useEffect(() => {
    if (selected?.students) {
      setSubciPerformances(selected.students.map(s => ({ student: s._id, versesTaken: 0, versesLost: 0, statusScore: 0, notes: '' })))
      setSubciMeta({
        startingSurah: selected.startingSurah || '',
        fromVerse: '',
        toVerse: '',
        taxdiid: selected.taxdiid || '',
        notes: ''
      })
    }
  }, [selected])

  const autoJudge = (verses) => {
    const n = Number(verses) || 0
    if (n <= 3) return 0
    if (n <= 6) return 1
    if (n <= 10) return 2
    return 3
  }

  const updateSubciPerf = (idx, key, value) => {
    setSubciPerformances(prev => prev.map((sp, i) => i === idx ? {
      ...sp,
      [key]: value,
      statusScore: key === 'versesLost' ? autoJudge(value) : sp.statusScore
    } : sp))
  }

  const saveSubciRecord = async () => {
    if (!selected?._id) return toast.error('Dooro xalaqo')
    if (!subciDate) return toast.error('Fadlan dooro taariikhda Subciska')
    const verseError = validateQuranVerseRange(subciMeta);
    if (verseError) return toast.error(verseError);
    const proceed = await guardHoliday({ date: subciDate, classId: selected?.class?._id || selected?.class });
    if (!proceed) return;
    setSaving(true)
    try {
      toast.loading('Kaydinaya diiwaanka Subciga...', { toastId: SUBCI_TOAST_IDS.saveRecord })
      await LessonRecordsAPI.createSubci({
        halaqaId: selected._id,
        startingSurah: subciMeta.startingSurah,
        fromVerse: subciMeta.fromVerse,
        toVerse: subciMeta.toVerse,
        taxdiid: subciMeta.taxdiid,
        date: subciDate,
        notes: subciMeta.notes,
        studentPerformances: subciPerformances
      })
      toast.dismiss(SUBCI_TOAST_IDS.saveRecord)
      toast.success('Diiwaan Subci waa la kaydiyay')
      setEditMode(false)
      if (!recordOnly) loadRecords(selected._id)
      setSubciPerformances(selected.students.map(s => ({ student: s._id, versesTaken: 0, versesLost: 0, statusScore: 0, notes: '' })))
      setSubciDate(getDateInputValue())
      setSubciMeta({
        startingSurah: selected.startingSurah || '',
        fromVerse: '',
        toVerse: '',
        taxdiid: selected.taxdiid || '',
        notes: ''
      })
    } catch (e) {
      toast.dismiss(SUBCI_TOAST_IDS.saveRecord)
      toast.error('Kaydinta Subci waa fashilantay')
    } finally {
      setSaving(false)
    }
  }

  const [saving, setSaving] = useState(false)

  const loadRecords = async (halaqaId) => {
    try {
      toast.loading('Soo dejinaya diiwaannada...', { toastId: SUBCI_TOAST_IDS.load })
      const res = await LessonRecordsAPI.getByHalaqa(halaqaId)
      toast.dismiss(SUBCI_TOAST_IDS.load)
      setRecords(res.data)
    } catch {
      toast.dismiss(SUBCI_TOAST_IDS.load)
    }
  }

  useEffect(() => {
    if (!recordOnly && selected?._id) loadRecords(selected._id)
  }, [recordOnly, selected?._id])

  const startEdit = (r) => {
    setEditingId(r._id)
    setEditingDate(getDateInputValue(r.date))
    setEditingSubciMeta({
      startingSurah: r.subci?.startingSurah || '',
      fromVerse: r.subci?.fromVerse || '',
      toVerse: r.subci?.toVerse || '',
      taxdiid: r.subci?.taxdiid || '',
      notes: r.subci?.notes || ''
    })
    setEditingRows((r.studentPerformances || []).map(sp => ({
      student: sp.student?._id || sp.student,
      versesTaken: sp.versesTaken || 0,
      versesLost: sp.versesLost || 0,
      statusScore: sp.statusScore || 0,
      notes: sp.notes || ''
    })))
  }

  const cancelEdit = () => {
    setEditingId(null);
    setEditingDate('');
    setEditingSubciMeta({ startingSurah: '', fromVerse: '', toVerse: '', taxdiid: '', notes: '' });
    setEditingRows([])
  }

  const updateRow = (idx, key, value) => {
    setEditingRows(prev => prev.map((x, i) => i === idx ? {
      ...x,
      [key]: value,
      statusScore: key === 'versesLost' ? autoJudge(value) : x.statusScore
    } : x))
  }

  const saveEdit = async (id) => {
    if (!editingDate) return toast.error('Fadlan dooro taariikhda Subciska')
    const verseError = validateQuranVerseRange(editingSubciMeta);
    if (verseError) return toast.error(verseError);
    try {
      toast.loading('Cusboonaysiinaya diiwaanka Subciga...', { toastId: SUBCI_TOAST_IDS.update })
      const res = await LessonRecordsAPI.update(id, {
        date: editingDate,
        subci: editingSubciMeta,
        studentPerformances: editingRows
      })
      toast.dismiss(SUBCI_TOAST_IDS.update)
      setRecords(prev => prev.map(r => r._id === id ? res.data : r))
      setEditingId(null);
      setEditingDate('');
      setEditingSubciMeta({ startingSurah: '', fromVerse: '', toVerse: '', taxdiid: '', notes: '' });
      setEditingRows([])
      toast.success('Diiwaan Subcis waa la cusbooneysiiyay')
    } catch {
      toast.dismiss(SUBCI_TOAST_IDS.update)
      toast.error('Cusbooneysiin fashilantay')
    }
  }

  const removeRecord = async (id) => {
    if (!window.confirm('Ma hubtaa inaad tirtirto diiwaankan?')) return
    try {
      toast.loading('Tirtiraya diiwaanka...', { toastId: SUBCI_TOAST_IDS.remove })
      await LessonRecordsAPI.remove(id)
      toast.dismiss(SUBCI_TOAST_IDS.remove)
      setRecords(prev => prev.filter(r => r._id !== id))
      toast.success('Diiwaan waa la tirtiray')
    } catch {
      toast.dismiss(SUBCI_TOAST_IDS.remove)
      toast.error('Tirtiristu fashilantay')
    }
  }

  const toggleRecordExpansion = (recordId) => {
    setExpandedRecords(prev => ({
      ...prev,
      [recordId]: !prev[recordId]
    }))
  }

  const getStatusBadge = (statusScore) => {
    const config = statusConfig[statusScore] || statusConfig[0]
    const Icon = config.icon
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ring-1 ${config.badge}`}>
        <Icon className="h-3.5 w-3.5" />
        {config.label}
      </span>
    )
  }

  const LostDots = ({ count = 0 }) => {
    const dotCount = Math.max(0, Math.min(Number(count) || 0, 20))

    if (dotCount === 0) {
      return <span className="text-sm text-[#6E6782]">0</span>
    }

    return (
      <div className="flex flex-wrap gap-1" aria-label={`${dotCount} aayado laga qaatay`}>
        {Array.from({ length: dotCount }).map((_, index) => (
          <span key={index} className="h-2 w-2 rounded-full bg-rose-500" />
        ))}
      </div>
    )
  }

  const getStats = () => {
    const totalHalaqas = halaqas.length
    const totalStudents = halaqas.reduce((sum, h) => sum + (h.students?.length || 0), 0)
    const totalRecords_count = records.length
    const avgVerses = records.reduce((sum, r) => {
      const totalVerses = (r.studentPerformances || []).reduce((s, sp) => s + (sp.versesTaken || 0), 0)
      return sum + totalVerses
    }, 0) / (records.length || 1)

    return { totalHalaqas, totalStudents, totalRecords: totalRecords_count, avgVerses: avgVerses.toFixed(1) }
  }

  const stats = getStats()

  const HalaqaCard = ({ halaqa, index }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ y: -4 }}
      className="cursor-pointer overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white shadow-sm transition-all duration-300 hover:shadow-xl"
      onClick={() => openHalaqa(halaqa.name)}
    >
      <div className="bg-[#6D4AA8] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-white" />
            <h3 className="truncate text-base font-bold text-white">{halaqa.name}</h3>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); deleteHalaqa(halaqa._id) }}
            className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[#6E6782]">
            <Users className="h-4 w-4" />
            <span>{halaqa.students?.length || 0} Arday</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-[#6E6782]">
            <Star className="h-4 w-4 text-[#6D4AA8]" />
            <span>{halaqa.startingSurah || 'Bilow'}</span>
          </div>
        </div>

        {halaqa.description && (
          <p className="mb-3 line-clamp-2 text-sm text-[#6E6782]">
            {halaqa.description}
          </p>
        )}

        <div className="flex items-center justify-between text-sm">
          <span className="text-[#6E6782]">
            {new Date(halaqa.createdAt).toLocaleDateString('so-SO')}
          </span>
          <span className="font-bold text-[#6D4AA8]">
            Faahfaahin →
          </span>
        </div>
      </div>
    </motion.div>
  )

  const StudentPerformanceRow = ({ student, idx, performance, onChange }) => (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: idx * 0.03 }}
      className="rounded-2xl border border-[#E9E4F2] bg-white p-4 transition-shadow hover:shadow-md"
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#6D4AA8] text-base font-bold text-white">
            {student.fullname?.charAt(0) || '?'}
          </div>
        </div>

        <div className="flex-1">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h4 className="text-base font-bold text-[#1F1B2E]">{student.fullname}</h4>
              <p className="text-sm text-[#6E6782]">ID: {student.studentId || '-'}</p>
            </div>
            {getStatusBadge(performance?.statusScore || 0)}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[#1F1B2E]">Aayadaha</label>
              <input
                type="number"
                min="0"
                value={performance?.versesTaken || 0}
                onChange={e => onChange(idx, 'versesTaken', Number(e.target.value))}
                className={fieldClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#1F1B2E]">Ayadaha laga qaatay</label>
              <input
                type="number"
                min="0"
                value={performance?.versesLost || 0}
                onChange={e => onChange(idx, 'versesLost', Number(e.target.value))}
                className={fieldClass}
              />
              <div className="mt-2 min-h-[12px]">
                <LostDots count={performance?.versesLost || 0} />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#1F1B2E]">Faallo</label>
              <input
                value={performance?.notes || ''}
                onChange={e => onChange(idx, 'notes', e.target.value)}
                className={fieldClass}
                placeholder="Faallo dheeraad ah..."
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )

  const RecordCard = ({ record, index }) => {
    const isExpanded = expandedRecords[record._id]
    const isEditing = editingId === record._id

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
        className="overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white shadow-sm transition-all duration-300 hover:shadow-lg"
      >
        <div className="border-b border-[#E9E4F2] p-4">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#6D4AA8]">
                <Calendar className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-base font-bold text-[#1F1B2E]">
                  {new Date(record.date).toLocaleDateString('so-SO', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </p>
                <p className="text-sm text-[#6E6782]">
                  {new Date(record.date).toLocaleTimeString()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <PrintButton
                title={`Diiwaan Subcis - ${selected?.name || ''}`}
                subtitle={`Taariikh: ${new Date(record.date).toLocaleDateString()}`}
              >
                {`
                  <div class="info-section">
                    <div class="info-label">Xogta guud ee xalaqada</div>
                    <div class="info-grid">
                      <div class="info-item"><span class="info-key">Xalaqada</span><span class="info-value">${selected?.name || '-'}</span></div>
                      <div class="info-item"><span class="info-key">Suurada / Aayadaha</span><span class="info-value">${record.subci?.startingSurah || '-'} ${record.subci?.fromVerse || record.subci?.toVerse ? `(${record.subci?.fromVerse || '-'}–${record.subci?.toVerse || '-'})` : ''}</span></div>
                      <div class="info-item"><span class="info-key">Taxdiid</span><span class="info-value">${record.subci?.taxdiid || '-'}</span></div>
                    </div>
                  </div>
                  <table style="border-collapse: collapse; width: 100%; margin-top: 20px;">
                    <thead>
                      <tr style="background-color: #f2f2f2;">
                        <th style="border: 1px solid #ddd; padding: 8px;">#</th>
                        <th style="border: 1px solid #ddd; padding: 8px;">Arday</th>
                        <th style="border: 1px solid #ddd; padding: 8px;">Aayadaha</th>
                        <th style="border: 1px solid #ddd; padding: 8px;">Ayadaha laga qaatay</th>
                        <th style="border: 1px solid #ddd; padding: 8px;">Xaalad</th>
                        <th style="border: 1px solid #ddd; padding: 8px;">Faallo</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${(record.studentPerformances || []).map((sp, idx) => `
                        <tr>
                          <td style="border: 1px solid #ddd; padding: 8px;">${idx + 1}</td>
                          <td style="border: 1px solid #ddd; padding: 8px;">${sp.student?.fullname || sp.student?.name || '-'}</td>
                          <td style="border: 1px solid #ddd; padding: 8px;">${sp.versesTaken ?? '-'}</td>
                          <td style="border: 1px solid #ddd; padding: 8px;">${sp.versesLost ?? 0}</td>
                          <td style="border: 1px solid #ddd; padding: 8px;">${statusConfig[sp.statusScore]?.label || '-'}</td>
                          <td style="border: 1px solid #ddd; padding: 8px;">${sp.notes || '-'}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                `}
              </PrintButton>

              {!isEditing && (
                <>
                  <button
                    onClick={() => startEdit(record)}
                    className="rounded-lg p-2.5 text-[#6D4AA8] transition-colors hover:bg-[#F3EFFA]"
                    title="Tafatir"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => removeRecord(record._id)}
                    className="rounded-lg p-2.5 text-rose-600 transition-colors hover:bg-rose-50"
                    title="Tirtir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}

              {!isMobile && !isEditing && (
                <button
                  onClick={() => toggleRecordExpansion(record._id)}
                  className="rounded-lg p-2.5 text-[#6E6782] transition-colors hover:bg-[#F3EFFA]"
                >
                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              )}
            </div>
          </div>
        </div>

        {isEditing ? (
          <div className="p-4">
            <div className="mb-4 rounded-xl border border-[#E9E4F2] bg-[#F3EFFA] p-3">
              <label className="mb-2 block text-sm font-semibold text-[#6D4AA8]">
                Taariikhda Subciska
              </label>
              <input
                type="date"
                value={editingDate}
                onChange={(e) => setEditingDate(e.target.value)}
                className="w-full rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] outline-none focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15 sm:w-56"
              />
            </div>

            <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="md:col-span-3">
                <QuranVerseFields
                  surah={editingSubciMeta.startingSurah}
                  fromVerse={editingSubciMeta.fromVerse}
                  toVerse={editingSubciMeta.toVerse}
                  onChange={(field, value) => setEditingSubciMeta((prev) => ({
                    ...prev,
                    [field === 'surah' ? 'startingSurah' : field]: value,
                  }))}
                  surahLabel="Suurada"
                  fromLabel="Aayadda laga bilaabayo"
                  toLabel="Aayadda lagu dhammaanayo"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#1F1B2E]">Taxdiid</label>
                <input
                  value={editingSubciMeta.taxdiid}
                  onChange={(e) => setEditingSubciMeta(prev => ({ ...prev, taxdiid: e.target.value }))}
                  className={fieldClass}
                  placeholder="Taxdiid"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#1F1B2E]">Faallo Guud</label>
                <input
                  value={editingSubciMeta.notes}
                  onChange={(e) => setEditingSubciMeta(prev => ({ ...prev, notes: e.target.value }))}
                  className={fieldClass}
                  placeholder="Faallo guud"
                />
              </div>
            </div>

            <div className="max-h-96 space-y-3 overflow-auto">
              {(record.studentPerformances || []).map((sp, idx) => {
                const student = selected?.students?.find(s => s._id === (sp.student?._id || sp.student))
                return (
                  <div key={idx} className="rounded-xl border border-[#E9E4F2] p-3">
                    <div className="mb-2 text-base font-bold text-[#1F1B2E]">{student?.fullname || 'Arday'}</div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-sm font-semibold text-[#6E6782]">Aayadaha</label>
                        <input
                          type="number"
                          value={editingRows[idx]?.versesTaken || 0}
                          onChange={e => updateRow(idx, 'versesTaken', Number(e.target.value))}
                          className={fieldClass}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-semibold text-[#6E6782]">Ayadaha laga qaatay</label>
                        <input
                          type="number"
                          min="0"
                          value={editingRows[idx]?.versesLost || 0}
                          onChange={e => updateRow(idx, 'versesLost', Number(e.target.value))}
                          className={fieldClass}
                        />
                        <div className="mt-2 min-h-[12px]">
                          <LostDots count={editingRows[idx]?.versesLost || 0} />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-semibold text-[#6E6782]">Faallo</label>
                        <input
                          value={editingRows[idx]?.notes || ''}
                          onChange={e => updateRow(idx, 'notes', e.target.value)}
                          className={fieldClass}
                          placeholder="Faallo"
                        />
                      </div>
                    </div>
                    <div className="mt-2 text-sm text-[#6E6782]">
                      Xaalad: {statusConfig[editingRows[idx]?.statusScore || 0]?.label}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={cancelEdit} className={secondaryBtnCls}>
                Jooji
              </button>
              <button onClick={() => saveEdit(record._id)} className={primaryBtnCls}>
                <Save className="h-4 w-4" />
                Kaydi
              </button>
            </div>
          </div>
        ) : (
          <AnimatePresence>
            {(isExpanded || !isMobile) && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden"
              >
                <div className="bg-[#F7F5FA] p-4">
                  <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded-xl border border-[#E9E4F2] bg-white p-3">
                      <p className="text-sm text-[#6E6782]">Suurada / Aayadaha</p>
                      <p className="text-base font-bold text-[#1F1B2E]">
                        {record.subci?.startingSurah || '-'}
                        {record.subci?.fromVerse || record.subci?.toVerse
                          ? ` · ${record.subci?.fromVerse || '-'}–${record.subci?.toVerse || '-'}`
                          : ''}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E9E4F2] bg-white p-3">
                      <p className="text-sm text-[#6E6782]">Taxdiid</p>
                      <p className="text-base font-bold text-[#1F1B2E]">{record.subci?.taxdiid || '-'}</p>
                    </div>
                    <div className="rounded-xl border border-[#E9E4F2] bg-white p-3">
                      <p className="text-sm text-[#6E6782]">Faallo Guud</p>
                      <p className="text-base font-bold text-[#1F1B2E]">{record.subci?.notes || '-'}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {(record.studentPerformances || []).map((sp, idx) => {
                      const student = selected?.students?.find(s => s._id === (sp.student?._id || sp.student))
                      return (
                        <div key={idx} className="rounded-xl border border-[#E9E4F2] bg-white p-3">
                          <div className="mb-2 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#6D4AA8] text-xs font-bold text-white">
                                {student?.fullname?.charAt(0) || '?'}
                              </div>
                              <div>
                                <p className="text-base font-bold text-[#1F1B2E]">{student?.fullname || 'Arday'}</p>
                                <p className="text-sm text-[#6E6782]">ID: {student?.studentId || '-'}</p>
                              </div>
                            </div>
                            {getStatusBadge(sp.statusScore)}
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-3 text-base">
                            <div>
                              <p className="text-sm text-[#6E6782]">Aayadaha</p>
                              <p className="font-bold text-[#1F1B2E]">{sp.versesTaken || 0}</p>
                            </div>
                            <div>
                              <p className="text-sm text-[#6E6782]">Ayadaha laga qaatay</p>
                              <div className="mt-1">
                                <LostDots count={sp.versesLost || 0} />
                              </div>
                            </div>
                            <div>
                              <p className="text-sm text-[#6E6782]">Faallo</p>
                              <p className="font-bold text-[#1F1B2E]">{sp.notes || '-'}</p>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </motion.div>
    )
  }

  return (
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <BookOpen className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
                  {recordOnly ? 'Diiwaangelinta Subcis' : 'Maamulka Subcis'}
                </h1>
                <p className="mt-1 text-base text-[#6E6782] sm:text-lg">
                  {recordOnly ? 'Dooro xalaqo oo geli diiwaanka subciga.' : 'Maamul oo la soco horumarka ardayda ee Subcis'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        {recordOnly && (
          <section className="rounded-2xl border border-[#E9E4F2] bg-white p-4 sm:p-6">
            <label htmlFor="subcis-record-halaqa" className="mb-2 block text-base font-semibold text-[#1F1B2E]">
              Dooro xalaqada subciga
            </label>
            <select
              id="subcis-record-halaqa"
              value={selected?.name || ''}
              onChange={(event) => {
                if (event.target.value) openHalaqa(event.target.value);
                else setSelected(null);
              }}
              disabled={loading || halaqas.length === 0}
              className={`${fieldClass} md:max-w-md`}
            >
              <option value="">-- Dooro xalaqada --</option>
              {halaqas.map((halaqa) => (
                <option key={halaqa._id} value={halaqa.name}>
                  {halaqa.name}{halaqa.class?.name ? ` — ${halaqa.class.name}` : ''}
                </option>
              ))}
            </select>
            {!selected && (
              <p className="mt-3 text-base text-[#6E6782]">
                Dooro xalaqo si aad ugu diiwaangeliso subciga. Abuurista iyo maamulka xalaqooyinka waxay ku jiraan bogga xalaqooyinka.
              </p>
            )}
          </section>
        )}

        {/* Stats Cards */}
        {selected && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4"
          >
            <div className="rounded-2xl border border-[#E9E4F2] bg-[#F3EFFA] p-4 text-[#6D4AA8] shadow-sm">
              <Users className="mb-2 h-6 w-6" />
              <p className="text-sm font-semibold opacity-80">Ardayda</p>
              <p className="text-2xl font-extrabold text-[#1F1B2E]">{selected.students?.length || 0}</p>
            </div>
            <div className="rounded-2xl border border-[#E9E4F2] bg-[#F3EFFA] p-4 text-[#6D4AA8] shadow-sm">
              <Calendar className="mb-2 h-6 w-6" />
              <p className="text-sm font-semibold opacity-80">Diiwaannada</p>
              <p className="text-2xl font-extrabold text-[#1F1B2E]">{stats.totalRecords}</p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800 shadow-sm">
              <TrendingUp className="mb-2 h-6 w-6" />
              <p className="text-sm font-semibold opacity-80">Celceliska Aayadaha</p>
              <p className="text-2xl font-extrabold text-[#1F1B2E]">{stats.avgVerses}</p>
            </div>
            <div className="rounded-2xl border border-[#E9E4F2] bg-[#6D4AA8] p-4 text-white shadow-lg shadow-[#6D4AA8]/30">
              <Award className="mb-2 h-6 w-6" />
              <p className="text-sm font-semibold opacity-90">Heerka Guud</p>
              <p className="text-2xl font-extrabold">
                {records.length > 0 ?
                  ((records.reduce((sum, r) => {
                    const avgScore = (r.studentPerformances || []).reduce((s, sp) => s + (sp.statusScore || 0), 0) / (r.studentPerformances?.length || 1)
                    return sum + avgScore
                  }, 0) / records.length) / 3 * 100).toFixed(0) : 0}%
              </p>
            </div>
          </motion.div>
        )}

        {/* Mobile Tab Navigation for Detail View */}
        {selected && isMobile && (
          <div className="rounded-2xl border border-[#E9E4F2] bg-white p-1">
            <div className="flex gap-1">
              <button
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-all ${activeTab === 'details' ? 'bg-[#6D4AA8] text-white shadow-md' : 'text-[#6E6782]'}`}
                onClick={() => setActiveTab('details')}
              >
                <BookOpen className="mx-auto mb-1 h-4 w-4" />
                <span>Xogta</span>
              </button>
              <button
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-all ${activeTab === 'records' ? 'bg-[#6D4AA8] text-white shadow-md' : 'text-[#6E6782]'}`}
                onClick={() => setActiveTab('records')}
              >
                <Calendar className="mx-auto mb-1 h-4 w-4" />
                <span>Diiwaannada</span>
              </button>
            </div>
          </div>
        )}

        {/* Mobile Header for Detail View */}
        {selected && isMobile && (
          <button
            onClick={() => { setSelected(null); setMobileView('list') }}
            className="inline-flex items-center gap-2 text-base font-semibold text-[#6D4AA8]"
          >
            <ChevronLeft size={20} />
            <span>Ku noqo liiska</span>
          </button>
        )}

        {/* Halaqa List View */}
        {!recordOnly && (
          <section className={`overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white ${(selected && isMobile) ? 'hidden' : ''}`}>
            <div className="flex items-center justify-between border-b border-[#E9E4F2] px-5 py-4">
              <h3 className="text-xl font-bold text-[#1F1B2E]">Dhamaan Xalqooyinka</h3>
              <Link
                to="/subci/manage"
                className="hidden items-center gap-2 rounded-xl bg-[#F3EFFA] px-4 py-2.5 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2] transition hover:bg-[#EDE7F8] md:flex"
              >
                <PlusCircle size={16} />
                Abuur xalaqo
              </Link>
            </div>

            <div className="p-5">
              <div className="mb-4 flex flex-col gap-3 md:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6E6782]" />
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Raadi xalaqo…"
                    className={`${fieldClass} pl-12`}
                  />
                </div>

                <Link
                  to="/subci/manage"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-4 py-2.5 text-base font-bold text-white md:hidden"
                >
                  <PlusCircle size={18} />
                  Abuur xalaqo
                </Link>
              </div>

              {loading ? (
                <div className="py-8 text-center">
                  <RefreshCw className="mx-auto mb-3 h-8 w-8 animate-spin text-[#6D4AA8]" />
                  <p className="text-base text-[#6E6782]">Soo dejineysa...</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-8 text-center">
                  <BookOpen className="mx-auto mb-3 h-12 w-12 text-[#6D4AA8]/40" />
                  <p className="text-base text-[#6E6782]">
                    {query ? 'Xalaqo lama helin' : 'Xalaqo lama helin'}
                  </p>
                </div>
              ) : (
                <div className="grid max-h-[calc(100vh-300px)] grid-cols-1 gap-4 overflow-auto lg:grid-cols-2">
                  {filtered.map((halaqa, index) => (
                    <HalaqaCard key={halaqa._id} halaqa={halaqa} index={index} />
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Halaqa Detail View */}
        {selected && (
          <AnimatePresence>
            <motion.section
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white ${isMobile && activeTab !== 'details' ? 'hidden' : ''}`}
            >
              {/* Detail Header */}
              <div className="flex items-center justify-between border-b border-[#E9E4F2] bg-[#6D4AA8] px-5 py-4">
                <h3 className="text-lg font-bold text-white">{selected.name}</h3>
                <button
                  onClick={() => setEditMode(!editMode)}
                  className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-bold text-white transition hover:bg-white/25"
                >
                  {editMode ? <X size={16} /> : <Edit3 size={16} />}
                  {editMode ? 'Dami Edit' : 'Fur Edit'}
                </button>
              </div>

              <div className="p-5">
                {/* Halaqa Info */}
                <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl bg-[#F7F5FA] p-3">
                    <p className="mb-1 text-sm text-[#6E6782]">Suurada laga bilaabayo</p>
                    <p className="text-base font-bold text-[#1F1B2E]">{selected.startingSurah || '-'}</p>
                  </div>
                  <div className="rounded-xl bg-[#F7F5FA] p-3">
                    <p className="mb-1 text-sm text-[#6E6782]">Taxdiid</p>
                    <p className="text-base font-bold text-[#1F1B2E]">{selected.taxdiid || '-'}</p>
                  </div>
                  {selected.description && (
                    <div className="rounded-xl bg-[#F7F5FA] p-3 md:col-span-2">
                      <p className="mb-1 text-sm text-[#6E6782]">Sharaxaad</p>
                      <p className="text-base font-bold text-[#1F1B2E]">{selected.description}</p>
                    </div>
                  )}
                </div>

                {/* Edit Mode - Student Performance Entry */}
                {editMode && (
                  <div className="mb-6">
                    <h4 className="mb-3 flex items-center gap-2 text-lg font-bold text-[#1F1B2E]">
                      <Edit3 className="h-5 w-5 text-[#6D4AA8]" />
                      Diiwaanka Subciska Cusub
                    </h4>

                    <div className="mb-4 rounded-2xl border border-[#E9E4F2] bg-[#F3EFFA] p-3">
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                        <div>
                          <label className="mb-2 block text-sm font-semibold text-[#6D4AA8]">
                            Taariikhda Subciska
                          </label>
                          <input
                            type="date"
                            value={subciDate}
                            onChange={(e) => setSubciDate(e.target.value)}
                            className={fieldClass}
                          />
                        </div>
                        <div className="md:col-span-3">
                          <QuranVerseFields
                            surah={subciMeta.startingSurah}
                            fromVerse={subciMeta.fromVerse}
                            toVerse={subciMeta.toVerse}
                            onChange={(field, value) => setSubciMeta((prev) => ({
                              ...prev,
                              [field === 'surah' ? 'startingSurah' : field]: value,
                            }))}
                            surahLabel="Suurada"
                            fromLabel="Aayadda laga bilaabayo"
                            toLabel="Aayadda lagu dhammaanayo"
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-semibold text-[#6D4AA8]">
                            Taxdiid
                          </label>
                          <input
                            value={subciMeta.taxdiid}
                            onChange={(e) => setSubciMeta(prev => ({ ...prev, taxdiid: e.target.value }))}
                            className={fieldClass}
                            placeholder="Taxdiid"
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-semibold text-[#6D4AA8]">
                            Faallo Guud
                          </label>
                          <input
                            value={subciMeta.notes}
                            onChange={(e) => setSubciMeta(prev => ({ ...prev, notes: e.target.value }))}
                            className={fieldClass}
                            placeholder="Faallo guud"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="max-h-96 space-y-3 overflow-auto">
                      {(selected.students || []).map((student, idx) => (
                        <StudentPerformanceRow
                          key={student._id}
                          student={student}
                          idx={idx}
                          performance={subciPerformances[idx]}
                          onChange={updateSubciPerf}
                        />
                      ))}
                    </div>

                    <div className="mt-4 flex justify-end">
                      <button
                        onClick={saveSubciRecord}
                        disabled={saving}
                        className={primaryBtnCls}
                      >
                        {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save size={18} />}
                        Kaydi Subcis
                      </button>
                    </div>
                  </div>
                )}

                {!recordOnly && (
                  <div className="mt-6">
                    <h4 className="mb-3 flex items-center gap-2 text-lg font-bold text-[#1F1B2E]">
                      <Calendar className="h-5 w-5 text-[#6D4AA8]" />
                      Diiwaannada Subcis ({records.length})
                    </h4>

                    {records.length === 0 ? (
                      <div className="rounded-2xl border-2 border-dashed border-[#E9E4F2] bg-white py-8 text-center">
                        <Calendar className="mx-auto mb-2 h-12 w-12 text-[#6D4AA8]/40" />
                        <p className="text-base text-[#6E6782]">Ma jiro diiwaanno subcis</p>
                        {!editMode && (
                          <button
                            onClick={() => setEditMode(true)}
                            className="mt-3 text-base font-bold text-[#6D4AA8] hover:text-[#5A3C8E]"
                          >
                            Ku dar diiwaan cusub
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {records.map((record, index) => (
                          <RecordCard key={record._id} record={record} index={index} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.section>
          </AnimatePresence>
        )}
      </main>

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .printable-area, .printable-area * {
            visibility: visible;
          }
          .printable-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          button {
            display: none !important;
          }
        }

        .line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>
    </div>
  )
}

export default SubcisSection