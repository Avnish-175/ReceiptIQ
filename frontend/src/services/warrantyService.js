import { apiClient } from './api';

export const warrantyService = {
  async list(params = {}) {
    const { data } = await apiClient.get('/warranties', { params });
    return data;
  },

  async getById(id) {
    const { data } = await apiClient.get(`/warranties/${id}`);
    return data;
  },

  async create(payload) {
    const { data } = await apiClient.post('/warranties', payload);
    return data;
  },

  async update(id, payload) {
    const { data } = await apiClient.patch(`/warranties/${id}`, payload);
    return data;
  },

  async remove(id) {
    await apiClient.delete(`/warranties/${id}`);
  },
};
