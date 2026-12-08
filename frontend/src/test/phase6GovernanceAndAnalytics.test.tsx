import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

const studentUser = {
  userId: 'user-student-1',
  fullName: 'Aarav Sharma',
  email: 'aarav@example.com',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [],
};

const collegeAdminUser = {
  userId: 'user-admin-1',
  fullName: 'Priya Nair',
  email: 'priya@mit-coe.edu',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [
    {
      collegeId: 'mit-coe',
      collegeName: 'MIT College of Engineering',
      role: 'COLLEGE_ADMIN',
      status: 'ACTIVE',
    },
  ],
};

const platformAdminUser = {
  userId: 'user-super-1',
  fullName: 'Root Platform Admin',
  email: 'super@platform.edu',
  enabled: true,
  emailVerified: true,
  platformRole: 'PLATFORM_ADMIN',
  effectiveRoles: ['ROLE_PLATFORM_ADMIN', 'ROLE_SUPER_ADMIN', 'ROLE_USER'],
  memberships: [],
};

function setupCommonHandlers(currentUser: Record<string, unknown> | null) {
  server.use(
    http.get('/api/v1/auth/csrf', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: null,
        timestamp: new Date().toISOString(),
      }),
    ),
    http.get('/api/v1/auth/me', () => {
      if (!currentUser) {
        return HttpResponse.json(
          {
            success: false,
            message: 'Unauthorized',
            data: null,
            timestamp: new Date().toISOString(),
          },
          { status: 401 },
        );
      }
      return HttpResponse.json({
        success: true,
        message: 'OK',
        data: currentUser,
        timestamp: new Date().toISOString(),
      });
    }),
    http.get('/api/v1/notifications/unread-count', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: { unreadCount: 0 },
        timestamp: new Date().toISOString(),
      }),
    ),
  );
}

describe('Phase 6 Platform Governance, Analytics, MFA & Compliance', () => {
  it('renders public Privacy & Terms pages and restricts /platform from non-PLATFORM_ADMIN users', async () => {
    setupCommonHandlers(null);
    const { unmount } = renderWithAuth('/privacy');
    expect(
      await screen.findByRole('heading', { name: /Privacy & DPDP Notice/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Multi-Tenant Isolation/i)).toBeInTheDocument();
    unmount();

    setupCommonHandlers(studentUser);
    renderWithAuth('/platform');
    expect(await screen.findByText(/Platform Access Restricted/i)).toBeInTheDocument();
  });

  it('loads Platform Super Admin console (/platform) and approves PENDING_APPROVAL colleges', async () => {
    const user = userEvent.setup();
    setupCommonHandlers(platformAdminUser);

    const colleges = [
      { collegeId: 'pune-inst', name: 'Pune Institute', status: 'PENDING_APPROVAL' },
    ];
    const users = [
      {
        userId: 'user-target-1',
        fullName: 'College Operator',
        email: 'operator@example.edu',
        platformRole: 'USER',
        enabled: true,
        emailVerified: true,
        createdAt: '2026-11-30T09:00:00Z',
      },
    ];

    server.use(
      http.get('/api/v1/platform/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            totalColleges: 1,
            activeColleges: 0,
            pendingApprovalColleges: 1,
            suspendedColleges: 0,
            totalUsers: 5,
            totalEnquiries: 12,
            totalDocuments: 2,
            totalAiMessages: 8,
            openSupportTickets: 1,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/colleges', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: colleges,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/platform/colleges/pune-inst/approve', () => {
        if (colleges[0]) {
          colleges[0].status = 'ACTIVE';
        }
        return HttpResponse.json({
          success: true,
          message: 'Approved',
          data: colleges[0] ?? null,
          timestamp: new Date().toISOString(),
        });
      }),
      http.get('/api/v1/platform/plans', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              planCode: 'FREE',
              name: 'Starter Free',
              monthlyPriceUsd: 0,
              maxDocuments: 5,
              maxAiMessagesPerMonth: 200,
              maxStaffMembers: 2,
              maxStorageMb: 25,
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/users', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: users,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.patch('/api/v1/platform/colleges/pune-inst/status', async ({ request }) => {
        const body = (await request.json()) as { status: string };
        const college = colleges[0];
        if (college) {
          college.status = body.status;
        }
        return HttpResponse.json({
          success: true,
          message: 'Updated',
          data: college ?? null,
          timestamp: new Date().toISOString(),
        });
      }),
      http.patch('/api/v1/platform/users/user-target-1/status', async ({ request }) => {
        const body = (await request.json()) as { enabled: boolean };
        const account = users[0];
        if (account) {
          account.enabled = body.enabled;
        }
        return HttpResponse.json({
          success: true,
          message: 'Updated',
          data: account ?? null,
          timestamp: new Date().toISOString(),
        });
      }),
      http.get('/api/v1/platform/support-tickets', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/audit-logs', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/analytics', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            totalColleges: 1,
            totalEnquiries: 12,
            totalDocuments: 2,
            totalAiQueries: 8,
            totalAbstainedQueries: 1,
            collegesByStatus: [],
            enquiriesByStatus: [],
            tenantBreakdown: [
              {
                collegeId: 'pune-inst',
                collegeName: 'Pune Institute',
                status: 'ACTIVE',
                planCode: 'FREE',
                totalEnquiries: 12,
                totalDocuments: 2,
                totalAiQueries: 8,
                storageBytes: 1048576,
              },
            ],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderWithAuth('/platform');
    expect(
      await screen.findByRole('heading', { name: /Platform Super Admin Console/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('progressbar', { name: 'Pune Institute documents quota usage' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('progressbar', { name: 'Pune Institute documents quota usage' }),
    ).toHaveAttribute('aria-valuenow', '40');
    expect(
      screen.getByRole('progressbar', { name: 'Pune Institute storage quota usage' }),
    ).toHaveAttribute('aria-valuenow', '4');

    await user.click(screen.getByRole('button', { name: /Approve/i }));
    expect(await screen.findByText(/Approved onboarding for Pune Institute/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    expect(
      screen.getByRole('group', { name: 'Confirm suspending Pune Institute' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Confirm suspending Pune Institute' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    await user.click(screen.getByRole('button', { name: 'Confirm suspension' }));
    expect(await screen.findByText(/status to SUSPENDED/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Disable' }));
    expect(
      screen.getByRole('group', { name: 'Confirm disabling College Operator' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm disable' }));
    expect(await screen.findByText(/operator@example.edu is now DISABLED/i)).toBeInTheDocument();
  });

  it('renders College Admin analytics, quota status, support tickets, and role permissions (/admin/analytics)', async () => {
    const user = userEvent.setup();
    setupCommonHandlers(collegeAdminUser);
    const tickets: Array<Record<string, unknown>> = [];

    server.use(
      http.get('/api/v1/admin/colleges/mit-coe/analytics', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            totalEnquiries: 25,
            openEnquiries: 5,
            resolvedEnquiries: 20,
            totalDocuments: 3,
            indexedDocuments: 3,
            totalAiQueries: 18,
            abstainedAiQueries: 2,
            abstentionRatePercent: 11.1,
            helpfulFeedbackCount: 10,
            unhelpfulFeedbackCount: 1,
            enquiriesByStatus: [{ label: 'RECEIVED', count: 5 }],
            enquiriesByCategory: [{ label: 'ADMISSIONS', count: 15 }],
            enquiryTrend: [],
            frequentQuestions: [{ question: 'What is the cutoff?', askCount: 4 }],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/mit-coe/subscription', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            subscriptionId: 'sub-1',
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            planCode: 'PRO',
            planName: 'Campus Pro',
            status: 'ACTIVE',
            startsAt: '2026-12-01T00:00:00Z',
            endsAt: null,
            currentDocuments: 3,
            maxDocuments: 50,
            currentMonthAiMessages: 18,
            maxAiMessagesPerMonth: 5000,
            currentStaffMembers: 4,
            maxStaffMembers: 15,
            currentStorageBytes: 4096,
            maxStorageMb: 500,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/mit-coe/audit-logs', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/mit-coe/permissions', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [{ roleName: 'COLLEGE_ADMIN', permissionKey: 'ENQUIRY_EXPORT' }],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/mit-coe/support-tickets', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: tickets,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/mit-coe/chat-logs', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/admin/colleges/mit-coe/support-tickets', async ({ request }) => {
        const body = (await request.json()) as {
          subject: string;
          description: string;
          priority: string;
        };
        const created = {
          ticketId: 'ticket-1',
          collegeId: 'mit-coe',
          collegeName: 'MIT College of Engineering',
          createdByEmail: 'priya@mit-coe.edu',
          subject: body.subject,
          description: body.description,
          priority: body.priority,
          status: 'OPEN',
          resolutionNote: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        tickets.push(created);
        return HttpResponse.json(
          { success: true, message: 'Created', data: created, timestamp: new Date().toISOString() },
          { status: 201 },
        );
      }),
    );

    renderWithAuth('/admin/analytics');
    expect(
      await screen.findByText(/MIT College of Engineering Analytics & Governance/i),
    ).toBeInTheDocument();
    expect(await screen.findByText(/COLLEGE_ADMIN: ENQUIRY_EXPORT/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Support Ticket Subject'), 'Need higher quota');
    await user.type(
      screen.getByLabelText('Support Ticket Description'),
      'Please increase AI quota.',
    );
    await user.click(screen.getByRole('button', { name: /Submit Ticket/i }));

    expect(
      await screen.findByText(/Support ticket submitted to Platform Administration/i),
    ).toBeInTheDocument();
    expect(await screen.findByText('Need higher quota')).toBeInTheDocument();
  });

  it('supports Student Personal Vault upload validation and MFA/preferences setup', async () => {
    const user = userEvent.setup();
    setupCommonHandlers(studentUser);
    const docs: Array<Record<string, unknown>> = [];

    server.use(
      http.get('/api/v1/student/documents', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: docs,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/student/documents', () => {
        const saved = {
          documentId: 'pdoc-1',
          title: 'SAT Score Report',
          filename: 'scores.pdf',
          notes: 'For engineering applications',
          fileSizeBytes: 2048,
          contentHash: 'hash-1',
          createdAt: new Date().toISOString(),
        };
        docs.push(saved);
        return HttpResponse.json(
          { success: true, message: 'Saved', data: saved, timestamp: new Date().toISOString() },
          { status: 201 },
        );
      }),
      http.get('/api/v1/auth/mfa/status', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: { enabled: false, verifiedAt: null },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/auth/mfa/setup', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: { secretBase32: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/test' },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/auth/mfa/verify', () =>
        HttpResponse.json({
          success: true,
          message: 'MFA enabled',
          data: {
            enabled: true,
            verifiedAt: new Date().toISOString(),
            recoveryCodes: ['ABCD-2345', 'EFGH-6789'],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/auth/sessions', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/notifications/preferences', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            emailEnquiryUpdates: true,
            emailAiDigest: false,
            inAppEnabled: true,
            updatedAt: null,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    const { unmount } = renderWithAuth('/student/documents');
    expect(
      await screen.findByRole('heading', { name: /Personal Document Vault/i }),
    ).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/PDF File/i);
    fireEvent.change(fileInput, {
      target: { files: [new File(['bad'], 'malware.exe', { type: 'application/octet-stream' })] },
    });
    await user.click(screen.getByRole('button', { name: /Save to Private Vault/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Only PDF documents/i);

    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4'], 'scores.pdf', { type: 'application/pdf' })] },
    });
    await user.type(screen.getByLabelText(/Document Title/i), 'SAT Score Report');
    await user.click(screen.getByRole('button', { name: /Save to Private Vault/i }));

    expect(await screen.findByText(/Stored personal document/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('SAT Score Report')).toBeInTheDocument();
    });
    unmount();

    renderWithAuth('/student/settings');
    expect(
      await screen.findByRole('heading', { name: /Account Settings & Security/i }),
    ).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /Set Up Authenticator App/i }));
    expect(await screen.findByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();
    await user.type(screen.getByLabelText('6-digit verification code'), '123456');
    await user.click(screen.getByRole('button', { name: /Verify & Enable MFA/i }));
    expect(await screen.findByText('ABCD-2345')).toBeInTheDocument();
  });
});
