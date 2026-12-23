import axios from 'axios'

const baseURL = import.meta.env.VITE_API_V1_URL || '/api/v1'

// Access token lives ONLY in memory (never localStorage/sessionStorage).
// The refresh token is an HttpOnly cookie managed by the server; this module
// transparently rotates it via POST /auth/refresh on a 401.
let accessToken = null
export function setAccessToken(token) { accessToken = token || null }
export function getAccessToken() { return accessToken }

const platformApi = axios.create({ baseURL, withCredentials: true })

platformApi.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshPromise = null
function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = platformApi.post('/auth/refresh', {}, { _skipAuthRetry: true })
      .then((res) => {
        const token = res.data?.data?.token || res.data?.token
        setAccessToken(token || null)
        return token
      })
      .finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

platformApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {}
    const url = config.url || ''
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh')
    if (error.response?.status === 401 && !config._retry && !config._skipAuthRetry && !isAuthEndpoint) {
      config._retry = true
      try {
        const token = await refreshAccessToken()
        if (token) {
          config.headers = config.headers || {}
          config.headers.Authorization = `Bearer ${token}`
          return platformApi(config)
        }
      } catch { /* refresh failed: session is over */ }
      window.dispatchEvent(new CustomEvent('qa-session-expired'))
    }
    if (error.response?.status === 401) {
      setAccessToken(null)
      // Hygiene: drop any stale pre-hardening keys from earlier builds.
      try {
        localStorage.removeItem('qa-token')
        localStorage.removeItem('qa-user')
        localStorage.removeItem('qa-application')
      } catch { /* ignore */ }
    }
    return Promise.reject(error)
  },
)

export function apiErrorFields(error) {
  return error?.response?.data?.error?.fields || {}
}

/**
 * Extract a stable error code + human message from an Axios error, handling
 * BOTH API response shapes:
 *   v1 platform:  { error: { code, message } }
 *   legacy Node:  { code, message }            (code at top level)
 * Returns { code, message } with code possibly null and message possibly null.
 * Never returns Axios' default "Request failed with status code NNN" text.
 */
export function extractApiError(error) {
  const data = error?.response?.data
  if (!data || typeof data !== 'object') {
    return { code: null, message: null }
  }
  if (data.error && typeof data.error === 'object') {
    return { code: data.error.code ?? null, message: data.error.message ?? null }
  }
  if (data.code || data.message) {
    return { code: data.code ?? null, message: data.message ?? null }
  }
  return { code: null, message: null }
}

/**
 * User-facing error message. Prefers the backend message; otherwise a clean
 * generic per status. NEVER leaks Axios' "Request failed with status code NNN".
 */
export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const { code, message } = extractApiError(error)
  if (message) return message
  const status = error?.response?.status
  if (!error?.response) return 'Network error. Please check your connection and try again.'
  if (status === 401) return 'Session expired. Please log in again.'
  if (status === 403) return 'You are not authorized to perform this action.'
  if (status === 409) return 'This record conflicts with existing data.'
  if (status >= 500) return 'Server error. Please try again later.'
  return fallback
}

export default platformApi
