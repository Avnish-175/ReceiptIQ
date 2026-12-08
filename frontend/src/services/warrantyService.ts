import { apiClient } from './api';
import type {
  Warranty,
  WarrantyListResponse,
  WarrantyPayload,
  WarrantyUpdatePayload,
} from '../types';

export interface WarrantyQueryParams {
  page?: number;
  page_size?: number;
  status?: 'all' | 'active' | 'expiring_soon' | 'expired';
  search?: string;
  purchase_id?: number;
}

export const warrantyService = {
  async list(params: WarrantyQueryParams = {}): Promise<WarrantyListResponse> {
    const { data } = await apiClient.get<WarrantyListResponse>('/warranties', { params });
    return data;
  },

  async getById(id: number): Promise<Warranty> {
    const { data } = await apiClient.get<Warranty>(`/warranties/${id}`);
    return data;
  },

  async create(payload: WarrantyPayload): Promise<Warranty> {
    const { data } = await apiClient.post<Warranty>('/warranties', payload);
    return data;
  },

  async update(id: number, payload: WarrantyUpdatePayload): Promise<Warranty> {
    const { data } = await apiClient.patch<Warranty>(`/warranties/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/warranties/${id}`);
  },
};
