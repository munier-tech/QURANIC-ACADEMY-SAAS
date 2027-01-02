import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LayoutDashboard, Users, GraduationCap, BookOpen, CalendarCheck, BookMarked, FileText, Settings, Search, Trash2, Loader2, Plus, Building2, ToggleRight, ToggleLeft, Edit3, CreditCard, UserPlus } from 'lucide-react'
import usePlatformAuthStore from '../../store/platformAuthStore'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import DashboardShell from '../../layouts/DashboardShell'
import DashboardLayout from '../../layouts/DashboardLayout'
import platformApi from '../../services/platformApi'
import { useT } from '../../store/langStore'
import RecordPagination from '../../components/ui/RecordPagination'
import { extractPaginatedResponse } from '../../utils/pagination'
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

const todayStr = () => new Date().toISOString().slice(0, 10)

function schoolNav(base) {
  return [
    { to: `${base}/dashboard`, key: 'dashboard', icon: LayoutDashboard },
    { to: `${base}/students`, key: 'students', icon: Users },
    ...(base === '/school' ? [{ to: '/school/teachers', key: 'teachers', icon: GraduationCap }] : []),
    { to: `${base}/classes`, key: 'classes', icon: BookOpen },
    { to: `${base}/attendance`, key: 'attendance', icon: CalendarCheck },
    { to: `${base}/quran`, key: 'quran', icon: BookMarked },
    { to: `${base}/reports`, key: 'reports', icon: FileText },
    ...(base === '/school' ? [
      { to: '/school/users', key: 'school_users', icon: Users },
      { to: '/school/subscription', key: 'subscription', icon: CreditCard },
    ] : []),
    ...(base === '/school' ? [{ to: '/school/settings', key: 'settings', icon: Settings }] : []),
  ]
}

function Shell({ base, titleKey, children, useDashboardNavigation = false }) {
  const t = useT()
  if (base === '/school') {
    if (useDashboardNavigation) return <DashboardLayout>{children}</DashboardLayout>
    const navigationItems = schoolNav(base).map((item) => ({
      text: t(item.key),
      path: item.to,
      icon: item.icon,
    }))
    return <DashboardLayout navigationItems={navigationItems}>{children}</DashboardLayout>
  }
  return <DashboardShell titleKey={titleKey} items={schoolNav(base)}>{children}</DashboardShell>
}

export function DashboardFor({ base, titleKey = 'dashboard' }) {
  const t = useT()
  const { data, loading, error, reload } = useApiData(() => platformApi.get(`${base}/dashboard`), [base])
  if (loading) return <Shell base={base} titleKey={titleKey}><LoadingState /></Shell>
  if (error) return <Shell base={base} titleKey={titleKey}><ErrorState message={error} onRetry={reload} /></Shell>
  const d = data || {}
  return (
    <Shell base={base} titleKey={titleKey}>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label={t('total_students')} value={d.totalStudents} icon={Users} />
          <StatCard label={t('total_teachers')} value={d.totalTeachers} icon={GraduationCap} tone="from-teal-400 to-cyan-500 shadow-teal-500/30" />
          <StatCard label={t('total_classes')} value={d.totalClasses} icon={BookOpen} tone="from-emerald-400 to-teal-500 shadow-emerald-500/30" />
          <StatCard label={t('attendance_today')} value={d.attendanceToday} icon={CalendarCheck} tone="from-amber-400 to-orange-500 shadow-amber-500/30" />
          <StatCard label={t('quran_today')} value={d.quranRecordsToday} icon={BookMarked} tone="from-amber-400 to-emerald-500 shadow-amber-500/30" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title={t('attendance')}>
            {(d.attendanceLast7Days || []).length ? (
              <div className="h-64 p-4" dir="ltr"><ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.attendanceLast7Days}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="attendance" fill="#7c3aed" radius={[8, 8, 0, 0]} /></BarChart>
              </ResponsiveContainer></div>
            ) : <EmptyState />}
          </Card>
          <Card title={t('f_quran')}>
            {(d.quranBySurah || []).length ? (
              <div className="h-64 p-4" dir="ltr"><ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.quranBySurah}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="surah" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#0ea5e9" radius={[8, 8, 0, 0]} /></BarChart>
              </ResponsiveContainer></div>
            ) : <EmptyState />}
          </Card>
        </div>
        <Card title={t('students')}>
          {(d.recentStudents || []).length ? (
            <ul className="divide-y divide-slate-100">{d.recentStudents.map((s) => (
              <li key={s.id} className="flex items-center justify-between px-5 py-3"><span className="font-medium text-slate-800">{s.fullName}</span><span className="text-xs text-slate-400">{fmtDate(s.createdAt)}</span></li>
            ))}</ul>
          ) : <EmptyState />}
        </Card>
      </div>
    </Shell>
  )
}

function useClasses(base) {
  const [classes, setClasses] = useState([])
  useEffect(() => {
    platformApi.get(`${base}/classes`, { params: { page: 1, page_size: 100 } })
      .then((r) => setClasses(extractPaginatedResponse(r, 'classes').items))
      .catch(() => setClasses([]))
  }, [base])
  return classes
}

export function StudentsFor({ base }) {
  const t = useT()
  const canEdit = base === '/school'
  const classes = useClasses(base)
  const [q, setQ] = useState('')
  const { items: students, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get(`${base}/students`, { params: { ...pg, search: q || undefined } }),
    { resetKey: `${base}|${q}`, deps: [base] },
  )
  const [form, setForm] = useState({ fullName: '', age: '', gender: '', classId: '', motherNumber: '', fatherNumber: '' })
  const [fe, setFe] = useState({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const className = (id) => classes.find((c) => c.id === id)?.name || ''

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(''); setFe({})
    try {
      await platformApi.post(`${base}/students`, {
        fullName: form.fullName, age: form.age ? Number(form.age) : null, gender: form.gender,
        classId: form.classId ? Number(form.classId) : null, motherNumber: form.motherNumber, fatherNumber: form.fatherNumber, status: 'active',
      })
      setForm({ fullName: '', age: '', gender: '', classId: '', motherNumber: '', fatherNumber: '' }); reload()
    } catch (err) { setFe(errFields(err)); setMsg(errMessage(err)) } finally { setBusy(false) }
  }
  const remove = async (s) => {
    if (!window.confirm(t('confirm_delete'))) return
    await platformApi.delete(`${base}/students/${s.id}`); reload()
  }
  return (
    <Shell base={base} titleKey="students">
      <div className="space-y-6">
        {canEdit && (
          <Card title={t('add_student')}>
            <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-3">
              <Field label={t('f_fullName')} error={fe.fullName}><input required className={inputCls(fe.fullName)} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
              <Field label={t('age')} error={fe.age}><input type="number" min="1" className={inputCls(fe.age)} value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} /></Field>
              <Field label={t('gender')}><select className={inputCls()} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="">{t('none')}</option><option value="female">{t('female')}</option><option value="male">{t('male')}</option></select></Field>
              <Field label={t('class')} error={fe.classId}><select className={inputCls(fe.classId)} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}><option value="">{t('none')}</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label={t('mother_number')}><input className={inputCls()} value={form.motherNumber} onChange={(e) => setForm({ ...form, motherNumber: e.target.value })} /></Field>
              <Field label={t('father_number')}><input className={inputCls()} value={form.fatherNumber} onChange={(e) => setForm({ ...form, fatherNumber: e.target.value })} /></Field>
              <div className="sm:col-span-3"><PrimaryButton type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {t('add_student')}</PrimaryButton>
                {msg && <span className="ms-3 text-sm text-rose-600">{msg}</span>}</div>
            </form>
          </Card>
        )}
        <Card title={t('students')} actions={<span className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} className={`${inputCls()} ps-9`} /></span>}>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !students.length ? <EmptyState /> : (
            <>
              <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('f_fullName')}</th><th className="px-5 py-3">{t('age')}</th><th className="px-5 py-3">{t('class')}</th><th className="px-5 py-3">{t('status')}</th>{canEdit && <th className="px-5 py-3">{t('actions')}</th>}</tr></thead>
                <tbody className="divide-y divide-slate-100">{students.map((s) => (
                  <tr key={s.id} className="hover:bg-emerald-50/50"><td className="px-5 py-3 font-medium text-slate-900">{s.fullName}</td><td className="px-5 py-3 text-slate-600">{s.age ?? '—'}</td><td className="px-5 py-3 text-slate-600">{s.class?.name || className(s.classId)}</td><td className="px-5 py-3"><StatusBadge status={s.status || 'active'} /></td>
                    {canEdit && <td className="px-5 py-3"><GhostButton onClick={() => remove(s)}><Trash2 className="h-4 w-4 text-rose-500" /></GhostButton></td>}</tr>
                ))}</tbody></table></div>
              <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
            </>
          )}
        </Card>
      </div>
    </Shell>
  )
}

export function TeachersPage() {
  const t = useT()
  const [search, setSearch] = useState('')
  const { items: teachers, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get('/school/teachers', { params: { ...pg, search: search || undefined } }),
    { resetKey: search },
  )
  const [branches, setBranches] = useState([])
  useEffect(() => {
    platformApi.get('/school/branches', { params: { page: 1, page_size: 100 } })
      .then((r) => setBranches(extractPaginatedResponse(r, 'branches').items.filter((b) => b.isActive)))
      .catch(() => setBranches([]))
  }, [])
  const [form, setForm] = useState({ fullName: '', username: '', email: '', phoneNumber: '', password: '', subject: '', branchId: '' })
  const [editing, setEditing] = useState(null)
  const branchOptions = editing?.branch && !branches.some((b) => b.id === editing.branch.id) ? [...branches, editing.branch] : branches
  const [fe, setFe] = useState({}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setFe({}); setMsg('')
    try {
      if (editing) {
        await platformApi.put(`/school/teachers/${editing.id}`, { fullName: form.fullName, email: form.email, phoneNumber: form.phoneNumber, subject: form.subject, branchId: form.branchId ? Number(form.branchId) : null })
      } else {
        await platformApi.post('/school/teachers', { ...form, branchId: form.branchId ? Number(form.branchId) : null })
      }
      setForm({ fullName: '', username: '', email: '', phoneNumber: '', password: '', subject: '', branchId: '' }); setEditing(null); setMsg('Saved: teacher record.'); reload()
    }
    catch (err) { setFe(errFields(err)); setMsg(errMessage(err)) } finally { setBusy(false) }
  }
  const startEdit = (teacher) => {
    setEditing(teacher)
    setForm({ fullName: teacher.name || '', username: '', email: teacher.email || '', phoneNumber: teacher.phone || '', password: '', subject: teacher.subject || '', branchId: teacher.branchId ? String(teacher.branchId) : '' })
    setFe({}); setMsg('')
  }
  const cancelEdit = () => { setEditing(null); setForm({ fullName: '', username: '', email: '', phoneNumber: '', password: '', subject: '', branchId: '' }); setFe({}); setMsg('') }
  return (
    <Shell base="/school" titleKey="teachers">
      <div className="space-y-6">
        <Card title={editing ? t('edit_user') : t('add_teacher')}>
          <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-3">
            <Field label={t('f_fullName')} error={fe.fullName}><input required className={inputCls(fe.fullName)} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            {!editing && <Field label={t('f_username')} error={fe.username}><input required className={inputCls(fe.username)} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>}
            <Field label={t('f_email')} error={fe.email}><input required type="email" className={inputCls(fe.email)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label={t('f_phone')} error={fe.phoneNumber}><input className={inputCls(fe.phoneNumber)} value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} /></Field>
            {!editing && <Field label={t('f_password')} error={fe.password}><input required type="password" autoComplete="new-password" className={inputCls(fe.password)} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>}
            <Field label={t('subject')} error={fe.subject}><input className={inputCls(fe.subject)} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
            <Field label={t('f_branch')} error={fe.branchId}><select className={inputCls(fe.branchId)} value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}><option value="">{t('none')}</option>{branchOptions.map((b) => <option key={b.id} value={b.id}>{b.name}{!b.isActive ? ` (${t('inactive')})` : ''}</option>)}</select>{!branches.length && <p className="mt-1 text-xs text-slate-500">No active branches. <Link to="/branches" className="font-semibold text-violet-700 underline">Manage branches</Link></p>}</Field>
            <div className="flex items-end gap-3 sm:col-span-3"><PrimaryButton type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {editing ? t('save') : t('add_teacher')}</PrimaryButton>{editing && <GhostButton type="button" onClick={cancelEdit}>{t('cancel')}</GhostButton>}{msg && <span className={`ms-3 text-sm ${msg.startsWith('Saved:') ? 'text-emerald-700' : 'text-rose-600'}`}>{msg}</span>}</div>
          </form>
        </Card>
        <Card title={t('teachers')} actions={<span className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search')} className={`${inputCls()} ps-9`} /></span>}>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !teachers.length ? <EmptyState /> : (
            <>
              <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('name')}</th><th className="px-5 py-3">{t('f_email')}</th><th className="px-5 py-3">{t('f_phone')}</th><th className="px-5 py-3">{t('subject')}</th><th className="px-5 py-3">{t('f_branch')}</th><th className="px-5 py-3">{t('actions')}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{teachers.map((x) => (
                  <tr key={x.id}><td className="px-5 py-3 font-medium text-slate-900">{x.name}</td><td className="px-5 py-3 text-slate-600">{x.email || '—'}</td><td className="px-5 py-3 text-slate-600">{x.phone || '—'}</td><td className="px-5 py-3 text-slate-600">{x.subject || '—'}</td><td className="px-5 py-3 text-slate-600">{x.branch?.name || '—'}</td><td className="px-5 py-3"><GhostButton onClick={() => startEdit(x)}><Edit3 className="h-4 w-4" /></GhostButton></td></tr>
                ))}</tbody></table></div>
              <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
            </>
          )}
        </Card>
      </div>
    </Shell>
  )
}

export function ClassesFor({ base }) {
  const t = useT()
  const canEdit = base === '/school'
  const [search, setSearch] = useState('')
  const { items: classes, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get(`${base}/classes`, { params: { ...pg, search: search || undefined } }),
    { resetKey: `${base}|${search}`, deps: [base] },
  )
  const [teachers, setTeachers] = useState([])
  const [branches, setBranches] = useState([])
  useEffect(() => {
    if (canEdit) {
      platformApi.get('/school/teachers', { params: { page: 1, page_size: 100 } })
        .then((r) => setTeachers(extractPaginatedResponse(r, 'teachers').items))
        .catch(() => {})
      platformApi.get('/school/branches', { params: { page: 1, page_size: 100 } })
        .then((r) => setBranches(extractPaginatedResponse(r, 'branches').items.filter((b) => b.isActive)))
        .catch(() => {})
    }
  }, [canEdit])
  const [form, setForm] = useState({ name: '', level: '', teacherId: '', branchId: '' })
  const [editing, setEditing] = useState(null)
  const [fe, setFe] = useState({}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const branchOptions = editing?.branch && !branches.some((b) => b.id === editing.branch.id) ? [...branches, editing.branch] : branches
  const startEdit = (c) => { setEditing(c); setForm({ name: c.name || '', level: c.level || '', teacherId: c.teacherId ? String(c.teacherId) : '', branchId: c.branchId ? String(c.branchId) : '' }); setFe({}); setMsg('') }
  const cancelEdit = () => { setEditing(null); setForm({ name: '', level: '', teacherId: '', branchId: '' }); setFe({}); setMsg('') }
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setFe({}); setMsg('')
    try {
      const payload = { name: form.name, level: form.level, teacherId: form.teacherId ? Number(form.teacherId) : editing?.teacherId || null, branchId: form.branchId ? Number(form.branchId) : null, isActive: editing?.isActive ?? true }
      if (editing) await platformApi.put(`/school/classes/${editing.id}`, payload)
      else await platformApi.post('/school/classes', payload)
      cancelEdit(); setMsg('Saved: class updated.'); reload()
    }
    catch (err) { setFe(errFields(err)); setMsg(errMessage(err)) } finally { setBusy(false) }
  }
  const remove = async (c) => { if (!window.confirm(t('confirm_delete'))) return; await platformApi.delete(`/school/classes/${c.id}`); reload() }
  return (
    <Shell base={base} titleKey="classes">
      <div className="space-y-6">
        {canEdit && (
          <Card title={editing ? 'Edit class' : t('add_class')}>
            <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-4">
              <Field label={t('name')} error={fe.name}><input required className={inputCls(fe.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label={t('level')} error={fe.level}><input className={inputCls(fe.level)} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} /></Field>
              <Field label={t('teacher')} error={fe.teacherId}><select className={inputCls(fe.teacherId)} value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}><option value="">{t('none')}</option>{teachers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
              <Field label={t('f_branch')} error={fe.branchId}><select className={inputCls(fe.branchId)} value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}><option value="">{t('none')}</option>{branchOptions.map((b) => <option key={b.id} value={b.id}>{b.name}{!b.isActive ? ` (${t('inactive')})` : ''}</option>)}</select>{!branches.length && <p className="mt-1 text-xs text-slate-500">No active branches. <Link to="/branches" className="font-semibold text-violet-700 underline">Manage branches</Link></p>}</Field>
              <div className="flex items-end gap-2"><PrimaryButton type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {editing ? t('save') : t('add_class')}</PrimaryButton>{editing && <GhostButton type="button" onClick={cancelEdit}>{t('cancel')}</GhostButton>}</div>
              {msg && <p className={`text-sm sm:col-span-4 ${msg.startsWith('Saved:') ? 'text-emerald-700' : 'text-rose-600'}`}>{msg}</p>}
            </form>
          </Card>
        )}
        <Card title={t('classes')} actions={<span className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search')} className={`${inputCls()} ps-9`} /></span>}>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !classes.length ? <EmptyState /> : (
            <>
              <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('name')}</th><th className="px-5 py-3">{t('level')}</th><th className="px-5 py-3">{t('teacher')}</th><th className="px-5 py-3">{t('f_branch')}</th>{canEdit && <th className="px-5 py-3">{t('actions')}</th>}</tr></thead>
                <tbody className="divide-y divide-slate-100">{classes.map((c) => (
                  <tr key={c.id}><td className="px-5 py-3 font-medium text-slate-900">{c.name}</td><td className="px-5 py-3 text-slate-600">{c.level || '—'}</td><td className="px-5 py-3 text-slate-600">{c.teacher?.name || '—'}</td><td className="px-5 py-3 text-slate-600">{c.branch?.name || '—'}</td>{canEdit && <td className="px-5 py-3"><div className="flex gap-2"><GhostButton onClick={() => startEdit(c)}><Edit3 className="h-4 w-4" /></GhostButton><GhostButton onClick={() => remove(c)}><Trash2 className="h-4 w-4 text-rose-500" /></GhostButton></div></td>}</tr>
                ))}</tbody></table></div>
              <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
            </>
          )}
        </Card>
      </div>
    </Shell>
  )
}

export function AttendanceFor({ base }) {
  const t = useT()
  const [date, setDate] = useState(todayStr())
  const students = usePaginatedApiData(
    (pg) => platformApi.get(`${base}/students`, { params: pg }),
    { initialPageSize: 50, resetKey: base, deps: [base] },
  )
  const att = usePaginatedApiData(
    (pg) => platformApi.get(`${base}/attendance`, { params: { ...pg, date } }),
    { initialPageSize: 100, resetKey: `${base}|${date}`, deps: [base, date] },
  )
  const [marks, setMarks] = useState({})
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const list = students.items || []
  const existing = useMemo(() => {
    const m = {}; (att.items || []).forEach((r) => { m[r.studentId] = r.status }); return m
  }, [att.items])
  const getStatus = (id) => marks[id] || existing[id] || 'present'
  const save = async () => {
    setBusy(true); setMsg('')
    try {
      for (const s of list) await platformApi.post(`${base}/attendance`, { studentId: s.id, date, status: getStatus(s.id) })
      att.reload(); setMsg('✓')
    } catch (e) { setMsg(errMessage(e)) } finally { setBusy(false) }
  }
  return (
    <Shell base={base} titleKey="attendance">
      <Card title={t('attendance')} actions={<span className="flex items-center gap-2"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls()} /><PrimaryButton disabled={busy || !list.length} onClick={save}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {t('save_attendance')}</PrimaryButton></span>}>
        {students.loading || att.loading ? <LoadingState /> : students.error ? <ErrorState message={students.error} onRetry={students.reload} /> : !list.length ? <EmptyState /> : (
          <>
            <ul className="divide-y divide-slate-100">{list.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span className="font-medium text-slate-800">{s.fullName}<span className="ms-2 text-xs font-normal text-slate-400">{s.class?.name || ''}</span></span>
                <span className="flex gap-1.5">{['present', 'absent', 'late'].map((st) => (
                  <button key={st} type="button" onClick={() => setMarks({ ...marks, [s.id]: st })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${getStatus(s.id) === st ? (st === 'present' ? 'bg-emerald-600 text-white ring-emerald-600' : st === 'absent' ? 'bg-rose-600 text-white ring-rose-600' : 'bg-amber-500 text-white ring-amber-500') : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'}`}>{t(st)}</button>
                ))}</span>
              </li>
            ))}</ul>
            {msg && <p className={`px-5 py-3 text-sm ${msg === '✓' ? 'text-emerald-600' : 'text-rose-600'}`}>{msg}</p>}
            <RecordPagination
              pagination={students.pagination}
              onPageChange={students.setPage}
              onPageSizeChange={students.setPageSize}
              loading={students.loading}
            />
          </>
        )}
      </Card>
    </Shell>
  )
}

export function QuranFor({ base }) {
  const t = useT()
  const [students, setStudents] = useState([])
  useEffect(() => {
    platformApi.get(`${base}/students`, { params: { page: 1, page_size: 100 } })
      .then((r) => setStudents(extractPaginatedResponse(r, 'students').items))
      .catch(() => setStudents([]))
  }, [base])
  const records = usePaginatedApiData(
    (pg) => platformApi.get(`${base}/quran`, { params: pg }),
    { resetKey: base, deps: [base] },
  )
  const [form, setForm] = useState({ studentId: '', surah: '', ayahFrom: '', ayahTo: '', type: 'sabaq', notes: '', date: todayStr() })
  const [fe, setFe] = useState({}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setFe({}); setMsg('')
    try {
      await platformApi.post(`${base}/quran`, { studentId: Number(form.studentId), surah: form.surah, ayahFrom: form.ayahFrom, ayahTo: form.ayahTo, type: form.type, notes: form.notes, date: form.date })
      setForm({ ...form, surah: '', ayahFrom: '', ayahTo: '', notes: '' }); records.reload()
    } catch (err) { setFe(errFields(err)); setMsg(errMessage(err)) } finally { setBusy(false) }
  }
  const rows = records.items || []
  const studentName = (id) => students.find((s) => s.id === id)?.fullName || `#${id}`
  return (
    <Shell base={base} titleKey="quran">
      <div className="space-y-6">
        <Card title={t('add_quran_record')}>
          <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-3">
            <Field label={t('student')} error={fe.studentId}><select required className={inputCls(fe.studentId)} value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}><option value="">{t('none')}</option>{students.filter((s) => s.isActive !== false).map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}</select></Field>
            <Field label={t('surah')} error={fe.surah}><input required className={inputCls(fe.surah)} value={form.surah} onChange={(e) => setForm({ ...form, surah: e.target.value })} /></Field>
            <Field label={t('record_type')}><select className={inputCls()} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="sabaq">sabaq</option><option value="sabqi">sabqi</option><option value="manzil">manzil</option></select></Field>
            <Field label={t('ayah_from')}><input className={inputCls()} value={form.ayahFrom} onChange={(e) => setForm({ ...form, ayahFrom: e.target.value })} /></Field>
            <Field label={t('ayah_to')}><input className={inputCls()} value={form.ayahTo} onChange={(e) => setForm({ ...form, ayahTo: e.target.value })} /></Field>
            <Field label={t('date')}><input type="date" className={inputCls()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <div className="sm:col-span-3"><Field label={t('notes')}><input className={inputCls()} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field></div>
            <div className="sm:col-span-3"><PrimaryButton type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {t('add_quran_record')}</PrimaryButton>{msg && <span className="ms-3 text-sm text-rose-600">{msg}</span>}</div>
          </form>
        </Card>
        <Card title={t('quran')}>
          {records.loading ? <LoadingState /> : records.error ? <ErrorState message={records.error} onRetry={records.reload} /> : !rows.length ? <EmptyState /> : (
            <>
              <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('date')}</th><th className="px-5 py-3">{t('student')}</th><th className="px-5 py-3">{t('surah')}</th><th className="px-5 py-3">{t('record_type')}</th><th className="px-5 py-3">{t('notes')}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{rows.map((r) => (
                  <tr key={r.id}><td className="px-5 py-3 text-slate-500">{r.date}</td><td className="px-5 py-3 font-medium text-slate-900">{studentName(r.studentId)}</td><td className="px-5 py-3 text-slate-600">{r.surah} <span className="text-xs text-slate-400">{r.ayahFrom}{r.ayahTo ? `–${r.ayahTo}` : ''}</span></td><td className="px-5 py-3 text-slate-600">{r.type}</td><td className="px-5 py-3 text-slate-500">{r.notes || '—'}</td></tr>
                ))}</tbody></table></div>
              <RecordPagination
                pagination={records.pagination}
                onPageChange={records.setPage}
                onPageSizeChange={records.setPageSize}
                loading={records.loading}
              />
            </>
          )}
        </Card>
      </div>
    </Shell>
  )
}

export function ReportsFor({ base }) {
  return <DashboardFor base={base} titleKey="reports" />
}

export function BranchesFor() {
  const t = useT()
  const [search, setSearch] = useState('')
  const { items: branches, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get('/school/branches', { params: { ...pg, search: search || undefined } }),
    { resetKey: search },
  )
  const [form, setForm] = useState({ name: '', code: '', address: '', phone: '', description: '', isActive: true })
  const [editId, setEditId] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [fe, setFe] = useState({}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const activeCount = branches.filter((b) => b.isActive).length
  const resetForm = () => { setForm({ name: '', code: '', address: '', phone: '', description: '', isActive: true }); setEditId(null); setFe({}); setMsg(''); setFormOpen(false) }

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setFe({}); setMsg('')
    try {
      if (editId) {
        await platformApi.put(`/school/branches/${editId}`, form)
      } else {
        await platformApi.post('/school/branches', form)
      }
      setForm({ name: '', code: '', address: '', phone: '', description: '', isActive: true }); setEditId(null); setFe({}); setFormOpen(false); setMsg('Saved: branch updated.'); reload()
    } catch (err) { setFe(errFields(err)); setMsg(errMessage(err)) } finally { setBusy(false) }
  }
  const remove = async (id) => {
    if (!window.confirm(t('confirm_delete'))) return
    setMsg('')
    try { await platformApi.delete(`/school/branches/${id}`); setMsg('Saved: branch deleted.'); reload() }
    catch (err) { setMsg(errMessage(err)) }
  }
  const toggle = async (b) => {
    setMsg('')
    try { await platformApi.post(`/school/branches/${b.id}/toggle`); setMsg('Saved: branch status updated.'); reload() } catch (err) { setMsg(errMessage(err)) }
  }
  const startEdit = (b) => { setForm({ name: b.name, code: b.code, address: b.address || '', phone: b.phone || '', description: b.description || '', isActive: b.isActive }); setEditId(b.id); setFormOpen(true); setFe({}); setMsg('') }
  return (
    <Shell base="/school" titleKey="branches" useDashboardNavigation>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Branch Management</h2>
            <p className="mt-1 text-sm text-slate-500">Create and manage locations for your school.</p>
          </div>
          <PrimaryButton type="button" onClick={() => { setForm({ name: '', code: '', address: '', phone: '', description: '', isActive: true }); setEditId(null); setFormOpen(true); setFe({}); setMsg('') }}><Plus className="h-4 w-4" /> {t('add_branch')}</PrimaryButton>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card><div className="p-4"><p className="text-xs uppercase tracking-wide text-slate-500">{t('total_branches')}</p><p className="mt-1 text-2xl font-semibold text-slate-900">{pagination?.total_items ?? branches.length}</p></div></Card>
          <Card><div className="p-4"><p className="text-xs uppercase tracking-wide text-slate-500">Active on this page</p><p className="mt-1 text-2xl font-semibold text-emerald-700">{activeCount}</p></div></Card>
          <Card><div className="p-4"><p className="text-xs uppercase tracking-wide text-slate-500">Inactive on this page</p><p className="mt-1 text-2xl font-semibold text-slate-700">{branches.filter((b) => !b.isActive).length}</p></div></Card>
        </div>

      {formOpen && (
        <Card title={editId ? t('edit_branch') : t('add_branch')}>
          <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-3">
            <Field label={t('f_branchName')} error={fe.name}><input required className={inputCls(fe.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label={t('f_branchCode')} error={fe.code}><input required maxLength={64} className={inputCls(fe.code)} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} /></Field>
            <Field label={t('f_address')}><input className={inputCls()} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <Field label={t('f_phone')}><input className={inputCls()} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label={t('f_description')}><textarea className={inputCls()} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}></textarea></Field>
            <Field label={t('status')}>
              <select className={inputCls()} value={form.isActive ? 'true' : 'false'} onChange={(e) => setForm({ ...form, isActive: e.target.value === 'true' })}>
                <option value="true">{t('active')}</option>
                <option value="false">{t('inactive')}</option>
              </select>
            </Field>
            <div className="sm:col-span-3 flex items-end gap-3">
              <PrimaryButton type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {editId ? t('save') : t('add_branch')}</PrimaryButton>
              <GhostButton type="button" onClick={resetForm}>{t('cancel')}</GhostButton>
              {msg && <span className={`ms-3 text-sm ${msg.startsWith('Saved:') ? 'text-emerald-700' : 'text-rose-600'}`}>{msg}</span>}
            </div>
          </form>
        </Card>
      )}

        <Card title={t('branches')} actions={<span className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className={`${inputCls()} ps-9 h-9 w-64 text-sm`} placeholder={t('search')} value={search} onChange={(e) => setSearch(e.target.value)} /></span>}>
          {msg && !formOpen && <p className={`px-5 pt-4 text-sm ${msg.startsWith('Saved:') ? 'text-emerald-700' : 'text-rose-600'}`} role={msg.startsWith('Saved:') ? 'status' : 'alert'}>{msg}</p>}
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !branches.length ? <EmptyState /> : (
            <>
            <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('name')}</th><th className="px-5 py-3">{t('f_branchCode')}</th><th className="px-5 py-3">{t('address')}</th><th className="px-5 py-3">{t('status')}</th><th className="px-5 py-3">{t('actions')}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{branches.map((b) => (
                <tr key={b.id} className={!b.isActive ? 'opacity-60' : ''}>
                  <td className="px-5 py-3 font-medium text-slate-900">{b.name}</td>
                  <td className="px-5 py-3 text-slate-600">{b.code}</td>
                  <td className="px-5 py-3 text-slate-600">{b.address || '—'}</td>
                  <td className="px-5 py-3"><StatusBadge status={b.isActive ? 'active' : 'inactive'} /></td>
                  <td className="px-5 py-3 flex gap-2">
                    <GhostButton onClick={() => startEdit(b)}><Edit3 className="h-4 w-4" /></GhostButton>
                    <GhostButton onClick={() => toggle(b)}>{b.isActive ? <ToggleLeft className="h-4 w-4 text-slate-600" /> : <ToggleRight className="h-4 w-4 text-emerald-500" />}</GhostButton>
                    <GhostButton onClick={() => remove(b)}><Trash2 className="h-4 w-4 text-rose-500" /></GhostButton>
                  </td>
                </tr>
              ))}</tbody></table></div>
              <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
            </>
          )}
        </Card>
      </div>
    </Shell>
  )
}

export function SchoolUsersPage() {
  const t = useT()
  const current = usePlatformAuthStore((s) => s.user)
  const [search, setSearch] = useState('')
  const { items: users, pagination, loading, error, reload, setPage, setPageSize } = usePaginatedApiData(
    (pg) => platformApi.get('/school/users', { params: { ...pg, search: search || undefined } }),
    { resetKey: search },
  )
  const [branches, setBranches] = useState([])
  useEffect(() => {
    platformApi.get('/school/branches', { params: { page: 1, page_size: 100 } })
      .then((r) => setBranches(extractPaginatedResponse(r, 'branches').items))
      .catch(() => setBranches([]))
  }, [])
  const [form, setForm] = useState({ fullName: '', username: '', email: '', phoneNumber: '', password: '', role: 'teacher', subject: '', branchId: '', accountStatus: 'active' })
  const [editing, setEditing] = useState(null)
  const [fe, setFe] = useState({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const isOwner = current?.role === 'school_owner'
  const canManageUsers = isOwner || current?.role === 'school_administrator' || current?.role === 'school_admin'
  const canCreateAdmin = isOwner
  const canEdit = (u) => u.id === current?.id || (isOwner && u.role !== 'school_owner') || (canManageUsers && !isOwner && u.role === 'teacher')
  const canDeactivate = (u) => u.id !== current?.id && (isOwner || u.role === 'teacher') && (isOwner || canManageUsers)
  const showRole = isOwner && editing?.id !== current?.id
  const showStatus = !editing || (canManageUsers && editing.id !== current?.id)
  const roleLabel = (r) => ({
    school_owner: t('owner'),
    school_administrator: t('additional_admin'),
    school_admin: t('additional_admin'),
    teacher: t('teacher'),
  }[r] || String(r || '').replace(/_/g, ' '))

  const resetForm = () => setForm({ fullName: '', username: '', email: '', phoneNumber: '', password: '', role: 'teacher', subject: '', branchId: '', accountStatus: 'active' })
  const cancelEdit = () => { setEditing(null); resetForm(); setFe({}); setMsg('') }
  const startEdit = (u) => {
    setEditing(u)
    setForm({ fullName: u.fullName || '', username: u.username || '', email: u.email || '', phoneNumber: u.phoneNumber || '', password: '', role: u.role || 'teacher', subject: '', branchId: '', accountStatus: u.accountStatus || 'active' })
    setFe({}); setMsg('')
  }

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setFe({}); setMsg('')
    try {
      if (editing) {
        const payload = { fullName: form.fullName, username: form.username, email: form.email, phoneNumber: form.phoneNumber }
        if (showRole) payload.role = form.role
        if (showStatus) payload.accountStatus = form.accountStatus
        await platformApi.patch(`/school/users/${editing.id}`, payload)
      } else {
        await platformApi.post('/school/users', {
          fullName: form.fullName, username: form.username, email: form.email,
          phoneNumber: form.phoneNumber, password: form.password, role: form.role,
          subject: form.subject, branchId: form.branchId ? Number(form.branchId) : null,
        })
      }
      cancelEdit(); reload()
    } catch (err) { setFe(errFields(err)); setMsg(errMessage(err)) } finally { setBusy(false) }
  }

  const deactivate = async (u) => {
    if (!window.confirm(t('deactivate_confirm'))) return
    try { await platformApi.delete(`/school/users/${u.id}`); if (editing?.id === u.id) cancelEdit(); reload() }
    catch (err) { setMsg(errMessage(err)) }
  }

  return (
    <Shell base="/school" titleKey="user_management">
      <div className="space-y-6">
        <Card title={editing ? t('edit_user') : t('add_user')}>
          <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-3">
            <Field label={t('f_fullName')} error={fe.fullName}><input required className={inputCls(fe.fullName)} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label={t('username')} error={fe.username}><input required className={inputCls(fe.username)} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
            <Field label={t('email')} error={fe.email}><input required type="email" className={inputCls(fe.email)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label={t('phone')} error={fe.phoneNumber}><input className={inputCls(fe.phoneNumber)} value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} /></Field>
            {!editing && <Field label={t('f_password')} error={fe.password}><input required type="password" autoComplete="new-password" className={inputCls(fe.password)} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>}
            {editing ? (
                showRole ? (
                  <Field label={t('role')} error={fe.role}>
                    <select className={inputCls(fe.role)} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                      <option value="teacher">{t('teacher')}</option>
                      <option value="school_administrator">{t('additional_admin')}</option>
                    </select>
                  </Field>
                ) : null
              ) : (
                <Field label={t('role')} error={fe.role}>
                  <select className={inputCls(fe.role)} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} disabled={!canCreateAdmin}>
                    <option value="teacher">{t('teacher')}</option>
                    {canCreateAdmin && <option value="school_administrator">{t('additional_admin')}</option>}
                  </select>
                </Field>
              )}
            {editing && showStatus && <Field label={t('account_status')}><select className={inputCls()} value={form.accountStatus} onChange={(e) => setForm({ ...form, accountStatus: e.target.value })}><option value="active">{t('active')}</option><option value="suspended">{t('suspended')}</option></select></Field>}
            {!editing && form.role === 'teacher' && <Field label={t('f_branch')} error={fe.branchId}><select className={inputCls(fe.branchId)} value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}><option value="">{t('none')}</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
            {!editing && form.role === 'teacher' && <Field label={t('subject')}><input className={inputCls()} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>}
            <div className="flex items-end gap-3 sm:col-span-3">
              <PrimaryButton type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} {editing ? t('save') : t('add_user')}</PrimaryButton>
              {editing && <GhostButton type="button" onClick={cancelEdit}>{t('cancel')}</GhostButton>}
              {msg && <span className={`text-sm ${msg.startsWith('✓') ? 'text-emerald-600' : 'text-rose-600'}`}>{msg}</span>}
            </div>
          </form>
        </Card>

        <Card title={t('school_users')} actions={<span className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search')} className={`${inputCls()} ps-9`} /></span>}>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : !users.length ? <EmptyState /> : (
            <>
              <div className="overflow-x-auto"><table className="qa-table min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{t('f_fullName')}</th><th className="px-5 py-3">{t('username')}</th><th className="px-5 py-3">{t('email')}</th><th className="px-5 py-3">{t('phone')}</th><th className="px-5 py-3">{t('role')}</th><th className="px-5 py-3">{t('account_status')}</th><th className="px-5 py-3">{t('actions')}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{users.map((u) => (
                  <tr key={u.id} className="hover:bg-emerald-50/50">
                    <td className="px-5 py-3 font-medium text-slate-900">{u.fullName}</td>
                    <td className="px-5 py-3 text-slate-600" dir="ltr">@{u.username}</td>
                    <td className="px-5 py-3 text-slate-600">{u.email || '—'}</td>
                    <td className="px-5 py-3 text-slate-600">{u.phoneNumber || '—'}</td>
                    <td className="px-5 py-3 text-slate-600">{roleLabel(u.role)}</td>
                    <td className="px-5 py-3"><StatusBadge status={u.accountStatus} /></td>
                    <td className="px-5 py-3">
                      <div className="flex gap-2">
                        {canEdit(u) && <GhostButton onClick={() => startEdit(u)}><Edit3 className="h-4 w-4" /></GhostButton>}
                        {canDeactivate(u) && <GhostButton onClick={() => deactivate(u)}><Trash2 className="h-4 w-4 text-rose-500" /></GhostButton>}
                      </div>
                    </td>
                  </tr>
                ))}</tbody></table></div>
              <RecordPagination pagination={pagination} onPageChange={setPage} onPageSizeChange={setPageSize} loading={loading} />
            </>
          )}
        </Card>
      </div>
    </Shell>
  )
}

export function SchoolSubscriptionPage() {
  const t = useT()
  const { data, loading, error, reload } = useApiData(() => platformApi.get('/school/subscription'))
  const sub = data?.subscription || data
  if (loading) return <Shell base="/school" titleKey="subscription"><LoadingState /></Shell>
  if (error || !sub) return (
    <Shell base="/school" titleKey="subscription">
      <Card title={t('subscription')}>
        <div className="p-6">
          <p className="text-sm text-slate-600">{error || t('no_subscription')}</p>
          <GhostButton className="mt-4" onClick={reload}>{t('reload')}</GhostButton>
        </div>
      </Card>
    </Shell>
  )
  const pct = (max, used) => max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0
  const bar = (max, used) => {
    const p = pct(max, used)
    return <div className="h-2 w-full rounded-full bg-slate-100"><div className={`h-2 rounded-full ${p >= 100 ? 'bg-rose-500' : p >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${p}%` }} /></div>
  }
  const rows = [
    { label: t('total_students'), used: sub.students, max: sub.maxStudents, remaining: sub.studentsRemaining },
    { label: t('total_teachers'), used: sub.teachers, max: sub.maxTeachers, remaining: sub.teachersRemaining },
    { label: t('additional_admin'), used: sub.additionalAdmins, max: sub.maxAdmins, remaining: sub.adminsRemaining },
  ]
  const features = Array.isArray(sub.features) ? sub.features : Object.keys(sub.featureMap || {})
  return (
    <Shell base="/school" titleKey="subscription">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t('current_plan')} value={sub.planName || '—'} icon={CreditCard} />
          <StatCard label={t('status')} value={sub.status} icon={BookOpen} />
          <StatCard label={t('total_students')} value={`${sub.students} / ${sub.maxStudents}`} icon={Users} />
          <StatCard label={t('total_teachers')} value={`${sub.teachers} / ${sub.maxTeachers}`} icon={GraduationCap} />
        </div>
        <Card title={t('subscription_details')} actions={<StatusBadge status={sub.status} />}>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <div><p className="text-xs uppercase text-slate-400">{t('plan_name')}</p><p className="font-semibold text-slate-900">{sub.planName || '—'}</p></div>
            <div><p className="text-xs uppercase text-slate-400">{t('plan_code')}</p><p className="font-medium text-slate-700" dir="ltr">{sub.planCode || '—'}</p></div>
            <div><p className="text-xs uppercase text-slate-400">{t('plan_price')}</p><p className="font-medium text-slate-700">{((sub.priceMinor || 0) / 100).toFixed(2)} {sub.currency || 'USD'}</p></div>
            <div><p className="text-xs uppercase text-slate-400">{t('start_date')}</p><p className="font-medium text-slate-700">{fmtDate(sub.startDate)}</p></div>
            <div><p className="text-xs uppercase text-slate-400">{t('end_date')}</p><p className="font-medium text-slate-700">{sub.endDate ? fmtDate(sub.endDate) : '—'}</p></div>
            <div><p className="text-xs uppercase text-slate-400">{t('status')}</p><p className="font-medium text-slate-700">{sub.status}</p></div>
          </div>
        </Card>
        <Card title={t('usage')}>
          <div className="space-y-4 p-5">
            {rows.map((r) => (
              <div key={r.label}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-slate-800">{r.label}</span>
                  <span className="text-slate-500">{r.used} / {r.max} · {r.remaining} {t('remaining')}</span>
                </div>
                {bar(r.max, r.used)}
              </div>
            ))}
          </div>
        </Card>
        <Card title={t('features')}>
          <div className="flex flex-wrap gap-2 p-5">
            {features.length ? features.map((f) => <span key={f} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">{f}</span>) : <EmptyState />}
          </div>
        </Card>
      </div>
    </Shell>
  )
}

export function SchoolSettingsPage() {
  const t = useT()
  const { data, loading, error, reload } = useApiData(() => platformApi.get('/school/profile'))
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  useEffect(() => { if (data?.school) setForm(data.school) }, [data])
  if (loading) return <Shell base="/school" titleKey="settings"><LoadingState /></Shell>
  if (error || !form) return <Shell base="/school" titleKey="settings"><ErrorState message={error || t('no_data')} onRetry={reload} /></Shell>
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setMsg('')
    try {
      await platformApi.put('/school/profile', {
        school_name: form.schoolName, school_address: form.schoolAddress, school_phone_number: form.schoolPhoneNumber || '',
        school_email: form.schoolEmail || '', city: form.city, country: form.country, administrative_area: form.administrativeArea || '',
      })
      setMsg(t('settings_saved')); reload()
    } catch (err) { setMsg(errMessage(err)) } finally { setBusy(false) }
  }
  const set = (k, v) => setForm({ ...form, [k]: v })
  return (
    <Shell base="/school" titleKey="settings">
      <Card title={t('school_profile')}>
        <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label={t('f_schoolName')}><input className={inputCls()} value={form.schoolName || ''} onChange={(e) => set('schoolName', e.target.value)} /></Field>
          <Field label={t('f_schoolPhone')}><input className={inputCls()} value={form.schoolPhoneNumber || ''} onChange={(e) => set('schoolPhoneNumber', e.target.value)} /></Field>
          <Field label={t('f_schoolEmail')}><input className={inputCls()} value={form.schoolEmail || ''} onChange={(e) => set('schoolEmail', e.target.value)} /></Field>
          <Field label={t('f_city')}><input className={inputCls()} value={form.city || ''} onChange={(e) => set('city', e.target.value)} /></Field>
          <div className="sm:col-span-2"><Field label={t('f_schoolAddress')}><input className={inputCls()} value={form.schoolAddress || ''} onChange={(e) => set('schoolAddress', e.target.value)} /></Field></div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <PrimaryButton type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {t('save')}</PrimaryButton>
            {msg && <span className="text-sm text-emerald-600">{msg}</span>}
          </div>
        </form>
      </Card>
    </Shell>
  )
}
