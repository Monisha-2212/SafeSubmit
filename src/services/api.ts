import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

export default api;

export const authService = {
  googleLogin: (email: string, name: string, role: string) => api.post('/auth/google-login', { email, name, role }),
  signup: (data: any) => api.post('/auth/signup', data),
  login: (data: any) => api.post('/auth/login', data),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data: any) => api.put('/student/update-profile', data),
  logout: () => api.post('/auth/logout'),
};

export const assignmentService = {
  getAll: () => api.get('/assignments'),
  create: (data: any) => api.post('/assignments/create', data),
};

export const submissionService = {
  upload: (formData: FormData) => api.post('/submissions/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  getStudentSubmissions: () => api.get('/submissions/student'),
  getFacultySubmissions: () => api.get('/submissions/faculty'),
  grade: (id: number, data: { marks: number, feedback: string }) => api.put(`/submissions/${id}/grade`, data),
};

export const adminService = {
  getUsers: () => api.get('/admin/users'),
  getStats: () => api.get('/admin/stats'),
  getStudents: () => api.get('/admin/students'),
  getFaculty: () => api.get('/admin/faculty'),
  getAssignments: () => api.get('/admin/assignments'),
  getStudentProgress: () => api.get('/admin/student-progress'),
};
