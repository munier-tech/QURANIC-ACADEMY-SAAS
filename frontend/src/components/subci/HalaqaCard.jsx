import { BookOpen, Users } from 'lucide-react';

const getId = (value) => String(value?._id || value || '');

// Each card gets its own purple band. Full class strings so Tailwind can detect them.
const CARD_THEMES = [
  { band: 'from-[#6D4AA8] to-[#5A3C8E]', soft: 'bg-[#F3EFFA] text-[#6D4AA8]', ring: 'hover:ring-[#6D4AA8]/40' },
  { band: 'from-[#7C5CB8] to-[#5A3C8E]', soft: 'bg-[#F3EFFA] text-[#6D4AA8]', ring: 'hover:ring-[#6D4AA8]/40' },
  { band: 'from-[#8B6BC4] to-[#6D4AA8]', soft: 'bg-[#F3EFFA] text-[#6D4AA8]', ring: 'hover:ring-[#6D4AA8]/40' },
  { band: 'from-[#6D4AA8] to-[#4C2F7A]', soft: 'bg-[#F3EFFA] text-[#6D4AA8]', ring: 'hover:ring-[#6D4AA8]/40' },
  { band: 'from-[#5A3C8E] to-[#7C5CB8]', soft: 'bg-[#F3EFFA] text-[#6D4AA8]', ring: 'hover:ring-[#6D4AA8]/40' },
  { band: 'from-[#7C5CB8] to-[#4C2F7A]', soft: 'bg-[#F3EFFA] text-[#6D4AA8]', ring: 'hover:ring-[#6D4AA8]/40' },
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
    <li className={`group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E9E4F2] transition duration-300 hover:-translate-y-1 hover:shadow-xl motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${theme.ring}`}>
      {/* Name band */}
      <div className={`relative isolate flex min-h-[11rem] flex-col justify-between overflow-hidden bg-gradient-to-br p-5 text-white sm:min-h-[12rem] sm:p-6 ${theme.band}`}>
        <BookOpen className="pointer-events-none absolute -bottom-8 -right-6 -z-10 h-40 w-40 rotate-12 text-white/15" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-base font-extrabold ring-1 ring-white/30">{index + 1}</span>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1.5 text-sm font-bold ring-1 ring-white/30 backdrop-blur">
            <Users size={16} aria-hidden="true" /> {members.length} arday
          </span>
        </div>
        <h2 dir="auto" className="mt-5 break-words text-2xl font-extrabold leading-tight tracking-tight drop-shadow-sm sm:text-3xl">
          {halaqa.name}
        </h2>
      </div>

      {/* Students */}
      <div className="flex-1 p-5 sm:p-6">
        {shown.length ? (
          <div className="flex flex-wrap gap-2.5">
            {shown.map((member) => (
              <span key={member.id} dir="auto" className={`rounded-full px-4 py-2 text-base font-semibold ${theme.soft}`}>{member.name}</span>
            ))}
            {hidden > 0 && <span className="rounded-full bg-[#F7F5FA] px-4 py-2 text-base font-bold text-[#6E6782] ring-1 ring-[#E9E4F2]">+{hidden}</span>}
          </div>
        ) : (
          <p className="text-base text-[#6E6782]">{members.length ? `${members.length} arday` : 'Arday weli lama darin.'}</p>
        )}
      </div>

      {/* Actions (optional) */}
      {hasActions && <div className="grid grid-cols-2 gap-3 border-t border-[#E9E4F2] p-4">{children}</div>}
    </li>
  );
};

export default HalaqaCard;