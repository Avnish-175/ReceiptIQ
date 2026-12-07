import { apiClient } from './api';
import type { Category, Purchase, PurchaseListResponse, PurchasePayload } from '../types';

export interface PurchaseQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  merchant?: string;
  category_id?: number;
  payment_method?: string;
  date_from?: string;
  date_to?: string;
  sort_by?: 'purchase_date' | 'total';
  sort_order?: 'asc' | 'desc';
}

export const purchaseService = {
  async list(params: PurchaseQueryParams = {}): Promise<PurchaseListResponse> {
    const { data } = await apiClient.get<PurchaseListResponse>('/purchases', { params });
    return data;
  },

  async getById(id: number): Promise<Purchase> {
    const { data } = await apiClient.get<Purchase>(`/purchases/${id}`);
    return data;
  },

  async create(payload: PurchasePayload): Promise<Purchase> {
    const { data } = await apiClient.post<Purchase>('/purchases', payload);
    return data;
  },

  async convertFromReceipt(receiptId: number, categoryId?: number | null): Promise<Purchase> {
    const { data } = await apiClient.post<Purchase>(`/purchases/from-receipt/${receiptId}`, {
      category_id: categoryId ?? null,
    });
    return data;
  },

  async update(id: number, payload: Partial<PurchasePayload>): Promise<Purchase> {
    const { data } = await apiClient.patch<Purchase>(`/purchases/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/purchases/${id}`);
  },

  async listCategories(): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/categories');
    return data;
  },

  async createCategory(name: string, color = '#6366f1'): Promise<Category> {
    const { data } = await apiClient.post<Category>('/categories', { name, color });
    return data;
  },
};
