/* eslint-disable react-refresh/only-export-components -- shared hooks/helpers intentionally co-located with small components */
import { useCallback, useEffect, useState } from 'react'
import { Loader2, AlertCircle } from 'lucide-react'
import platformApi, { apiErrorMessage } from '../../services/platformApi'
import { useT } from '../../store/langStore'
import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  EMPTY_PAGINATION,
  buildPaginationParams,
  extractPaginatedResponse,
} from '../../utils/pagination'

export const inputCls = (err) =>
  `w-full rounded-xl border ${err ? 'border-rose-400 bg-rose-50/50' : 'border-slate-200 bg-slate-50'} px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900`

export function Field({ label, error, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {error && <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600"><AlertCircle className="h-3.5 w-3.5" /> {error}</p>}
    </div>
  )
}

export function useApiData(loader, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await loader()
      setData(res?.data?.data ?? res?.data ?? null)
    } catch (e) {
      setError(apiErrorMessage(e, 'Request failed'))
    } finally { setLoading(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { load() }, [load])
  return { data, loading, error, reload: load, setData }
}

/**
 * Fetches a paginated list endpoint returning `{ data: [...], pagination: {...} }`.
 * Resets back to page 1 whenever `resetKey` (e.g. serialized filters/search) changes.
 */
export function usePaginatedApiData(loader, { initialPage = DEFAULT_PAGE, initialPageSize = DEFAULT_PAGE_SIZE, resetKey = '', deps = [] } = {}) {
  const [page, setPageState] = useState(initialPage)
  const [pageSize, setPageSizeState] = useState(initialPageSize)
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ ...EMPTY_PAGINATION, page: initialPage, page_size: initialPageSize })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setPageState(1)
  }, [resetKey])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = buildPaginationParams({ page, pageSize })
      const res = await loader(params)
      const parsed = extractPaginatedResponse(res)
      setItems(parsed.items)
      setPagination(parsed.pagination)
    } catch (e) {
      setError(apiErrorMessage(e, 'Request failed'))
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, resetKey, ...deps])

  useEffect(() => { load() }, [load])

  const setPage = useCallback((nextPage) => {
    setPageState(Math.max(1, Number(nextPage) || 1))
  }, [])

  const setPageSize = useCallback((nextSize) => {
    setPageSizeState(Math.max(1, Math.min(100, Number(nextSize) || DEFAULT_PAGE_SIZE)))
    setPageState(1)
  }, [])

  return {
    items,
    data: items,
    pagination,
    page,
    pageSize,
    setPage,
    setPageSize,
    loading,
    error,
    reload: load,
  }
}

export function LoadingState() {
  const t = useT()
  return <div className="flex items-center justify-center gap-2 py-16 text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> {t('loading')}</div>
}

export function ErrorState({ message, onRetry }) {
  const t = useT()
  return (
    <div className="rounded-2xl bg-rose-50 px-5 py-4 text-sm text-rose-700 ring-1 ring-rose-100">
      <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" /> {message || t('loading')}</span>
      {onRetry && <button type="button" onClick={onRetry} className="mt-2 font-semibold underline">{t('check_again')}</button>}
    </div>
  )
}

export function EmptyState() {
  const t = useT()
  return <p className="px-5 py-10 text-center text-sm text-slate-400">{t('no_data')}</p>
}

export function StatCard({ label, value, icon: Icon, tone = 'from-emerald-500 to-teal-600 shadow-emerald-500/30' }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 transition hover:shadow-md dark:bg-slate-900 dark:ring-slate-700/60">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {Icon && <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg ${tone}`}><Icon className="h-5 w-5" /></span>}
      </div>
      <p className="mt-3 text-3xl font-bold text-slate-900">{value ?? 0}</p>
    </div>
  )
}

export function StatusBadge({ status }) {
  const tones = {
    pending: 'bg-amber-50 text-amber-700 ring-amber-200',
    under_review: 'bg-teal-50 text-teal-700 ring-teal-200',
    approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
    suspended: 'bg-rose-50 text-rose-700 ring-rose-200',
  }
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${tones[status] || 'bg-slate-50 text-slate-600 ring-slate-200'}`}>{String(status || '').replace(/_/g, ' ')}</span>
}

export function fmtDate(v) {
  if (!v) return ''
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function Card({ title, children, actions }) {
  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-700/60">
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          {title && <h2 className="font-semibold text-slate-900">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export function PrimaryButton({ children, ...props }) {
  return <button {...props} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-700/25 transition hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 disabled:cursor-not-allowed disabled:opacity-60">{children}</button>
}

export function GhostButton({ children, ...props }) {
  return <button {...props} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60">{children}</button>
}

export async function apiPost(path, body) { return platformApi.post(path, body || {}) }
export async function apiPut(path, body) { return platformApi.put(path, body || {}) }
export async function apiDelete(path) { return platformApi.delete(path) }
export function errMessage(e, fallback = 'Request failed') { return apiErrorMessage(e, fallback) }
export function errFields(e) { return e?.response?.data?.error?.fields || {} }
