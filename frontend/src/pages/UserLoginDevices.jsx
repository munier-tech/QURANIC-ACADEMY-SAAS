import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Monitor, Smartphone, Tablet, Loader2, ShieldOff, History,
  RefreshCw, Clock, Globe, CheckCircle2, XCircle,
} from 'lucide-react'
import axios from '../config/axios'
import toast from 'react-hot-toast'
import { motion } from 'framer-motion'
import { useTeacherLanguage } from '../context/TeacherLanguageContext'
import { extractApiError, translateError } from '../utils/saveToast'

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const typeIcon = (type) => {
  if (type === 'android' || type === 'iphone') return <Smartphone className="h-5 w-5 text-emerald-600" />
  if (type === 'tablet') return <Tablet className="h-5 w-5 text-emerald-600" />
  return <Monitor className="h-5 w-5 text-emerald-600" />
}

const formatDate = (value) => {
  if (!value) return '-'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString()
}

function UserLoginDevices() {
  const { t } = useTeacherLanguage()
  const { id } = useParams()
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [historyDevice, setHistoryDevice] = useState(null)
  const [historyEvents, setHistoryEvents] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await axios.get(`/auth/users/${id}/devices`)
      setUser(res.data.user || null)
      setDevices(res.data.devices || [])
    } catch (err) {
      setError(apiErr(err, 'Failed to load login devices'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id])

  const revoke = async (deviceId) => {
    if (!window.confirm(t('revokeConfirm'))) return
    setBusy(true)
    try {
      await axios.delete(`/auth/users/${id}/devices/${deviceId}`)
      toast.success(t('success'))
      await load()
    } catch (err) {
      toast.error(apiErr(err, t('errorOccurred')))
    } finally {
      setBusy(false)
    }
  }

  const revokeAll = async () => {
    if (!window.confirm(t('revokeAllConfirm'))) return
    setBusy(true)
    try {
      await axios.delete(`/auth/users/${id}/sessions`)
      toast.success(t('success'))
      await load()
    } catch (err) {
      toast.error(apiErr(err, t('errorOccurred')))
    } finally {
      setBusy(false)
    }
  }

  const openHistory = async (device) => {
    setHistoryDevice(device)
    setHistoryLoading(true)
    setHistoryEvents([])
    try {
      const res = await axios.get(`/auth/users/${id}/devices/${device._id}/history`)
      setHistoryEvents(res.data.events || [])
    } catch (err) {
      toast.error(apiErr(err, t('errorOccurred')))
    } finally {
      setHistoryLoading(false)
    }
  }

  const typeLabel = (type) => {
    const map = {
      desktop: t('deviceDesktop'),
      android: t('deviceAndroid'),
      iphone: t('deviceIphone'),
      tablet: t('deviceTablet'),
      unknown: t('deviceUnknown'),
    }
    return map[type] || t('deviceUnknown')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/users')} className="flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">
            <ArrowLeft className="h-4 w-4" /> {t('backToUsers')}
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('devicesTitle')}</h1>
            <p className="text-sm text-gray-600">{t('devicesSubtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} disabled={busy} className="flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {devices.length > 0 && (
            <button onClick={revokeAll} disabled={busy} className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
              <ShieldOff className="h-4 w-4" /> {t('revokeAllSessions')}
            </button>
          )}
        </div>
      </div>

      {user && (
        <div className="rounded-lg bg-white p-4 shadow">
          <p className="text-sm text-gray-700">
            <span className="font-semibold">{t('fullNameLabel')}:</span> {user.fullName || user.username}
          </p>
          <p className="text-sm text-gray-700">
            <span className="font-semibold">{t('branch')}:</span> {user.branch || t('noBranchAssigned')}
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
          <span className="ml-2 text-gray-600">{t('loadingDevices')}</span>
        </div>
      ) : error ? (
        <div className="rounded-lg bg-red-50 p-6 text-center text-red-600">{error}</div>
      ) : devices.length === 0 ? (
        <div className="rounded-lg bg-white py-12 text-center shadow">
          <Monitor className="mx-auto mb-3 h-12 w-12 text-gray-400" />
          <p className="text-gray-600">{t('noDevicesFound')}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {devices.map((device) => (
            <div key={device._id} className="rounded-lg bg-white p-5 shadow">
              <div className="mb-3 flex items-start justify-between">
                <div className="flex items-center gap-2">
                  {typeIcon(device.deviceType)}
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{device.deviceName || t('unknownDevice')}</p>
                    <p className="text-xs text-gray-500">{typeLabel(device.deviceType)}</p>
                  </div>
                </div>
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ${device.sessionRevoked ? 'bg-gray-200 text-gray-700' : 'bg-emerald-100 text-emerald-800'}`}>
                  {device.sessionRevoked ? t('revoked') : t('active')}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-gray-600">
                <p><Clock className="mr-1 inline h-3.5 w-3.5" /> {t('lastSeen')}: {formatDate(device.lastSeen)}</p>
                <p><Globe className="mr-1 inline h-3.5 w-3.5" /> {t('recentIps')}: {(device.recentIps || []).join(', ') || '-'}</p>
                <div className="flex items-center gap-3 pt-1">
                  <span className="flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> {device.successCount || 0}</span>
                  <span className="flex items-center gap-1 text-red-600"><XCircle className="h-3.5 w-3.5" /> {device.failureCount || 0}</span>
                </div>
                {device.lastResult === 'failed' && device.lastFailureReason && (
                  <p className="text-red-600">{t('lastFailureReason')}: {device.lastFailureReason}</p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2">
                <button onClick={() => openHistory(device)} className="flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
                  <History className="h-3.5 w-3.5" /> {t('deviceHistory')}
                </button>
                {!device.sessionRevoked && (
                  <button onClick={() => revoke(device._id)} disabled={busy} className="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50">
                    <ShieldOff className="h-3.5 w-3.5" /> {t('revokeDevice')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {historyDevice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setHistoryDevice(null)}>
          <div className="max-h-[80vh] w-full max-w-2xl overflow-auto rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">{t('deviceHistory')}</h3>
              <button onClick={() => setHistoryDevice(null)} className="text-gray-500 hover:text-gray-700">✕</button>
            </div>
            <div className="p-6">
              {historyLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                </div>
              ) : historyEvents.length === 0 ? (
                <p className="py-8 text-center text-gray-600">{t('loginHistoryEmpty')}</p>
              ) : (
                <table className="qa-table w-full text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2 text-left">{t('lastSeen')}</th>
                      <th className="px-3 py-2 text-left">{t('recentIps')}</th>
                      <th className="px-3 py-2 text-left">{t('deviceType')}</th>
                      <th className="px-3 py-2 text-left">{t('lastResult')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {historyEvents.map((e) => (
                      <tr key={e._id}>
                        <td className="px-3 py-2 text-gray-700">{formatDate(e.timestamp)}</td>
                        <td className="px-3 py-2 text-gray-700">{e.ip || '-'}</td>
                        <td className="px-3 py-2 text-gray-700">{typeLabel(e.deviceType)}</td>
                        <td className={`px-3 py-2 font-medium ${e.success ? 'text-emerald-700' : 'text-red-600'}`}>
                          {e.success ? t('success') : `${t('failed')}${e.failureReason ? ` (${e.failureReason})` : ''}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  )
}

export default UserLoginDevices
