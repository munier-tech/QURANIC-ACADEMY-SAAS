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
  Search, Filter, X, ChevronDown, Download, FileText,
  Loader2, Users, Calendar, ArrowDown, ArrowUp, Eye,
  DollarSign, CreditCard, AlertCircle, CheckCircle,
} from 'lucide-react';

const statusOptions = [
  { value: 'dhammaan', label: 'allStatus' },
  { value: 'bixiyey', label: 'paidStatus' },
  { value: 'qayb_bixin', label: 'partialStatus' },
  { value: 'aan_bixin', label: 'unpaidStatus' },
  { value: 'ka_dhaaf', label: 'waivedStatus' },
];

const sortOptions = [
  { value: 'bisha_cusub', label: 'sortNewest' },
  { value: 'bisha_hore', label: 'sortOldest' },
  { value: 'daynta_ugu_badan', label: 'sortHighestDebt' },
  { value: 'daynta_ugu_yar', label: 'sortLowestDebt' },
  { value: 'arday_a_z', label: 'sortNameAsc' },
  { value: 'arday_z_a', label: 'sortNameDesc' },
];

const shiftOptions = [
  { value: '', label: 'allShifts' },
  { value: 'morning', label: 'morningShift' },
  { value: 'afternoon', label: 'afternoonShift' },
  { value: 'evening', label: 'eveningShift' },
];

const formatCurrency = (amount) => {
  if (!amount && amount !== 0) return '—';
  return Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export default function WarbixintaArdayda() {
  const { t, language } = useTeacherLanguage();
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const [showSearchModal, setShowSearchModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [classes, setClasses] = useState([]);

  const [filters, setFilters] = useState({
    shift: '',
    classId: '',
    status: 'dhammaan',
    month: '',
    dateFrom: '',
    dateTo: '',
    studentSearch: '',
    debtOnly: false,
    balanceOnly: false,
    sort: 'bisha_cusub',
  });

  useEffect(() => {
    axios.get('/student-fees/classes').then((res) => setClasses(res.data.classes || [])).catch(() => {});
  }, []);

  const fetchStudents = useCallback(async (pageNum = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(pageNum), limit: '50' });
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== '' && value !== false && value !== null) params.append(key, String(value));
      });
      const res = await axios.get(`/student-fees/search?${params.toString()}`);
      setStudents(res.data.students || []);
      setTotal(res.data.total || 0);
      setPage(res.data.page || 1);
      setTotalPages(res.data.totalPages || 0);
    } catch (error) {
      toast.error(apiErr(error, t('searchError') || 'Raadinta fashilantay'));
    } finally {
      setLoading(false);
    }
  }, [filters, t]);

  useEffect(() => {
    fetchStudents(1);
  }, [fetchStudents]);

  const handleSearch = () => {
    fetchStudents(1);
    setShowSearchModal(false);
  };

  const handleReset = () => {
    setFilters({
      shift: '',
      classId: '',
      status: 'dhammaan',
      month: '',
      dateFrom: '',
      dateTo: '',
      studentSearch: '',
      debtOnly: false,
      balanceOnly: false,
      sort: 'bisha_cusub',
    });
  };

  return (
    <div dir={dir} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('sfWarbixintaArdaydaTitle')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('warbixintaArdaydaDesc') || 'Raadi iyo maamul warbixinta lacag-bixinta ardayga.'}</p>
        </div>
        <button
          onClick={() => setShowSearchModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:brightness-110"
        >
          <Search className="h-4 w-4" /> {t('sfSearchBtn')}
        </button>
      </div>

      {showSearchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="mb-4 text-lg font-bold text-slate-900">{t('sfSearchTitle')}</h3>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfShiftFilter')}</label>
                  <select
                    value={filters.shift}
                    onChange={(e) => setFilters((prev) => ({ ...prev, shift: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  >
                    {shiftOptions.map((s) => (
                      <option key={s.value} value={s.value}>{t(s.label)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfClassFilter')}</label>
                  <select
                    value={filters.classId}
                    onChange={(e) => setFilters((prev) => ({ ...prev, classId: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  >
                    <option value="">{t('sfAllClassesFilter')}</option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfStatusFilter')}</label>
                  <select
                    value={filters.status}
                    onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  >
                    {statusOptions.map((s) => (
                      <option key={s.value} value={s.value}>{t(s.label)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfMonthFilter')}</label>
                  <input
                    type="month"
                    value={filters.month}
                    onChange={(e) => setFilters((prev) => ({ ...prev, month: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfDateFromFilter')}</label>
                  <input
                    type="date"
                    value={filters.dateFrom}
                    onChange={(e) => setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfDateToFilter')}</label>
                  <input
                    type="date"
                    value={filters.dateTo}
                    onChange={(e) => setFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
                    className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('studentSearchLabel') || 'Raadi Arday'}</label>
                <input
                  type="text"
                  placeholder={t('studentSearchPlaceholder') || 'Raadi magaca, koodh ama waalid...'}
                  value={filters.studentSearch}
                  onChange={(e) => setFilters((prev) => ({ ...prev, studentSearch: e.target.value }))}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="debtOnly"
                    checked={filters.debtOnly}
                    onChange={(e) => setFilters((prev) => ({ ...prev, debtOnly: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="debtOnly" className="text-sm font-semibold text-slate-700">{t('sfDebtOnlyFilter')}</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="balanceOnly"
                    checked={filters.balanceOnly}
                    onChange={(e) => setFilters((prev) => ({ ...prev, balanceOnly: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="balanceOnly" className="text-sm font-semibold text-slate-700">{t('sfBalanceOnlyFilter')}</label>
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfSortFilter')}</label>
                <select
                  value={filters.sort}
                  onChange={(e) => setFilters((prev) => ({ ...prev, sort: e.target.value }))}
                  className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                >
                  {sortOptions.map((s) => (
                    <option key={s.value} value={s.value}>{t(s.label)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={handleReset}
                className="rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                <X className="h-4 w-4 mr-1" /> {t('sfResetFilters')}
              </button>
              <button
                onClick={handleSearch}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} {t('sfApplyFilters') || 'Raadi'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {t('showingResults') || 'Natiijada'}: <span className="font-semibold text-slate-900">{total}</span> {t('sfStudentsCount') || 'arday'}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowSearchModal(true)}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <Filter className="h-4 w-4" /> {t('sfSearchBtn')}
              </button>
              <button className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-4 py-2 text-sm font-bold text-white shadow-md">
                <FileText className="h-4 w-4" /> {t('sfExportPdf')}
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="qa-table w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="w-10 px-3 py-2 text-center font-semibold text-slate-600">#</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfReportTableStudent')}</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfReportTableClass')}</th>
                <th className="px-3 py-2 text-center font-semibold text-slate-600">{t('sfReportTableStatus')}</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-600">{t('sfReportTableDue')}</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-600">{t('sfReportTablePaid')}</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-600">{t('sfReportTableDebt')}</th>
                <th className="w-24 px-3 py-2 text-center font-semibold text-slate-600">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.length === 0 && !loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">{t('noResults') || 'Natiijo ma jirto'}</td>
                </tr>
              ) : (
                students.map((student, index) => (
                  <tr key={student._id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-center text-slate-500">{(page - 1) * 50 + index + 1}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-900">{student.fullname}</div>
                      <div className="text-xs text-slate-500">{student.studentCode || student.studentId || ''}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="text-sm text-slate-700">{student.className}</div>
                      {student.classLevel && <div className="text-xs text-slate-500">{student.classLevel}</div>}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {statusBadge(student.status, t)}
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-slate-700">
                      {formatCurrency(student.totalFee)} USD
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-emerald-700">
                      {formatCurrency(student.totalPaid)} USD
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-rose-700">
                      {formatCurrency(student.remaining)} USD
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        className="inline-flex items-center justify-center rounded-lg bg-emerald-100 p-1.5 text-emerald-700 hover:bg-emerald-200"
                        title={t('sfViewDetails') || 'Eeg faahfaahin'}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="border-t border-slate-200 px-4 py-3 flex items-center justify-between">
            <p className="text-sm text-slate-600">
              {t('page') || 'Bog'} {page} {t('of') || 'ka'} {totalPages}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => fetchStudents(page - 1)}
                disabled={page === 1 || loading}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                onClick={() => fetchStudents(page + 1)}
                disabled={page === totalPages || loading}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function statusBadge(status, t) {
  const styles = {
    bixiyey: 'bg-emerald-100 text-emerald-800',
    qayb_bixin: 'bg-amber-100 text-amber-800',
    aan_bixin: 'bg-rose-100 text-rose-800',
    ka_dhaaf: 'bg-emerald-100 text-emerald-800',
  };
  const labels = {
    bixiyey: t('sfStatusPaid') || 'Bixiyay',
    qayb_bixin: t('sfStatusPartial') || 'Qayb bixin',
    aan_bixin: t('sfStatusUnpaid') || 'Aan bixin',
    ka_dhaaf: t('sfStatusWaived') || 'Ka dhaaf',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${styles[status] || styles.aan_bixin}`}>
      {labels[status] || status}
    </span>
  );
}