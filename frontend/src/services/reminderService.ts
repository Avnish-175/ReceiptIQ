import { apiClient } from './api';
import type {
  Reminder,
  ReminderListResponse,
  ReminderPayload,
  ReminderUpdatePayload,
} from '../types';

export interface ReminderQueryParams {
  page?: number;
  page_size?: number;
  status?: 'all' | 'pending' | 'completed' | 'overdue' | 'upcoming';
  sort_order?: 'asc' | 'desc';
  purchase_id?: number;
  warranty_id?: number;
  return_policy_id?: number;
}

export const reminderService = {
  async list(params: ReminderQueryParams = {}): Promise<ReminderListResponse> {
    const { data } = await apiClient.get<ReminderListResponse>('/reminders', { params });
    return data;
  },

  async getById(id: number): Promise<Reminder> {
    const { data } = await apiClient.get<Reminder>(`/reminders/${id}`);
    return data;
  },

  async create(payload: ReminderPayload): Promise<Reminder> {
    const { data } = await apiClient.post<Reminder>('/reminders', payload);
    return data;
  },

  async update(id: number, payload: ReminderUpdatePayload): Promise<Reminder> {
    const { data } = await apiClient.patch<Reminder>(`/reminders/${id}`, payload);
    return data;
  },

  async setCompletion(id: number, is_completed: boolean): Promise<Reminder> {
    const { data } = await apiClient.patch<Reminder>(`/reminders/${id}/complete`, { is_completed });
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/reminders/${id}`);
  },
};
