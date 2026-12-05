import type { ApiResponse } from './apiTypes';
import { httpClient, unwrapApiResponse } from './httpClient';

export interface MembershipSummary {
  collegeId: string;
  collegeName: string;
  role: 'COLLEGE_STAFF' | 'COLLEGE_ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
}

export interface AuthUser {
  userId: string;
  fullName: string;
  email: string;
  enabled: boolean;
  emailVerified: boolean;
  platformRole: 'USER' | 'PLATFORM_ADMIN';
  effectiveRoles: string[];
  memberships: MembershipSummary[];
  mfaEnabled?: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
  totpCode?: string;
}

export interface MfaStatusData {
  enabled: boolean;
  verifiedAt: string | null;
  recoveryCodes?: string[];
}

export interface MfaSetupData {
  secretBase32: string;
  otpauthUri: string;
}

export interface ActiveSessionData {
  sessionId: string;
  createdAt: string;
  lastAccessedAt: string;
  expiresAt: string;
  current: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export async function ensureCsrfToken(): Promise<void> {
  await httpClient.get<ApiResponse<null>>('/auth/csrf');
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const response = await httpClient.get<ApiResponse<AuthUser>>('/auth/me');
  return unwrapApiResponse(response.data);
}

export async function loginUser(payload: LoginPayload): Promise<AuthUser> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<AuthUser>>('/auth/login', payload);
  return unwrapApiResponse(response.data);
}

export async function registerUser(payload: RegisterPayload): Promise<AuthUser> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<AuthUser>>('/auth/register', payload);
  return unwrapApiResponse(response.data);
}

export async function logoutUser(): Promise<void> {
  await ensureCsrfToken();
  await httpClient.post<ApiResponse<null>>('/auth/logout');
}

export async function changeUserPassword(payload: ChangePasswordPayload): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<null>>('/auth/change-password', payload);
  unwrapApiResponse(response.data);
}

export async function fetchMfaStatus(): Promise<MfaStatusData> {
  const response = await httpClient.get<ApiResponse<MfaStatusData>>('/auth/mfa/status');
  return unwrapApiResponse(response.data);
}

export async function setupMfa(): Promise<MfaSetupData> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<MfaSetupData>>('/auth/mfa/setup');
  return unwrapApiResponse(response.data);
}

export async function verifyMfaSetup(code: string): Promise<MfaStatusData> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<MfaStatusData>>('/auth/mfa/verify', { code });
  return unwrapApiResponse(response.data);
}

export async function disableMfa(currentPassword: string, code: string): Promise<MfaStatusData> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<MfaStatusData>>('/auth/mfa/disable', {
    currentPassword,
    code,
  });
  return unwrapApiResponse(response.data);
}

export async function fetchActiveSessions(): Promise<ActiveSessionData[]> {
  const response = await httpClient.get<ApiResponse<ActiveSessionData[]>>('/auth/sessions');
  return unwrapApiResponse(response.data);
}

export async function revokeSession(sessionId: string): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.delete<ApiResponse<null>>(
    `/auth/sessions/${encodeURIComponent(sessionId)}`,
  );
  unwrapApiResponse(response.data);
}

export async function revokeOtherSessions(): Promise<number> {
  await ensureCsrfToken();
  const response = await httpClient.delete<ApiResponse<number>>('/auth/sessions');
  return unwrapApiResponse(response.data);
}

export async function verifyEmail(token: string): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<null>>('/auth/verify-email', { token });
  unwrapApiResponse(response.data);
}

export async function resendVerificationEmail(email: string): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<null>>('/auth/resend-verification', { email });
  unwrapApiResponse(response.data);
}

export async function forgotPassword(email: string): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<null>>('/auth/forgot-password', { email });
  unwrapApiResponse(response.data);
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<null>>('/auth/reset-password', {
    token,
    newPassword,
  });
  unwrapApiResponse(response.data);
}
