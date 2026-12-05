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
import type { ApiResponse } from './apiTypes';
import { httpClient, unwrapApiResponse } from './httpClient';

/**
 * Feature gate reflecting backend readiness for privacy-hardened public tracking.
 *
 * The current backend GET /api/v1/enquiries/{id} endpoint is unauthenticated and
 * returns student PII (studentName, studentEmail, question). Public tracking UI
 * must remain disconnected from that unsafe endpoint until POST /api/v1/enquiries/track
 * (with a 256-bit CSPRNG opaque tracking token hash) is implemented on the backend.
 */
export const SECURE_TRACKING_BACKEND_READY: boolean = false;

/**
 * Submits a prospective student enquiry to POST /api/v1/enquiries.
 */
export async function submitEnquiry(
  payload: EnquiryRequest,
  signal?: AbortSignal,
): Promise<EnquiryResponse> {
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
 * Prepared frontend integration contract for privacy-hardened enquiry tracking
 * via POST /api/v1/enquiries/track (token submitted in POST body, never in URL).
 * Fails closed while SECURE_TRACKING_BACKEND_READY is false and validates
 * responses at runtime with secureEnquiryTrackingResponseSchema.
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
