import { useEffect, useMemo, useState } from 'react';
import { FiAlertTriangle } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { useHolidayStatusStore, localTodayKey } from '../../store/holidayStatusStore';
import useAuthStore from '../../store/authStore';

const DICT = {
  so: { nooca: 'Nooca', taariikhda: 'Taariikhda', scope: 'Scope', madarasa: 'Madarasa', fasallo: 'Fasallo', toddobaadle: 'Toddobaadle', madrasaMsg: 'Fasax ayuu ku jiraa madarasadu', ignore: 'Iska daa', ok: 'OK' },
  en: { nooca: 'Type', taariikhda: 'Date', scope: 'Scope', madarasa: 'Madrasa', fasallo: 'Classes', toddobaadle: 'Weekly', madrasaMsg: 'The whole madrasa is on holiday today', ignore: 'Ignore', ok: 'OK' },
  ar: { nooca: 'النوع', taariikhda: 'التاريخ', scope: 'النطاق', madarasa: 'المدرسة', fasallo: 'الفصول', toddobaadle: 'أسبوعي', madrasaMsg: 'المدرسة بأكملها في إجازة اليوم', ignore: 'تجاهل', ok: 'حسناً' },
};

const fmt = (v) => {
  if (!v) return '';
  const [y, m, d] = String(v).split('-');
  return `${d}/${m}/${y}`;
};

// Global, BLOCKING holiday popup. Mounted once in the authenticated shell
// (DashboardLayout) so it appears on every authenticated route. The overlay
// blocks all interaction; the user must pick Ignore (continue) or OK (logout).
export default function HolidayBanner() {
  const { language } = useTeacherLanguage();
  const t = DICT[language] || DICT.so;
  const navigate = useNavigate();
  const { holidays, isHoliday, loading, fetchToday } = useHolidayStatusStore();
  const userId = useAuthStore((s) => s.user?._id || s.user?.id || null);
  const [dismissed, setDismissed] = useState(false);

  // Initial load + refresh on window focus.
  useEffect(() => {
    fetchToday();
    const onFocus = () => fetchToday(true);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchToday]);

  // Refresh when the user logs out/in (auth identity changes).
  useEffect(() => {
    if (!userId) {
      useHolidayStatusStore.setState({ holidays: [], isHoliday: false });
      return;
    }
    fetchToday(true);
  }, [userId, fetchToday]);

  // Detect local date rollover while the app stays open.
  useEffect(() => {
    const id = setInterval(() => {
      if (localTodayKey() !== useHolidayStatusStore.getState().date) fetchToday(true);
    }, 30000);
    return () => clearInterval(id);
  }, [fetchToday]);

  // Re-show when the set of active holidays actually changes (new holiday,
  // edited scope/dates), but not on every background refetch.
  const holidayKey = useMemo(
    () => holidays.map((h) => `${h.scope}|${h.name}|${h.startDate}|${h.endDate}`).join('~'),
    [holidays],
  );
  useEffect(() => { setDismissed(false); }, [holidayKey]);

  if (loading && !holidays.length) return null;
  if (!isHoliday || !holidays.length || dismissed) return null;

  const handleIgnore = () => setDismissed(true);
  const handleOk = async () => {
    await useAuthStore.getState().logout();
    navigate('/login', { replace: true });
  };

  const h = holidays[0];
  const isMadrasa = h.scope === 'madarasa';
  const isWeekly = h.scope === 'weekly';
  const scopeLabel = isMadrasa ? t.madarasa : isWeekly ? t.toddobaadle : t.fasallo;
  const message = isMadrasa
    ? t.madrasaMsg
    : isWeekly
      ? `${t.toddobaadle}: ${h.name}`
      : `${t.fasallo}: ${(h.classes || []).join(', ')}`;

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-[#E9E4F2] bg-white p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
            <FiAlertTriangle className="h-8 w-8" />
          </span>
          <h2 className="mt-3 text-2xl font-extrabold text-[#1F1B2E]">{h.name}</h2>
          <p className="mt-2 text-base font-bold text-[#6D4AA8]">{message}</p>
          <div className="mt-4 w-full rounded-2xl bg-[#F7F5FA] px-4 py-3 text-base text-[#6E6782] ring-1 ring-[#E9E4F2]">
            <p><span className="font-semibold text-[#1F1B2E]">{t.nooca}:</span> {h.type}</p>
            <p><span className="font-semibold text-[#1F1B2E]">{t.taariikhda}:</span> {fmt(h.startDate)}{h.endDate && h.endDate !== h.startDate ? ` → ${fmt(h.endDate)}` : ''}</p>
            <p><span className="font-semibold text-[#1F1B2E]">{t.scope}:</span> {scopeLabel}{!isMadrasa && !isWeekly && (h.classes || []).length ? ` (${(h.classes || []).join(', ')})` : ''}</p>
          </div>
        </div>
        <div className="mt-5 flex gap-3">
          <button
            onClick={handleIgnore}
            className="flex-1 rounded-xl bg-[#F3EFFA] px-4 py-3 text-base font-bold text-[#1F1B2E] transition hover:bg-[#EDE7F8]"
          >
            {t.ignore}
          </button>
          <button
            onClick={handleOk}
            className="flex-1 rounded-xl bg-rose-600 px-4 py-3 text-base font-bold text-white shadow-lg shadow-rose-600/20 transition hover:bg-rose-700"
          >
            {t.ok}
          </button>
        </div>
      </div>
    </div>
  );
}