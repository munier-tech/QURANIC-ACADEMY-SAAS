import React, { useState, useEffect } from 'react';
import {
  Search, User, Clock, Calendar, Filter, Eye, Edit as EditIcon,
  RefreshCw, AlertCircle, CheckCircle, Plus,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useNavigate, Link } from 'react-router-dom';

const inputCls =
  'w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';

const selectCls =
  'w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-4 py-2.5 text-base font-medium text-stone-900 outline-none transition hover:border-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-100';

export default function QuranStoppedList() {
  const { t } = useTeacherLanguage();
  const navigate = useNavigate();

  const [stoppeds, setStoppeds] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    classId: '',
    startDate: '',
    endDate: '',
  });

  useEffect(() => {
    loadStoppeds();
    loadClasses();
  }, []);

  const loadStoppeds = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/quran-stopped', { params: filters });
      setStoppeds(res.data.data || []);
    } catch (err) {
      toast.error(t('studentNotFound'));
    } finally {
      setLoading(false);
    }
  };

  const loadClasses = async () => {
    try {
      const res = await axios.get('/classes/getAll');
      setClasses(res.data.classes || res.data.data || []);
    } catch (err) {
      // silently ignore
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setFilters({ search: '', classId: '', startDate: '', endDate: '' });
    loadStoppeds();
  };

  const handleRestore = async (id) => {
    if (!window.confirm(t('confirmRestore'))) return;
    try {
      await axios.patch(`/quran-stopped/${id}/restore`);
      toast.success(t('studentRestored'));
      loadStoppeds();
    } catch (err) {
      toast.error(t('saveError'));
    }
  };

  return (
    <div className="min-h-screen w-full bg-stone-50 px-3 py-4 sm:px-5 lg:px-8">
      <header className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{t('quranStopped')}</h1>
          <p className="text-stone-500">{t('quranModule')} · {t('studentOverview')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/quran/stopped/create')}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 shadow-sm ring-1 ring-stone-200 hover:bg-stone-50"
          >
            <Plus className="h-4 w-4" /> {t('createStoppedRecord') || 'New Stopped Record'}
          </button>
          <span className="text-sm font-semibold text-stone-700">
            {t('stoppedCount')} {stoppeds.length}
          </span>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        {/* Empty state */}
        {stoppeds.length === 0 && !loading && (
          <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-12 text-center">
            <User className="mx-auto mb-4 h-12 w-12 text-stone-400" />
            <h3 className="text-lg font-bold text-stone-900">{t('noStoppedStudents')}</h3>
            <p className="text-stone-500">No stopped Quran students found.</p>
          </div>
        )}

        {/* Table */}
        {stoppeds.length > 0 && (
          <div className="rounded-3xl bg-white shadow-sm ring-1 ring-stone-200 overflow-hidden">
            <table className="qa-table w-full text-left">
              <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500 border-b border-stone-200">
                <tr>
                  <th className="px-4 py-3">{t('studentLabel')}</th>
                  <th className="px-4 py-3">{t('classLabel')}</th>
                  <th className="px-4 py-3">{t('reasonLabel')}</th>
                  <th className="px-4 py-3">{t('dateLabel')}</th>
                  <th className="px-4 py-3 text-right">{t('actionsLabel')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {stoppeds.map((s, idx) => (
                  <tr key={s._id} className="hover:bg-stone-50 transition">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 font-semibold">
                          {s.student?.fullname?.charAt(0) || '?'}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-stone-900">{s.student?.fullname || '-'}</div>
                          <div className="text-xs text-stone-500">{s.student?.studentId || '-'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{s.class?.name || '-'}</td>
                    <td className="px-4 py-3 text-stone-600 line-clamp-1 max-w-xs">{s.reason || '-'}</td>
                    <td className="px-4 py-3 text-stone-600">
                      {s.stoppedDate ? new Date(s.stoppedDate).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => toast.info('View details coming soon')}
                          className="p-2 text-stone-500 hover:text-emerald-600 transition"
                          title={t('viewDetails')}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => toast.info('Edit coming soon')}
                          className="p-2 text-stone-500 hover:text-amber-600 transition"
                          title={t('editCompletion')}
                        >
                          <EditIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleRestore(s._id)}
                          className="p-2 text-stone-500 hover:text-emerald-600 transition"
                          title={t('restoreStudent')}
                        >
                          <CheckCircle className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
