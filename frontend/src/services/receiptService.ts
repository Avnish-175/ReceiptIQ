import { apiClient } from './api';
import type { ReceiptDetail, ReceiptListResponse, ReceiptReviewPayload, ReceiptSummary } from '../types';

export const receiptService = {
  async upload(file: File, onProgress?: (percent: number) => void): Promise<ReceiptSummary> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<ReceiptSummary>('/receipts', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return data;
  },

  async list(page = 1, pageSize = 20): Promise<ReceiptListResponse> {
    const { data } = await apiClient.get<ReceiptListResponse>('/receipts', {
      params: { page, page_size: pageSize },
    });
    return data;
  },

  async getById(id: number): Promise<ReceiptDetail> {
    const { data } = await apiClient.get<ReceiptDetail>(`/receipts/${id}`);
    return data;
  },

  async getFileBlobUrl(id: number): Promise<string> {
    const { data } = await apiClient.get<Blob>(`/receipts/${id}/file`, {
      responseType: 'blob',
    });
    return URL.createObjectURL(data);
  },

  async review(id: number, payload: ReceiptReviewPayload): Promise<ReceiptDetail> {
    const { data } = await apiClient.patch<ReceiptDetail>(`/receipts/${id}/review`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/receipts/${id}`);
  },
};
