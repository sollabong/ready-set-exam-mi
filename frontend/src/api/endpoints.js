import api from './api';

export const Endpoints = {
  getSubjects: () => api.get('/subjects'),

  getTasks: (subjectId) => api.get(`/get-tasks.php?subject_id=${subjectId}`),

  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  deleteUser: () => api.delete('/auth/me'),
  changePassword: (oldPassword, newPassword) =>
    api.put('/auth/password', { oldPassword, newPassword }),

  updateProgress: (data) => api.post('/update-progress.php', data),
  getProgress: (userId) => api.get(`/get-progress.php?user_id=${userId}`),

  getUserStats: (userId) => api.get(`/get-user-stats.php?user_id=${userId}`),
};
