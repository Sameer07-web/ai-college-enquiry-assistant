import type { ApiResponse } from './apiTypes';
import { ensureCsrfToken } from './authApi';
import { httpClient, unwrapApiResponse } from './httpClient';

export interface NotificationItem {
  notificationId: string;
  type: string;
  title: string;
  message: string;
  referenceId: string | null;
  read: boolean;
  createdAt: string;
  readAt: string | null;
}

export interface UnreadCountResponse {
  unreadCount: number;
}

export async function fetchNotifications(): Promise<NotificationItem[]> {
  const response = await httpClient.get<ApiResponse<NotificationItem[]>>('/notifications');
  return unwrapApiResponse(response.data);
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  const response = await httpClient.get<ApiResponse<UnreadCountResponse>>(
    '/notifications/unread-count',
  );
  return unwrapApiResponse(response.data).unreadCount;
}

export async function markNotificationRead(notificationId: string): Promise<NotificationItem> {
  await ensureCsrfToken();
  const response = await httpClient.patch<ApiResponse<NotificationItem>>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
  );
  return unwrapApiResponse(response.data);
}

export interface NotificationPreferencesData {
  emailEnquiryUpdates: boolean;
  emailAiDigest: boolean;
  inAppEnabled: boolean;
  updatedAt: string | null;
}

export async function markAllNotificationsRead(): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<null>>('/notifications/read-all');
  unwrapApiResponse(response.data);
}

export async function fetchNotificationPreferences(): Promise<NotificationPreferencesData> {
  const response = await httpClient.get<ApiResponse<NotificationPreferencesData>>(
    '/notifications/preferences',
  );
  return unwrapApiResponse(response.data);
}

export async function updateNotificationPreferences(payload: {
  emailEnquiryUpdates: boolean;
  emailAiDigest: boolean;
  inAppEnabled: boolean;
}): Promise<NotificationPreferencesData> {
  await ensureCsrfToken();
  const response = await httpClient.put<ApiResponse<NotificationPreferencesData>>(
    '/notifications/preferences',
    payload,
  );
  return unwrapApiResponse(response.data);
}
