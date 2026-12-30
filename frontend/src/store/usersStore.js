import { create } from 'zustand'
import axios from '../config/axios'
import toast from 'react-hot-toast'
import { withSaveToast } from '../utils/saveToast'
import { EMPTY_PAGINATION, buildPaginationParams, extractPaginatedResponse } from '../utils/pagination'

const TOAST_IDS = {
  create: 'store-user-create',
  update: 'store-user-update',
  remove: 'store-user-delete'
}

const useUsersStore = create((set, get) => ({
  // State
  users: [],
  pagination: { ...EMPTY_PAGINATION },
  selectedUser: null,
  loading: false,
  error: null,
  creating: false,
  updating: false,
  deleting: false,

  // Actions
  fetchUsers: async (options = {}) => {
    set({ loading: true })
    try {
      const params = buildPaginationParams({
        page: options.page ?? 1,
        pageSize: options.pageSize ?? options.page_size ?? 100,
        search: options.search,
        sortBy: options.sortBy ?? options.sort_by,
        sortDir: options.sortDir ?? options.sort_dir,
      })
      const response = await axios.get('/auth', { params })
      const { items, pagination } = extractPaginatedResponse(response, 'users')
      set({ 
        users: items,
        pagination,
        loading: false,
        error: null,
      })
      return { success: true, users: items, pagination }
    } catch (error) {
      console.error('Error fetching users:', error)
      toast.error('Failed to fetch users')
      set({ loading: false, error: error.response?.data?.message || 'Failed to fetch users' })
      return { success: false, message: error.response?.data?.message }
    }
  },

  createUser: async (userData) => {
    set({ creating: true })
    let outcome
    try {
      outcome = await withSaveToast(toast, { id: TOAST_IDS.create, loading: 'Diiwaangelinaya isticmaalaha...' }, async () => {
        // Dedicated authenticated owner-only endpoint: the backend derives
        // the school from the signed-in Admin and force-creates a teacher
        // account (client-supplied role/school are never trusted).
        const response = await axios.post('/auth/signUpAs', {
          username: userData.username,
          email: userData.email,
          password: userData.password,
          fullName: userData.fullName || userData.name || userData.username,
          role: 'teacher',
        })

        // Add the new user to the local state
        set(state => ({
          users: [...state.users, response.data.user],
          creating: false
        }))

        toast.success('User created successfully')
        return { success: true, user: response.data.user }
      })
    } catch (error) {
      console.error('Error creating user:', error)
      const message = error.response?.data?.message || 'Failed to create user'
      toast.dismiss(TOAST_IDS.create)
      toast.error(message)
      set({ creating: false })
      return { success: false, message }
    }
    if (outcome.thrown) {
      set({ creating: false })
      return { success: false, message: outcome.error }
    }
    return outcome
  },

  updateUser: async (id, userData) => {
    set({ updating: true })
    let outcome
    try {
      outcome = await withSaveToast(toast, { id: TOAST_IDS.update, loading: 'Cusboonaysiinaya isticmaalaha...' }, async () => {
        const response = await axios.put(`/auth/update/${id}`, userData)
        const updatedUser = response.data.user

        set(state => ({
          users: state.users.map(user =>
            user._id === id ? updatedUser : user
          ),
          selectedUser: state.selectedUser?._id === id ? updatedUser : state.selectedUser,
          updating: false
        }))

        toast.success('User updated successfully')
        return { success: true, user: updatedUser }
      })
    } catch (error) {
      console.error('Error updating user:', error)
      const message = error.response?.data?.message || 'Failed to update user'
      toast.dismiss(TOAST_IDS.update)
      toast.error(message)
      set({ updating: false })
      return { success: false, message }
    }
    if (outcome.thrown) {
      set({ updating: false })
      return { success: false, message: outcome.error }
    }
    return outcome
  },

  deleteUser: async (id) => {
    set({ deleting: true })
    let outcome
    try {
      outcome = await withSaveToast(toast, { id: TOAST_IDS.remove, loading: 'Tirtiraya isticmaalaha...' }, async () => {
        await axios.delete(`/auth/delete/${id}`)

        set(state => ({
          users: state.users.filter(user => user._id !== id),
          selectedUser: state.selectedUser?._id === id ? null : state.selectedUser,
          deleting: false
        }))

        toast.success('User deleted successfully')
        return { success: true }
      })
    } catch (error) {
      console.error('Error deleting user:', error)
      const message = error.response?.data?.message || 'Failed to delete user'
      toast.dismiss(TOAST_IDS.remove)
      toast.error(message)
      set({ deleting: false })
      return { success: false, message }
    }
    if (outcome.thrown) {
      set({ deleting: false })
      return { success: false, message: outcome.error }
    }
    return outcome
  },

  // Utility functions
  clearSelectedUser: () => set({ selectedUser: null }),

  setLoginEnabled: async (id, enabled) => {
    set({ updating: true })
    try {
      const response = await axios.put(`/auth/users/${id}/login-enabled`, { enabled })
      const updatedUser = response.data.user
      set(state => ({
        users: state.users.map(user => user._id === id ? { ...user, ...updatedUser } : user),
        updating: false,
      }))
      toast.success(enabled ? 'Login enabled' : 'Login disabled')
      return { success: true, user: updatedUser }
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update login status'
      toast.error(message)
      set({ updating: false })
      return { success: false, message }
    }
  },

  resetUserPassword: async (id, newPassword) => {
    set({ updating: true })
    try {
      const response = await axios.put(`/auth/users/${id}/password`, { newPassword })
      toast.success(response.data.message || 'Password reset successfully')
      set({ updating: false })
      return { success: true, message: response.data.message }
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to reset password'
      toast.error(message)
      set({ updating: false })
      return { success: false, message }
    }
  },
  
  getUsersByRole: (role) => {
    const { users } = get()
    return users.filter(user => user.role === role)
  },

  searchUsers: (query) => {
    const { users } = get()
    return users.filter(user =>
      user.username?.toLowerCase().includes(query.toLowerCase()) ||
      user.email?.toLowerCase().includes(query.toLowerCase()) ||
      user.role?.toLowerCase().includes(query.toLowerCase())
    )
  },

  getTotalUsersByRole: () => {
    const { users } = get()
    return {
      admin: users.filter(user => ['admin', 'super_admin', 'school_owner'].includes(user.role)).length,
      teacher: users.filter(user => user.role === 'teacher').length,
      user: users.filter(user => user.role === 'user').length,
      total: users.length
    }
  }
}))

export default useUsersStore