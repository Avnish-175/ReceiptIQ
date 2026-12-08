import { apiClient } from './api';

export const searchService = {
  async search(params) {
    const { data } = await apiClient.get('/search', { params });
    return data;
  },
};
