import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { appRoutes } from '@/app/router';
import { EnquiryTrackingForm } from '@/features/enquiries/components/EnquiryTrackingForm';
import { EnquiryTrackingResult } from '@/features/enquiries/components/EnquiryTrackingResult';
import { secureEnquiryLookupSchema } from '@/features/enquiries/schemas/enquiry.schema';
import type { SecureEnquiryTrackingResponse } from '@/features/enquiries/types/enquiry.types';
import { SECURE_TRACKING_BACKEND_READY, trackEnquiryWithToken } from '@/services/api/enquiriesApi';
import { mockEnquiryResponse } from './msw/handlers';
import { server } from './msw/server';

function renderAtRoute(initialEntry = '/enquiries/track') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('Enquiry Tracking (/enquiries/track) — Privacy Gate & Secure Contract', () => {
  it('renders tracking page, privacy gate notice, required fields, and disables submission while backend is unready', () => {
    expect(SECURE_TRACKING_BACKEND_READY).toBe(false);
    renderAtRoute('/enquiries/track');

    expect(screen.getByRole('heading', { name: /Track Your Enquiry/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Public Tracking Paused Pending Backend Token Verification/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Enquiry Identifier/i)).toBeRequired();
    expect(screen.getByLabelText(/College Identifier/i)).toBeRequired();
    expect(screen.getByLabelText(/Tracking Token/i)).toBeRequired();
    expect(screen.getByRole('button', { name: /Track Enquiry/i })).toBeDisabled();

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb).toHaveTextContent('Track Enquiry');
  });

  it('never calls unsafe GET /api/v1/enquiries/:id even when query params are present, and never pre-fills trackingToken from URL', () => {
    let unsafeEndpointCalled = false;
    server.use(
      http.get('/api/v1/enquiries/:id', () => {
        unsafeEndpointCalled = true;
        return HttpResponse.json({}, { status: 200 });
      }),
    );

    renderAtRoute(
      `/enquiries/track?enquiryId=${encodeURIComponent(mockEnquiryResponse.enquiryId)}&collegeId=MIT-COE&trackingToken=leaked-token-in-url`,
    );

    expect(unsafeEndpointCalled).toBe(false);
    expect(screen.getByLabelText(/Enquiry Identifier/i)).toHaveValue(mockEnquiryResponse.enquiryId);
    expect(screen.getByLabelText(/College Identifier/i)).toHaveValue('MIT-COE');
    expect(screen.getByLabelText(/Tracking Token/i)).toHaveValue('');
    expect(screen.getByText(/Saved Enquiry Reference/i)).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
  });

  it('fails closed in trackEnquiryWithToken while SECURE_TRACKING_BACKEND_READY is false', async () => {
    await expect(
      trackEnquiryWithToken({
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        trackingToken: 'a'.repeat(32),
      }),
    ).rejects.toThrow(/awaiting backend support/i);
  });

  it('validates enquiryId, collegeId, and trackingToken in EnquiryTrackingForm when backend ready flag is enabled in isolation', async () => {
    const onSearch = vi.fn();
    const user = userEvent.setup({ delay: null });

    render(
      <EnquiryTrackingForm
        initialValues={{ enquiryId: '', collegeId: '', trackingToken: '' }}
        isSearching={false}
        isBackendReady={true}
        onSearch={onSearch}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Track Enquiry/i }));
    expect(await screen.findByText(/Enquiry identifier is required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/College identifier must be between 2 and 50 characters/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tracking token must be a valid 43-character Base64url token/i),
    ).toBeInTheDocument();
    expect(onSearch).not.toHaveBeenCalled();

    const validToken = 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s';
    await user.type(screen.getByLabelText(/Enquiry Identifier/i), mockEnquiryResponse.enquiryId);
    await user.type(screen.getByLabelText(/College Identifier/i), '  MIT-COE  ');
    await user.type(screen.getByLabelText(/Tracking Token/i), validToken);
    await user.click(screen.getByRole('button', { name: /Track Enquiry/i }));

    expect(onSearch).toHaveBeenCalledWith({
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      trackingToken: validToken,
    });
  });

  it('disables form submission while searching', () => {
    render(
      <EnquiryTrackingForm
        initialValues={{ enquiryId: '', collegeId: '', trackingToken: '' }}
        isSearching={true}
        isBackendReady={true}
        onSearch={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Searching/i })).toBeDisabled();
    expect(screen.getByLabelText(/Enquiry Identifier/i)).toBeDisabled();
    expect(screen.getByLabelText(/College Identifier/i)).toBeDisabled();
    expect(screen.getByLabelText(/Tracking Token/i)).toBeDisabled();
  });

  it('renders privacy-minimized SecureEnquiryTrackingResponse without student PII and supports Track another enquiry', async () => {
    const onTrackAnother = vi.fn();
    const user = userEvent.setup({ delay: null });
    const safeResponse: SecureEnquiryTrackingResponse = {
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      category: 'ADMISSIONS',
      status: 'RECEIVED',
      receivedAt: '2026-12-01T10:00:00Z',
    };

    render(<EnquiryTrackingResult enquiry={safeResponse} onTrackAnother={onTrackAnother} />);

    expect(screen.getByRole('heading', { name: /^Enquiry Status$/i })).toBeInTheDocument();
    expect(screen.getByText('RECEIVED')).toBeInTheDocument();
    expect(screen.getByText('ADMISSIONS')).toBeInTheDocument();
    expect(screen.queryByText(mockEnquiryResponse.studentEmail)).not.toBeInTheDocument();
    expect(screen.queryByText(mockEnquiryResponse.studentName)).not.toBeInTheDocument();
    expect(screen.queryByText(mockEnquiryResponse.question)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Track another enquiry/i }));
    expect(onTrackAnother).toHaveBeenCalledTimes(1);
  });

  it('validates canonical 43-char Base64url 32-byte tokens and rejects invalid/non-canonical/padded/empty values', () => {
    const validToken = 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s';
    const validUrlSafeToken = '_-A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0w';

    for (const token of [validToken, validUrlSafeToken]) {
      const parsed = secureEnquiryLookupSchema.safeParse({
        enquiryId: ` ${mockEnquiryResponse.enquiryId} `,
        collegeId: '  MIT-COE  ',
        trackingToken: `  ${token}  `,
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.collegeId).toBe('mit-coe');
        expect(parsed.data.trackingToken).toBe(token);
      }
    }

    const invalidCases = [
      '', // empty
      '     ', // whitespace-only
      'too-short-token', // invalid length (< 43)
      `${validToken}a`, // invalid length (> 43)
      'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1+', // invalid character '+'
      'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1/', // invalid character '/'
      'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1=', // contains padding '='
      'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1v', // non-canonical (non-zero trailing 2 bits)
    ];

    for (const badToken of invalidCases) {
      expect(
        secureEnquiryLookupSchema.safeParse({
          enquiryId: mockEnquiryResponse.enquiryId,
          collegeId: 'mit-coe',
          trackingToken: badToken,
        }).success,
      ).toBe(false);
    }
  });
});
