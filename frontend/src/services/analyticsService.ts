import { apiClient } from './api';
import type { AnalyticsOverview } from '../types';

export interface AnalyticsParams {
  date_from?: string;
  date_to?: string;
  granularity?: 'day' | 'week' | 'month';
  currency?: string;
}

export const analyticsService = {
  async getOverview(params: AnalyticsParams = {}): Promise<AnalyticsOverview> {
    const { data } = await apiClient.get<AnalyticsOverview>('/analytics/overview', { params });
    return data;
  },
};
