import { useEffect, useState } from 'react';
import { FiAlertTriangle } from 'react-icons/fi';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { resolveHolidayWarning } from '../../utils/holidayGuard';

const DICT = {
  so: {
    title: 'Fasax', madrasa: 'Fasax ayuu ku jiraa madarasadu',
    fasallo: 'Fasalka aad doortay wuu fasaxayaa maanta.',
    thursday: 'Maanta waa Khamiis (fasax toddobaadle).',
    friday: 'Maanta waa Jimco (fasax toddobaadle).',
    ignore: 'Iska daa / Sii wad', stop: 'OK / Jooji',
  },
  en: {
    title: 'Holiday', madrasa: 'The whole madrasa is on holiday today.',
    fasallo: 'The selected class is on holiday today.',
    thursday: 'Today is Thursday (weekly holiday).',
    friday: 'Today is Friday (weekly holiday).',
    ignore: 'Ignore / Continue', stop: 'OK / Stop',
  },
  ar: {
    title: 'إجازة', madrasa: 'المدرسة بأكملها في إجازة اليوم.',
    fasallo: 'الفصل المحدد في إجازة اليوم.',
    thursday: 'اليوم الخميس (إجازة أسبوعية).',
    friday: 'اليوم الجمعة (إجازة أسبوعية).',
    ignore: 'تجاهل / متابعة', stop: 'حسناً / إيقاف',
  },
};

const messageFor = (t, detail) => {
  if (detail.scope === 'madarasa') return t.madrasa;
  if (detail.scope === 'fasallo') return t.fasallo;
  if (detail.scope === 'weekly') return detail.name === 'Thursday' ? t.thursday : t.friday;
  return t.madrasa;
};

// Mounted once near the app root. Renders the holiday warning modal on demand.
export default function HolidayWarningHost() {
  const { language } = useTeacherLanguage();
  const t = DICT[language] || DICT.so;
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    const handler = (e) => setDetail(e.detail || {});
    window.addEventListener('holiday-warning', handler);
    return () => window.removeEventListener('holiday-warning', handler);
  }, []);

  if (!detail) return null;

  const close = (ignore) => {
    setDetail(null);
    resolveHolidayWarning(ignore);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-[#E9E4F2] bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
            <FiAlertTriangle className="h-6 w-6" />
          </span>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-[#1F1B2E]">
              {t.title}{detail.name ? ` · ${detail.name}` : ''}
            </h3>
            <p className="mt-2 text-base font-medium text-[#6E6782]">{messageFor(t, detail)}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            onClick={() => close(true)}
            className="min-h-[52px] rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8]"
          >
            {t.ignore}
          </button>
          <button
            onClick={() => close(false)}
            className="min-h-[52px] rounded-xl bg-rose-600 px-6 text-base font-bold text-white shadow-lg shadow-rose-600/20 transition hover:bg-rose-700"
          >
            {t.stop}
          </button>
        </div>
      </div>
    </div>
  );
}