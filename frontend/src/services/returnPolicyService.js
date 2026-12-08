import { apiClient } from './api';

export const returnPolicyService = {
  async list(params = {}) {
    const { data } = await apiClient.get('/return-policies', { params });
    return data;
  },

  async getById(id) {
    const { data } = await apiClient.get(`/return-policies/${id}`);
    return data;
  },

  async create(payload) {
    const { data } = await apiClient.post('/return-policies', payload);
    return data;
  },

  async update(id, payload) {
    const { data } = await apiClient.patch(`/return-policies/${id}`, payload);
    return data;
  },

  async remove(id) {
    await apiClient.delete(`/return-policies/${id}`);
  },
};
