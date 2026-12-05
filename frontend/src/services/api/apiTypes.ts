export const TENANT_HEADER = 'X-College-Id' as const;

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface ValidationErrorDetail {
  field: string;
  message: string;
  rejectedValue: unknown;
}
