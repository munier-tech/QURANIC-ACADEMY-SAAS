import React, { useState, useEffect } from 'react';
import {
  User, Eye, Edit as EditIcon, CheckCircle, Plus, UserX,
} from 'lucide-react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useLocation, useNavigate } from 'react-router-dom';
import QuranStoppedCreate from './QuranStoppedCreate';

/* ----------------------------- shared styles ----------------------------- */
const cardCls = 'rounded-2xl border border-[#E9E4F2] bg-white';
const thCls = 'px-4 py-3 text-left text-sm font-bold uppercase tracking-wide text-[#6E6782]';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

export default function QuranStoppedList() {
  const { t } = useTeacherLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [stoppeds, setStoppeds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(() => Boolean(location.state?.openCreateStoppedModal));
  const [filters, setFilters] = useState({
    search: '',
    classId: '',
    startDate: '',
    endDate: '',
  });

  useEffect(() => {
    loadStoppeds();
  }, []);

  useEffect(() => {
    if (location.state?.openCreateStoppedModal) {
      navigate('/quran/stopped', { replace: true, state: null });
    }
  }, [location.state?.openCreateStoppedModal, navigate]);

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
    <div className="min-h-screen w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <UserX className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
                  {t('quranStopped')}
                </h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">
                  {t('quranModule')} · {t('studentOverview')}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#F3EFFA] px-4 py-2 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                {t('stoppedCount')} {stoppeds.length}
              </span>
              <button
                onClick={() => setShowCreateModal(true)}
                className={primaryBtnCls}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('createStoppedRecord') || 'New Stopped Record'}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-6xl space-y-6">
          {/* Empty state */}
          {stoppeds.length === 0 && !loading && (
            <section className={`${cardCls} p-6 text-center`}>
              <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <User className="h-8 w-8" aria-hidden="true" />
              </span>
              <h3 className="mb-1 text-lg font-bold text-[#1F1B2E]">{t('noStoppedStudents')}</h3>
              <p className="text-base text-[#6E6782]">No stopped Quran students found.</p>
            </section>
          )}

          {/* Loading state */}
          {loading && stoppeds.length === 0 && (
            <section className={`${cardCls} p-6 text-center`} role="status">
              <span className="mx-auto inline-block h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-[#6D4AA8]" />
              <p className="mt-4 text-base font-medium text-[#6E6782]">Loading…</p>
            </section>
          )}

          {/* Table */}
          {stoppeds.length > 0 && (
            <section className={`${cardCls} overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E4F2] px-5 py-4">
                <h2 className="text-xl font-bold text-[#1F1B2E]">{t('quranStopped')}</h2>
                <span className="rounded-full bg-[#F3EFFA] px-3 py-1 text-sm font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                  {stoppeds.length}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="qa-table w-full text-left text-base">
                  <thead className="bg-[#F3EFFA]">
                    <tr>
                      <th className={thCls}>{t('studentLabel')}</th>
                      <th className={thCls}>{t('classLabel')}</th>
                      <th className={thCls}>{t('reasonLabel')}</th>
                      <th className={thCls}>{t('dateLabel')}</th>
                      <th className={`${thCls} text-right`}>{t('actionsLabel')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E4F2]">
                    {stoppeds.map((s, idx) => (
                      <tr key={s._id} className="transition-colors hover:bg-[#F3EFFA]/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-base font-bold text-white">
                              {s.student?.fullname?.charAt(0) || '?'}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-base font-semibold text-[#1F1B2E]">
                                {s.student?.fullname || '-'}
                              </div>
                              <div className="truncate text-sm text-[#6E6782]">
                                {s.student?.studentId || '-'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-base text-[#6E6782]">{s.class?.name || '-'}</td>
                        <td className="max-w-xs truncate px-4 py-3 text-base text-[#6E6782]" title={s.reason || ''}>
                          {s.reason || '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-base text-[#6E6782]">
                          {s.stoppedDate ? new Date(s.stoppedDate).toLocaleDateString() : '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              onClick={() => toast.info('View details coming soon')}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6D4AA8] transition hover:bg-[#F3EFFA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8]/40"
                              title={t('viewDetails')}
                              aria-label={t('viewDetails')}
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              onClick={() => toast.info('Edit coming soon')}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6D4AA8] transition hover:bg-[#F3EFFA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8]/40"
                              title={t('editCompletion')}
                              aria-label={t('editCompletion')}
                            >
                              <EditIcon className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              onClick={() => handleRestore(s._id)}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-emerald-600 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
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
      {showCreateModal && (
        <QuranStoppedCreate
          modal
          onClose={() => setShowCreateModal(false)}
          onCreated={loadStoppeds}
        />
      )}
    </div>
  );
}
