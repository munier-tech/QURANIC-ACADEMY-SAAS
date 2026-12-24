import { create } from 'zustand';
import axios from '../config/axios';
import { toast } from 'react-hot-toast';
import { extractApiError, translateError } from '../utils/saveToast';

const apiErr = (err, defaultMsg) => {
  const { code: backendCode, message: backendMsg } = extractApiError(err);
  return translateError(backendCode, backendMsg || defaultMsg);
};

const useExamModuleStore = create((set, get) => ({
  exams: [],
  terms: [],
  formats: [],
  loading: false,
  saving: false,
  error: null,

  clearError: () => set({ error: null }),

  // ---- Exams ----
  fetchExams: async (params = {}) => {
    set({ loading: true, error: null });
    try {
      const res = await axios.get('/exams', { params });
      set({ exams: res.data.exams || [], loading: false });
      return res.data.exams || [];
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to fetch exams';
      set({ error: apiErr(error, 'Failed to fetch exams'), loading: false, exams: [] });
      return [];
    }
  },

  createDraft: async (payload) => {
    set({ saving: true, error: null });
    try {
      const res = await axios.post('/exams/draft', payload);
      set((s) => ({ exams: [res.data.exam, ...s.exams], saving: false }));
      toast.success('Exam created as draft');
      return { success: true, exam: res.data.exam };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to create exam';
      set({ error: message, saving: false });
      toast.error(apiErr(error, 'Failed to create exam'));
      return { success: false, message };
    }
  },

  publishExam: async (id, published) => {
    try {
      const res = await axios.patch(`/exams/${id}/publish`, { published });
      set((s) => ({ exams: s.exams.map((e) => (e._id === id ? res.data.exam : e)) }));
      toast.success(published ? 'Results published' : 'Results unpublished');
      return { success: true };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to update publish state'));
      return { success: false };
    }
  },

  setExamStatus: async (id, status) => {
    try {
      const res = await axios.patch(`/exams/${id}/status`, { status });
      set((s) => ({ exams: s.exams.map((e) => (e._id === id ? res.data.exam : e)) }));
      return { success: true };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to update status'));
      return { success: false };
    }
  },

  classReport: async (params) => {
    const res = await axios.get('/exams/report/class', { params });
    return res.data;
  },

  fetchExam: async (id) => {
    try {
      const res = await axios.get(`/exams/${id}`);
      return res.data.exam;
    } catch (error) {
      toast.error(apiErr(error, 'Failed to load exam'));
      return null;
    }
  },

  fetchResults: async (id, classId) => {
    try {
      const res = await axios.get(`/exams/${id}/results`, { params: { classId } });
      return res.data;
    } catch (error) {
      toast.error(apiErr(error, 'Failed to load exam results'));
      return null;
    }
  },

  saveResults: async (id, classId, results) => {
    set({ saving: true });
    try {
      const res = await axios.put(`/exams/${id}/results`, { classId, results });
      toast.success('Results saved');
      return { success: true, ...res.data };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to save results'));
      return { success: false, message: error.response?.data?.message };
    } finally {
      set({ saving: false });
    }
  },

  studentReport: async (params) => {
    const res = await axios.get('/exams/report/student', { params });
    return res.data;
  },

  // ---- Terms ----
  fetchTerms: async (params = {}) => {
    try {
      const res = await axios.get('/terms', { params });
      set({ terms: res.data.terms || [] });
      return res.data.terms || [];
    } catch (error) {
      set({ terms: [] });
      return [];
    }
  },

  saveTerm: async (payload, id) => {
    set({ saving: true });
    try {
      if (id) await axios.put(`/terms/${id}`, payload);
      else await axios.post('/terms', payload);
      await get().fetchTerms();
      toast.success('Term saved');
      return { success: true };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to save term'));
      return { success: false, message: error.response?.data?.message };
    } finally {
      set({ saving: false });
    }
  },

  deleteTerm: async (id) => {
    try {
      await axios.delete(`/terms/${id}`);
      await get().fetchTerms();
      toast.success('Term removed');
      return { success: true };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to delete term'));
      return { success: false };
    }
  },

  // ---- Exam formats ----
  fetchFormats: async (params = {}) => {
    try {
      const res = await axios.get('/exam-formats', { params });
      set({ formats: res.data.formats || [] });
      return res.data.formats || [];
    } catch (error) {
      set({ formats: [] });
      return [];
    }
  },

  saveFormat: async (payload, id) => {
    set({ saving: true });
    try {
      if (id) await axios.put(`/exam-formats/${id}`, payload);
      else await axios.post('/exam-formats', payload);
      await get().fetchFormats();
      toast.success('Exam format saved');
      return { success: true };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to save format'));
      return { success: false, message: error.response?.data?.message };
    } finally {
      set({ saving: false });
    }
  },

  deleteFormat: async (id) => {
    try {
      await axios.delete(`/exam-formats/${id}`);
      await get().fetchFormats();
      return { success: true };
    } catch (error) {
      toast.error(apiErr(error, 'Failed to delete format'));
      return { success: false };
    }
  },
}));

export default useExamModuleStore;