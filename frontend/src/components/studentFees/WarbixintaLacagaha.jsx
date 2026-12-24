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
  DollarSign, Users, CreditCard, AlertCircle, CheckCircle,
  FileText, Download, Filter, Loader2, Calendar, ChevronLeft,
  ChevronRight, Eye, TrendingUp, TrendingDown, Minus,
} from 'lucide-react';
import { exportStudentFeePdf, exportStudentFeesReportPdf } from './pdfExport';

const formatCurrency = (amount) => {
  if (!amount && amount !== 0) return '—';
  return Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const summaryCards = [
  { key: 'totalExpected', label: 'sfSummaryCard1', icon: DollarSign, color: 'text-slate-900', bg: 'bg-slate-100' },
  { key: 'totalPaid', label: 'sfSummaryCard2', icon: CheckCircle, color: 'text-emerald-700', bg: 'bg-emerald-100' },
  { key: 'totalOutstanding', label: 'sfSummaryCard3', icon: CreditCard, color: 'text-rose-700', bg: 'bg-rose-100' },
  { key: 'currentMonthWaived', label: 'sfSummaryCard4', icon: AlertCircle, color: 'text-amber-700', bg: 'bg-amber-100' },
  { key: 'totalWaived', label: 'sfSummaryCard5', icon: Minus, color: 'text-emerald-700', bg: 'bg-emerald-100' },
  { key: 'totalDebt', label: 'sfSummaryCard6', icon: Users, color: 'text-rose-900', bg: 'bg-rose-50' },
];

export default function WarbixintaLacagaha() {
  const { t, language } = useTeacherLanguage();
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const [summary, setSummary] = useState({
    totalExpected: 0, totalPaid: 0, totalOutstanding: 0,
    currentMonthWaived: 0, totalWaived: 0, totalDebt: 0,
    totalStudents: 0, paidStudents: 0, partialStudents: 0, unpaidStudents: 0,
  });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalRows, setTotalRows] = useState(0);
  const [classes, setClasses] = useState([]);

  const [filters, setFilters] = useState({
    shift: '',
    classId: '',
    academicYear: '',
    month: '',
    date: '',
    studentSearch: '',
    status: 'dhammaan',
    sort: 'bisha_cusub',
  });

  useEffect(() => {
    axios.get('/student-fees/classes').then((res) => setClasses(res.data.classes || [])).catch(() => {});
  }, []);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== '' && value !== false && value !== null) params.append(key, String(value));
      });
      const res = await axios.get(`/student-fees/summary?${params.toString()}`);
      setSummary(res.data.summary || {});
    } catch (error) {
      toast.error(apiErr(error, t('summaryError') || 'Soo koobka lama soo saari karin'));
    } finally {
      setLoading(false);
    }
  }, [filters, t]);

  const fetchReport = useCallback(async (pageNum = 1) => {
    setReportLoading(true);
    try {
      const params = new URLSearchParams({ page: String(pageNum), limit: '100' });
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== '' && value !== false && value !== null) params.append(key, String(value));
      });
      const res = await axios.get(`/student-fees/report?${params.toString()}`);
      setRows(res.data.rows || []);
      setTotalRows(res.data.total || 0);
      setPage(res.data.page || 1);
      setTotalPages(res.data.totalPages || 0);
    } catch (error) {
      toast.error(apiErr(error, t('reportError') || 'Warbixinta lama soo saari karin'));
    } finally {
      setReportLoading(false);
    }
  }, [filters, t]);

  useEffect(() => {
    fetchSummary();
    fetchReport(1);
  }, [fetchSummary, fetchReport]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setFilters({
      shift: '', classId: '', academicYear: '', month: '', date: '',
      studentSearch: '', status: 'dhammaan', sort: 'bisha_cusub',
    });
  };

  const handleExportReport = async () => {
    if (!rows.length) {
      toast.error(t('noResults') || 'Warbixin ma jirto');
      return;
    }
    try {
      await exportStudentFeesReportPdf(rows, summary, language);
    } catch (e) {
      toast.error(t('pdfError') || 'PDF lama soo saari karin');
    }
  };

  const handleExportRow = async (row) => {
    try {
      await exportStudentFeePdf(row, language);
    } catch (e) {
      toast.error(t('pdfError') || 'PDF lama soo saari karin');
    }
  };

  return (
    <div dir={dir} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t('sfWarbixintaLacagahaTitle')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('warbixintaLacagahaDesc') || 'Warbixinta maaliyadda ee ardayda iyo daynta guud.'}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => handleReset()}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            <Filter className="h-4 w-4" /> {t('sfResetFilters')}
          </button>
          <button onClick={handleExportReport} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-600 px-4 py-2 text-sm font-bold text-white shadow-md">
            <FileText className="h-4 w-4" /> {t('sfExportPdf')}
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfShiftFilter')}</label>
            <select
              value={filters.shift}
              onChange={(e) => handleFilterChange('shift', e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">{t('sfAllShifts')}</option>
              <option value="morning">{t('sfMorningShift')}</option>
              <option value="afternoon">{t('sfAfternoonShift')}</option>
              <option value="evening">{t('sfEveningShift')}</option>
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfClassFilter')}</label>
            <select
              value={filters.classId}
              onChange={(e) => handleFilterChange('classId', e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">{t('sfAllClassesFilter')}</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">{t('sfMonthFilter')}</label>
            <input
              type="month"
              value={filters.month}
              onChange={(e) => handleFilterChange('month', e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">{t('studentSearchLabel')}</label>
            <input
              type="text"
              placeholder={t('studentSearchPlaceholder')}
              value={filters.studentSearch}
              onChange={(e) => handleFilterChange('studentSearch', e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {summaryCards.map((card) => (
          <div key={card.key} className={`rounded-2xl p-4 shadow-sm ring-1 ring-slate-200 ${card.bg}`}>
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center justify-center h-8 w-8 rounded-xl ${card.bg} ${card.color}`}>
                <card.icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="text-xs font-semibold text-slate-500 uppercase">{t(card.label)}</p>
            </div>
            <p className={`mt-2 text-2xl font-extrabold ${card.color}`}>
              {formatCurrency(summary[card.key])} USD
            </p>
            {card.key === 'totalExpected' && (
              <p className="mt-1 text-xs text-slate-500">{summary.totalStudents} {t('sfStudentsCount')}</p>
            )}
            {card.key === 'totalPaid' && (
              <p className="mt-1 text-xs text-slate-500">{summary.paidStudents} {t('sfStudentsCount')}</p>
            )}
            {card.key === 'totalOutstanding' && (
              <p className="mt-1 text-xs text-slate-500">{summary.unpaidStudents + summary.partialStudents} {t('sfStudentsCount')}</p>
            )}
            {card.key === 'currentMonthWaived' && (
              <p className="mt-1 text-xs text-slate-500">{t('thisMonth')}</p>
            )}
            {card.key === 'totalWaived' && (
              <p className="mt-1 text-xs text-slate-500">{t('cumulative')}</p>
            )}
            {card.key === 'totalDebt' && (
              <p className="mt-1 text-xs text-slate-500">{summary.unpaidStudents} {t('sfStudentsCount')}</p>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <p className="text-sm text-slate-600">
            {t('showingRows') || 'Sawirrada'}: <span className="font-semibold text-slate-900">{totalRows}</span>
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="qa-table w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="w-10 px-3 py-2 text-center font-semibold text-slate-600">#</th>
                <th className="px-3 py-2 text-center font-semibold text-slate-600">{t('sfReportTableStatus')}</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfReportTableStudent')}</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfReportTableParent')}</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfReportTablePhone')}</th>
                <th className="px-3 py-2 text-center font-semibold text-slate-600">{t('sfReportTableMonth')}</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">{t('sfReportTableClass')}</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-600">{t('sfReportTableDue')}</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-600">{t('sfReportTablePaid')}</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-600">{t('sfReportTableDebt')}</th>
                <th className="w-16 px-3 py-2 text-center font-semibold text-slate-600">{t('sfReportTablePdf')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 && !reportLoading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-500">{t('noResults')}</td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row._id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-center text-slate-500">{(page - 1) * 100 + index + 1}</td>
                    <td className="px-3 py-2 text-center">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                        row.status === 'bixiyey' ? 'bg-emerald-100 text-emerald-800' :
                        row.status === 'qayb_bixin' ? 'bg-amber-100 text-amber-800' :
                        row.status === 'ka_dhaaf' ? 'bg-emerald-100 text-emerald-800' :
                        'bg-rose-100 text-rose-800'
                      }`}>
                        {row.status === 'bixiyey' ? t('sfStatusPaid') :
                        row.status === 'qayb_bixin' ? t('sfStatusPartial') :
                        row.status === 'ka_dhaaf' ? t('sfStatusWaived') :
                        t('sfStatusUnpaid')}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-900">{row.fullname}</div>
                      <div className="text-xs text-slate-500">{row.studentCode || ''}</div>
                    </td>
                    <td className="px-3 py-2">{row.guardianName || '—'}</td>
                    <td className="px-3 py-2">{row.guardianPhone || '—'}</td>
                    <td className="px-3 py-2 text-center">{row.billingMonth}</td>
                    <td className="px-3 py-2">
                      <div className="text-sm text-slate-700">{row.className}</div>
                      {row.classLevel && <div className="text-xs text-slate-500">{row.classLevel}</div>}
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-slate-700">{formatCurrency(row.originalFee)} USD</td>
                    <td className="px-3 py-2 text-right font-medium text-emerald-700">{formatCurrency(row.paidAmount)} USD</td>
                    <td className="px-3 py-2 text-right font-bold text-rose-700">{formatCurrency(row.debt)} USD</td>
                    <td className="px-3 py-2 text-center">
                      <button onClick={() => handleExportRow(row)} className="inline-flex items-center justify-center rounded-lg bg-emerald-100 p-1.5 text-emerald-700 hover:bg-emerald-200" title={t('sfExportPdf')}>
                        <FileText className="h-4 w-4" />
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
            <p className="text-sm text-slate-600">{t('page')} {page} {t('of')} {totalPages}</p>
            <div className="flex gap-2">
              <button
                onClick={() => fetchReport(page - 1)}
                disabled={page === 1 || reportLoading}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => fetchReport(page + 1)}
                disabled={page === totalPages || reportLoading}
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