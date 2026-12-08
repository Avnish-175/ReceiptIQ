import { apiClient } from './api';

export const settingsService = {
  async get() {
    const { data } = await apiClient.get('/settings');
    return data;
  },

  async update(payload) {
    const { data } = await apiClient.patch('/settings', payload);
    return data;
  },
};
