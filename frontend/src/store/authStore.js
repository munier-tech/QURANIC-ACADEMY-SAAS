import { create } from 'zustand'
import axios from '../config/axios' // Make sure this has withCredentials: true
import toast from 'react-hot-toast'
import { extractApiError, translateError } from '../utils/saveToast'

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const useAuthStore = create((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isLoggingOut: false,
  isRequestingReset: false,

  // Check auth by verifying with the backend
 checkAuth: async () => {
    try {
      set({ isLoading: true })
      const response = await axios.get('/auth/WhoAmI')
      const { user } = response.data
      console.log('checkAuth user:', user)

      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        isAuthChecked: true // Mark auth as checked
      })

      return true
    } catch (error) {
      console.error('Auth check error:', error)
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        isAuthChecked: true // Mark auth as checked even if failed
      })
      return false
    }
  },
  login: async (credentials) => {
    if (get().isLoading) return { success: false, message: 'Login is already in progress' }
    set({ isLoading: true })
    try {
      const response = await axios.post('/auth/login', credentials)
      const { user } = response.data
      console.log('login user:', user)

      if (!user?.role) {
        throw new Error('User role missing in response')
      }

      set({
        user,
        isAuthenticated: true,
        isLoading: false
      })

      toast.success('Login successful!')
      return { success: true, user }
    } catch (error) {
      console.error('Login error:', error)
      set({ isLoading: false })
      const message = error.response?.data?.message || 'Login failed. Please check your credentials.'
      toast.error(message)
      return { success: false, message }
    }
  },

  // Uses its own flag: keeping the login button spinning while a reset
  // request runs made the form look like it was signing in.
  forgotPassword: async (emailData) => {
    set({ isRequestingReset: true })
    try {
      const response = await axios.post('/auth/forgot-password', emailData)
      const message = response.data?.message || 'Password reset instructions sent.'
      const resetLink = response.data?.resetLink
      set({ isRequestingReset: false })
      toast.success(message)
      return { success: true, message, resetLink, emailDelivery: response.data?.emailDelivery }
    } catch (error) {
      console.error('Forgot password error:', error)
      set({ isRequestingReset: false })
      const message = error.response?.data?.message || 'Failed to request reset. Please try again.'
      toast.error(message)
      return { success: false, message }
    }
  },

  resetPassword: async (payload) => {
    set({ isLoading: true })
    try {
      const response = await axios.post('/auth/reset-password', payload)
      const message = response.data?.message || 'Password reset successful.'
      set({ isLoading: false })
      toast.success(message)
      return { success: true, message }
    } catch (error) {
      console.error('Reset password error:', error)
      set({ isLoading: false })
      const message = error.response?.data?.message || 'Reset failed. Please try again.'
      toast.error(message)
      return { success: false, message }
    }
  },

  signup: async (userData) => {
  set({ isLoading: true })

  try {
    const response = await axios.post('/auth/signUp', userData)
    console.log('Signup response:', response) // Debugging
    
    // Handle different possible response structures
    const user = response.data.user || response.data
    
    if (!user) {
      console.error('User data missing in response:', response.data)
      throw new Error('User data missing in response')
    }

    // Do NOT override the currently logged-in user: creating a teacher
    // account while signed in must keep the owner's session intact.
    const currentUser = get().user

    if (currentUser) {
      set({
        createdUser: user,
        isLoading: false
      })
    } else {
      set({
        user,
        isAuthenticated: true,
        isLoading: false
      })
    }

    toast.success('Account created successfully!')
    return { success: true, user }
  } catch (error) {
    console.error('Signup error:', error)
    if (error.response) {
      console.error('Error response data:', error.response.data)
    }
    set({ isLoading: false })
    toast.error(apiErr(error, 'Signup failed. Please try again.'))
    return { success: false }
  }
},

   fetchAllUsers: async () => {
    set({ userLoading: true });
    try {
      const response = await axios.get('/auth/');
      set({ users: response.data.users, userLoading: false });
      return { success: true, users: response.data.users };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to fetch users'));
      set({ userLoading: false });
      return { success: false, message: error.response?.data?.message };
    }
  },

  updateUser: async (userId, userData) => {
    set({ userLoading: true });
    try {
      const response = await axios.put(`/auth/update/${userId}`, userData);
      const updatedUser = response.data.user;
      
      // Update in users list
      set(state => ({
        users: state.users.map(user => 
          user._id === userId ? updatedUser : user
        ),
        userLoading: false
      }));

      // Update current user if editing self
      if (get().user?._id === userId) {
        set({ user: updatedUser });
      }

      toast.success('User updated successfully');
      return { success: true, user: updatedUser };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to update user'));
      set({ userLoading: false });
      return { success: false, message: error.response?.data?.message };
    }
  },

  updateOwnProfile: async (profileData) => {
    try {
      const response = await axios.put('/auth/profile', profileData)
      const updatedUser = response.data.user
      set((state) => ({
        user: state.user?._id === updatedUser._id ? { ...state.user, ...updatedUser } : state.user,
      }))
      toast.success(response.data.message || 'Profile updated successfully')
      return { success: true, user: updatedUser }
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update profile'
      toast.error(message)
      return { success: false, message }
    }
  },

  changePassword: async (passwords) => {
    try {
      const response = await axios.put('/auth/change-password', passwords)
      return { success: true, message: response.data.message }
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update password'
      return { success: false, message }
    }
  },

  deleteUser: async (userId) => {
    set({ userLoading: true });
    try {
      await axios.delete(`/auth/delete/${userId}`);
      
      // Remove from users list
      set(state => ({
        users: state.users.filter(user => user._id !== userId),
        userLoading: false
      }));

      // Logout if deleting self
      if (get().user?._id === userId) {
        get().logout();
      }

      toast.success('User deleted successfully');
      return { success: true };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to delete user'));
      set({ userLoading: false });
      return { success: false, message: error.response?.data?.message };
    }
  },

  logout: async () => {
    if (get().isLoggingOut) return
    set({ isLoggingOut: true })
    try {
      await axios.post('/auth/logout') // Cookie is cleared on backend
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      // Clear all auth-related storage (localStorage + sessionStorage)
      try {
        localStorage.removeItem('qa-token')
        localStorage.removeItem('qa-user')
        localStorage.removeItem('qa-application')
        sessionStorage.removeItem('qa-token')
        sessionStorage.removeItem('qa-user')
        sessionStorage.removeItem('qa-application')
      } catch { /* ignore */ }

      // Also end the unified platform session. Clearing only this legacy
      // store leaves the platform user alive, and the /login guard
      // bounces the browser back to the role home (teacher dashboard
      // for teachers) where the cleared layout renders a blank page.
      // Dynamic import avoids a static cycle with platformAuthStore,
      // which imports this store.
      try {
        const { default: usePlatformAuthStore } = await import('./platformAuthStore')
        await usePlatformAuthStore.getState().logout()
      } catch { /* ignore */ }
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        isLoggingOut: false
      })
      toast.success('Logged out successfully!')
    }
  }
}))

export default useAuthStore
