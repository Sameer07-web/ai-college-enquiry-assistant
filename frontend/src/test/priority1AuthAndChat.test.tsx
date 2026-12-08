import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { server } from './msw/server';

function renderWithAuth(initialEntry: string) {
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
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const openStudentUser = {
  userId: 'user-open-student',
  fullName: 'Arjun Kumar',
  email: 'arjun@example.com',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [],
};

describe('Priority 1: Auth Recovery, Explore Colleges & Multi-College AI Chat', () => {
  it('allows self-registered open student to choose active college in AI chat and send collegeSlug', async () => {
    const user = userEvent.setup();
    let capturedCollegeSlug: string | undefined;

    server.use(
      http.get('/api/v1/auth/csrf', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: null,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: openStudentUser,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/notifications/unread-count', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: { unreadCount: 0 },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/chat/query', async ({ request }) => {
        const body = (await request.json()) as {
          question: string;
          collegeSlug?: string;
        };
        capturedCollegeSlug = body.collegeSlug;
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            conversationId: 'conv-alpha-1',
            messageId: 'msg-alpha-1',
            collegeId: body.collegeSlug ?? 'college-alpha',
            collegeName: 'College Alpha',
            question: body.question,
            answer: 'Tuition is INR 1,80,000 per year. [Source 1]',
            abstained: false,
            citations: [
              {
                documentId: 'doc-1',
                documentName: 'fee-structure.pdf',
                chunkId: 'chunk-1',
                chunkIndex: 0,
                pageNumber: 3,
                excerpt: 'Tuition Fee: INR 1,80,000 per year.',
                score: 0.92,
              },
            ],
            suggestedFollowUps: [],
            latencyMs: 18,
            createdAt: new Date().toISOString(),
          },
          timestamp: new Date().toISOString(),
        });
      }),
    );

    renderWithAuth('/chat');

    const collegeSelect = await screen.findByLabelText(/Target college/i);
    await user.selectOptions(collegeSelect, 'college-alpha');

    await user.type(screen.getByLabelText(/Ask AI question/i), 'What is the fee structure?');
    await user.click(screen.getByRole('button', { name: /^Ask$/i }));

    expect(await screen.findByText(/Tuition is INR 1,80,000 per year/i)).toBeInTheDocument();
    expect(capturedCollegeSlug).toBe('college-alpha');
  });

  it('validates Confirm Password mismatch on /register and submits forgot/reset password and email verification', async () => {
    const user = userEvent.setup();
    let forgotEmail = '';
    let resetPayload: { token?: string; newPassword?: string } = {};
    let verifiedToken = '';

    server.use(
      http.get('/api/v1/auth/csrf', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: null,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/auth/forgot-password', async ({ request }) => {
        const body = (await request.json()) as { email: string };
        forgotEmail = body.email;
        return HttpResponse.json({
          success: true,
          message: 'Queued',
          data: null,
          timestamp: new Date().toISOString(),
        });
      }),
      http.post('/api/v1/auth/reset-password', async ({ request }) => {
        resetPayload = (await request.json()) as { token?: string; newPassword?: string };
        return HttpResponse.json({
          success: true,
          message: 'Password reset',
          data: null,
          timestamp: new Date().toISOString(),
        });
      }),
      http.post('/api/v1/auth/verify-email', async ({ request }) => {
        const body = (await request.json()) as { token: string };
        verifiedToken = body.token;
        return HttpResponse.json({
          success: true,
          message: 'Verified',
          data: null,
          timestamp: new Date().toISOString(),
        });
      }),
    );

    const regRender = renderWithAuth('/register');
    await user.type(await screen.findByLabelText(/Full Name/i), 'Arjun Kumar');
    await user.type(screen.getByLabelText(/Email Address/i), 'arjun@example.com');
    await user.type(screen.getByLabelText(/^Password$/i), 'Password#123');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'Mismatch#123');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(await screen.findByText(/Passwords do not match/i)).toBeInTheDocument();
    regRender.unmount();

    // Forgot password flow
    const forgotRender = renderWithAuth('/forgot-password');
    await user.type(await screen.findByLabelText(/Email Address/i), 'arjun@example.com');
    await user.click(screen.getByRole('button', { name: /Send Reset Instructions/i }));
    expect(await screen.findByText(/Check your inbox/i)).toBeInTheDocument();
    expect(forgotEmail).toBe('arjun@example.com');
    forgotRender.unmount();

    // Reset password flow
    const resetRender = renderWithAuth('/reset-password#token=RESET_TOKEN_12345678901234567890');
    expect(window.location.hash).not.toContain('RESET_TOKEN_');
    await user.type(await screen.findByLabelText(/^New Password$/i), 'NewStrong#999');
    await user.type(screen.getByLabelText(/Confirm New Password/i), 'NewStrong#999');
    await user.click(screen.getByRole('button', { name: /Reset Password/i }));
    expect(await screen.findByText(/Password updated successfully/i)).toBeInTheDocument();
    expect(resetPayload.token).toBe('RESET_TOKEN_12345678901234567890');
    resetRender.unmount();

    // Verify email auto-submit flow
    const verifyRender = renderWithAuth('/verify-email#token=VERIFY_TOKEN_1234567890123456789');
    await waitFor(() => {
      expect(verifiedToken).toBe('VERIFY_TOKEN_1234567890123456789');
    });
    expect(window.location.hash).not.toContain('VERIFY_TOKEN_');
    expect(await screen.findByText(/Email verified/i)).toBeInTheDocument();
    verifyRender.unmount();

    verifiedToken = '';
    const queryToken = 'UNSUPPORTED_QUERY_TOKEN_1234567890';
    const queryTokenRender = renderWithAuth(`/verify-email?token=${queryToken}&source=email`);
    expect(await screen.findByLabelText(/Verification Token/i)).toHaveValue('');
    await waitFor(() => {
      expect(window.location.search).toBe('?source=email');
    });
    expect(verifiedToken).toBe('');
    queryTokenRender.unmount();

    resetPayload = {};
    const queryResetToken = 'UNSUPPORTED_RESET_QUERY_TOKEN_123456';
    const queryResetRender = renderWithAuth(`/reset-password?token=${queryResetToken}`);
    await user.type(await screen.findByLabelText(/^New Password$/i), 'NewStrong#999');
    await user.type(screen.getByLabelText(/Confirm New Password/i), 'NewStrong#999');
    await user.click(screen.getByRole('button', { name: /Reset Password/i }));
    expect(await screen.findByText(/valid token from your email/i)).toBeInTheDocument();
    expect(resetPayload.token).toBeUndefined();
    expect(window.location.search).toBe('');
    queryResetRender.unmount();
  });

  it('renders /colleges directory and prefills /enquiries/new via query param', async () => {
    const user = userEvent.setup();
    const collegesRender = renderWithAuth('/colleges');

    expect(await screen.findByRole('heading', { name: /Explore Colleges/i })).toBeInTheDocument();
    expect(await screen.findByText('MIT College of Engineering')).toBeInTheDocument();
    expect(screen.getByText('College Alpha')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Search active colleges/i), 'Alpha');
    expect(screen.queryByText('MIT College of Engineering')).not.toBeInTheDocument();
    expect(screen.getByText('College Alpha')).toBeInTheDocument();
    collegesRender.unmount();

    const enquiryRender = renderWithAuth('/enquiries/new?collegeSlug=college-alpha');
    expect(await screen.findByLabelText(/College Identifier/i)).toHaveValue('college-alpha');
    enquiryRender.unmount();
  });
});
