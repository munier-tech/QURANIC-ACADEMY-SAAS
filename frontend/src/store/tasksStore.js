import { create } from 'zustand'
import axios from '../config/axios'
import toast from 'react-hot-toast'

export const TASK_STATUS_OPTIONS = [
  { value: 'sugaya', label: 'Sugaya' },
  { value: 'socda', label: 'Socda' },
  { value: 'dhamaaday', label: 'Dhamaaday' },
  { value: 'la-joojiyey', label: 'La joojiyey' },
]

export const TASK_VIEWS = [
  { key: 'all', label: 'Dhammaan Hawlaha' },
  { key: 'ongoing', label: 'Ongoing Tasks' },
  { key: 'pending', label: 'Pending Tasks' },
  { key: 'completed', label: 'Completed Tasks' },
  { key: 'cancelled', label: 'Cancelled Tasks' },
  { key: 'overdue', label: 'Overdue Tasks' },
]

export function createTaskStoreApi(axiosInstance = axios, notifier = toast) {
  return create((set, get) => ({
    plans: [],
    tasks: [],
    stats: null,
    selectedPlan: null,
    lastFilter: {},

    loadingPlans: false,
    loadingTasks: false,
    creating: false,
    updating: false,
    deleting: false,

    fetchPlans: async (isActive) => {
      set({ loadingPlans: true })
      try {
        const params = isActive !== undefined ? { isActive } : {}
        const response = await axiosInstance.get('/tasks/plans', { params })
        set({ plans: response.data.plans || [], loadingPlans: false })
        return { success: true, plans: response.data.plans || [] }
      } catch (error) {
        console.error('Error fetching plans:', error)
        notifier.error(error.response?.data?.message || 'Qorshayaasha lama soo saari karin.')
        set({ loadingPlans: false })
        return { success: false, message: error.response?.data?.message }
      }
    },

    fetchPlanById: async (id) => {
      set({ loadingPlans: true })
      try {
        const response = await axiosInstance.get(`/tasks/plans/${id}`)
        set({ selectedPlan: response.data.plan, loadingPlans: false })
        return { success: true, plan: response.data.plan, tasks: response.data.tasks || [] }
      } catch (error) {
        console.error('Error fetching plan:', error)
        notifier.error(error.response?.data?.message || 'Qorshaha lama heli karin.')
        set({ loadingPlans: false })
        return { success: false, message: error.response?.data?.message }
      }
    },

    createPlan: async (payload) => {
      set({ creating: true })
      try {
        const response = await axiosInstance.post('/tasks/plans', payload)
        set({ creating: false })
        await get().fetchPlans()
        return { success: true, plan: response.data.plan }
      } catch (error) {
        console.error('Error creating plan:', error)
        set({ creating: false })
        return { success: false, message: error.response?.data?.message || 'Qorshaha lama abuuri karin.' }
      }
    },

    updatePlan: async (id, payload) => {
      set({ updating: true })
      try {
        const response = await axiosInstance.put(`/tasks/plans/${id}`, payload)
        set({ updating: false })
        await get().fetchPlans()
        return { success: true, plan: response.data.plan }
      } catch (error) {
        console.error('Error updating plan:', error)
        set({ updating: false })
        return { success: false, message: error.response?.data?.message || 'Qorshaha lama cusboonaysiin karin.' }
      }
    },

    togglePlanActive: async (id) => {
      try {
        const response = await axiosInstance.patch(`/tasks/plans/${id}/toggle`)
        await get().fetchPlans()
        return { success: true, plan: response.data.plan }
      } catch (error) {
        console.error('Error toggling plan:', error)
        return { success: false, message: error.response?.data?.message || 'Xaaladda qorshaha lama beddeli karin.' }
      }
    },

    deletePlan: async (id, force = false) => {
      set({ deleting: true })
      try {
        await axiosInstance.delete(`/tasks/plans/${id}`, { params: force ? { force: true } : {} })
        set({ deleting: false })
        await get().fetchPlans()
        return { success: true }
      } catch (error) {
        console.error('Error deleting plan:', error)
        set({ deleting: false })
        // 409 = plan still holds open tasks; surface the message so the UI can offer force.
        return {
          success: false,
          status: error.response?.status,
          message: error.response?.data?.message || 'Qorshaha lama tirtiri karin.',
        }
      }
    },

    fetchTasks: async (params = {}) => {
      set({ loadingTasks: true, lastFilter: params })
      try {
        const response = await axiosInstance.get('/tasks', { params })
        set({ tasks: response.data.tasks || [], loadingTasks: false })
        return { success: true, tasks: response.data.tasks || [] }
      } catch (error) {
        console.error('Error fetching tasks:', error)
        notifier.error(error.response?.data?.message || 'Hawlaha lama soo saari karin.')
        set({ loadingTasks: false })
        return { success: false, message: error.response?.data?.message }
      }
    },

    refetchTasks: () => get().fetchTasks(get().lastFilter),

    fetchStats: async () => {
      try {
        const response = await axiosInstance.get('/tasks/stats')
        set({ stats: response.data.stats })
        return { success: true, stats: response.data.stats }
      } catch (error) {
        console.error('Error fetching task stats:', error)
        return { success: false }
      }
    },

    createTask: async (planId, payload) => {
      set({ creating: true })
      try {
        const response = await axiosInstance.post(`/tasks/plans/${planId}/tasks`, payload)
        set({ creating: false })
        await Promise.all([get().refetchTasks(), get().fetchStats(), get().fetchPlans()])
        return { success: true, task: response.data.task }
      } catch (error) {
        console.error('Error creating task:', error)
        set({ creating: false })
        return { success: false, message: error.response?.data?.message || 'Hawsha lama abuuri karin.' }
      }
    },

    updateTask: async (id, payload) => {
      set({ updating: true })
      try {
        const response = await axiosInstance.put(`/tasks/${id}`, payload)
        set({ updating: false })
        await Promise.all([get().refetchTasks(), get().fetchStats(), get().fetchPlans()])
        return { success: true, task: response.data.task }
      } catch (error) {
        console.error('Error updating task:', error)
        set({ updating: false })
        return { success: false, message: error.response?.data?.message || 'Hawsha lama cusboonaysiin karin.' }
      }
    },

    updateTaskStatus: async (id, status) => {
      set({ updating: true })
      try {
        const response = await axiosInstance.patch(`/tasks/${id}/status`, { status })
        set({ updating: false })
        await Promise.all([get().refetchTasks(), get().fetchStats(), get().fetchPlans()])
        return { success: true, task: response.data.task }
      } catch (error) {
        console.error('Error updating task status:', error)
        set({ updating: false })
        return { success: false, message: error.response?.data?.message || 'Xaaladda hawsha lama beddeli karin.' }
      }
    },

    deleteTask: async (id) => {
      set({ deleting: true })
      try {
        await axiosInstance.delete(`/tasks/${id}`)
        set({ deleting: false })
        await Promise.all([get().refetchTasks(), get().fetchStats(), get().fetchPlans()])
        return { success: true }
      } catch (error) {
        console.error('Error deleting task:', error)
        set({ deleting: false })
        return { success: false, message: error.response?.data?.message || 'Hawsha lama tirtiri karin.' }
      }
    },
  }))
}

const useTasksStore = createTaskStoreApi()

export default useTasksStore
