import { create } from 'zustand';
import axios from '../config/axios';

const pad = (n) => String(n).padStart(2, '0');
export const localTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Single shared holiday status for the whole authenticated app. Fetched once
// per local day; refreshed on window focus or when the day changes.
export const useHolidayStatusStore = create((set, get) => ({
  holidays: [],
  isHoliday: false,
  loading: false,
  error: null,
  date: null,

  fetchToday: async (force = false) => {
    const today = localTodayKey();
    const state = get();
    if (!force && state.date === today && !state.loading) return;
    set({ loading: true, error: null });
    try {
      const res = await axios.get('/holidays/check', { params: { date: today } });
      set({
        holidays: res.data?.holidays || [],
        isHoliday: Boolean(res.data?.isHoliday),
        date: today,
        loading: false,
      });
    } catch (err) {
      set({ holidays: [], isHoliday: false, date: today, loading: false, error: err?.message || 'error' });
    }
  },
}));