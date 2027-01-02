import { create } from 'zustand'
import platformApi, { apiErrorMessage, setAccessToken, getAccessToken } from '../services/platformApi'
import useAuthStore from './authStore'

export const legacyRoleFor = (goRole) => {
  switch (goRole) {
    case 'school_owner': return 'school_owner'
    case 'school_admin': return 'admin'
    case 'school_administrator': return 'admin'
    default: return goRole
  }
}

export const toLegacyUser = (user) => (user ? {
  _id: String(user.id),
  id: user.id,
  username: user.username,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone ?? user.phoneNumber ?? '',
  phoneNumber: user.phoneNumber ?? user.phone ?? '',
  role: legacyRoleFor(user.role),
  profilePicture: user.profilePicture || '',
  schoolId: user.schoolId ?? null,
  accountStatus: user.accountStatus,
} : null)

export function syncLegacyFromPlatform(user) {
  useAuthStore.setState({
    user: toLegacyUser(user),
    isAuthenticated: !!user,
    isAuthChecked: true,
    isLoading: false,
  })
}

// Auth state is memory-only. The access token is held by platformApi (never
// localStorage); the refresh token is an HttpOnly cookie rotated by the
// server. On load, checkAuth silently refreshes via that cookie.
function clearLegacyKeys() {
  try {
    localStorage.removeItem('qa-token')
    localStorage.removeItem('qa-user')
    localStorage.removeItem('qa-application')
    sessionStorage.removeItem('qa-token')
    sessionStorage.removeItem('qa-user')
    sessionStorage.removeItem('qa-application')
  } catch { /* ignore */ }
}

let checkAuthPromise = null

const usePlatformAuthStore = create((set) => ({
  user: null,
  application: null,
  isAuthChecked: false,

  checkAuth: () => {
    if (checkAuthPromise) return checkAuthPromise
    checkAuthPromise = (async () => {
      // Primary: legacy auth via /api (served by Go Legacy handlers).
      try {
        const legacyOk = await useAuthStore.getState().checkAuth()
        if (legacyOk) {
          const u = useAuthStore.getState().user
          // Exchange the legacy session for a platform access token so /api/v1 calls are authenticated.
          try {
            const refreshRes = await platformApi.post('/auth/refresh', {}, { _skipAuthRetry: true })
            const token = refreshRes.data?.data?.token || refreshRes.data?.token
            if (token) setAccessToken(token)
          } catch { /* ignore; token may already be absent */ }
          set({ user: u, application: null, isAuthChecked: true })
          return true
        }
      } catch { /* ignore */ }

      // Fallback: platform (Go) auth via refresh cookie.
      try {
        const refreshRes = await platformApi.post('/auth/refresh', {}, { _skipAuthRetry: true })
        const token = refreshRes.data?.data?.token || refreshRes.data?.token
        if (!token) throw new Error('no session')
        setAccessToken(token)
        const res = await platformApi.get('/auth/me')
        const user = res.data?.data?.user || res.data?.user || null
        const application = res.data?.data?.application || res.data?.application || null
        set({ user, application, isAuthChecked: true })
        syncLegacyFromPlatform(user)
        return true
      } catch {
        setAccessToken(null)
        clearLegacyKeys()
        set({ user: null, application: null, isAuthChecked: true })
        return false
      }
    })().finally(() => { checkAuthPromise = null })
    return checkAuthPromise
  },

  login: async (login, password) => {
    // Primary: legacy auth via /api (served by Go Legacy handlers).
    try {
      const legacyRes = await useAuthStore.getState().login({ email: login, password })
      if (legacyRes.success) {
        const u = useAuthStore.getState().user
        useAuthStore.setState({ isAuthChecked: true })
        set({ user: u, application: null, isAuthChecked: true })
        // Ensure platformApi has a Bearer token for /api/v1 calls (refresh cookie
        // was set by the legacy login; exchange it for an access token).
        try {
          const refreshRes = await platformApi.post('/auth/refresh', {}, { _skipAuthRetry: true })
          const token = refreshRes.data?.data?.token || refreshRes.data?.token
          if (token) setAccessToken(token)
        } catch { /* ignore */ }
        return { success: true, user: u, application: null, token: null }
      }
    } catch { /* ignore, fall through to platform */ }

    // Fallback: platform (Go) auth via /api/v1/auth/login.
    try {
      const goRes = await platformApi.post('/auth/login', { login, password }, { _skipAuthRetry: true })
      const data = goRes.data?.data ?? goRes.data ?? goRes ?? {}
      const token = data.token
      const user = data.user || null
      if (!token || !user) throw new Error('invalid platform response')
      setAccessToken(token)

      const legacyUser = {
        _id: String(user.id),
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        role: legacyRoleFor(user.role),
        profilePicture: user.profilePicture || '',
        schoolId: user.schoolId ?? null,
        accountStatus: user.accountStatus,
      }
      // Sync to legacy store so ProtectedRoute and homePathFor work
      useAuthStore.setState({
        user: legacyUser,
        isAuthenticated: true,
        isLoading: false,
        isAuthChecked: true,
      })
      set({ application: null, isAuthChecked: true })
      return { success: true, user: legacyUser, application: null, token }
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Login failed. Please check your credentials.' }
    }
  },

  restore: () => !!getAccessToken(),

  logout: async () => {
    // Clear local state synchronously so guards navigate immediately;
    // the server-side session revocation follows via the cookie.
    setAccessToken(null)
    clearLegacyKeys()
    set({ user: null, application: null, isAuthChecked: true })
    // Clear legacy store state directly (avoid circular call through
    // authStore.logout() which dynamically imports this store).
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isLoggingOut: false,
    })
    syncLegacyFromPlatform(null)
    // Clear cached student/class data so stale protected content cannot
    // be served via Back/Forward navigation after logout.
    try {
      const { default: useStudentsStore } = await import('./studentsStore')
      useStudentsStore.getState().resetStudents()
    } catch { /* ignore */ }
    try {
      const { default: useClassesStore } = await import('./classesStore')
      useClassesStore.getState().clearSelectedClass()
      useClassesStore.setState({ classes: [] })
    } catch { /* ignore */ }
    try { await platformApi.post('/auth/logout', {}, { _skipAuthRetry: true }) } catch { /* ignore */ }
  },
}))

export const isPlatformAdmin = (user) => user?.role === 'platform_super_admin'
export const isSchoolAdmin = (user) => user?.role === 'super_admin' || user?.role === 'admin' || user?.role === 'school_owner' || user?.role === 'school_administrator'
export const isTeacher = (user) => user?.role === 'teacher'
export const isPendingOwner = (user) =>
  user && !isPlatformAdmin(user) && (user.accountStatus === 'pending' || user.accountStatus === 'rejected' || user.accountStatus === 'suspended')

export function homePathFor(user) {
  if (!user) return '/login'
  if (isPlatformAdmin(user)) return '/platform/dashboard'
  if (isPendingOwner(user) || (!user.schoolId && user.role !== 'teacher')) return '/application-status'
  if (isTeacher(user)) return '/teacher/dashboard'
  if (isSchoolAdmin(user)) return '/dashboard'
  return '/dashboard'
}

export default usePlatformAuthStore
