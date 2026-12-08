import { apiClient } from './api';

export const receiptService = {
  async upload(file, onProgress) {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post('/receipts', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return data;
  },

  async list(page = 1, pageSize = 20) {
    const { data } = await apiClient.get('/receipts', {
      params: { page, page_size: pageSize },
    });
    return data;
  },

  async getById(id) {
    const { data } = await apiClient.get(`/receipts/${id}`);
    return data;
  },

  async getFileBlobUrl(id) {
    const { data } = await apiClient.get(`/receipts/${id}/file`, {
      responseType: 'blob',
    });
    return URL.createObjectURL(data);
  },

  async review(id, payload) {
    const { data } = await apiClient.patch(`/receipts/${id}/review`, payload);
    return data;
  },

  async remove(id) {
    await apiClient.delete(`/receipts/${id}`);
  },
};
