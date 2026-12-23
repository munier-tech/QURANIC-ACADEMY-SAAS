import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus, Search, Edit, Trash2, Users, Shield, GraduationCap, User, Eye,
  Loader2, Crown, KeyRound, Monitor, Power, PowerOff,
} from 'lucide-react'
import { useForm, Controller } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import toast from 'react-hot-toast'
import useUsersStore from '../store/usersStore'
import useAuthStore from '../store/authStore'
import { useTeacherLanguage } from '../context/TeacherLanguageContext'

const CREATE_TOAST_ID = 'store-user-create'
const UPDATE_TOAST_ID = 'store-user-update'
const DELETE_TOAST_ID = 'store-user-delete'

const createSchema = yup.object({
  username: yup.string().required('Username is required').min(3, 'Username must be at least 3 characters'),
  email: yup.string().email('Enter a valid email').required('Email is required'),
  password: yup.string().min(8, 'Password must be at least 8 characters').required('Password is required'),
  role: yup.string().oneOf(['teacher', 'student'], 'Select a valid role').required('Role is required'),
  branch: yup.string().default(''),
  fullName: yup.string().default(''),
})

const editSchema = yup.object({
  username: yup.string().required('Username is required').min(3, 'Username must be at least 3 characters'),
  email: yup.string().email('Enter a valid email').required('Email is required'),
  role: yup.string().oneOf(['admin', 'teacher', 'student'], 'Select a valid role').required('Role is required'),
  branch: yup.string().default(''),
  fullName: yup.string().default(''),
})

const cardCls = 'rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10'
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900'
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-4 py-2.5 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25'
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950'
const tdCls = 'whitespace-nowrap px-4 py-3 text-sm font-medium text-emerald-900'

function UserManagement() {
  const { t } = useTeacherLanguage()
  const navigate = useNavigate()
  const { user: currentUser } = useAuthStore()
  const {
    users, loading, error, creating, updating, deleting,
    fetchUsers, createUser, updateUser, deleteUser,
    setLoginEnabled, resetUserPassword, selectedUser, clearSelectedUser,
  } = useUsersStore()

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState('all')
  const [selectedBranch, setSelectedBranch] = useState('all')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [showEditForm, setShowEditForm] = useState(false)
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [showDetails, setShowDetails] = useState(null)
  const [passwordUser, setPasswordUser] = useState(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')

  const { control, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: yupResolver(createSchema),
    defaultValues: { username: '', email: '', password: '', role: 'teacher', branch: '', fullName: '' },
  })
  const { control: editControl, handleSubmit: handleEditSubmit, reset: resetEdit, formState: { errors: editErrors } } = useForm({
    resolver: yupResolver(editSchema),
    defaultValues: { username: '', email: '', role: 'student', branch: '', fullName: '' },
  })

  useEffect(() => { fetchUsers() }, [])

  const branches = useMemo(() => {
    const set = new Set()
    users.forEach((u) => { if (u.branch) set.add(u.branch) })
    return [...set].sort()
  }, [users])

  const filteredUsers = users.filter((user) => {
    const q = searchTerm.toLowerCase()
    const matchesSearch = user.username?.toLowerCase().includes(q) || user.fullName?.toLowerCase().includes(q) || user.email?.toLowerCase().includes(q)
    const matchesRole = selectedRole === 'all' || user.role === selectedRole || (selectedRole === 'admin' && (user.role === 'super_admin' || user.role === 'school_owner'))
    const matchesBranch = selectedBranch === 'all' || (user.branch || '') === selectedBranch
    return matchesSearch && matchesRole && matchesBranch
  })

  const onSubmitCreate = async (data) => {
    try {
      toast.loading(t('createUser'), { id: CREATE_TOAST_ID })
      const res = await createUser(data)
      toast.dismiss(CREATE_TOAST_ID)
      if (res?.success === false) {
        // store already toasted the backend error message; keep form open
        return
      }
      toast.success(t('userCreatedSuccess'))
      reset()
      setShowCreateForm(false)
    } catch (e) {
      toast.dismiss(CREATE_TOAST_ID)
      toast.error(t('errorOccurred'))
    }
  }

  const openEdit = (user) => {
    useUsersStore.setState({ selectedUser: user })
    resetEdit({ username: user.username, email: user.email, role: user.role, branch: user.branch || '', fullName: user.fullName || '' })
    setShowEditForm(true)
  }

  const onSubmitUpdate = async (data) => {
    try {
      toast.loading(t('updateUser'), { id: UPDATE_TOAST_ID })
      await updateUser(selectedUser._id, data)
      toast.dismiss(UPDATE_TOAST_ID)
      toast.success(t('userUpdatedSuccess'))
      setShowEditForm(false)
      clearSelectedUser()
    } catch (e) {
      toast.dismiss(UPDATE_TOAST_ID)
      toast.error(t('errorOccurred'))
    }
  }

  const handleDelete = async (userId) => {
    if (window.confirm(t('deleteConfirmUser'))) {
      try {
        toast.loading(t('deletingUser'), { id: DELETE_TOAST_ID })
        await deleteUser(userId)
        toast.dismiss(DELETE_TOAST_ID)
        toast.success(t('userDeletedSuccess'))
      } catch (e) {
        toast.dismiss(DELETE_TOAST_ID)
        toast.error(t('errorOccurred'))
      }
    }
  }

  const toggleLogin = async (user) => {
    const next = user.isLoginEnabled === false
    if (!next && !window.confirm(t('confirmDisableLogin'))) return
    await setLoginEnabled(user._id, next)
  }

  const openPassword = (user) => {
    setPasswordUser(user)
    setNewPassword('')
    setConfirmPassword('')
    setPasswordError('')
    setShowPasswordModal(true)
  }

  const submitPassword = async () => {
    if (newPassword.length < 8) { setPasswordError(t('passwordTooShort')); return }
    if (newPassword !== confirmPassword) { setPasswordError(t('passwordMismatch')); return }
    const res = await resetUserPassword(passwordUser._id, newPassword)
    if (res.success) {
      setShowPasswordModal(false)
      setPasswordUser(null)
    } else {
      setPasswordError(res.message || t('errorOccurred'))
    }
  }

  const roleNames = { admin: t('admin'), super_admin: t('admin'), school_owner: t('admin'), teacher: t('teacher'), student: t('student'), user: t('userRole') }
  const roleStyles = {
    admin: 'bg-amber-100 text-amber-900 ring-amber-300',
    super_admin: 'bg-amber-100 text-amber-900 ring-amber-300',
    school_owner: 'bg-amber-100 text-amber-900 ring-amber-300',
    teacher: 'bg-teal-100 text-teal-900 ring-teal-300',
    student: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
    user: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  }
  const roleIcon = (role) =>
    (role === 'admin' || role === 'super_admin' || role === 'school_owner') ? <Crown className="h-3.5 w-3.5" />
    : role === 'teacher' ? <GraduationCap className="h-3.5 w-3.5" />
    : <User className="h-3.5 w-3.5" />

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-7xl space-y-6 px-3 py-6 sm:px-6">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-emerald-950">{t('userManagement')}</h1>
              <p className="text-sm font-medium text-emerald-800">{t('userManagementSubtitle')}</p>
            </div>
          </div>
          <button
            onClick={() => setShowCreateForm(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900"
          >
            <Plus className="h-4 w-4" /> {t('addUser')}
          </button>
        </div>

        {/* Filters */}
        <div className={`${cardCls} p-4`}>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" />
              <input
                type="text"
                placeholder={t('searchUsers')}
                className={`${inputCls} pl-10`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} className={`${inputCls} sm:w-48`}>
              <option value="all">{t('allRoles')}</option>
              <option value="admin">{t('admin')}</option>
              <option value="teacher">{t('teacher')}</option>
              <option value="student">{t('student')}</option>
            </select>
            <select value={selectedBranch} onChange={(e) => setSelectedBranch(e.target.value)} className={`${inputCls} sm:w-48`}>
              <option value="all">{t('allBranches')}</option>
              {branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
        </div>

        {/* Table card */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-center gap-2 border-b border-emerald-200 px-6 py-4">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <h3 className="text-sm font-bold uppercase tracking-wide text-emerald-950">{t('userListTitle')}</h3>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 px-6 py-14">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
              <span className="text-sm font-medium text-emerald-900">{t('loading')}</span>
            </div>
          ) : error ? (
            <div className="px-6 py-14 text-center">
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <Users className="h-7 w-7" />
                </div>
                <p className="text-sm font-medium text-emerald-900">{t('noUsersFound')}</p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="qa-table w-full">
                <thead className="bg-emerald-100/70">
                  <tr>
                    <th className={thCls}>{t('magaca')}</th>
                    <th className={thCls}>{t('role')}</th>
                    <th className={thCls}>{t('branch')}</th>
                    <th className={thCls}>{t('login')}</th>
                    <th className={thCls}>{t('password')}</th>
                    <th className={`${thCls} text-right`}>{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100 bg-white">
                  {filteredUsers.map((user) => {
                    const isSelf = user._id === currentUser?._id
                    const loginOff = user.isLoginEnabled === false
                    return (
                      <tr key={user._id} className="group transition hover:bg-emerald-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-emerald-600 to-emerald-800 text-sm font-bold text-white shadow-md">
                              {(user.fullName || user.username || '?').charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-emerald-950">{user.fullName || user.username || t('unknownUser')}</div>
                              <div className="text-xs font-medium text-emerald-800">{user.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${roleStyles[user.role] || roleStyles.user}`}>
                            {roleIcon(user.role)}
                            {roleNames[user.role] || user.role}
                          </span>
                        </td>
                        <td className={tdCls}>{user.branch || <span className="text-emerald-700/70">{t('noBranchAssigned')}</span>}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => toggleLogin(user)}
                            disabled={updating || isSelf}
                            aria-pressed={!loginOff}
                            title={loginOff ? t('loginOff') : t('loginOn')}
                            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ring-1 transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              loginOff
                                ? 'bg-rose-100 text-rose-800 ring-rose-300 hover:bg-rose-200'
                                : 'bg-emerald-100 text-emerald-900 ring-emerald-300 hover:bg-emerald-200'
                            }`}
                          >
                            {loginOff ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                            {loginOff ? t('loginOff') : t('loginOn')}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => openPassword(user)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 ring-1 ring-amber-300 transition hover:bg-amber-200"
                          >
                            <KeyRound className="h-3.5 w-3.5" /> {t('resetPassword')}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setShowDetails(user)}
                              className="rounded-lg bg-emerald-50 p-2 text-emerald-800 transition hover:bg-emerald-100"
                              title={t('viewUser')}
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openEdit(user)}
                              className="rounded-lg bg-emerald-100 p-2 text-emerald-900 transition hover:bg-emerald-200"
                              title={t('editUser')}
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => navigate(`/users/${user._id}/devices`)}
                              className="rounded-lg bg-teal-100 p-2 text-teal-900 transition hover:bg-teal-200"
                              title={t('loginDevices')}
                            >
                              <Monitor className="h-4 w-4" />
                            </button>
                            {!isSelf && (
                              <button
                                onClick={() => handleDelete(user._id)}
                                className="rounded-lg bg-rose-100 p-2 text-rose-800 transition hover:bg-rose-200"
                                title={t('deleteUser')}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ============ CREATE MODAL ============ */}
      {showCreateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl shadow-emerald-950/30">
            <div className="flex items-center justify-between border-b border-emerald-200 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md">
                  <Plus className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-emerald-950">{t('addNewUser')}</h3>
              </div>
            </div>
            <form onSubmit={handleSubmit(onSubmitCreate)} className="space-y-4 p-6">
              <div>
                <label className={labelCls}>{t('fullNameLabel')}</label>
                <Controller name="fullName" control={control} render={({ field }) => <input {...field} className={inputCls} placeholder={t('fullNamePlaceholder')} />} />
              </div>
              <div>
                <label className={labelCls}>{t('username')}</label>
                <Controller name="username" control={control} render={({ field }) => <input {...field} className={errors.username ? `${inputCls} border-rose-400 focus:border-rose-500 focus:ring-rose-500/25` : inputCls} />} />
                {errors.username && <p className="mt-1 text-xs font-semibold text-rose-700">{errors.username.message}</p>}
              </div>
              <div>
                <label className={labelCls}>{t('emailLabel')}</label>
                <Controller name="email" control={control} render={({ field }) => <input {...field} type="email" className={errors.email ? `${inputCls} border-rose-400 focus:border-rose-500 focus:ring-rose-500/25` : inputCls} placeholder={t('emailPlaceholder')} />} />
                {errors.email && <p className="mt-1 text-xs font-semibold text-rose-700">{errors.email.message}</p>}
              </div>
              <div>
                <label className={labelCls}>{t('passwordLabel')}</label>
                <Controller name="password" control={control} render={({ field }) => <input {...field} type="password" className={errors.password ? `${inputCls} border-rose-400 focus:border-rose-500 focus:ring-rose-500/25` : inputCls} placeholder={t('passwordPlaceholder')} />} />
                {errors.password && <p className="mt-1 text-xs font-semibold text-rose-700">{errors.password.message}</p>}
              </div>
              <div>
                <label className={labelCls}>{t('roleLabel')}</label>
                <Controller name="role" control={control} render={({ field }) => (
                  <select {...field} className={inputCls}>
                    <option value="student">{t('student')}</option>
                    <option value="teacher">{t('teacher')}</option>
                  </select>
                )} />
              </div>
              <div>
                <label className={labelCls}>{t('branchLabel')}</label>
                <Controller name="branch" control={control} render={({ field }) => <input {...field} className={inputCls} placeholder={t('branchPlaceholder')} />} />
              </div>
              <div className="flex justify-end gap-2.5 border-t border-emerald-200 pt-4">
                <button type="button" onClick={() => setShowCreateForm(false)} className="rounded-xl border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100">{t('cancelBtn')}</button>
                <button type="submit" disabled={creating} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300">
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}{t('createUser')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============ EDIT MODAL ============ */}
      {showEditForm && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl shadow-emerald-950/30">
            <div className="flex items-center justify-between border-b border-emerald-200 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md">
                  <Edit className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-emerald-950">{t('editUser')}</h3>
              </div>
            </div>
            <form onSubmit={handleEditSubmit(onSubmitUpdate)} className="space-y-4 p-6">
              <div>
                <label className={labelCls}>{t('fullNameLabel')}</label>
                <Controller name="fullName" control={editControl} render={({ field }) => <input {...field} className={inputCls} />} />
              </div>
              <div>
                <label className={labelCls}>{t('username')}</label>
                <Controller name="username" control={editControl} render={({ field }) => <input {...field} className={editErrors.username ? `${inputCls} border-rose-400` : inputCls} />} />
                {editErrors.username && <p className="mt-1 text-xs font-semibold text-rose-700">{editErrors.username.message}</p>}
              </div>
              <div>
                <label className={labelCls}>{t('emailLabel')}</label>
                <Controller name="email" control={editControl} render={({ field }) => <input {...field} type="email" className={editErrors.email ? `${inputCls} border-rose-400` : inputCls} />} />
                {editErrors.email && <p className="mt-1 text-xs font-semibold text-rose-700">{editErrors.email.message}</p>}
              </div>
              <div>
                <label className={labelCls}>{t('roleLabel')}</label>
                <Controller name="role" control={editControl} render={({ field }) => (
                  <select {...field} className={inputCls}>
                    <option value="student">{t('student')}</option>
                    <option value="teacher">{t('teacher')}</option>
                  </select>
                )} />
              </div>
              <div>
                <label className={labelCls}>{t('branchLabel')}</label>
                <Controller name="branch" control={editControl} render={({ field }) => <input {...field} className={inputCls} />} />
              </div>
              <div className="flex justify-end gap-2.5 border-t border-emerald-200 pt-4">
                <button type="button" onClick={() => { setShowEditForm(false); clearSelectedUser() }} className="rounded-xl border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100">{t('cancelBtn')}</button>
                <button type="submit" disabled={updating} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900 disabled:from-emerald-300 disabled:to-emerald-300">
                  {updating && <Loader2 className="h-4 w-4 animate-spin" />}{t('updateUser')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============ PASSWORD MODAL ============ */}
      {showPasswordModal && passwordUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl shadow-emerald-950/30">
            <div className="flex items-center justify-between border-b border-emerald-200 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-white shadow-md">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-emerald-950">{t('resetPassword')}</h3>
              </div>
            </div>
            <div className="space-y-4 p-6">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3">
                <p className="text-sm font-semibold text-emerald-950">{passwordUser.fullName || passwordUser.username}</p>
                <p className="text-xs font-medium text-emerald-800">{passwordUser.email}</p>
              </div>
              <div>
                <label className={labelCls}>{t('newPassword')}</label>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('confirmPassword')}</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputCls} />
              </div>
              {passwordError && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">{passwordError}</p>}
              <div className="flex justify-end gap-2.5 border-t border-emerald-200 pt-4">
                <button onClick={() => setShowPasswordModal(false)} className="rounded-xl border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100">{t('cancelBtn')}</button>
                <button onClick={submitPassword} disabled={updating} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-amber-600 to-amber-700 px-5 py-2 text-sm font-bold text-white shadow-md shadow-amber-700/25 transition hover:from-amber-700 hover:to-amber-800 disabled:from-amber-300 disabled:to-amber-300">
                  {updating && <Loader2 className="h-4 w-4 animate-spin" />}{t('save')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============ DETAILS MODAL ============ */}
      {showDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl shadow-emerald-950/30">
            <div className="flex items-center justify-between border-b border-emerald-200 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md">
                  <Eye className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-emerald-950">{t('viewUser')}</h3>
              </div>
            </div>
            <div className="space-y-2 p-6">
              {[
                [t('fullNameLabel'), showDetails.fullName || showDetails.username || t('unknownUser')],
                [t('username'), showDetails.username],
                [t('email'), showDetails.email],
                [t('role'), roleNames[showDetails.role] || showDetails.role],
                [t('branch'), showDetails.branch || t('noBranchAssigned')],
                [t('login'), showDetails.isLoginEnabled === false ? t('loginOff') : t('loginOn')],
              ].map(([label, value], i) => (
                <div key={i} className="flex items-start justify-between gap-3 border-b border-emerald-100 py-2 last:border-0">
                  <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">{label}</span>
                  <span className="text-sm font-semibold text-emerald-950 text-right">{value}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2.5 border-t border-emerald-200 px-6 py-4">
              <button onClick={() => setShowDetails(null)} className="rounded-xl border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100">{t('close')}</button>
              <button onClick={() => { setShowDetails(null); navigate(`/users/${showDetails._id}/devices`) }} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal-600 to-teal-700 px-4 py-2 text-sm font-bold text-white shadow-md shadow-teal-700/25 transition hover:from-teal-700 hover:to-teal-800">
                <Monitor className="h-4 w-4" /> {t('loginDevices')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default UserManagement