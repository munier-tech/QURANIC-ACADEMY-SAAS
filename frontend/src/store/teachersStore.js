import { create } from "zustand";
import axios from "../config/axios";
import toast from "react-hot-toast";
import { withSaveToast } from "../utils/saveToast";
import { extractApiError, translateError } from "../utils/saveToast";
import { EMPTY_PAGINATION, buildPaginationParams, extractPaginatedResponse } from "../utils/pagination";

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const TOAST_IDS = {
  create: "store-teacher-create",
  update: "store-teacher-update",
  remove: "store-teacher-delete",
};

const useTeachersStore = create((set, get) => ({
  // ===========================
  // STATE
  // ===========================
  teachers: [],
  pagination: { ...EMPTY_PAGINATION },
  selectedTeacher: null,
  loading: false,
  creating: false,
  updating: false,
  deleting: false,

  // ===========================
  // FETCH ALL TEACHERS
  // ===========================
  fetchTeachers: async (options = {}) => {
    set({ loading: true });
    try {
      const params = buildPaginationParams({
        page: options.page ?? 1,
        pageSize: options.pageSize ?? options.page_size ?? 100,
        search: options.search,
        sortBy: options.sortBy ?? options.sort_by,
        sortDir: options.sortDir ?? options.sort_dir,
      });
      const response = await axios.get("/teachers/get", {
        params,
        withCredentials: true,
      });
      const { items, pagination } = extractPaginatedResponse(response, "teachers");

      set({
        teachers: items,
        pagination,
        loading: false,
      });
      return { success: true, teachers: items, pagination };
    } catch (error) {
      console.error("Error fetching teachers:", error);
      toast.error(apiErr(error, "fadlan khadka iska hubi"));
      set({ loading: false });
      return { success: false, message: apiErr(error, "fadlan khadka iska hubi") };
    }
  },

  // ===========================
  // FETCH TEACHER BY ID
  // ===========================
  fetchTeacherById: async (id) => {
    set({ loading: true });
    try {
      const response = await axios.get(`/teachers/getId/${id}`, {
        withCredentials: true,
      });

      set({
        selectedTeacher: response.data.teacher,
        loading: false,
      });

      return { success: true, teacher: response.data.teacher };
    } catch (error) {
      toast.error(apiErr(error, "fadlan khadka iska hubi"));
      set({ loading: false });
      return { success: false };
    }
  },

  // ===========================
  // CREATE TEACHER (FILE UPLOAD)
  // ===========================
  createTeacher: async (teacherData) => {
    set({ creating: true });
    try {
      return await withSaveToast(
        toast,
        { id: TOAST_IDS.create, loading: "Diiwaangelinaya macallinka..." },
        async () => {
          const response = await axios.post("/teachers/create", teacherData, {
            withCredentials: true,
          }); // Do NOT set Content-Type manually

          set((state) => ({
            teachers: [...state.teachers, response.data.teacher],
            creating: false,
          }));

          toast.success("macalinka si guul leh ayaa loo abuuray");
          return { success: true, teacher: response.data.teacher };
        }
      );
    } catch (error) {
      console.error("Error creating teacher:", error);
      toast.dismiss(TOAST_IDS.create);
      toast.error(apiErr(error, "fadlan khadka iska hubi"));
      set({ creating: false });
      return { success: false };
    }
  },

  // ===========================
  // UPDATE TEACHER (FILE UPLOAD)
  // ===========================
  updateTeacher: async (id, teacherData) => {
    set({ updating: true });
    try {
      return await withSaveToast(
        toast,
        { id: TOAST_IDS.update, loading: "Cusboonaysiinaya macallinka..." },
        async () => {
          const response = await axios.put(`/teachers/update/${id}`, teacherData, {
            withCredentials: true,
          });

          const updatedTeacher = response.data.teacher;

          set((state) => ({
            teachers: state.teachers.map((t) =>
              t._id === id ? updatedTeacher : t
            ),
            selectedTeacher:
              state.selectedTeacher?._id === id
                ? updatedTeacher
                : state.selectedTeacher,
            updating: false,
          }));

          toast.success("macalinka si guul leh ayaa loo cusboonaysiiyay");
          return { success: true, teacher: updatedTeacher };
        }
      );
    } catch (error) {
      console.error("Error updating teacher:", error);
      toast.dismiss(TOAST_IDS.update);
      toast.error(apiErr(error, "fadlan khadka iska hubi"));
      set({ updating: false });
      return { success: false };
    }
  },

  // ===========================
  // DELETE TEACHER
  // ===========================
  deleteTeacher: async (id) => {
    set({ deleting: true });
    try {
      return await withSaveToast(
        toast,
        { id: TOAST_IDS.remove, loading: "Tirtiraya macallinka..." },
        async () => {
          await axios.delete(`/teachers/delete/${id}`, { withCredentials: true });

          set((state) => ({
            teachers: state.teachers.filter((t) => t._id !== id),
            selectedTeacher:
              state.selectedTeacher?._id === id ? null : state.selectedTeacher,
            deleting: false,
          }));

          toast.success("Teacher deleted successfully");
          return { success: true };
        }
      );
    } catch (error) {
      toast.dismiss(TOAST_IDS.remove);
      toast.error(apiErr(error, "fadlan khadka iska hubi"));
      set({ deleting: false });
      return { success: false };
    }
  },

  // ===========================
  // UTILITIES
  // ===========================
  clearSelectedTeacher: () => set({ selectedTeacher: null }),

  searchTeachers: (query) => {
    const { teachers } = get();
    return teachers.filter(
      (teacher) =>
        teacher.name?.toLowerCase().includes(query.toLowerCase()) ||
        teacher.email?.toLowerCase().includes(query.toLowerCase()) ||
        teacher.subject?.toLowerCase().includes(query.toLowerCase()) ||
        teacher.number?.includes(query)
    );
  },

  getTeachersBySubject: (subject) => {
    const { teachers } = get();
    return teachers.filter((t) => t.subject === subject);
  },

  getTotalTeachers: () => {
    const { teachers } = get();
    return teachers.length;
  },

  getTeachersStatistics: () => {
    const { teachers } = get();
    const subjects = [...new Set(teachers.map((t) => t.subject).filter(Boolean))];

    return {
      total: teachers.length,
      subjects: subjects.length,
      active: teachers.filter((t) => t.isActive !== false).length,
      inactive: teachers.filter((t) => t.isActive === false).length,
    };
  },
}));

export default useTeachersStore;
