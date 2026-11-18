import api from './api';

export const Endpoints = {
  getSubjects: () => api.get('/subjects'),

  getTasks: (subjectId) => api.get('/tasks', { params: { subjectId } }),

  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  deleteUser: () => api.delete('/auth/me'),
  changePassword: (oldPassword, newPassword) =>
    api.put('/auth/password', { oldPassword, newPassword }),

  updateProgress: (taskId, status) =>
    api.put(`/progress/${taskId}`, { status }),
  getProgress: () => api.get('/progress'),

  getUserStats: () => api.get('/progress/stats'),

  getAiLimit: () => api.get('/ai/limit'),
  generateAiTask: (subjectId) => api.post('/ai/tasks', { subjectId }),
  checkAnswer: (taskId, answer) => api.post('/ai/check', { taskId, answer }),

  getAgentLimit: () => api.get('/ai/agent/limit'),
  sendAgentMessage: (messages) => api.post('/ai/agent', { messages }),
};
