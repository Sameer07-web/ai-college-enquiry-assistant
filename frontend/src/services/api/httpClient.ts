import axios, { type AxiosInstance } from 'axios';
import { ApiClientError, normalizeApiError } from './apiErrors';
import type { ApiResponse } from './apiTypes';

const DEFAULT_API_BASE_URL = '/api/v1';
const DEFAULT_TIMEOUT_MS = 15_000;

export function resolveApiBaseUrl(rawBaseUrl?: string): string {
  const trimmed = rawBaseUrl?.trim() ?? '';
  if (trimmed.length === 0) {
    return DEFAULT_API_BASE_URL;
  }
  const normalized = trimmed.replace(/\/+$/, '');
  return normalized.length > 0 ? normalized : DEFAULT_API_BASE_URL;
}

export const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const httpClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: DEFAULT_TIMEOUT_MS,
  withCredentials: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(normalizeApiError(error)),
);

export function unwrapApiResponse<T>(envelope: ApiResponse<T>): T {
  if (!envelope.success) {
    throw new ApiClientError({
      status: null,
      code: 'HTTP_ERROR',
      message: envelope.message || 'Request did not succeed.',
      validationErrors: [],
      timestamp: envelope.timestamp,
    });
  }
  return envelope.data;
}
