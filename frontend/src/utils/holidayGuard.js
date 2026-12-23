import axios from '../config/axios';

// Central holiday guard. Call with the activity date and (optional) class id.
// Resolves true  -> caller should continue (Ignore).
// Resolves false -> caller should stop (OK).
let resolver = null;

export const guardHoliday = ({ date, classId } = {}) =>
  new Promise((resolve) => {
    const fallback = new Date().toISOString().slice(0, 10);
    axios
      .get('/holidays/check', { params: { date: date || fallback, classId: classId || undefined } })
      .then((res) => {
        if (!res.data?.isHoliday) return resolve(true);
        resolver = resolve;
        window.dispatchEvent(new CustomEvent('holiday-warning', { detail: res.data }));
      })
      .catch(() => resolve(true));
  });

export const resolveHolidayWarning = (ignore) => {
  if (resolver) {
    const r = resolver;
    resolver = null;
    r(ignore);
  }
};