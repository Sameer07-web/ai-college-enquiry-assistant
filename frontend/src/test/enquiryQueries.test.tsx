import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import {
  collegeIdSchema,
  normalizeCollegeId,
  secureEnquiryTrackingResponseSchema,
} from '@/features/enquiries/schemas/enquiry.schema';
import {
  enquiryKeys,
  useSecureTrackEnquiryMutation,
  useSubmitEnquiryMutation,
} from '@/features/enquiries/services/enquiryQueries';
import type { EnquiryRequest } from '@/features/enquiries/types/enquiry.types';
import { ApiClientError } from '@/services/api/apiErrors';
import { mockEnquiryResponse } from './msw/handlers';
import { server } from './msw/server';

function createHookWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }

  return Wrapper;
}

describe('Enquiry Queries & Validation Normalization', () => {
  it('normalizes collegeId consistently across schema, query keys, and API requests', () => {
    expect(normalizeCollegeId('  MIT-COE  ')).toBe('mit-coe');

    const normalizedValid = collegeIdSchema.safeParse('  MIT-COE  ');
    expect(normalizedValid.success).toBe(true);
    if (normalizedValid.success) {
      expect(normalizedValid.data).toBe('mit-coe');
    }

    expect(collegeIdSchema.safeParse('INVALID_UPPERCASE').success).toBe(false);
    expect(collegeIdSchema.safeParse('a').success).toBe(false);
    expect(collegeIdSchema.safeParse('   ').success).toBe(false);
    expect(collegeIdSchema.safeParse('mit coe').success).toBe(false);

    expect(enquiryKeys.detail(' 6c3a697e-884f-4a9a-96a0-562c2216216e ', '  MIT-COE  ')).toEqual([
      'enquiries',
      'detail',
      'mit-coe',
      '6c3a697e-884f-4a9a-96a0-562c2216216e',
    ]);
  });

  it('validates SecureEnquiryTrackingResponse at runtime including optional lastUpdatedAt and rejects malformed payloads', () => {
    const valid = secureEnquiryTrackingResponseSchema.safeParse({
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      category: 'ADMISSIONS',
      status: 'RECEIVED',
      receivedAt: '2026-12-01T10:00:00Z',
      lastUpdatedAt: '2026-12-02T12:00:00Z',
    });
    expect(valid.success).toBe(true);

    const validWithoutOptional = secureEnquiryTrackingResponseSchema.safeParse({
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      category: 'FEES',
      status: 'IN_REVIEW',
      receivedAt: '2026-12-01T10:00:00Z',
    });
    expect(validWithoutOptional.success).toBe(true);

    expect(
      secureEnquiryTrackingResponseSchema.safeParse({
        enquiryId: 'not-a-uuid',
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
      }).success,
    ).toBe(false);

    expect(
      secureEnquiryTrackingResponseSchema.safeParse({
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'INVALID_CAT',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
      }).success,
    ).toBe(false);

    expect(
      secureEnquiryTrackingResponseSchema.safeParse({
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: 'not-a-date',
        lastUpdatedAt: 'also-not-a-date',
      }).success,
    ).toBe(false);

    // Reject impossible calendar dates (no JS Date rollover), non-ISO strings, invalid statuses, missing fields, wrong types
    const malformedResponses: unknown[] = [
      null,
      {},
      { enquiryId: mockEnquiryResponse.enquiryId }, // missing required fields
      {
        enquiryId: '',
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
      },
      {
        enquiryId: 12345,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
      },
      {
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'ARBITRARY_INVALID_STATUS',
        receivedAt: '2026-12-01T10:00:00Z',
      },
      {
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-02-30T10:00:00Z', // impossible calendar date
      },
      {
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01', // missing time component
      },
      {
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
        lastUpdatedAt: '2026-13-01T10:00:00Z', // invalid month
      },
    ];

    for (const badResponse of malformedResponses) {
      expect(secureEnquiryTrackingResponseSchema.safeParse(badResponse).success).toBe(false);
    }
  });

  it('submits secure tracking through useSecureTrackEnquiryMutation', async () => {
    let capturedBody: unknown;
    server.use(
      http.post('/api/v1/enquiries/track', async ({ request }) => {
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
    const wrapper = createHookWrapper();
    const { result } = renderHook(() => useSecureTrackEnquiryMutation(), { wrapper });

    const request = {
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'MIT-COE',
      trackingToken: 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s',
    };
    act(() => {
      result.current.mutate(request);
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(capturedBody).toEqual({
      ...request,
      collegeId: 'mit-coe',
    });
    expect(result.current.data).toMatchObject({
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      status: 'RECEIVED',
    });
  });

  it('submits enquiry via useSubmitEnquiryMutation with normalized collegeId and propagates errors', async () => {
    let capturedBody: EnquiryRequest | null = null;

    server.use(
      http.post('/api/v1/enquiries', async ({ request }) => {
        capturedBody = (await request.json()) as EnquiryRequest;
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

    const wrapper = createHookWrapper();
    const { result } = renderHook(() => useSubmitEnquiryMutation(), { wrapper });

    const payload: EnquiryRequest = {
      collegeId: '  MIT-COE  ',
      studentName: 'Aditi Sharma',
      studentEmail: 'aditi.sharma@example.com',
      category: 'ADMISSIONS',
      question: 'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
    };

    act(() => {
      result.current.mutate(payload);
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(capturedBody).toEqual({
      ...payload,
      collegeId: 'mit-coe',
    });

    server.use(
      http.post('/api/v1/enquiries', () => {
        return HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: [
              {
                field: 'studentEmail',
                message: 'Invalid email domain',
                rejectedValue: 'aditi.sharma@example.com',
              },
            ],
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 400 },
        );
      }),
    );

    act(() => {
      result.current.mutate(payload);
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeInstanceOf(ApiClientError);
    expect(result.current.error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });
});
