import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LayoutDashboard, ClipboardList, School, Users, ScrollText, Search, CheckCircle2, XCircle, Ban, Eye, CreditCard, BadgePercent, Edit3, Loader2, Plus } from 'lucide-react'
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
  errFields,
} from '../../components/dashboard/shared'

const NAV = [
  { to: '/platform/dashboard', key: 'dashboard', icon: LayoutDashboard, end: false },
  { to: '/platform/applications', key: 'applications', icon: ClipboardList },
  { to: '/platform/schools', key: 'schools', icon: School },
  { to: '/platform/users', key: 'platform_users', icon: Users },
  { to: '/platform/subscriptions', key: 'subscription', icon: CreditCard },
  { to: '/platform/plans', key: 'plans', icon: BadgePercent },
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

export function PlatformSubscriptionsPage() {
  const t = useT()
  const subs = useApiData(() => platformApi.get('/platform/subscriptions'))
  const plans = useApiData(() => platformApi.get('/platform/plans'))
  const [selections, setSelections] = useState({})
  const [msg, setMsg] = useState('')
  const items = subs.data?.subscriptions || []
  const planList = plans.data?.plans || []
  const active = items.filter((s) => s.status === 'active').length

  const changePlan = async (s) => {
    const planId = Number(selections[s.schoolId] ?? s.planId)
    if (!planId || planId === s.planId) return
    setMsg('')
    try {
      await platformApi.put(`/platform/schools/${s.schoolId}/subscription`, { planId })
      setSelections((prev) => ({ ...prev, [s.schoolId]: planId }))
      setMsg('✓')
      subs.reload(); plans.reload()
    } catch (e) { setMsg(errMessage(e)) }
  }

  return (
    <Layout titleKey="subscription">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t('total_schools')} value={items.length} icon={School} />
          <StatCard label={t('active_schools')} value={active} icon={CheckCircle2} tone="from-emerald-400 to-teal-600 shadow-emerald-500/30" />
          <StatCard label={t('suspended_schools')} value={items.filter((s) => s.status !== 'active').length} icon={Ban} tone="from-rose-400 to-pink-500 shadow-rose-500/30" />
          <StatCard label={t('plans')} value={planList.length} icon={BadgePercent} tone="from-amber-400 to-orange-500 shadow-amber-500/30" />
        </div>
        <Card title={t('subscriptions')} actions={msg && <span className={`text-sm ${msg === '✓' ? 'text-emerald-600' : 'text-rose-600'}`}>{msg}</span>}>
          {subs.loading ? <LoadingState /> : subs.error ? <ErrorState message={subs.error} onRetry={subs.reload} /> : !items.length ? <EmptyState /> : (
            <>
              <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('f_schoolName')}</th><th className="px-5 py-3">{t('owner')}</th><th className="px-5 py-3">{t('current_plan')}</th><th className="px-5 py-3">{t('status')}</th><th className="px-5 py-3">{t('usage')}</th><th className="px-5 py-3">{t('dates') || t('start_date')}</th><th className="px-5 py-3">{t('actions')}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{items.map((s) => {
                  const plan = planList.find((p) => p.id === s.planId)
                  return (
                    <tr key={s.schoolId} className="hover:bg-emerald-50/50 align-top">
                      <td className="px-5 py-3 font-medium text-slate-900">{s.schoolName}<span className="block text-xs font-normal text-slate-400" dir="ltr">{s.schoolSlug}</span></td>
                      <td className="px-5 py-3 text-slate-600">{s.owner || '—'}</td>
                      <td className="px-5 py-3 text-slate-700">{plan?.name || s.planName || '—'}<span className="block text-xs text-slate-400" dir="ltr">{s.planCode || '—'}</span></td>
                      <td className="px-5 py-3"><StatusBadge status={s.status} /></td>
                      <td className="px-5 py-3 text-slate-600">
                        <div>{t('total_students')}: {s.students}/{s.maxStudents}</div>
                        <div>{t('total_teachers')}: {s.teachers}/{s.maxTeachers}</div>
                        <div>{t('additional_admin')}: {s.additionalAdmins}/{s.maxAdmins}</div>
                      </td>
                      <td className="px-5 py-3 text-slate-500">{fmtDate(s.startDate)}<br />{s.endDate ? `${t('to_date')}: ${fmtDate(s.endDate)}` : '—'}</td>
                      <td className="px-5 py-3">
                        <div className="flex flex-col gap-2">
                          <select value={selections[s.schoolId] ?? s.planId} onChange={(e) => setSelections((prev) => ({ ...prev, [s.schoolId]: e.target.value }))} className={`${inputCls()} h-9 text-xs`}>
                            {planList.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                          </select>
                          <GhostButton disabled={Number(selections[s.schoolId] ?? s.planId) === s.planId} onClick={() => changePlan(s)}>{t('change_plan')}</GhostButton>
                        </div>
                      </td>
                    </tr>
                  )
                })}</tbody></table></div>
            </>
          )}
        </Card>
      </div>
    </Layout>
  )
}

export function PlatformPlansPage() {
  const t = useT()
  const { data, loading, error, reload } = useApiData(() => platformApi.get('/platform/plans'))
  const [form, setForm] = useState({ code: '', name: '', description: '', priceMinor: '0', currency: 'USD', maxStudents: '0', maxTeachers: '0', maxAdmins: '0', features: '', isActive: true })
  const [editing, setEditing] = useState(null)
  const [fe, setFe] = useState({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const plans = data?.plans || []

  const resetForm = () => setForm({ code: '', name: '', description: '', priceMinor: '0', currency: 'USD', maxStudents: '0', maxTeachers: '0', maxAdmins: '0', features: '', isActive: true })
  const cancelEdit = () => { setEditing(null); resetForm(); setFe({}); setMsg('') }
  const startEdit = (p) => {
    setEditing(p)
    setForm({ code: p.code || '', name: p.name || '', description: p.description || '', priceMinor: String(p.priceMinor ?? 0), currency: p.currency || 'USD', maxStudents: String(p.maxStudents ?? 0), maxTeachers: String(p.maxTeachers ?? 0), maxAdmins: String(p.maxAdmins ?? 0), features: Array.isArray(p.features) ? p.features.join(', ') : (p.features || ''), isActive: !!p.isActive })
    setFe({}); setMsg('')
  }

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setFe({}); setMsg('')
    try {
      const payload = {
        name: form.name, description: form.description, priceMinor: Number(form.priceMinor), currency: form.currency,
        maxStudents: Number(form.maxStudents), maxTeachers: Number(form.maxTeachers), maxAdmins: Number(form.maxAdmins),
        features: form.features.split(',').map((f) => f.trim()).filter(Boolean), isActive: form.isActive,
      }
      if (editing) await platformApi.put(`/platform/plans/${editing.id}`, payload)
      else await platformApi.post('/platform/plans', { ...payload, code: form.code })
      cancelEdit(); reload()
    } catch (err) { setFe(errFields(err)); setMsg(errMessage(err)) } finally { setBusy(false) }
  }

  const deactivate = async (p) => {
    if (!window.confirm(t('deactivate_plan_confirm'))) return
    try { await platformApi.post(`/platform/plans/${p.id}/deactivate`, {}); reload() }
    catch (e) { setMsg(errMessage(e)) }
  }

  return (
    <Layout titleKey="plans">
      <div className="space-y-6">
        <Card title={editing ? t('edit_plan') : t('create_plan')}>
          <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-3">
            {!editing && <Field label={t('plan_code')} error={fe.code}><input required className={inputCls(fe.code)} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>}
            <Field label={t('plan_name')} error={fe.name}><input required className={inputCls(fe.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label={t('plan_price')} error={fe.priceMinor}><input type="number" min="0" className={inputCls(fe.priceMinor)} value={form.priceMinor} onChange={(e) => setForm({ ...form, priceMinor: e.target.value })} /></Field>
            <Field label={t('plan_currency')} error={fe.currency}><input className={inputCls(fe.currency)} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} /></Field>
            <Field label={t('max_students')} error={fe.maxStudents}><input type="number" min="0" className={inputCls(fe.maxStudents)} value={form.maxStudents} onChange={(e) => setForm({ ...form, maxStudents: e.target.value })} /></Field>
            <Field label={t('max_teachers')} error={fe.maxTeachers}><input type="number" min="0" className={inputCls(fe.maxTeachers)} value={form.maxTeachers} onChange={(e) => setForm({ ...form, maxTeachers: e.target.value })} /></Field>
            <Field label={t('max_admins')} error={fe.maxAdmins}><input type="number" min="0" className={inputCls(fe.maxAdmins)} value={form.maxAdmins} onChange={(e) => setForm({ ...form, maxAdmins: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label={t('plan_description')} error={fe.description}><textarea rows={2} className={inputCls(fe.description)} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field></div>
            <Field label={t('plan_features')} error={fe.features}><input className={inputCls(fe.features)} value={form.features} placeholder="quran_subcis,reports.view" onChange={(e) => setForm({ ...form, features: e.target.value })} /></Field>
            <Field label={t('status')}>
              <select className={inputCls()} value={form.isActive ? 'true' : 'false'} onChange={(e) => setForm({ ...form, isActive: e.target.value === 'true' })}>
                <option value="true">{t('active')}</option><option value="false">{t('inactive')}</option>
              </select>
            </Field>
            <div className="flex items-end gap-3 sm:col-span-3">
              <PrimaryButton type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {editing ? t('save') : t('create_plan')}</PrimaryButton>
              {editing && <GhostButton type="button" onClick={cancelEdit}>{t('cancel')}</GhostButton>}
              {msg && <span className={`text-sm ${msg.startsWith('✓') ? 'text-emerald-600' : 'text-rose-600'}`}>{msg}</span>}
            </div>
          </form>
        </Card>

        <Card title={t('plans')}>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !plans.length ? <EmptyState /> : (
            <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('plan_code')}</th><th className="px-5 py-3">{t('plan_name')}</th><th className="px-5 py-3">{t('plan_price')}</th><th className="px-5 py-3">{t('limits')}</th><th className="px-5 py-3">{t('plan_features')}</th><th className="px-5 py-3">{t('status')}</th><th className="px-5 py-3">{t('actions')}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{plans.map((p) => (
                <tr key={p.id} className={p.isActive ? '' : 'opacity-60'}>
                  <td className="px-5 py-3 font-medium text-slate-900" dir="ltr">{p.code}</td>
                  <td className="px-5 py-3 text-slate-700">{p.name}<span className="block text-xs text-slate-400">{p.description || '—'}</span></td>
                  <td className="px-5 py-3 text-slate-600">{((p.priceMinor || 0) / 100).toFixed(2)} {p.currency || 'USD'}</td>
                  <td className="px-5 py-3 text-slate-600">{t('total_students')}: {p.maxStudents}<br />{t('total_teachers')}: {p.maxTeachers}<br />{t('additional_admin')}: {p.maxAdmins}</td>
                  <td className="px-5 py-3 text-slate-500">{Array.isArray(p.features) ? p.features.join(', ') : (p.features || '—')}</td>
                  <td className="px-5 py-3"><StatusBadge status={p.isActive ? 'active' : 'inactive'} /></td>
                  <td className="px-5 py-3"><div className="flex gap-2"><GhostButton onClick={() => startEdit(p)}><Edit3 className="h-4 w-4" /></GhostButton>{p.isActive && <GhostButton onClick={() => deactivate(p)}><Ban className="h-4 w-4 text-rose-500" /></GhostButton>}</div></td>
                </tr>
              ))}</tbody></table></div>
          )}
        </Card>
      </div>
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
