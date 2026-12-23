import { create } from 'zustand'
import axios from '../config/axios'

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
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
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
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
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
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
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
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
    }
  },

  deactivateExam: async (id) => {
    try {
      await axios.post(`/monthly-exams/${id}/deactivate`)
      set((s) => ({ exams: s.exams.map((e) => (e._id === id ? { ...e, isActive: false } : e)) }))
      return { success: true }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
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
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
    }
  },

  fetchGrading: async () => {
    try {
      const { data } = await axios.get('/monthly-exams/grading')
      set({ grading: data.grading || null })
      return { success: true, grading: data.grading || null }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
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
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
    }
  },

  classReport: async (params) => {
    try {
      const { data } = await axios.get('/monthly-exams/reports/class', { params })
      return { success: true, ...data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
    }
  },

  studentReport: async (params) => {
    try {
      const { data } = await axios.get('/monthly-exams/reports/student', { params })
      return { success: true, ...data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Request failed. Please try again.' }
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