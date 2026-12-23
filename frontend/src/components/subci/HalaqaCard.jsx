import { BookOpen, Users } from 'lucide-react';

const getId = (value) => String(value?._id || value || '');

// Each card gets its own colour band. Full class strings so Tailwind can detect them.
const CARD_THEMES = [
  { band: 'from-emerald-600 to-emerald-700', soft: 'bg-emerald-50 text-emerald-700', ring: 'hover:ring-emerald-300' },
  { band: 'from-emerald-500 to-teal-600', soft: 'bg-emerald-50 text-emerald-700', ring: 'hover:ring-emerald-300' },
  { band: 'from-teal-500 to-emerald-700', soft: 'bg-teal-50 text-teal-700', ring: 'hover:ring-teal-300' },
  { band: 'from-amber-500 to-orange-600', soft: 'bg-amber-50 text-amber-700', ring: 'hover:ring-amber-300' },
  { band: 'from-rose-500 to-pink-600', soft: 'bg-rose-50 text-rose-700', ring: 'hover:ring-rose-300' },
  { band: 'from-amber-500 to-emerald-700', soft: 'bg-amber-50 text-amber-700', ring: 'hover:ring-amber-300' },
];

/**
 * Large halaqa card, shared by every Subcis page so they all look the same.
 *
 * Props
 *  - halaqa:      the halaqa object ({ _id, name, students })
 *  - index:       position in the list (sets the number badge and the colour)
 *  - studentById: optional Map(String(studentId) -> student) used to show student names
 *  - maxChips:    how many student names to show before "+N"
 *  - children:    optional action buttons, shown in a footer. Leave empty for a card with no actions.
 */
const HalaqaCard = ({ halaqa, index = 0, studentById, maxChips = 10, children }) => {
  const theme = CARD_THEMES[index % CARD_THEMES.length];
  const members = (halaqa.students || []).map((member) => {
    const known = studentById?.get(getId(member));
    return { id: getId(member), name: known?.fullname || member?.fullname || '' };
  });
  const named = members.filter((member) => member.name);
  const shown = named.slice(0, maxChips);
  const hidden = members.length - shown.length;
  const hasActions = Boolean(children);

  return (
    <li className={`group flex flex-col overflow-hidden rounded-[2rem] bg-white shadow-md ring-1 ring-slate-200 transition duration-300 hover:-translate-y-1 hover:shadow-2xl motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${theme.ring}`}>
      {/* Name band */}
      <div className={`relative isolate flex min-h-[13rem] flex-col justify-between overflow-hidden bg-gradient-to-br p-6 text-white sm:min-h-[14rem] sm:p-7 ${theme.band}`}>
        <BookOpen className="pointer-events-none absolute -bottom-8 -right-6 -z-10 h-48 w-48 rotate-12 text-white/15" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-base font-extrabold ring-1 ring-white/30">{index + 1}</span>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1.5 text-base font-bold ring-1 ring-white/30 backdrop-blur">
            <Users size={18} aria-hidden="true" /> {members.length} arday
          </span>
        </div>
        <h2 dir="auto" className="mt-6 break-words text-4xl font-extrabold leading-tight tracking-tight drop-shadow-sm sm:text-5xl">
          {halaqa.name}
        </h2>
      </div>

      {/* Students */}
      <div className="flex-1 p-6 sm:p-7">
        {shown.length ? (
          <div className="flex flex-wrap gap-2.5">
            {shown.map((member) => (
              <span key={member.id} dir="auto" className={`rounded-full px-4 py-2 text-base font-semibold ${theme.soft}`}>{member.name}</span>
            ))}
            {hidden > 0 && <span className="rounded-full bg-slate-100 px-4 py-2 text-base font-bold text-slate-600">+{hidden}</span>}
          </div>
        ) : (
          <p className="text-base text-slate-500">{members.length ? `${members.length} arday` : 'Arday weli lama darin.'}</p>
        )}
      </div>

      {/* Actions (optional) */}
      {hasActions && <div className="grid grid-cols-2 gap-3 border-t border-slate-100 p-5">{children}</div>}
    </li>
  );
};

export default HalaqaCard;
