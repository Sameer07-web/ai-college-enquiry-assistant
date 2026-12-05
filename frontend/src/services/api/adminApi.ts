import type { ApiResponse } from './apiTypes';
import { ensureCsrfToken } from './authApi';
import { httpClient, unwrapApiResponse } from './httpClient';
import type { EnquiryResponseItem, StatusHistoryItem } from './studentApi';

export interface CollegeDashboardData {
  collegeId: string;
  collegeName: string;
  totalEnquiries: number;
  openEnquiries: number;
  unassignedEnquiries: number;
  respondedEnquiries: number;
  resolvedOrClosedEnquiries: number;
  activeStaffCount: number;
  indexedDocumentsCount: number;
  aiQueriesCount: number;
  inReviewEnquiries?: number;
  receivedEnquiries?: number;
}

export interface AdminEnquirySummary {
  enquiryId: string;
  collegeId: string;
  studentName: string;
  studentEmail: string;
  category: string;
  question: string;
  status: string;
  receivedAt: string;
  assignedToUserId: string | null;
  assignedToName: string | null;
}

export interface PagedAdminEnquiries {
  items: AdminEnquirySummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminEnquiryDetail extends AdminEnquirySummary {
  responses: EnquiryResponseItem[];
  statusHistory: StatusHistoryItem[];
}

export interface CollegeMember {
  userId: string;
  fullName: string;
  email: string;
  collegeId: string;
  role: 'COLLEGE_STAFF' | 'COLLEGE_ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
}

export interface SearchEnquiriesParams {
  status?: string;
  category?: string;
  q?: string;
  unassignedOnly?: boolean;
  page?: number;
  size?: number;
}

export async function fetchCollegeDashboard(collegeSlug: string): Promise<CollegeDashboardData> {
  const response = await httpClient.get<ApiResponse<CollegeDashboardData>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/dashboard`,
  );
  return unwrapApiResponse(response.data);
}

export async function searchCollegeEnquiries(
  collegeSlug: string,
  params: SearchEnquiriesParams,
): Promise<PagedAdminEnquiries> {
  const response = await httpClient.get<ApiResponse<PagedAdminEnquiries>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/enquiries/search`,
    { params },
  );
  return unwrapApiResponse(response.data);
}

export async function fetchAdminEnquiryDetail(
  collegeSlug: string,
  enquiryId: string,
): Promise<AdminEnquiryDetail> {
  const response = await httpClient.get<ApiResponse<AdminEnquiryDetail>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/enquiries/${encodeURIComponent(enquiryId)}/detail`,
  );
  return unwrapApiResponse(response.data);
}

export async function updateEnquiryStatus(
  collegeSlug: string,
  enquiryId: string,
  status: string,
  note?: string,
): Promise<AdminEnquiryDetail> {
  await ensureCsrfToken();
  const response = await httpClient.patch<ApiResponse<AdminEnquiryDetail>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/enquiries/${encodeURIComponent(enquiryId)}/status`,
    { status, note },
  );
  return unwrapApiResponse(response.data);
}

export async function assignEnquiryToStaff(
  collegeSlug: string,
  enquiryId: string,
  assignedToUserId: string | null,
): Promise<AdminEnquiryDetail> {
  await ensureCsrfToken();
  const response = await httpClient.patch<ApiResponse<AdminEnquiryDetail>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/enquiries/${encodeURIComponent(enquiryId)}/assign`,
    { assignedToUserId },
  );
  return unwrapApiResponse(response.data);
}

export async function addEnquiryResponse(
  collegeSlug: string,
  enquiryId: string,
  responseType: 'PUBLIC' | 'INTERNAL_NOTE',
  body: string,
): Promise<EnquiryResponseItem> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<EnquiryResponseItem>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/enquiries/${encodeURIComponent(enquiryId)}/responses`,
    { responseType, body },
  );
  return unwrapApiResponse(response.data);
}

export async function fetchCollegeMembers(
  collegeSlug: string,
  includeInactive = false,
): Promise<CollegeMember[]> {
  const response = await httpClient.get<ApiResponse<CollegeMember[]>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/memberships`,
    { params: includeInactive ? { includeInactive: true } : undefined },
  );
  return unwrapApiResponse(response.data);
}

export async function inviteCollegeStaff(
  collegeSlug: string,
  payload: { fullName: string; email: string },
): Promise<CollegeMember> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<CollegeMember>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/staff/invite`,
    payload,
  );
  return unwrapApiResponse(response.data);
}

export interface CountByKeyItem {
  label: string;
  count: number;
}

export interface TrendPoint {
  date: string;
  count: number;
}

export interface FrequentQuestionItem {
  question: string;
  askCount: number;
}

export interface CollegeAnalyticsData {
  collegeId: string;
  collegeName: string;
  totalEnquiries: number;
  openEnquiries: number;
  resolvedEnquiries: number;
  totalDocuments: number;
  indexedDocuments: number;
  totalAiQueries: number;
  abstainedAiQueries: number;
  abstentionRatePercent: number;
  helpfulFeedbackCount: number;
  unhelpfulFeedbackCount: number;
  enquiriesByStatus: CountByKeyItem[];
  enquiriesByCategory: CountByKeyItem[];
  enquiryTrend: TrendPoint[];
  frequentQuestions: FrequentQuestionItem[];
}

export interface AuditLogItem {
  auditId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: string | null;
  createdAt: string;
}

export interface SupportTicketItem {
  ticketId: string;
  collegeId: string;
  collegeName: string;
  createdByEmail: string;
  subject: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TenantSubscriptionData {
  subscriptionId: string;
  collegeId: string;
  collegeName: string;
  planCode: string;
  planName: string;
  status: string;
  startsAt: string;
  endsAt: string | null;
  currentDocuments: number;
  maxDocuments: number;
  currentMonthAiMessages: number;
  maxAiMessagesPerMonth: number;
  currentStaffMembers: number;
  maxStaffMembers: number;
  currentStorageBytes: number;
  maxStorageMb: number;
}

export interface RolePermissionItem {
  roleName: string;
  permissionKey: string;
}

export interface CollegeChatLogItem {
  messageId: string;
  conversationId: string;
  studentUserId: string;
  studentName: string;
  question: string;
  answer: string;
  abstained: boolean;
  createdAt: string;
}

export async function updateCollegeMemberStatus(
  collegeSlug: string,
  userId: string,
  status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED',
): Promise<CollegeMember> {
  await ensureCsrfToken();
  const response = await httpClient.patch<ApiResponse<CollegeMember>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/memberships/${encodeURIComponent(userId)}`,
    { status },
  );
  return unwrapApiResponse(response.data);
}

export async function fetchCollegeAnalytics(collegeSlug: string): Promise<CollegeAnalyticsData> {
  const response = await httpClient.get<ApiResponse<CollegeAnalyticsData>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/analytics`,
  );
  return unwrapApiResponse(response.data);
}

export async function exportCollegeEnquiriesCsvBlob(collegeSlug: string): Promise<Blob> {
  const response = await httpClient.get<Blob>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/enquiries/export`,
    { responseType: 'blob' },
  );
  return response.data;
}

export async function fetchCollegeAuditLogs(collegeSlug: string): Promise<AuditLogItem[]> {
  const response = await httpClient.get<ApiResponse<AuditLogItem[]>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/audit-logs`,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchCollegeSubscription(
  collegeSlug: string,
): Promise<TenantSubscriptionData> {
  const response = await httpClient.get<ApiResponse<TenantSubscriptionData>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/subscription`,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchCollegeRolePermissions(
  collegeSlug: string,
): Promise<RolePermissionItem[]> {
  const response = await httpClient.get<ApiResponse<RolePermissionItem[]>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/permissions`,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchCollegeSupportTickets(
  collegeSlug: string,
): Promise<SupportTicketItem[]> {
  const response = await httpClient.get<ApiResponse<SupportTicketItem[]>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/support-tickets`,
  );
  return unwrapApiResponse(response.data);
}

export async function createCollegeSupportTicket(
  collegeSlug: string,
  payload: { subject: string; description: string; priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' },
): Promise<SupportTicketItem> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<SupportTicketItem>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/support-tickets`,
    payload,
  );
  return unwrapApiResponse(response.data);
}

export interface CollegeAiSettingsData {
  collegeId: string;
  collegeName: string;
  assistantName: string;
  welcomeMessage: string;
  abstentionFallbackNotice: string;
  topK: number;
  similarityThreshold: number;
  updatedAt: string | null;
}

export interface UpdateCollegeAiSettingsPayload {
  assistantName: string;
  welcomeMessage: string;
  abstentionFallbackNotice: string;
  topK: number;
  similarityThreshold: number;
}

export async function fetchCollegeChatLogs(collegeSlug: string): Promise<CollegeChatLogItem[]> {
  const response = await httpClient.get<ApiResponse<CollegeChatLogItem[]>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/chat-logs`,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchCollegeAiSettings(collegeSlug: string): Promise<CollegeAiSettingsData> {
  const response = await httpClient.get<ApiResponse<CollegeAiSettingsData>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/ai-settings`,
  );
  return unwrapApiResponse(response.data);
}

export async function updateCollegeAiSettings(
  collegeSlug: string,
  payload: UpdateCollegeAiSettingsPayload,
): Promise<CollegeAiSettingsData> {
  await ensureCsrfToken();
  const response = await httpClient.put<ApiResponse<CollegeAiSettingsData>>(
    `/admin/colleges/${encodeURIComponent(collegeSlug)}/ai-settings`,
    payload,
  );
  return unwrapApiResponse(response.data);
}
