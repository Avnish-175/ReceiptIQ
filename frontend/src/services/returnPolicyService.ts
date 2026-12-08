import { apiClient } from './api';
import type {
  ReturnPolicy,
  ReturnPolicyListResponse,
  ReturnPolicyPayload,
  ReturnPolicyUpdatePayload,
} from '../types';

export interface ReturnPolicyQueryParams {
  page?: number;
  page_size?: number;
  status?: 'all' | 'upcoming' | 'expired';
  search?: string;
  purchase_id?: number;
}

export const returnPolicyService = {
  async list(params: ReturnPolicyQueryParams = {}): Promise<ReturnPolicyListResponse> {
    const { data } = await apiClient.get<ReturnPolicyListResponse>('/return-policies', { params });
    return data;
  },

  async getById(id: number): Promise<ReturnPolicy> {
    const { data } = await apiClient.get<ReturnPolicy>(`/return-policies/${id}`);
    return data;
  },

  async create(payload: ReturnPolicyPayload): Promise<ReturnPolicy> {
    const { data } = await apiClient.post<ReturnPolicy>('/return-policies', payload);
    return data;
  },

  async update(id: number, payload: ReturnPolicyUpdatePayload): Promise<ReturnPolicy> {
    const { data } = await apiClient.patch<ReturnPolicy>(`/return-policies/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/return-policies/${id}`);
  },
};
