import { apiClient } from './api';
import type {
  AnomaliesResponse,
  InsightsResponse,
  IntelligenceOverviewResponse,
} from '../types';

export const intelligenceService = {
  async getOverview(currency?: string): Promise<IntelligenceOverviewResponse> {
    const { data } = await apiClient.get<IntelligenceOverviewResponse>('/intelligence/overview', {
      params: currency ? { currency } : undefined,
    });
    return data;
  },

  async getAnomalies(currency?: string): Promise<AnomaliesResponse> {
    const { data } = await apiClient.get<AnomaliesResponse>('/intelligence/anomalies', {
      params: currency ? { currency } : undefined,
    });
    return data;
  },

  async getInsights(currency?: string): Promise<InsightsResponse> {
    const { data } = await apiClient.get<InsightsResponse>('/intelligence/insights', {
      params: currency ? { currency } : undefined,
    });
    return data;
  },
};
