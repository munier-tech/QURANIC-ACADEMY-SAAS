import { create } from "zustand";
import axios from "../config/axios";
import toast from "react-hot-toast";
import { extractApiError, translateError } from "../utils/saveToast";

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const TOAST_IDS = {
  create: "store-subject-create",
  update: "store-subject-update",
  remove: "store-subject-delete",
  load: "store-subject-load",
  registration: "store-subject-registration",
};

export const useSubjectStore = create((set, get) => ({
  subjects: [],
  subject: null,
  academicYears: [],
  teachers: [],
  classes: [],
  registrations: [],
  isLoading: false,
  error: null,
  successMessage: null,

  clearMessages: () => set({ error: null, successMessage: null }),

  // ---- Subjects ----
  getAllSubjects: async (params = {}) => {
    set({ isLoading: true, error: null });
    try {
      const res = await axios.get("/subjects", { params });
      set({ subjects: res.data.subjects || [], isLoading: false });
      return res.data;
    } catch (err) {
      set({
        error: err.response?.data?.message || "Failed to fetch subjects",
        isLoading: false,
      });
      toast.error(apiErr(err, "Failed to load subjects"));
      return null;
    }
  },

  createSubject: async (data) => {
    set({ isLoading: true, error: null });
    toast.loading("Diiwaangelinaya maadada...", { id: TOAST_IDS.create });
    try {
      const res = await axios.post("/subjects/create", data);
      toast.dismiss(TOAST_IDS.create);
      set((state) => ({
        subjects: [res.data.subject, ...state.subjects],
        successMessage: res.data.message,
        isLoading: false,
      }));
      return { success: true, subject: res.data.subject };
    } catch (err) {
      toast.dismiss(TOAST_IDS.create);
      const message = err.response?.data?.message || "Failed to create subject";
      set({ error: message, isLoading: false });
      toast.error(message);
      return { success: false, message };
    }
  },

  getSubjectById: async (subjectId) => {
    set({ isLoading: true, error: null });
    try {
      const res = await axios.get(`/subjects/${subjectId}`);
      set({ subject: res.data, isLoading: false });
      return res.data;
    } catch (err) {
      set({ error: err.response?.data?.message || "Failed to fetch subject", isLoading: false });
      toast.error(apiErr(err, "Failed to load subject"));
      return null;
    }
  },

  updateSubject: async (subjectId, data) => {
    set({ isLoading: true, error: null });
    toast.loading("Cusboonaysiinaya maadada...", { id: TOAST_IDS.update });
    try {
      const res = await axios.put(`/subjects/update/${subjectId}`, data);
      toast.dismiss(TOAST_IDS.update);
      set((state) => ({
        subjects: state.subjects.map((s) => (s._id === subjectId ? res.data.subject : s)),
        subject: state.subject?._id === subjectId ? res.data.subject : state.subject,
        successMessage: res.data.message,
        isLoading: false,
      }));
      return { success: true, subject: res.data.subject };
    } catch (err) {
      toast.dismiss(TOAST_IDS.update);
      const message = err.response?.data?.message || "Failed to update subject";
      set({ error: message, isLoading: false });
      toast.error(message);
      return { success: false, message };
    }
  },

  deleteSubject: async (subjectId) => {
    set({ isLoading: true, error: null });
    toast.loading("Tirtiraya maadada...", { id: TOAST_IDS.remove });
    try {
      await axios.delete(`/subjects/delete/${subjectId}`);
      toast.dismiss(TOAST_IDS.remove);
      set((state) => ({
        subjects: state.subjects.filter((s) => s._id !== subjectId),
        successMessage: "Subject removed successfully",
        isLoading: false,
      }));
      return { success: true };
    } catch (err) {
      toast.dismiss(TOAST_IDS.remove);
      const message = err.response?.data?.message || "Failed to delete subject";
      set({ error: message, isLoading: false });
      toast.error(message);
      return { success: false, message };
    }
  },

  // ---- Academic Years ----
  fetchAcademicYears: async () => {
    try {
      const res = await axios.get("/academic-years");
      set({ academicYears: res.data.academicYears || [] });
      return res.data.academicYears || [];
    } catch (err) {
      console.error("Failed to fetch academic years:", err);
      set({ academicYears: [] });
      return [];
    }
  },

  // ---- Teachers ----
  fetchTeachers: async () => {
    try {
      const res = await axios.get("/teachers/get");
      set({ teachers: res.data.teachers || [] });
      return res.data.teachers || [];
    } catch (err) {
      console.error("Failed to fetch teachers:", err);
      set({ teachers: [] });
      return [];
    }
  },

  // ---- Classes ----
  fetchClasses: async () => {
    try {
      const res = await axios.get("/classes/getAll");
      set({ classes: res.data.classes || [] });
      return res.data.classes || [];
    } catch (err) {
      console.error("Failed to fetch classes:", err);
      set({ classes: [] });
      return [];
    }
  },

  // ---- Registrations ----
  getSubjectRegistrations: async (params = {}) => {
    set({ isLoading: true, error: null });
    try {
      const res = await axios.get("/subjects/registrations", { params });
      set({ registrations: res.data.rows || [], isLoading: false });
      return res.data;
    } catch (err) {
      set({ error: err.response?.data?.message || "Failed to load registrations", isLoading: false });
      toast.error(apiErr(err, "Failed to load registrations"));
      return null;
    }
  },

  toggleSubjectRegistrationActive: async (registrationId, isActive) => {
    toast.loading("Xaaladka waa la samaynayaa...", { id: TOAST_IDS.registration });
    try {
      const res = await axios.patch(
        `/subjects/registrations/${registrationId}/toggle-active`,
        { isActive }
      );
      toast.dismiss(TOAST_IDS.registration);
      set((state) => ({
        registrations: state.registrations.map((r) =>
          r._id === registrationId ? { ...r, isActive } : r
        ),
        successMessage: res.data.message,
      }));
      return { success: true };
    } catch (err) {
      toast.dismiss(TOAST_IDS.registration);
      const message = err.response?.data?.message || "Failed to update registration";
      toast.error(message);
      return { success: false, message };
    }
  },

  assignStudentsToSubject: async (subjectId, { studentIds, classId, assignedAt }) => {
    toast.loading("Ardayda maaddada lagu darayaa...", { id: TOAST_IDS.registration });
    try {
      const res = await axios.post(`/students/subjects/${subjectId}/students`, {
        studentIds,
        classId,
        assignedAt,
      });
      toast.dismiss(TOAST_IDS.registration);
      toast.success(res.data.message || "Students assigned successfully");
      return { success: true, assigned: res.data.assigned };
    } catch (err) {
      toast.dismiss(TOAST_IDS.registration);
      const message = err.response?.data?.message || "Failed to assign students";
      toast.error(message);
      return { success: false, message };
    }
  },

  removeStudentFromSubject: async (subjectId, studentId) => {
    toast.loading("Ardayga maaddada laga saarayaa...", { id: TOAST_IDS.registration });
    try {
      await axios.delete(`/students/subjects/${subjectId}/students/${studentId}`);
      toast.dismiss(TOAST_IDS.registration);
      toast.success("Student removed from subject");
      return { success: true };
    } catch (err) {
      toast.dismiss(TOAST_IDS.registration);
      const message = err.response?.data?.message || "Failed to remove student";
      toast.error(message);
      return { success: false, message };
    }
  },
}));
