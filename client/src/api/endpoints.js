import api from './client';

export const authApi = {
  register: (body) => api.post('/auth/register', body).then((r) => r.data),
  login: (body) => api.post('/auth/login', body).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.user),
};

export const servicesApi = {
  list: (params) => api.get('/services', { params }).then((r) => r.data),
  get: (id) => api.get(`/services/${id}`).then((r) => r.data.data),
  create: (body) => api.post('/services', body).then((r) => r.data.data),
  update: (id, body) => api.put(`/services/${id}`, body).then((r) => r.data.data),
  remove: (id) => api.delete(`/services/${id}`).then((r) => r.data),
};

export const availabilityApi = {
  forDate: (date) => api.get(`/availability/${date}`).then((r) => r.data.data),
  range: (params) => api.get('/availability', { params }).then((r) => r.data.data),
  set: (date, slots) => api.put(`/availability/${date}`, { slots }).then((r) => r.data.data),
};

export const appointmentsApi = {
  book: (body) => api.post('/appointments', body).then((r) => r.data.data),
  mine: (scope = 'all') => api.get('/appointments/me', { params: { scope } }).then((r) => r.data.data),
  cancel: (id) => api.patch(`/appointments/${id}/cancel`).then((r) => r.data.data),
  list: (params) => api.get('/appointments', { params }).then((r) => r.data),
  setStatus: (id, status) => api.patch(`/appointments/${id}/status`, { status }).then((r) => r.data.data),
};
