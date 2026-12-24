import { useState, useEffect, useCallback } from 'react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};
import { toast } from 'react-toastify';
import axios from '../../config/axios';
import {
  Calendar, Clock, Plus, Search, Filter, X, Save, Trash2,
  Edit, CheckCircle, AlertCircle, ChevronDown, Loader2,
  Users, CalendarDays, ChevronLeft, ChevronRight, Eye,
  Phone, User, MessageSquare, RefreshCw,
} from 'lucide-react';

const TIME_SLOTS = [
  { value: 'subaxnimo', label: 'timeSlotMorning' },
  { value: 'duhurnimo', label: 'timeSlotNoon' },
  { value: 'galabnimo', label: 'timeSlotAfternoon' },
  { value: 'fiidnimo', label: 'timeSlotEvening' },
  { value: 'habeenimo', label: 'timeSlotNight' },
  { value: 'custom', label: 'timeSlotCustom' },
];

const STATUS_OPTIONS = [
  { value: 'sugaya', label: 'appointmentStatusPending' },
  { value: 'la_dhammeeyay', label: 'appointmentStatusCompleted' },
  { value: 'dib_loogu_dhigay', label: 'appointmentStatusRescheduled' },
  { value: 'la_baajiyay', label: 'appointmentStatusCancelled' },
  { value: 'la_seegay', label: 'appointmentStatusMissed' },
];

const formatDate = (date) => {
  if (!date) return '—';
  const d = new Date(date);
  return d.toLocaleDateString('en-GB');
};

const statusBadge = (status, t) => {
  const styles = {
    sugaya: 'bg-amber-100 text-amber-800',
    la_dhammeeyay: 'bg-emerald-100 text-emerald-800',
    dib_loogu_dhigay: 'bg-emerald-100 text-emerald-800',
    la_baajiyay: 'bg-rose-100 text-rose-800',
    la_seegay: 'bg-slate-100 text-slate-800',
  };
  const labels = {
    sugaya: t('sfAppointmentStatusPending'),
    la_dhammeeyay: t('sfAppointmentStatusCompleted'),
    dib_loogu_dhigay: t('sfAppointmentStatusRescheduled'),
    la_baajiyay: t('sfAppointmentStatusCancelled'),
    la_seegay: t('sfAppointmentStatusMissed'),
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${styles[status] || styles.sugaya}`}>
      {labels[status] || status}
    </span>
  );
};

export default function XasuustaBallamaha() {
  const { t, language } = useTeacherLanguage();
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [appointments, setAppointments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const [filters, setFilters] = useState({
    classId: '',
    status: '',
  });

  const [form, setForm] = useState({
    classId: '',
    studentId: '',
    billingMonth: '',
    billingYear: new Date().getFullYear(),
    appointmentDate: new Date().toISOString().split('T')[0],
    appointmentTime: '8:00',
    timeSlot: 'subaxnimo',
    customTime: '',
    notes: '',
  });

  const [editForm, setEditForm] = useState({
    appointmentDate: '',
    appointmentTime: '',
    timeSlot: '',
    customTime: '',
    notes: '',
    status: '',
  });

  useEffect(() => {
    axios.get('/student-fees/appointments/classes').then((res) => setClasses(res.data.classes || [])).catch(() => {});
  }, []);

  const fetchAppointments = useCallback(async (pageNum = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(pageNum), limit: '50' });
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== '' && value !== false && value !== null) params.append(key, String(value));
      });
      const res = await axios.get(`/student-fees/appointments?${params.toString()}`);
      setAppointments(res.data.appointments || []);
      setTotal(res.data.total || 0);
      setPage(res.data.page || 1);
      setTotalPages(res.data.totalPages || 0);
    } catch (error) {
      toast.error(apiErr(error, t('appointmentError') || 'Balamaha lama soo saari karin'));
    } finally {
      setLoading(false);
    }
  }, [filters, t]);

  useEffect(() => {
    fetchAppointments(1);
  }, [fetchAppointments]);

  const fetchStudents = async (classId) => {
    if (!classId) {
      setStudents([]);
      return;
    }
    setLoadingStudents(true);
    try {
      const res = await axios.get(`/student-fees/appointments/students?classId=${classId}`);
      setStudents(res.data.students || []);
    } catch (error) {
      toast.error(apiErr(error, t('studentError') || 'Ardayda lama soo saari karin'));
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleClassChange = (classId) => {
    setForm((prev) => ({ ...prev, classId, studentId: '' }));
    fetchStudents(classId);
  };

  const handleCreateAppointment = async () => {
    if (!form.classId) {
      toast.error(t('sfSelectClass') || 'Fadlan dooro fasalka');
      return;
    }
    if (!form.studentId) {
      toast.error(t('selectStudent') || 'Fadlan dooro ardayga');
      return;
    }
    if (!form.appointmentDate) {
      toast.error(t('selectDate') || 'Fadlan dooro taariikhda');
      return;
    }
    if (form.timeSlot === 'custom' && !form.customTime) {
      toast.error(t('customTimeRequired') || 'Waqti gaar ah waa loo baahan yahay');
      return;
    }
    setCreating(true);
    try {
      const res = await axios.post('/student-fees/appointments', {
        studentId: form.studentId,
        classId: form.classId,
        billingMonth: new Date().getMonth() + 1,
        billingYear: form.billingYear,
        appointmentDate: form.appointmentDate,
        appointmentTime: form.timeSlot === 'custom' ? form.customTime : getTimeSlotTime(form.timeSlot),
        timeSlot: form.timeSlot,
        customTime: form.timeSlot === 'custom' ? form.customTime : '',
        notes: form.notes,
      });
      toast.success(res.data.message);
      setShowCreateModal(false);
      resetForm();
      fetchAppointments(1);
    } catch (error) {
      toast.error(apiErr(error, t('appointmentError') || 'Ballanta lama abuurin karin'));
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateAppointment = async () => {
    if (!editForm.appointmentDate) {
      toast.error(t('selectDate') || 'Fadlan dooro taariikhda');
      return;
    }
    if (editForm.timeSlot === 'custom' && !editForm.customTime) {
      toast.error(t('customTimeRequired') || 'Waqti gaar ah waa loo baahan yahay');
      return;
    }
    setCreating(true);
    try {
      const res = await axios.put(`/student-fees/appointments/${selectedAppointment._id}`, {
        appointmentDate: editForm.appointmentDate,
        appointmentTime: editForm.timeSlot === 'custom' ? editForm.customTime : getTimeSlotTime(editForm.timeSlot),
        timeSlot: editForm.timeSlot,
        customTime: editForm.timeSlot === 'custom' ? editForm.customTime : '',
        notes: editForm.notes,
        status: editForm.status,
      });
      toast.success(res.data.message);
      setShowEditModal(false);
      setSelectedAppointment(null);
      setEditForm({ appointmentDate: '', appointmentTime: '', timeSlot: '', customTime: '', notes: '', status: '' });
      fetchAppointments(page);
    } catch (error) {
      toast.error(apiErr(error, t('appointmentError') || 'Ballanta lama cusboonaysiin karin'));
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (appointment, newStatus) => {
    try {
      const res = await axios.put(`/student-fees/appointments/${appointment._id}`, { status: newStatus });
      toast.success(res.data.message);
      fetchAppointments(page);
    } catch (error) {
      toast.error(apiErr(error, t('appointmentError') || 'Xaaladda lama beddelin karin'));
    }
  };

  const handleDeleteAppointment = async (id) => {
    if (!window.confirm(t('deleteConfirm') || 'Ma hubtaa?')) return;
    try {
      const res = await axios.delete(`/student-fees/appointments/${id}`);
      toast.success(res.data.message);
      fetchAppointments(page);
    } catch (error) {
      toast.error(apiErr(error, t('appointmentError') || 'Ballanta lama tirti karin'));
    }
  };

  const handleEdit = (appointment) => {
    setSelectedAppointment(appointment);
    setEditForm({
      appointmentDate: new Date(appointment.appointmentDate).toISOString().split('T')[0],
      appointmentTime: appointment.appointmentTime,
      timeSlot: appointment.timeSlot,
      customTime: appointment.customTime || '',
      notes: appointment.notes || '',
      status: appointment.status,
    });
    setShowEditModal(true);
  };

  const handleViewDetails = (appointment) => {
    setSelectedAppointment(appointment);
    setShowDetailsModal(true);
  };

  const resetForm = () => {
    setForm({
      classId: '',
      studentId: '',
      billingMonth: '',
      billingYear: new Date().getFullYear(),
      appointmentDate: new Date().toISOString().split('T')[0],
      appointmentTime: '8:00',
      timeSlot: 'subaxnimo',
      customTime: '',
      notes: '',
    });
    setStudents([]);
  };

  const getTimeSlotTime = (slot) => {
    const times = {
      subaxnimo: '8:00',
      duhurnimo: '13:00',
      galabnimo: '16:30',
      fiidnimo: '19:00',
      habeenimo: '20:30',
    };
    return times[slot] || '8:00';
  };

  const filteredAppointments = appointments.filter((a) => {
    if (filters.classId && String(a.class?._id) !== String(filters.classId)) return false;
    if (filters.status && a.status !== filters.status) return false;
    return true;
  });

  return (
    <div dir={dir} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('sfXasuustaBallamahaTitle')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('xasuustaBallamahaDesc') || 'Maamul oo la soco ballamaha lacag-bixinta ee sugaya.'}</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:brightness-110"
        >
          <Plus className="h-4 w-4" /> {t('sfAddAppointment')}
        </button>
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="mb-4 text-lg font-bold text-slate-900">{t('sfAddAppointmentTitle')}</h3>
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAppointmentClass')}</label>
                <select
                  value={form.classId}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  <option value="">{t('sfAppointmentClassPlaceholder')}</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAppointmentStudent')}</label>
                {loadingStudents ? (
                  <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> {t('loading')}</div>
                ) : (
                  <select
                    value={form.studentId}
                    onChange={(e) => setForm((prev) => ({ ...prev, studentId: e.target.value }))}
                    disabled={!form.classId}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:opacity-50"
                  >
                    <option value="">{t('sfAppointmentStudentPlaceholder')}</option>
                    {students.map((s) => (
                      <option key={s._id} value={s._id}>{s.fullname} ({s.studentId || ''})</option>
                    ))}
                  </select>
                )}
                {!form.classId && <p className="mt-1 text-xs text-slate-500">{t('selectClassFirst') || 'Dooro fasalka hore'}</p>}
                {form.classId && students.length === 0 && !loadingStudents && <p className="mt-1 text-xs text-amber-600">{t('noStudentsInClass') || 'Ardayda fasalkan ma jirto'}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAppointmentDate')}</label>
                  <input
                    type="date"
                    value={form.appointmentDate}
                    onChange={(e) => setForm((prev) => ({ ...prev, appointmentDate: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAppointmentTimeSlot')}</label>
                  <select
                    value={form.timeSlot}
                    onChange={(e) => setForm((prev) => ({ ...prev, timeSlot: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot.value} value={slot.value}>{t(slot.label)}</option>
                    ))}
                  </select>
                </div>
              </div>
              {form.timeSlot === 'custom' && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfCustomTime')}</label>
                  <input
                    type="time"
                    value={form.customTime}
                    onChange={(e) => setForm((prev) => ({ ...prev, customTime: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
              )}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAppointmentNotes')}</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                  rows={3}
                  placeholder={t('sfAppointmentNotesPlaceholder')}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => { setShowCreateModal(false); resetForm(); }}
                className="rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                {t('cancelBtn') || 'Ka noqo'}
              </button>
              <button
                onClick={handleCreateAppointment}
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {t('sfSaveAppointment')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditModal && selectedAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="mb-4 text-lg font-bold text-slate-900">{t('sfEditAppointment')}</h3>
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAppointmentDate')}</label>
                <input
                  type="date"
                  value={editForm.appointmentDate}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, appointmentDate: e.target.value }))}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAppointmentTimeSlot')}</label>
                <select
                  value={editForm.timeSlot}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, timeSlot: e.target.value }))}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot.value} value={slot.value}>{t(slot.label)}</option>
                  ))}
                </select>
              </div>
              {editForm.timeSlot === 'custom' && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfCustomTime')}</label>
                  <input
                    type="time"
                    value={editForm.customTime}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, customTime: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
              )}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfStatusFilter')}</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>{t(s.label)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfAppointmentNotes')}</label>
                <textarea
                  value={editForm.notes}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                  rows={3}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => { setShowEditModal(false); setSelectedAppointment(null); }}
                className="rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                {t('cancelBtn') || 'Ka noqo'}
              </button>
              <button
                onClick={handleUpdateAppointment}
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {t('saveChanges') || 'Kaydi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDetailsModal && selectedAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="mb-4 text-lg font-bold text-slate-900">{t('sfViewDetails')}</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-slate-500">{t('sfAppointmentTableStudent')}</span>
                <span className="font-semibold text-slate-900">{selectedAppointment.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('sfAppointmentTableParent')}</span>
                <span className="font-semibold text-slate-900">{selectedAppointment.guardianName || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('sfAppointmentTableMonth')}</span>
                <span className="font-semibold text-slate-900">{selectedAppointment.billingMonth}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('sfAppointmentTableDate')}</span>
                <span className="font-semibold text-slate-900">{formatDate(selectedAppointment.appointmentDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('sfAppointmentTableTime')}</span>
                <span className="font-semibold text-slate-900">{selectedAppointment.appointmentTime}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('sfStatusFilter')}</span>
                {statusBadge(selectedAppointment.status, t)}
              </div>
              {selectedAppointment.notes && (
                <div>
                  <p className="text-slate-500">{t('sfAppointmentNotes')}</p>
                  <p className="mt-1 text-slate-900">{selectedAppointment.notes}</p>
                </div>
              )}
              <div className="flex justify-between text-xs text-slate-500 mt-4">
                <span>{t('createdBy')}: {selectedAppointment.createdBy}</span>
                <span>{t('createdAt')}: {formatDate(selectedAppointment.createdAt)}</span>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => { setShowDetailsModal(false); setSelectedAppointment(null); }}
                className="rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                {t('close') || 'Xir'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfFilterClass')}</label>
            <select
              value={filters.classId}
              onChange={(e) => setFilters((prev) => ({ ...prev, classId: e.target.value }))}
              className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">{t('sfFilterClass')}</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfStatusFilter')}</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">{t('sfAllStatus')}</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>{t(s.label)}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <p className="text-sm text-slate-600">
            {t('showingRows')}: <span className="font-semibold text-slate-900">{total}</span>
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="qa-table w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfAppointmentTableStudent')}</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfAppointmentTableParent')}</th>
                <th className="px-3 py-2 text-center font-semibold text-slate-600">{t('sfAppointmentTableMonth')}</th>
                <th className="px-3 py-2 text-center font-semibold text-slate-600">{t('sfAppointmentTableDate')}</th>
                <th className="px-3 py-2 text-center font-semibold text-slate-600">{t('sfAppointmentTableTime')}</th>
                <th className="px-3 py-2 text-center font-semibold text-slate-600">{t('sfStatusFilter')}</th>
                <th className="w-40 px-3 py-2 text-center font-semibold text-slate-600">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAppointments.length === 0 && !loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">{t('noAppointments') || 'Ballan ma jirto'}</td>
                </tr>
              ) : (
                filteredAppointments.map((appointment) => (
                  <tr key={appointment._id} className="hover:bg-slate-50">
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-900">{appointment.studentName}</div>
                      <div className="text-xs text-slate-500">{appointment.studentCode || ''}</div>
                    </td>
                    <td className="px-3 py-2">{appointment.guardianName || '—'}</td>
                    <td className="px-3 py-2 text-center">{appointment.billingMonth}</td>
                    <td className="px-3 py-2 text-center">{formatDate(appointment.appointmentDate)}</td>
                    <td className="px-3 py-2 text-center">{appointment.appointmentTime}</td>
                    <td className="px-3 py-2 text-center">{statusBadge(appointment.status, t)}</td>
                    <td className="px-3 py-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleViewDetails(appointment)}
                          className="inline-flex items-center justify-center rounded-lg bg-emerald-100 p-1.5 text-emerald-700 hover:bg-emerald-200"
                          title={t('sfViewDetails')}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(appointment)}
                          className="inline-flex items-center justify-center rounded-lg bg-emerald-100 p-1.5 text-emerald-700 hover:bg-emerald-200"
                          title={t('sfEditAppointment')}
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteAppointment(appointment._id)}
                          className="inline-flex items-center justify-center rounded-lg bg-rose-100 p-1.5 text-rose-700 hover:bg-rose-200"
                          title={t('sfDeleteAppointment')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="border-t border-slate-200 px-4 py-3 flex items-center justify-between">
            <p className="text-sm text-slate-600">{t('page')} {page} {t('of')} {totalPages}</p>
            <div className="flex gap-2">
              <button
                onClick={() => fetchAppointments(page - 1)}
                disabled={page === 1 || loading}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => fetchAppointments(page + 1)}
                disabled={page === totalPages || loading}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}