import {
  normalizeCollegeId,
  secureEnquiryTrackingResponseSchema,
} from '@/features/enquiries/schemas/enquiry.schema';
import type {
  EnquiryRequest,
  EnquiryResponse,
  SecureEnquiryTrackingRequest,
  SecureEnquiryTrackingResponse,
} from '@/features/enquiries/types/enquiry.types';
import { ApiClientError } from './apiErrors';
import { ensureCsrfToken } from './authApi';
import type { ApiResponse } from './apiTypes';
import { httpClient, unwrapApiResponse } from './httpClient';

/**
 * The backend implements token-verified public tracking at POST /enquiries/track.
 * Keep public tracking independent from the authenticated GET /enquiries/{id} route.
 */
export const SECURE_TRACKING_BACKEND_READY: boolean = true;

/**
 * Submits a prospective student enquiry to POST /api/v1/enquiries.
 */
export async function submitEnquiry(
  payload: EnquiryRequest,
  signal?: AbortSignal,
): Promise<EnquiryResponse> {
  await ensureCsrfToken();
  const normalizedPayload: EnquiryRequest = {
    ...payload,
    collegeId: normalizeCollegeId(payload.collegeId),
  };

  const response = await httpClient.post<ApiResponse<EnquiryResponse>>(
    '/enquiries',
    normalizedPayload,
    {
      signal,
    },
  );
  return unwrapApiResponse(response.data);
}

/**
 * Privacy-hardened enquiry tracking via POST /api/v1/enquiries/track.
 * The token is sent only in the POST body, never in the URL, and responses are
 * validated at runtime with secureEnquiryTrackingResponseSchema.
 */
export async function trackEnquiryWithToken(
  payload: SecureEnquiryTrackingRequest,
  signal?: AbortSignal,
): Promise<SecureEnquiryTrackingResponse> {
  if (!SECURE_TRACKING_BACKEND_READY) {
    throw new ApiClientError({
      status: 501,
      code: 'HTTP_ERROR',
      message:
        'Secure enquiry tracking is awaiting backend support for token-verified POST /api/v1/enquiries/track.',
      validationErrors: [],
    });
  }

  await ensureCsrfToken();
  const normalizedPayload: SecureEnquiryTrackingRequest = {
    enquiryId: payload.enquiryId.trim(),
    collegeId: normalizeCollegeId(payload.collegeId),
    trackingToken: payload.trackingToken.trim(),
  };

  const response = await httpClient.post<ApiResponse<unknown>>(
    '/enquiries/track',
    normalizedPayload,
    {
      signal,
    },
  );
  const unwrapped = unwrapApiResponse(response.data);
  const parsed = secureEnquiryTrackingResponseSchema.safeParse(unwrapped);
  if (!parsed.success) {
    throw new ApiClientError({
      status: response.status,
      code: 'HTTP_ERROR',
      message: 'The server returned an unexpected response. Please try again later.',
      validationErrors: [],
    });
  }
  return parsed.data;
}
