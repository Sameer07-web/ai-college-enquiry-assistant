import type {
  AuditLogItem,
  CountByKeyItem,
  SupportTicketItem,
  TenantSubscriptionData,
} from './adminApi';
import type { ApiResponse } from './apiTypes';
import { ensureCsrfToken } from './authApi';
import { httpClient, unwrapApiResponse } from './httpClient';

export interface PlatformDashboardData {
  totalColleges: number;
  activeColleges: number;
  pendingApprovalColleges: number;
  suspendedColleges: number;
  totalUsers: number;
  totalEnquiries: number;
  totalDocuments: number;
  totalAiMessages: number;
  openSupportTickets: number;
}

export interface PlatformCollegeSummary {
  collegeId: string;
  name: string;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';
}

export interface SubscriptionPlanItem {
  planCode: string;
  name: string;
  monthlyPriceUsd: number;
  maxDocuments: number;
  maxAiMessagesPerMonth: number;
  maxStaffMembers: number;
  maxStorageMb: number;
}

export interface PlatformUserItem {
  userId: string;
  fullName: string;
  email: string;
  platformRole: 'USER' | 'PLATFORM_ADMIN';
  enabled: boolean;
  emailVerified: boolean;
  createdAt: string;
}

export interface TenantAnalyticsRow {
  collegeId: string;
  collegeName: string;
  status: string;
  planCode: string;
  totalEnquiries: number;
  totalDocuments: number;
  totalAiQueries: number;
  storageBytes: number;
}

export interface PlatformAnalyticsData {
  totalColleges: number;
  totalEnquiries: number;
  totalDocuments: number;
  totalAiQueries: number;
  totalAbstainedQueries: number;
  collegesByStatus: CountByKeyItem[];
  enquiriesByStatus: CountByKeyItem[];
  tenantBreakdown: TenantAnalyticsRow[];
}

export async function fetchPlatformDashboard(): Promise<PlatformDashboardData> {
  const response = await httpClient.get<ApiResponse<PlatformDashboardData>>('/platform/dashboard');
  return unwrapApiResponse(response.data);
}

export async function fetchPlatformAnalytics(): Promise<PlatformAnalyticsData> {
  const response = await httpClient.get<ApiResponse<PlatformAnalyticsData>>('/platform/analytics');
  return unwrapApiResponse(response.data);
}

export async function fetchPlatformColleges(status?: string): Promise<PlatformCollegeSummary[]> {
  const response = await httpClient.get<ApiResponse<PlatformCollegeSummary[]>>(
    '/platform/colleges',
    {
      params: status ? { status } : undefined,
    },
  );
  return unwrapApiResponse(response.data);
}

export async function createPlatformCollege(payload: {
  collegeId: string;
  name: string;
  initialStatus?: string;
}): Promise<PlatformCollegeSummary> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<PlatformCollegeSummary>>(
    '/platform/colleges',
    payload,
  );
  return unwrapApiResponse(response.data);
}

export async function approvePlatformCollege(collegeSlug: string): Promise<PlatformCollegeSummary> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<PlatformCollegeSummary>>(
    `/platform/colleges/${encodeURIComponent(collegeSlug)}/approve`,
  );
  return unwrapApiResponse(response.data);
}

export async function updatePlatformCollegeStatus(
  collegeSlug: string,
  status: string,
  reason?: string,
): Promise<PlatformCollegeSummary> {
  await ensureCsrfToken();
  const response = await httpClient.patch<ApiResponse<PlatformCollegeSummary>>(
    `/platform/colleges/${encodeURIComponent(collegeSlug)}/status`,
    { status, reason },
  );
  return unwrapApiResponse(response.data);
}

export async function fetchPlatformPlans(): Promise<SubscriptionPlanItem[]> {
  const response = await httpClient.get<ApiResponse<SubscriptionPlanItem[]>>('/platform/plans');
  return unwrapApiResponse(response.data);
}

export async function updatePlatformCollegeSubscription(
  collegeSlug: string,
  payload: { planCode: string; status?: string },
): Promise<TenantSubscriptionData> {
  await ensureCsrfToken();
  const response = await httpClient.put<ApiResponse<TenantSubscriptionData>>(
    `/platform/colleges/${encodeURIComponent(collegeSlug)}/subscription`,
    payload,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchPlatformUsers(): Promise<PlatformUserItem[]> {
  const response = await httpClient.get<ApiResponse<PlatformUserItem[]>>('/platform/users');
  return unwrapApiResponse(response.data);
}

export async function updatePlatformUserStatus(
  userId: string,
  enabled: boolean,
  reason?: string,
): Promise<PlatformUserItem> {
  await ensureCsrfToken();
  const response = await httpClient.patch<ApiResponse<PlatformUserItem>>(
    `/platform/users/${encodeURIComponent(userId)}/status`,
    { enabled, reason },
  );
  return unwrapApiResponse(response.data);
}

export async function fetchPlatformAuditLogs(): Promise<AuditLogItem[]> {
  const response = await httpClient.get<ApiResponse<AuditLogItem[]>>('/platform/audit-logs');
  return unwrapApiResponse(response.data);
}

export async function fetchPlatformSupportTickets(): Promise<SupportTicketItem[]> {
  const response = await httpClient.get<ApiResponse<SupportTicketItem[]>>(
    '/platform/support-tickets',
  );
  return unwrapApiResponse(response.data);
}

export async function updatePlatformSupportTicket(
  ticketId: string,
  payload: { status: string; resolutionNote?: string },
): Promise<SupportTicketItem> {
  await ensureCsrfToken();
  const response = await httpClient.patch<ApiResponse<SupportTicketItem>>(
    `/platform/support-tickets/${encodeURIComponent(ticketId)}`,
    payload,
  );
  return unwrapApiResponse(response.data);
}

export async function assignPlatformCollegeAdmin(
  collegeSlug: string,
  userId: string,
): Promise<string> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<string>>(
    `/platform/colleges/${encodeURIComponent(collegeSlug)}/admins`,
    { userId },
  );
  return unwrapApiResponse(response.data);
}
