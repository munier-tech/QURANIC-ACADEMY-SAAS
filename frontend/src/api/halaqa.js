import axios from '../config/axios'

export const HalaqaAPI = {
  create: (data) => axios.post('/halaqas/create', data),
  getAll: (params) => axios.get('/halaqas/getAll', { params }),
  searchByName: (name) => axios.get(`/halaqas/search`, { params: { name } }),
  getById: (id) => axios.get(`/halaqas/${id}`),
  update: (id, data) => axios.put(`/halaqas/update/${id}`, data),
  remove: (id) => axios.delete(`/halaqas/delete/${id}`),
  addStudents: (id, studentIds, classId) => axios.post(`/halaqas/${id}/students`, { studentIds, classId }),
  removeStudent: (id, studentId) => axios.delete(`/halaqas/${id}/students/${studentId}`),
}

export default HalaqaAPI