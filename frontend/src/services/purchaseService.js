import { apiClient } from './api';

export const purchaseService = {
  async list(params = {}) {
    const { data } = await apiClient.get('/purchases', { params });
    return data;
  },

  async getById(id) {
    const { data } = await apiClient.get(`/purchases/${id}`);
    return data;
  },

  async create(payload) {
    const { data } = await apiClient.post('/purchases', payload);
    return data;
  },

  async convertFromReceipt(receiptId, categoryId) {
    const { data } = await apiClient.post(`/purchases/from-receipt/${receiptId}`, {
      category_id: categoryId ?? null,
    });
    return data;
  },

  async update(id, payload) {
    const { data } = await apiClient.patch(`/purchases/${id}`, payload);
    return data;
  },

  async remove(id) {
    await apiClient.delete(`/purchases/${id}`);
  },

  async listCategories() {
    const { data } = await apiClient.get('/categories');
    return data;
  },

  async createCategory(name, color = '#6366f1') {
    const { data } = await apiClient.post('/categories', { name, color });
    return data;
  },
};
