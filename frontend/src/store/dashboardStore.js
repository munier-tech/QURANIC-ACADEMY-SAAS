import { create } from 'zustand'
import axios from '../config/axios'
import toast from 'react-hot-toast'
import { extractApiError, translateError } from '../utils/saveToast'

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const todayKey = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const SHIFT_OPTIONS = [
  { value: 'all', label: 'Dhamaan' },
  { value: 'gelin-hore', label: 'Gelin hore' },
  { value: 'gelin-dambe', label: 'Gelin dambe' },
  { value: 'habeen', label: 'Habeen' },
]

const useDashboardStore = create((set, get) => ({
  date: todayKey(),
  shift: 'all',

  overview: null,
  attendance: null,
  classWork: null,
  monthlyFees: null,

  loading: false,
  refreshing: false,
  error: null,

  setDate: (date) => {
    set({ date })
    get().fetchOverview()
  },

  setShift: (shift) => {
    set({ shift })
    get().fetchOverview()
  },

  fetchOverview: async () => {
    const { date, shift } = get()
    set({ loading: true, error: null })
    try {
      // One request for the whole dashboard; the endpoints accept the same filters.
      const [overviewRes, feesRes] = await Promise.all([
        axios.get('/dashboard/overview', { params: { date, shift } }),
        axios.get('/dashboard/monthly-fees'),
      ])
      set({
        overview: overviewRes.data,
        attendance: overviewRes.data.attendance || null,
        classWork: overviewRes.data.classWork || null,
        monthlyFees: feesRes.data,
        loading: false,
      })
      return { success: true }
    } catch (error) {
      console.error('Error fetching dashboard overview:', error)
      const message = error.response?.data?.message || 'Xogta dashboard-ka lama soo saari karin.'
      set({ loading: false, error: message })
      return { success: false, message }
    }
  },

  fetchAttendance: async (extra = {}) => {
    const { date, shift } = get()
    set({ refreshing: true })
    try {
      const response = await axios.get('/dashboard/attendance', { params: { date, shift, ...extra } })
      set({ attendance: { ...get().attendance, ...response.data }, refreshing: false })
      return { success: true, data: response.data }
    } catch (error) {
      console.error('Error fetching attendance breakdown:', error)
      set({ refreshing: false })
      toast.error(apiErr(error, 'Xaadiriska lama soo saari karin.'))
      return { success: false }
    }
  },

  fetchClassWork: async () => {
    const { date, shift } = get()
    set({ refreshing: true })
    try {
      const response = await axios.get('/dashboard/class-work', { params: { date, shift } })
      set({ classWork: response.data, refreshing: false })
      return { success: true, data: response.data }
    } catch (error) {
      console.error('Error fetching class work:', error)
      set({ refreshing: false })
      toast.error(apiErr(error, 'Shaqada fasallada lama soo saari karin.'))
      return { success: false }
    }
  },

  fetchMonthlyFees: async () => {
    try {
      const response = await axios.get('/dashboard/monthly-fees')
      set({ monthlyFees: response.data })
      return { success: true, data: response.data }
    } catch (error) {
      console.error('Error fetching monthly fees:', error)
      toast.error(apiErr(error, 'Deymaha bishii lama soo saari karin.'))
      return { success: false }
    }
  },

  getShiftLabel: () => SHIFT_OPTIONS.find((s) => s.value === get().shift)?.label || 'Dhamaan',
}))

export default useDashboardStore
