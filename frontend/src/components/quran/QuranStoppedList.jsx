import React, { useState, useEffect } from 'react';
import {
  User, Eye, Edit as EditIcon, CheckCircle, Plus, UserX,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useNavigate } from 'react-router-dom';

/* ----------------------------- shared styles ----------------------------- */
const STAR_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23fcd34d' stroke-opacity='.25' stroke-width='1'%3E%3Cpath d='M32 6l7 15 15-7-7 15 15 7-15 7 7 15-15-7-7 15-7-15-15 7 7-15-15-7 15-7-7-15 15 7z'/%3E%3C/g%3E%3C/svg%3E")`;

const cardCls = 'rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6';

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
    <div className="min-h-screen w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: STAR_PATTERN }} aria-hidden="true" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
              <UserX className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {t('quranStopped')}
              </h1>
              <p className="mt-2 text-sm text-emerald-100 sm:text-base">
                {t('quranModule')} · {t('studentOverview')}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
              {t('stoppedCount')} {stoppeds.length}
            </span>
            <button
              onClick={() => navigate('/quran/stopped/create')}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 md:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('createStoppedRecord') || 'New Stopped Record'}
            </button>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        <div className="mx-auto w-full max-w-6xl space-y-6">
          {/* Empty state — floats over the hero */}
          {stoppeds.length === 0 && !loading && (
            <section className={`${cardCls} relative z-10 -mt-12 text-center shadow-xl sm:-mt-14`}>
              <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 ring-1 ring-emerald-200">
                <User className="h-8 w-8" aria-hidden="true" />
              </span>
              <h3 className="mb-1 text-lg font-bold text-slate-900">{t('noStoppedStudents')}</h3>
              <p className="text-sm text-slate-600">No stopped Quran students found.</p>
            </section>
          )}

          {/* Loading state — floats over the hero */}
          {loading && stoppeds.length === 0 && (
            <section className={`${cardCls} relative z-10 -mt-12 text-center shadow-xl sm:-mt-14`} role="status">
              <span className="mx-auto inline-block h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-emerald-600" />
              <p className="mt-4 font-medium text-slate-600">Loading…</p>
            </section>
          )}

          {/* Table — floats over the hero */}
          {stoppeds.length > 0 && (
            <section className={`${cardCls} relative z-10 -mt-12 overflow-hidden p-0 shadow-xl sm:-mt-14 sm:p-0`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900">{t('quranStopped')}</h2>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                  {stoppeds.length}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="qa-table w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">{t('studentLabel')}</th>
                      <th className="px-4 py-3">{t('classLabel')}</th>
                      <th className="px-4 py-3">{t('reasonLabel')}</th>
                      <th className="px-4 py-3">{t('dateLabel')}</th>
                      <th className="px-4 py-3 text-right">{t('actionsLabel')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stoppeds.map((s, idx) => (
                      <tr key={s._id} className="transition-colors hover:bg-emerald-50/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-rose-600 font-bold text-white">
                              {s.student?.fullname?.charAt(0) || '?'}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-slate-900">
                                {s.student?.fullname || '-'}
                              </div>
                              <div className="truncate text-xs text-slate-500">
                                {s.student?.studentId || '-'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{s.class?.name || '-'}</td>
                        <td className="max-w-xs truncate px-4 py-3 text-slate-700" title={s.reason || ''}>
                          {s.reason || '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {s.stoppedDate ? new Date(s.stoppedDate).toLocaleDateString() : '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              onClick={() => toast.info('View details coming soon')}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                              title={t('viewDetails')}
                              aria-label={t('viewDetails')}
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              onClick={() => toast.info('Edit coming soon')}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                              title={t('editCompletion')}
                              aria-label={t('editCompletion')}
                            >
                              <EditIcon className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              onClick={() => handleRestore(s._id)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                              title={t('restoreStudent')}
                              aria-label={t('restoreStudent')}
                            >
                              <CheckCircle className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}