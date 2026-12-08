import { apiClient } from './api';
import type { SearchResponse } from '../types';

export interface SearchQueryParams {
  q?: string;
  type?: 'all' | 'receipts' | 'purchases';
  date_from?: string;
  date_to?: string;
  min_amount?: string;
  max_amount?: string;
  currency?: string;
  page?: number;
  page_size?: number;
}

export const searchService = {
  async search(params: SearchQueryParams): Promise<SearchResponse> {
    const { data } = await apiClient.get<SearchResponse>('/search', { params });
    return data;
  },
};
