import type { HealthResponse } from './apiTypes';
import { httpClient } from './httpClient';

/**
 * Fetches backend service health from GET /api/v1/health.
 * Note: this endpoint returns HealthResponse directly (not wrapped in ApiResponse<T>).
 */
export async function getBackendHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await httpClient.get<HealthResponse>('/health', { signal });
  return response.data;
}
