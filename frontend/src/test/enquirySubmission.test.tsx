import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { appRoutes } from '@/app/router';
import * as enquiriesApi from '@/services/api/enquiriesApi';
import { mockEnquiryResponse } from './msw/handlers';
import { server } from './msw/server';

function renderAtRoute(initialEntry = '/enquiries/new') {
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

async function fillValidForm(
  user: ReturnType<typeof userEvent.setup>,
  overrides?: {
    studentName?: string;
    studentEmail?: string;
    collegeId?: string;
    category?: string;
    question?: string;
  },
) {
  await user.type(screen.getByLabelText(/Student Name/i), overrides?.studentName ?? 'Aditi Sharma');
  await user.type(
    screen.getByLabelText(/Student Email/i),
    overrides?.studentEmail ?? 'aditi.sharma@example.com',
  );
  await user.type(screen.getByLabelText(/College Identifier/i), overrides?.collegeId ?? 'MIT-COE');
  await user.selectOptions(
    screen.getByLabelText(/Enquiry Category/i),
    overrides?.category ?? 'ADMISSIONS',
  );
  await user.type(
    screen.getByLabelText(/Enquiry Question/i),
    overrides?.question ??
      'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
  );
}

describe('Public Enquiry Submission (/enquiries/new)', () => {
  it('renders the enquiry submission page with heading, supported fields, and submit button', () => {
    renderAtRoute('/enquiries/new');

    expect(screen.getByRole('heading', { name: /Submit a College Enquiry/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Student Name/i)).toBeRequired();
    expect(screen.getByLabelText(/Student Email/i)).toBeRequired();
    expect(screen.getByLabelText(/College Identifier/i)).toBeRequired();
    expect(screen.getByLabelText(/Enquiry Category/i)).toBeRequired();
    expect(screen.getByLabelText(/Enquiry Question/i)).toBeRequired();
    expect(screen.getByRole('button', { name: /Submit Enquiry/i })).toBeEnabled();

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb).toHaveTextContent('Submit Enquiry');
  });

  it('validates empty submission and invalid fields client-side without calling the API', async () => {
    let apiCalled = false;
    server.use(
      http.post('/api/v1/enquiries', () => {
        apiCalled = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );

    const user = userEvent.setup({ delay: null });
    renderAtRoute('/enquiries/new');

    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    expect(
      await screen.findByText(/Student name must be between 2 and 100 characters/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Student email is required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/College identifier must be between 2 and 50 characters/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Question must be between 10 and 1000 characters/i),
    ).toBeInTheDocument();

    expect(screen.getByLabelText(/Student Name/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/Enquiry Category/i)).toHaveAttribute('aria-invalid', 'true');
    expect(apiCalled).toBe(false);
  });

  it('validates invalid email, college identifier, and short question length', async () => {
    const user = userEvent.setup({ delay: null });
    renderAtRoute('/enquiries/new');

    await user.type(screen.getByLabelText(/Student Name/i), 'Aditi Sharma');
    await user.type(screen.getByLabelText(/Student Email/i), 'not-an-email');
    await user.type(screen.getByLabelText(/College Identifier/i), 'invalid_slug!');
    await user.type(screen.getByLabelText(/Enquiry Question/i), 'Too short');

    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    expect(
      await screen.findByText(/Student email must be a well-formed email address/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /College identifier must contain only lowercase alphanumeric characters and hyphens/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Question must be between 10 and 1000 characters/i),
    ).toBeInTheDocument();
  });

  it('submits valid payload, shows loading state, prevents duplicate submissions, and renders confirmation with tracking link', async () => {
    let postCount = 0;
    let capturedBody: unknown = null;
    let releaseRequest = () => {};

    server.use(
      http.post('/api/v1/enquiries', async ({ request }) => {
        postCount += 1;
        capturedBody = await request.json();
        await new Promise<void>((resolve) => {
          releaseRequest = resolve;
        });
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

    const user = userEvent.setup({ delay: null });
    renderAtRoute('/enquiries/new');

    await fillValidForm(user);

    const submitButton = screen.getByRole('button', { name: /Submit Enquiry/i });
    await user.click(submitButton);

    const loadingButton = await screen.findByRole('button', { name: /Submitting.../i });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute('aria-busy', 'true');

    // Attempt duplicate click while request is in flight
    await user.click(loadingButton);
    expect(postCount).toBe(1);

    expect(capturedBody).toEqual({
      collegeId: 'mit-coe',
      studentName: 'Aditi Sharma',
      studentEmail: 'aditi.sharma@example.com',
      category: 'ADMISSIONS',
      question: 'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
    });

    releaseRequest();

    expect(
      await screen.findByRole('heading', { name: /Enquiry Submitted Successfully/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/private tracking token sent to your email/i)).toBeInTheDocument();
    expect(screen.getByTestId('submitted-enquiry-id')).toHaveTextContent(
      mockEnquiryResponse.enquiryId,
    );
    expect(screen.queryByText('aditi.sharma@example.com')).not.toBeInTheDocument();

    const trackLink = within(screen.getByRole('main')).getByRole('link', {
      name: /Track Enquiry/i,
    });
    const href = trackLink.getAttribute('href') ?? '';
    expect(href).toBe(
      `/enquiries/track?enquiryId=${encodeURIComponent(mockEnquiryResponse.enquiryId)}&collegeId=${encodeURIComponent(mockEnquiryResponse.collegeId)}`,
    );
    expect(href).not.toContain('aditi.sharma@example.com');
  });

  it('maps backend 400 ValidationErrorDetail entries to form fields and preserves entered values', async () => {
    server.use(
      http.post('/api/v1/enquiries', () => {
        return HttpResponse.json(
          {
            success: false,
            message: 'Validation failed for one or more fields',
            data: [
              {
                field: 'studentEmail',
                message: 'Student email domain is not accepted',
                rejectedValue: 'aditi.sharma@example.com',
              },
            ],
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 400 },
        );
      }),
    );

    const user = userEvent.setup({ delay: null });
    renderAtRoute('/enquiries/new');
    await fillValidForm(user);

    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    expect(await screen.findByText('Student email domain is not accepted')).toBeInTheDocument();
    expect(screen.getByLabelText(/Student Email/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/Student Name/i)).toHaveValue('Aditi Sharma');
    expect(screen.getByLabelText(/College Identifier/i)).toHaveValue('MIT-COE');
  });

  it('handles HTTP 500, network failure, and unexpected errors safely while preserving form values', async () => {
    server.use(
      http.post('/api/v1/enquiries', () => {
        return HttpResponse.json(
          {
            success: false,
            message: 'Internal SQL stacktrace should not be shown',
            data: null,
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 500 },
        );
      }),
    );

    const user = userEvent.setup({ delay: null });
    renderAtRoute('/enquiries/new');
    await fillValidForm(user);

    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Enquiry Submission Failed/i);
    expect(alert).toHaveTextContent(/server encountered an error/i);
    expect(alert).not.toHaveTextContent(/SQL/i);
    expect(screen.getByLabelText(/Student Name/i)).toHaveValue('Aditi Sharma');

    // Network failure
    server.use(
      http.post('/api/v1/enquiries', () => {
        return HttpResponse.error();
      }),
    );

    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Unable to reach the backend service/i);
    });
    expect(screen.getByLabelText(/Student Email/i)).toHaveValue('aditi.sharma@example.com');
  });

  it('navigates from HomePage to /enquiries/new and allows resetting after submission', async () => {
    const user = userEvent.setup({ delay: null });
    renderAtRoute('/');

    const main = screen.getByRole('main');
    await user.click(within(main).getByRole('link', { name: /Submit Enquiry/i }));

    expect(
      await screen.findByRole('heading', { name: /Submit a College Enquiry/i }),
    ).toBeInTheDocument();

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    expect(
      await screen.findByRole('heading', { name: /Enquiry Submitted Successfully/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Submit another enquiry/i }));
    expect(screen.getByLabelText(/Student Name/i)).toBeInTheDocument();
  });

  it('navigates from confirmation to token-based tracking without calling the authenticated enquiry detail GET', async () => {
    let unsafeGetCalled = false;
    server.use(
      http.get('/api/v1/enquiries/:id', () => {
        unsafeGetCalled = true;
        return HttpResponse.json({}, { status: 200 });
      }),
    );

    const user = userEvent.setup({ delay: null });
    renderAtRoute('/enquiries/new');

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    expect(
      await screen.findByRole('heading', { name: /Enquiry Submitted Successfully/i }),
    ).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('main')).getByRole('link', { name: /Track Enquiry/i }),
    );

    expect(await screen.findByRole('heading', { name: /Track Your Enquiry/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Page not found/i })).not.toBeInTheDocument();
    expect(unsafeGetCalled).toBe(false);
    expect(screen.getByLabelText(/Enquiry Identifier/i)).toHaveValue(mockEnquiryResponse.enquiryId);
    expect(screen.getByLabelText(/College Identifier/i)).toHaveValue(mockEnquiryResponse.collegeId);
  });

  it('handles HTTP 409 conflict safely without exposing backend internals and preserves form values', async () => {
    server.use(
      http.post('/api/v1/enquiries', () => {
        return HttpResponse.json(
          {
            success: false,
            message: 'Constraint uk_enquiries_enquiry_id violated in MySQL',
            data: null,
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 409 },
        );
      }),
    );

    const user = userEvent.setup({ delay: null });
    renderAtRoute('/enquiries/new');
    await fillValidForm(user);

    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/data conflict/i);
    expect(alert).not.toHaveTextContent(/MySQL/i);
    expect(alert).not.toHaveTextContent(/uk_enquiries/i);
    expect(screen.getByLabelText(/Student Name/i)).toHaveValue('Aditi Sharma');
    expect(screen.getByLabelText(/Student Email/i)).toHaveValue('aditi.sharma@example.com');
    expect(screen.getByLabelText(/College Identifier/i)).toHaveValue('MIT-COE');
  });

  it('handles unexpected client-side errors safely without exposing stack traces and preserves form values', async () => {
    const submitSpy = vi
      .spyOn(enquiriesApi, 'submitEnquiry')
      .mockRejectedValueOnce(new Error('Raw internal TypeError stack detail'));

    try {
      const user = userEvent.setup({ delay: null });
      renderAtRoute('/enquiries/new');
      await fillValidForm(user);

      await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(
        /Unable to submit your enquiry right now\. Please verify your details and try again\./i,
      );
      expect(alert).not.toHaveTextContent(/Raw internal TypeError/i);
      expect(screen.getByLabelText(/Student Name/i)).toHaveValue('Aditi Sharma');
      expect(screen.getByLabelText(/Enquiry Question/i)).toHaveValue(
        'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
      );
    } finally {
      submitSpy.mockRestore();
    }
  });
});
