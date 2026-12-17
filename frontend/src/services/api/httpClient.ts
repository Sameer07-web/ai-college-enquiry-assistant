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

let cachedCsrfToken: string | null = null;

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

httpClient.interceptors.request.use(async (config) => {
  const method = (config.method ?? 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const cookieToken = readCookie('XSRF-TOKEN');
    if (cookieToken) {
      cachedCsrfToken = cookieToken;
    } else if (!cachedCsrfToken && !config.url?.includes('/auth/csrf')) {
      try {
        const res = await axios.get<ApiResponse<{ token?: string }>>(`${API_BASE_URL}/auth/csrf`, {
          withCredentials: true,
        });
        cachedCsrfToken = res.data.data.token ?? null;
      } catch {
        // Proceed without cached token; server will enforce CSRF if required
      }
    }
    if (cachedCsrfToken && !config.headers['X-XSRF-TOKEN']) {
      config.headers['X-XSRF-TOKEN'] = cachedCsrfToken;
    }
  }
  return config;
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
