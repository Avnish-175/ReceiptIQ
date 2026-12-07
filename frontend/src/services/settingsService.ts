import { apiClient } from './api';

export interface UserSettingsData {
  currency: string;
  notification_preferences: Record<string, boolean>;
}

export const settingsService = {
  async get(): Promise<UserSettingsData> {
    const { data } = await apiClient.get<UserSettingsData>('/settings');
    return data;
  },

  async update(payload: Partial<UserSettingsData>): Promise<UserSettingsData> {
    const { data } = await apiClient.patch<UserSettingsData>('/settings', payload);
    return data;
  },
};
