import { create } from 'zustand'
import axios from '../config/axios'

const extractError = (error) => {
  const data = error.response?.data
  if (data?.error && typeof data.error === 'object') {
    return { code: data.error.code, message: data.error.message }
  }
  return { code: data?.code, message: data?.message }
}

const failed = (error) => {
  const { code, message } = extractError(error)
  return { success: false, message: message || 'Request failed. Please try again.', code }
}

const useMonthlyExamStore = create((set, get) => ({
  exams: [],
  current: null,
  grading: null,
  loading: false,
  saving: false,

  fetchExams: async () => {
    set({ loading: true })
    try {
      const { data } = await axios.get('/monthly-exams')
      set({ exams: data.exams || [], loading: false })
      return { success: true, exams: data.exams || [] }
    } catch (error) {
      set({ loading: false })
      return failed(error)
    }
  },

  fetchExam: async (id) => {
    set({ loading: true })
    try {
      const { data } = await axios.get(`/monthly-exams/${id}`)
      set({ current: data, loading: false })
      return { success: true, data }
    } catch (error) {
      set({ loading: false })
      return failed(error)
    }
  },

  clearCurrent: () => set({ current: null }),

  createExam: async (payload) => {
    set({ saving: true })
    try {
      const { data } = await axios.post('/monthly-exams', payload)
      set((s) => ({ exams: [data.exam, ...s.exams], saving: false }))
      return { success: true, exam: data.exam }
    } catch (error) {
      set({ saving: false })
      return failed(error)
    }
  },

  updateExam: async (id, payload) => {
    set({ saving: true })
    try {
      const { data } = await axios.put(`/monthly-exams/${id}`, payload)
      set((s) => ({
        exams: s.exams.map((e) => (e._id === id ? { ...e, ...data.exam } : e)),
        saving: false,
      }))
      return { success: true, exam: data.exam }
    } catch (error) {
      set({ saving: false })
      return failed(error)
    }
  },

  deactivateExam: async (id) => {
    try {
      await axios.post(`/monthly-exams/${id}/deactivate`)
      set((s) => ({ exams: s.exams.map((e) => (e._id === id ? { ...e, isActive: false } : e)) }))
      return { success: true }
    } catch (error) {
      return failed(error)
    }
  },

  saveRecord: async (examId, payload) => {
    set({ saving: true })
    try {
      const { data } = await axios.post(`/monthly-exams/${examId}/records`, payload)
      // Refresh the exam detail so the marks table reflects the saved record.
      await get().fetchExam(examId)
      set({ saving: false })
      return { success: true, record: data.record }
    } catch (error) {
      set({ saving: false })
      return failed(error)
    }
  },

  fetchGrading: async () => {
    try {
      const { data } = await axios.get('/monthly-exams/grading')
      set({ grading: data.grading || null })
      return { success: true, grading: data.grading || null }
    } catch (error) {
      return failed(error)
    }
  },

  saveGrading: async (grading) => {
    set({ saving: true })
    try {
      const { data } = await axios.put('/monthly-exams/grading', grading)
      set({ grading: data.grading, saving: false })
      return { success: true, grading: data.grading }
    } catch (error) {
      set({ saving: false })
      return failed(error)
    }
  },

  classReport: async (params) => {
    try {
      const { data } = await axios.get('/monthly-exams/reports/class', { params })
      return { success: true, ...data }
    } catch (error) {
      return failed(error)
    }
  },

  studentReport: async (params) => {
    try {
      const { data } = await axios.get('/monthly-exams/reports/student', { params })
      return { success: true, ...data }
    } catch (error) {
      return failed(error)
    }
  },

  fetchClasses: async () => {
    try {
      const { data } = await axios.get('/classes/getAll')
      return { success: true, classes: data.classes || [] }
    } catch (error) {
      return { success: false, message: 'Request failed. Please try again.', classes: [] }
    }
  },

  fetchAcademicYears: async () => {
    try {
      const { data } = await axios.get('/academic-years')
      const years = data.academicYears || []
      if (years.length) return { success: true, years }
      // Fall back to the single active year if the list is empty.
      const active = await axios.get('/academic-years/active')
      const one = active.data?.academicYear
      return { success: true, years: one ? [one] : [] }
    } catch (error) {
      return { success: false, message: 'Request failed. Please try again.', years: [] }
    }
  },
}))

export default useMonthlyExamStore