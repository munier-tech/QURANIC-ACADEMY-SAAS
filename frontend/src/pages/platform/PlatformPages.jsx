import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LayoutDashboard, ClipboardList, School, Users, ScrollText, Search, CheckCircle2, XCircle, Ban, Eye } from 'lucide-react'
import DashboardShell from '../../layouts/DashboardShell'
import platformApi from '../../services/platformApi'
import { useT } from '../../store/langStore'
import RecordPagination from '../../components/ui/RecordPagination'
import {
  useApiData,
  usePaginatedApiData,
  LoadingState,
  ErrorState,
  EmptyState,
  StatCard,
  StatusBadge,
  fmtDate,
  Card,
  PrimaryButton,
  GhostButton,
  Field,
  inputCls,
  errMessage,
} from '../../components/dashboard/shared'

const NAV = [
  { to: '/platform/dashboard', key: 'dashboard', icon: LayoutDashboard, end: false },
  { to: '/platform/applications', key: 'applications', icon: ClipboardList },
  { to: '/platform/schools', key: 'schools', icon: School },
  { to: '/platform/users', key: 'platform_users', icon: Users },
  { to: '/platform/audit-logs', key: 'audit_logs', icon: ScrollText },
]

function Layout({ titleKey, children }) {
  return <DashboardShell titleKey={titleKey} subtitle="Quranic Academy — Platform" items={NAV}>{children}</DashboardShell>
}

export function PlatformDashboardPage() {
  const t = useT()
  const navigate = useNavigate()
  const stats = useApiData(() => platformApi.get('/platform/dashboard'))
  const apps = usePaginatedApiData(
    (pg) => platformApi.get('/platform/applications', { params: { ...pg, status: 'pending' } }),
    { initialPageSize: 5 },
  )
  const d = stats.data || {}
  const recentApps = apps.items || []
  return (
    <Layout titleKey="dashboard">
      <div className="space-y-6">
        {stats.loading ? <LoadingState /> : stats.error ? <ErrorState message={stats.error} onRetry={stats.reload} /> : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t('total_schools')} value={d.totalSchools} icon={School} />
            <StatCard label={t('pending_applications')} value={d.pendingApplications} icon={ClipboardList} tone="from-amber-400 to-orange-500 shadow-amber-500/30" />
            <StatCard label={t('active_schools')} value={d.activeSchools} icon={CheckCircle2} tone="from-emerald-400 to-teal-600 shadow-emerald-500/30" />
            <StatCard label={t('total_users')} value={d.totalUsers} icon={Users} tone="from-teal-400 to-cyan-500 shadow-teal-500/30" />
            <StatCard label={t('approved_applications')} value={d.approvedApplications} icon={CheckCircle2} tone="from-emerald-400 to-teal-600 shadow-emerald-500/30" />
            <StatCard label={t('rejected_applications')} value={d.rejectedApplications} icon={XCircle} tone="from-rose-400 to-red-500 shadow-rose-500/30" />
            <StatCard label={t('suspended_schools')} value={d.suspendedSchools} icon={Ban} tone="from-rose-400 to-pink-500 shadow-rose-500/30" />
          </div>
        )}
        <Card title={t('recent_applications')} actions={<GhostButton onClick={() => navigate('/platform/applications')}>{t('view_details')}</GhostButton>}>
          {apps.loading ? <LoadingState /> : apps.error ? <ErrorState message={apps.error} onRetry={apps.reload} /> :
            !recentApps.length ? <EmptyState /> : (
              <ul className="divide-y divide-slate-100">
                {recentApps.slice(0, 5).map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{a.schoolName}</p>
                      <p className="text-xs text-slate-400">{a.city} · {a.country} · {fmtDate(a.createdAt)}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            )}
        </Card>
      </div>
    </Layout>
  )
}

export function PlatformApplicationsPage() {
  const t = useT()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const { items: applications, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get('/platform/applications', {
      params: { ...pg, status: status || undefined, search: search || undefined },
    }),
    { resetKey: `${status}|${search}` },
  )

  const act = async (kind) => {
    if (!selected) return
    setBusy(true); setMsg('')
    try {
      if (kind === 'approve') await platformApi.post(`/platform/applications/${selected.id}/approve`, {})
      else if (kind === 'under-review') await platformApi.post(`/platform/applications/${selected.id}/under-review`, {})
      else await platformApi.post(`/platform/applications/${selected.id}/reject`, { reason })
      setMsg('OK'); setSelected(null); setReason(''); reload()
    } catch (e) { setMsg(errMessage(e)) } finally { setBusy(false) }
  }
  const openDetail = (a) => { setSelected(a); setMsg('') }

  return (
    <Layout titleKey="applications">
      <div className="space-y-6">
        <Card title={t('applications')} actions={
          <div className="flex flex-wrap gap-2">
            <span className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search')} className={`${inputCls()} ps-9`} /></span>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls()}>
              <option value="">{t('all_statuses')}</option>
              {['pending', 'under_review', 'approved', 'rejected'].map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
        }>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !applications.length ? <EmptyState /> : (
            <>
              <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr>
                  <th className="px-5 py-3">{t('f_schoolName')}</th><th className="px-5 py-3">{t('f_city')}</th><th className="px-5 py-3">{t('owner')}</th><th className="px-5 py-3">{t('status')}</th><th className="px-5 py-3">{t('submitted_at')}</th><th className="px-5 py-3">{t('actions')}</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((a) => (
                    <tr key={a.id} className="hover:bg-emerald-50/50">
                      <td className="px-5 py-3 font-medium text-slate-900">{a.schoolName}<span className="block text-xs font-normal text-slate-400" dir="ltr">{a.reference}</span></td>
                      <td className="px-5 py-3 text-slate-600">{a.city} · {a.administrativeArea || a.country}</td>
                      <td className="px-5 py-3 text-slate-600">{a.applicant?.fullName || a.applicant?.username || '—'}</td>
                      <td className="px-5 py-3"><StatusBadge status={a.status} /></td>
                      <td className="px-5 py-3 text-slate-500">{fmtDate(a.createdAt)}</td>
                      <td className="px-5 py-3"><GhostButton onClick={() => openDetail(a)}><Eye className="h-4 w-4" /> {t('view_details')}</GhostButton></td>
                    </tr>
                  ))}
                </tbody></table></div>
              <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
            </>
          )}
        </Card>

        {selected && (
          <Card title={`${t('details')} — ${selected.schoolName}`} actions={<GhostButton onClick={() => setSelected(null)}>{t('close')}</GhostButton>}>
            <div className="grid gap-6 p-5 md:grid-cols-2">
              <div className="space-y-2 text-sm">
                <p><b>{t('reference')}:</b> <span dir="ltr">{selected.reference}</span> <StatusBadge status={selected.status} /></p>
                <p><b>{t('applicant')}:</b> {selected.applicant?.fullName} ({selected.applicant?.email} · {selected.applicant?.phoneNumber})</p>
                <p><b>{t('f_schoolName')}:</b> {selected.schoolName}</p>
                <p><b>{t('f_schoolAddress')}:</b> {selected.schoolAddress}</p>
                <p><b>{t('f_country')}:</b> {selected.country} {selected.administrativeArea ? `· ${selected.administrativeArea}` : ''} · {selected.city}</p>
                {selected.schoolPhoneNumber && <p><b>{t('f_schoolPhone')}:</b> {selected.schoolPhoneNumber}</p>}
                {selected.schoolEmail && <p><b>{t('f_schoolEmail')}:</b> {selected.schoolEmail}</p>}
                <p><b>{t('submitted_at')}:</b> {fmtDate(selected.createdAt)}{selected.reviewedAt ? ` · ${t('reviewed_at')}: ${fmtDate(selected.reviewedAt)}` : ''}</p>
                {selected.rejectionReason && <p className="rounded-xl bg-rose-50 px-3 py-2 text-rose-700"><b>{t('reject_reason')}:</b> {selected.rejectionReason}</p>}
              </div>
              <div className="space-y-3">
                {selected.status === 'pending' && <GhostButton disabled={busy} onClick={() => act('under-review')}>{t('under_review')}</GhostButton>}
                {(selected.status === 'pending' || selected.status === 'under_review') && (
                  <>
                    <PrimaryButton disabled={busy} onClick={() => act('approve')}><CheckCircle2 className="h-4 w-4" /> {t('approve')}</PrimaryButton>
                    <Field label={t('reject_reason')}>
                      <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls()} />
                    </Field>
                    <GhostButton disabled={busy || !reason.trim()} onClick={() => act('reject')}><XCircle className="h-4 w-4" /> {t('reject')}</GhostButton>
                  </>
                )}
                {msg && msg !== 'OK' && <p className="text-sm text-rose-600">{msg}</p>}
                {msg === 'OK' && <p className="text-sm text-emerald-600">✓</p>}
              </div>
            </div>
          </Card>
        )}
      </div>
    </Layout>
  )
}

export function PlatformSchoolsPage() {
  const t = useT()
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const { items: schools, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get('/platform/schools', { params: { ...pg, search: search || undefined } }),
    { resetKey: search },
  )
  const toggle = async (s) => {
    setBusyId(s.id)
    try {
      await platformApi.post(`/platform/schools/${s.id}/${s.status === 'active' ? 'suspend' : 'activate'}`, {})
      reload()
    } finally { setBusyId(null) }
  }
  return (
    <Layout titleKey="schools">
      <Card title={t('schools')} actions={<span className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search')} className={`${inputCls()} ps-9`} /></span>}>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !schools.length ? <EmptyState /> : (
          <>
            <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('f_schoolName')}</th><th className="px-5 py-3">{t('f_city')}</th><th className="px-5 py-3">{t('status')}</th><th className="px-5 py-3">{t('actions')}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{schools.map((s) => (
                <tr key={s.id} className="hover:bg-emerald-50/50">
                  <td className="px-5 py-3 font-medium text-slate-900">{s.schoolName}<span className="block text-xs font-normal text-slate-400" dir="ltr">{s.schoolSlug}</span></td>
                  <td className="px-5 py-3 text-slate-600">{s.city} · {s.country}</td>
                  <td className="px-5 py-3"><StatusBadge status={s.status} /></td>
                  <td className="px-5 py-3">{s.status === 'active'
                    ? <GhostButton disabled={busyId === s.id} onClick={() => toggle(s)}><Ban className="h-4 w-4" /> {t('suspend')}</GhostButton>
                    : <PrimaryButton disabled={busyId === s.id} onClick={() => toggle(s)}><CheckCircle2 className="h-4 w-4" /> {t('activate')}</PrimaryButton>}</td>
                </tr>))}</tbody></table></div>
            <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
          </>
        )}
      </Card>
    </Layout>
  )
}

export function PlatformUsersPage() {
  const t = useT()
  const [search, setSearch] = useState('')
  const { items: users, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get('/platform/users', { params: { ...pg, search: search || undefined } }),
    { resetKey: search },
  )
  return (
    <Layout titleKey="platform_users">
      <Card title={t('platform_users')} actions={<span className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search')} className={`${inputCls()} ps-9`} /></span>}>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !users.length ? <EmptyState /> : (
          <>
            <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('name')}</th><th className="px-5 py-3">{t('email')}</th><th className="px-5 py-3">{t('role')}</th><th className="px-5 py-3">{t('f_schoolName')}</th><th className="px-5 py-3">{t('status')}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{users.map((u) => (
                <tr key={u.id}><td className="px-5 py-3 font-medium text-slate-900">{u.fullName}<span className="block text-xs font-normal text-slate-400" dir="ltr">@{u.username}</span></td>
                  <td className="px-5 py-3 text-slate-600">{u.email}</td><td className="px-5 py-3 text-slate-600">{({ super_admin: 'Admin', school_owner: 'Admin', admin: 'Admin', teacher: 'Teacher', platform_super_admin: 'Platform Super Admin' }[u.role] || String(u.role || '').replace(/_/g, ' '))}</td>
                  <td className="px-5 py-3 text-slate-600">{u.school?.schoolName || '—'}</td><td className="px-5 py-3"><StatusBadge status={u.accountStatus} /></td></tr>))}</tbody></table></div>
            <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
          </>
        )}
      </Card>
    </Layout>
  )
}

export function PlatformAuditPage() {
  const t = useT()
  const { items: logs, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get('/platform/audit-logs', { params: pg }),
  )
  return (
    <Layout titleKey="audit_logs">
      <Card title={t('audit_logs')}>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !logs.length ? <EmptyState /> : (
          <>
            <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('date')}</th><th className="px-5 py-3">{t('actions')}</th><th className="px-5 py-3">{t('details')}</th><th className="px-5 py-3">IP</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{logs.map((l) => (
                <tr key={l.id}><td className="px-5 py-3 text-slate-500">{fmtDate(l.createdAt)}</td>
                  <td className="px-5 py-3 font-medium text-slate-800" dir="ltr">{l.action}</td>
                  <td className="px-5 py-3 text-slate-600">{l.entityType}#{l.entityId} {l.details || ''}</td>
                  <td className="px-5 py-3 text-slate-400" dir="ltr">{l.ip || ''}</td></tr>))}</tbody></table></div>
            <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
          </>
        )}
      </Card>
    </Layout>
  )
}
