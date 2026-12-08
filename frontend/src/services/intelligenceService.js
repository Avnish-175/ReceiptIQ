import { apiClient } from './api';

export const intelligenceService = {
  async getOverview(currency) {
    const { data } = await apiClient.get('/intelligence/overview', {
      params: currency ? { currency } : undefined,
    });
    return data;
  },

  async getAnomalies(currency) {
    const { data } = await apiClient.get('/intelligence/anomalies', {
      params: currency ? { currency } : undefined,
    });
    return data;
  },

  async getInsights(currency) {
    const { data } = await apiClient.get('/intelligence/insights', {
      params: currency ? { currency } : undefined,
    });
    return data;
  },
};
