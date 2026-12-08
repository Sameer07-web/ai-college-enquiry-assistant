import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { enquiryRequestSchema } from '@/features/enquiries/schemas/enquiry.schema';
import type { EnquiryRequest } from '@/features/enquiries/types/enquiry.types';
import { ApiClientError, normalizeApiError } from '@/services/api/apiErrors';
import { TENANT_HEADER } from '@/services/api/apiTypes';
import {
  SECURE_TRACKING_BACKEND_READY,
  submitEnquiry,
  trackEnquiryWithToken,
} from '@/services/api/enquiriesApi';
import { getBackendHealth } from '@/services/api/healthApi';
import { resolveApiBaseUrl } from '@/services/api/httpClient';
import { mockEnquiryResponse } from './msw/handlers';
import { server } from './msw/server';

function makeAxiosError(status: number | null, data?: unknown, code?: string): AxiosError {
  const config: InternalAxiosRequestConfig = {
    headers: new AxiosHeaders(),
  };

  if (status === null) {
    return new AxiosError('Network failure', code, config);
  }

  return new AxiosError('Request failed', code, config, undefined, {
    status,
    statusText: 'Error',
    headers: new AxiosHeaders(),
    config,
    data,
  });
}

describe('API Client and Integration', () => {
  it('resolves API base URL safely with /api/v1 default', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('/api/v1');
    expect(resolveApiBaseUrl('   ')).toBe('/api/v1');
    expect(resolveApiBaseUrl('/api/v1/')).toBe('/api/v1');
    expect(resolveApiBaseUrl('https://api.example.com/api/v1/')).toBe(
      'https://api.example.com/api/v1',
    );
  });

  it('fetches HealthResponse directly without attaching X-College-Id', async () => {
    let observedTenantHeader: string | null = 'unexpected';

    server.use(
      http.get('/api/v1/health', ({ request }) => {
        observedTenantHeader = request.headers.get(TENANT_HEADER);
        return HttpResponse.json({
          status: 'UP',
          service: 'AI College Enquiry Assistant',
          version: '1.0.0',
        });
      }),
    );

    const health = await getBackendHealth();

    expect(observedTenantHeader).toBeNull();
    expect(health).toEqual({
      status: 'UP',
      service: 'AI College Enquiry Assistant',
      version: '1.0.0',
    });
  });

  it('serializes enquiry submission payload accurately without X-College-Id header', async () => {
    let capturedBody: unknown = null;
    let capturedTenantHeader: string | null = 'unexpected';
    let csrfInitialized = false;

    server.use(
      http.get('/api/v1/auth/csrf', () => {
        csrfInitialized = true;
        return HttpResponse.json({
          success: true,
          message: 'CSRF token initialized',
          data: null,
          timestamp: '2026-12-01T10:00:00Z',
        });
      }),
      http.post('/api/v1/enquiries', async ({ request }) => {
        capturedTenantHeader = request.headers.get(TENANT_HEADER);
        capturedBody = await request.json();
        return HttpResponse.json(
          {
            success: true,
            message: 'Enquiry submitted successfully',
            data: mockEnquiryResponse,
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 201 },
        );
      }),
    );

    const payload: EnquiryRequest = {
      collegeId: 'mit-coe',
      studentName: 'Aditi Sharma',
      studentEmail: 'aditi.sharma@example.com',
      category: 'ADMISSIONS',
      question: 'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
    };

    const result = await submitEnquiry(payload);

    expect(csrfInitialized).toBe(true);
    expect(capturedTenantHeader).toBeNull();
    expect(capturedBody).toEqual(payload);
    expect(result).toEqual(mockEnquiryResponse);
  });

  it('uses the privacy-safe tracking endpoint after initializing CSRF and sends the token only in the POST body', async () => {
    let csrfInitialized = false;
    let capturedUrl = '';
    let capturedBody: unknown;
    server.use(
      http.get('/api/v1/auth/csrf', () => {
        csrfInitialized = true;
        return HttpResponse.json({
          success: true,
          message: 'CSRF token initialized',
          data: null,
          timestamp: '2026-12-01T10:00:00Z',
        });
      }),
      http.post('/api/v1/enquiries/track', async ({ request }) => {
        capturedUrl = request.url;
        capturedBody = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            enquiryId: mockEnquiryResponse.enquiryId,
            collegeId: 'mit-coe',
            category: 'ADMISSIONS',
            status: 'RECEIVED',
            receivedAt: '2026-12-01T10:00:00Z',
            lastUpdatedAt: '2026-12-01T10:00:00Z',
          },
          timestamp: '2026-12-01T10:00:00Z',
        });
      }),
    );

    const trackingRequest = {
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'MIT-COE',
      trackingToken: 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s',
    };
    const result = await trackEnquiryWithToken(trackingRequest);

    expect(SECURE_TRACKING_BACKEND_READY).toBe(true);
    expect(csrfInitialized).toBe(true);
    expect(capturedUrl).toContain('/api/v1/enquiries/track');
    expect(new URL(capturedUrl).search).toBe('');
    expect(capturedBody).toEqual({
      ...trackingRequest,
      collegeId: 'mit-coe',
    });
    expect(result).toEqual({
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      category: 'ADMISSIONS',
      status: 'RECEIVED',
      receivedAt: '2026-12-01T10:00:00Z',
      lastUpdatedAt: '2026-12-01T10:00:00Z',
    });
  });

  it('normalizes backend validation errors, HTTP errors, timeouts, and network failures', async () => {
    server.use(
      http.post('/api/v1/enquiries', () => {
        return HttpResponse.json(
          {
            success: false,
            message: 'Validation failed for one or more fields',
            data: [
              {
                field: 'studentEmail',
                message: 'Student email must not exceed 255 characters',
                rejectedValue: 'invalid',
              },
            ],
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 400 },
        );
      }),
    );

    const payload: EnquiryRequest = {
      collegeId: 'mit-coe',
      studentName: 'Aditi Sharma',
      studentEmail: 'aditi@example.com',
      category: 'ADMISSIONS',
      question: 'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
    };

    await expect(submitEnquiry(payload)).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed for one or more fields',
      validationErrors: [
        {
          field: 'studentEmail',
          message: 'Student email must not exceed 255 characters',
          rejectedValue: 'invalid',
        },
      ],
    });

    const timeoutErr = normalizeApiError(makeAxiosError(null, undefined, 'ECONNABORTED'));
    expect(timeoutErr).toBeInstanceOf(ApiClientError);
    expect(timeoutErr.code).toBe('TIMEOUT');
    expect(timeoutErr.status).toBeNull();

    const networkErr = normalizeApiError(makeAxiosError(null));
    expect(networkErr.code).toBe('NETWORK_ERROR');
    expect(networkErr.status).toBeNull();

    const notFoundErr = normalizeApiError(
      makeAxiosError(404, {
        success: false,
        message: 'Enquiry not found with ID: 123',
        data: null,
        timestamp: '2026-12-01T10:00:00Z',
      }),
    );
    expect(notFoundErr.code).toBe('HTTP_ERROR');
    expect(notFoundErr.status).toBe(404);
    expect(notFoundErr.message).toBe('Enquiry not found with ID: 123');
    expect(notFoundErr.validationErrors).toEqual([]);
  });

  it('validates enquiry payloads using Zod rules matching backend constraints', () => {
    const valid = enquiryRequestSchema.safeParse({
      collegeId: 'mit-coe',
      studentName: 'Rahul Verma',
      studentEmail: 'rahul.verma@example.com',
      category: 'FEES',
      question: 'What is the annual tuition fee structure for B.Tech students?',
    });
    expect(valid.success).toBe(true);

    const invalid = enquiryRequestSchema.safeParse({
      collegeId: 'INVALID_UPPERCASE',
      studentName: 'A',
      studentEmail: 'not-an-email',
      category: 'FEES',
      question: 'Short',
    });
    expect(invalid.success).toBe(false);
  });
});
