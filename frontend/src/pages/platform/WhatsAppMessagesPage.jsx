import { useState } from 'react'
import { useT } from '../../store/langStore'
import { platformApi } from '../../services/platformApi'
import { usePaginatedApiData } from '../../components/dashboard/shared'
import { LoadingState, ErrorState, EmptyState, PrimaryButton } from '../../components/dashboard/shared'

export function WhatsAppMessagesPage() {
  const t = useT()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const { items, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get('/platform/whatsapp/messages', { params: { ...pg, status: status || undefined, search: search || undefined } }),
    { resetKey: `${status}|${search}` },
  )
  if (loading) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!items.length) return <EmptyState />
  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="border rounded p-2">
          <option value="">All</option>
          {['pending','sending','sent','delivered','read','failed'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" className="border rounded p-2" />
        <PrimaryButton onClick={reload}>Refresh</PrimaryButton>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead><tr className="text-left text-xs uppercase text-slate-400"><th className="px-3 py-2">Phone</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">School</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Message ID</th><th className="px-3 py-2">Created</th><th className="px-3 py-2">Error</th></tr></thead>
          <tbody>{items.map((m) => (
            <tr key={m.id} className="border-t">
              <td className="px-3 py-2">{m.recipient_phone}</td>
              <td className="px-3 py-2">{m.notification_type}</td>
              <td className="px-3 py-2">{m.school_id || '—'}</td>
              <td className="px-3 py-2">{m.status}</td>
              <td className="px-3 py-2">{m.message_id || '—'}</td>
              <td className="px-3 py-2">{new Date(m.created_at).toLocaleString()}</td>
              <td className="px-3 py-2 text-rose-600">{m.error || '—'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div>Total: {pagination?.total ?? '—'}</div>
    </div>
  )
}
