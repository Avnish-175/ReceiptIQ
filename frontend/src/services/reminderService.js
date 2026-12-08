import { apiClient } from './api';

export const reminderService = {
  async list(params = {}) {
    const { data } = await apiClient.get('/reminders', { params });
    return data;
  },

  async getById(id) {
    const { data } = await apiClient.get(`/reminders/${id}`);
    return data;
  },

  async create(payload) {
    const { data } = await apiClient.post('/reminders', payload);
    return data;
  },

  async update(id, payload) {
    const { data } = await apiClient.patch(`/reminders/${id}`, payload);
    return data;
  },

  async setCompletion(id, is_completed) {
    const { data } = await apiClient.patch(`/reminders/${id}/complete`, { is_completed });
    return data;
  },

  async remove(id) {
    await apiClient.delete(`/reminders/${id}`);
  },
};
