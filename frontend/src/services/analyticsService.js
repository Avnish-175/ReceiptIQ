import { apiClient } from './api';

export const analyticsService = {
  async getOverview(params = {}) {
    const { data } = await apiClient.get('/analytics/overview', { params });
    return data;
  },
};
