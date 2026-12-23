import { create } from "zustand";
import axios from "../config/axios";
import toast from "react-hot-toast";

/*
 * Student fee/finance store.
 * Separate from financeStore.js, which manages the monthly income/debt ledger.
 */
const useStudentFinanceStore = create((set, get) => ({
  profile: null, // one student's full financial history
  debts: [], // outstanding-debt report rows
  debtSummary: null,
  summary: null, // dashboard figures
  loading: false,
  loadingProfile: false,
  reconciling: false,
  error: null,

  fetchProfile: async (studentId) => {
    set({ loadingProfile: true, error: null });
    try {
      const res = await axios.get(`/students/${studentId}/finance`);
      set({ profile: res.data, loadingProfile: false });
      return { success: true, data: res.data };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Xogta lacagta ardayga lama soo saari karin";
      set({ loadingProfile: false, error: message });
      return { success: false, message };
    }
  },

  fetchDebts: async (filters = {}) => {
    set({ loading: true, error: null });
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          params.append(key, value);
        }
      });
      const res = await axios.get(`/students/finance/debts?${params}`);
      set({
        debts: res.data.students || [],
        debtSummary: res.data.summary,
        loading: false,
      });
      return { success: true, data: res.data };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Warbixinta deymaha lama soo saari karin";
      set({ loading: false, error: message });
      toast.error(message);
      return { success: false, message };
    }
  },

  fetchSummary: async () => {
    try {
      const res = await axios.get("/students/finance/summary");
      set({ summary: res.data.summary });
      return { success: true, data: res.data.summary };
    } catch (error) {
      console.error("fetchSummary error:", error);
      return { success: false };
    }
  },

  // Safe: only creates missing obligations, never edits existing ones.
  reconcile: async (studentId) => {
    set({ reconciling: true });
    try {
      const res = await axios.post(
        "/students/finance/reconcile",
        studentId ? { studentId } : {},
      );
      set({ reconciling: false });
      toast.success(res.data.message || "Diiwaannada bishii la hubiyay");
      await Promise.all([get().fetchDebts(), get().fetchSummary()]);
      if (studentId) await get().fetchProfile(studentId);
      return { success: true, ...res.data };
    } catch (error) {
      const message =
        error.response?.data?.message || "Diiwaannada bishii lama hubin karin";
      set({ reconciling: false });
      toast.error(message);
      return { success: false, message };
    }
  },

  recordPayment: async (studentId, feeId, payload) => {
    try {
      const res = await axios.post(`/students/finance/${studentId}/payments`, {
        feeId,
        ...payload,
      });
      toast.success(res.data.message || "Lacagta waa la diiwaan geliyay");
      await Promise.all([
        get().fetchProfile(studentId),
        get().fetchDebts(),
        get().fetchSummary(),
      ]);
      return { success: true, data: res.data };
    } catch (error) {
      const message =
        error.response?.data?.message || "Lacagta lama diiwaan gelin karin";
      toast.error(message);
      return { success: false, message };
    }
  },

  voidPayment: async (studentId, paymentId, note) => {
    try {
      const res = await axios.delete(`/students/finance/payments/${paymentId}`, { data: { note } })
      toast.success(res.data.message || 'Lacagta waa la tirtiray')
      await Promise.all([get().fetchProfile(studentId), get().fetchDebts(), get().fetchSummary()])
      return { success: true }
    } catch (error) {
      const message = error.response?.data?.message || 'Lacagta lama tirtiri karin'
      toast.error(message)
      return { success: false, message }
    }
  },

  clearProfile: () => set({ profile: null }),
}));

export default useStudentFinanceStore;
