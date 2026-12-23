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
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <FiAlertTriangle className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-gray-900">{t.title}{detail.name ? ` · ${detail.name}` : ''}</h3>
            <p className="mt-1 text-sm text-gray-600">{messageFor(t, detail)}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button onClick={() => close(false)} className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700">{t.stop}</button>
          <button onClick={() => close(true)} className="rounded-xl border-2 border-stone-300 px-5 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-100">{t.ignore}</button>
        </div>
      </div>
    </div>
  );
}