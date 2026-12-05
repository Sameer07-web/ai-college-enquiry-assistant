import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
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

function setupCommonHandlers(
  currentUser: Record<string, unknown>,
  notifications: Array<Record<string, unknown>> = [],
) {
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
        data: currentUser,
        timestamp: new Date().toISOString(),
      }),
    ),
    http.get('/api/v1/notifications/unread-count', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: { unreadCount: notifications.length },
        timestamp: new Date().toISOString(),
      }),
    ),
    http.get('/api/v1/notifications', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: notifications,
        timestamp: new Date().toISOString(),
      }),
    ),
  );
}

const multiMembershipUser = {
  userId: 'user-multi-1',
  fullName: 'Priya Nair',
  email: 'priya@multi.edu',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_COLLEGE_ADMIN'],
  memberships: [
    {
      collegeId: 'revoked-college',
      collegeName: 'Revoked College',
      role: 'COLLEGE_ADMIN',
      status: 'REVOKED',
    },
    {
      collegeId: 'staff-college',
      collegeName: 'Staff Only College',
      role: 'COLLEGE_STAFF',
      status: 'ACTIVE',
    },
    {
      collegeId: 'admin-college',
      collegeName: 'Admin Home College',
      role: 'COLLEGE_ADMIN',
      status: 'ACTIVE',
    },
  ],
};

describe('Audit Remediation & Frontend Readiness Fixes', () => {
  it('supports pagination while preserving filters and validates reply length on /admin/enquiries', async () => {
    const user = userEvent.setup();
    const observedQueries: Array<{
      page: string | null;
      size: string | null;
      status: string | null;
      q: string | null;
    }> = [];
    let postReplyCalled = false;

    setupCommonHandlers({
      ...multiMembershipUser,
      memberships: [multiMembershipUser.memberships[2]],
    });

    server.use(
      http.get('/api/v1/admin/colleges/admin-college/enquiries/search', ({ request }) => {
        const url = new URL(request.url);
        const page = url.searchParams.get('page');
        const size = url.searchParams.get('size');
        const status = url.searchParams.get('status');
        const q = url.searchParams.get('q');
        observedQueries.push({ page, size, status, q });

        const pageNum = Number(page ?? '0');
        const items =
          pageNum === 0
            ? [
                {
                  enquiryId: 'enq-p0',
                  collegeId: 'admin-college',
                  studentName: 'Page Zero Student',
                  studentEmail: 'p0@example.com',
                  category: 'FEES',
                  question: 'Hostel fee page zero question?',
                  status: 'RECEIVED',
                  receivedAt: '2026-12-04T08:00:00Z',
                  assignedToUserId: null,
                  assignedToName: null,
                },
              ]
            : [
                {
                  enquiryId: 'enq-p1',
                  collegeId: 'admin-college',
                  studentName: 'Page One Student',
                  studentEmail: 'p1@example.com',
                  category: 'FEES',
                  question: 'Hostel fee page one question?',
                  status: 'RECEIVED',
                  receivedAt: '2026-12-04T09:00:00Z',
                  assignedToUserId: null,
                  assignedToName: null,
                },
              ];

        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            items,
            page: pageNum,
            size: Number(size ?? '20'),
            totalElements: 25,
            totalPages: 2,
          },
          timestamp: new Date().toISOString(),
        });
      }),
      http.get('/api/v1/admin/colleges/admin-college/memberships', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/admin-college/enquiries/enq-p0/detail', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            enquiryId: 'enq-p0',
            collegeId: 'admin-college',
            studentName: 'Page Zero Student',
            studentEmail: 'p0@example.com',
            category: 'FEES',
            question: 'Hostel fee page zero question?',
            status: postReplyCalled ? 'RESPONDED' : 'RECEIVED',
            receivedAt: '2026-12-04T08:00:00Z',
            assignedToUserId: null,
            assignedToName: null,
            responses: postReplyCalled
              ? [
                  {
                    responseId: 'resp-1',
                    responseType: 'PUBLIC',
                    body: 'Fee is INR 80,000.',
                    authorUserId: 'user-multi-1',
                    authorName: 'Priya Nair',
                    createdAt: '2026-12-04T11:00:00Z',
                  },
                ]
              : [],
            statusHistory: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/admin/colleges/admin-college/enquiries/enq-p0/responses', () => {
        postReplyCalled = true;
        return HttpResponse.json(
          {
            success: true,
            message: 'Recorded',
            data: {
              responseId: 'resp-1',
              responseType: 'PUBLIC',
              body: 'Fee is INR 80,000.',
              authorUserId: 'user-multi-1',
              authorName: 'Priya Nair',
              createdAt: '2026-12-04T11:00:00Z',
            },
            timestamp: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
    );

    renderWithAuth('/admin/enquiries');

    expect(await screen.findByText('Page Zero Student', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/Page 1 of 2/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'RECEIVED');
    await user.type(screen.getByLabelText('Search enquiries'), 'hostel');

    await waitFor(() => {
      const latest = observedQueries[observedQueries.length - 1];
      expect(latest).toEqual({ page: '0', size: '20', status: 'RECEIVED', q: 'hostel' });
    });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Page One Student')).toBeInTheDocument();
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();

    expect(observedQueries[observedQueries.length - 1]).toEqual({
      page: '1',
      size: '20',
      status: 'RECEIVED',
      q: 'hostel',
    });

    await user.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByText('Page Zero Student')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Triage' }));
    const replyField = await screen.findByLabelText(/Reply or note body/i);

    await user.type(replyField, 'A');
    await user.click(screen.getByRole('button', { name: /Send Official Reply/i }));

    expect(
      await screen.findByText(/Please enter at least 2 characters for your reply or note/i),
    ).toBeInTheDocument();
    expect(postReplyCalled).toBe(false);

    await user.type(replyField, 'B');
    expect(
      screen.queryByText(/Please enter at least 2 characters for your reply or note/i),
    ).not.toBeInTheDocument();

    await user.clear(replyField);
    await user.type(replyField, 'Fee is INR 80,000.');
    await user.click(screen.getByRole('button', { name: /Send Official Reply/i }));

    await waitFor(() => {
      expect(postReplyCalled).toBe(true);
    });
    expect(await screen.findByText('Fee is INR 80,000.')).toBeInTheDocument();
  });

  it('downloads college documents via authenticated Blob, handles 401/403/404, and resets file input on /admin/documents & /student/documents', async () => {
    const user = userEvent.setup();
    let downloadStatus = 200;
    let adminUploadCount = 0;
    let studentUploadCount = 0;

    setupCommonHandlers(multiMembershipUser);

    server.use(
      http.get('/api/v1/colleges/admin-college/documents', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              documentId: 'doc-1',
              collegeId: 'admin-college',
              filename: 'fallback-name.pdf',
              contentType: 'application/pdf',
              fileSizeBytes: 1024,
              contentHash: 'hash-1',
              category: 'FEES',
              status: 'INDEXED',
              pageCount: 2,
              chunkCount: 2,
              errorMessage: null,
              createdAt: '2026-12-04T10:00:00Z',
              updatedAt: '2026-12-04T10:00:00Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/colleges/admin-college/documents', () => {
        adminUploadCount += 1;
        return HttpResponse.json(
          {
            success: true,
            message: 'Uploaded',
            data: {
              documentId: `doc-${String(adminUploadCount + 1)}`,
              collegeId: 'admin-college',
              filename: 'prospectus.pdf',
              contentType: 'application/pdf',
              fileSizeBytes: 512,
              contentHash: 'hash-2',
              category: 'GENERAL',
              status: 'INDEXED',
              pageCount: 1,
              chunkCount: 1,
              errorMessage: null,
              createdAt: '2026-12-04T10:00:00Z',
              updatedAt: '2026-12-04T10:00:00Z',
            },
            timestamp: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
      http.get('/api/v1/colleges/admin-college/documents/doc-1/download', () => {
        if (downloadStatus === 200) {
          return new HttpResponse(new Blob(['%PDF-1.4 content'], { type: 'application/pdf' }), {
            status: 200,
            headers: {
              'Content-Disposition': 'attachment; filename="official-fee-guide.pdf"',
              'Content-Type': 'application/pdf',
            },
          });
        }
        return HttpResponse.json(
          {
            success: false,
            message: 'Error',
            data: null,
            timestamp: new Date().toISOString(),
          },
          { status: downloadStatus },
        );
      }),
      http.get('/api/v1/student/documents', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/student/documents', () => {
        studentUploadCount += 1;
        return HttpResponse.json(
          {
            success: true,
            message: 'Saved',
            data: {
              documentId: `sdoc-${String(studentUploadCount)}`,
              title: 'Transcript',
              filename: 'transcript.pdf',
              notes: null,
              fileSizeBytes: 512,
              contentHash: 'shash',
              createdAt: '2026-12-04T10:00:00Z',
            },
            timestamp: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
    );

    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-pdf');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function captureDownload(this: HTMLAnchorElement) {
        expect(this.download).toBe('official-fee-guide.pdf');
      });

    try {
      const { unmount } = renderWithAuth('/admin/documents');
      const downloadBtn = await screen.findByRole('button', {
        name: /Download fallback-name\.pdf/i,
      });

      await user.click(downloadBtn);
      await waitFor(() => {
        expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
        expect(anchorClickSpy).toHaveBeenCalledTimes(1);
        expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-pdf');
      });

      downloadStatus = 404;
      await user.click(downloadBtn);
      expect(await screen.findByRole('alert')).toHaveTextContent(
        /could not be found on the server/i,
      );

      downloadStatus = 403;
      await user.click(downloadBtn);
      expect(await screen.findByRole('alert')).toHaveTextContent(/do not have permission/i);

      downloadStatus = 401;
      await user.click(downloadBtn);
      expect(await screen.findByRole('alert')).toHaveTextContent(/session has expired/i);

      // Verify file input resets and same file can be re-uploaded on /admin/documents
      const kbInput = screen.getByLabelText<HTMLInputElement>(/PDF File/i);
      const pdfFile = new File(['%PDF-1.4'], 'prospectus.pdf', { type: 'application/pdf' });
      fireEvent.change(kbInput, { target: { files: [pdfFile] } });
      await user.click(screen.getByRole('button', { name: /Upload & Index/i }));
      expect(await screen.findByText(/prospectus\.pdf" uploaded and indexed/i)).toBeInTheDocument();
      expect(kbInput.value).toBe('');

      fireEvent.change(kbInput, { target: { files: [pdfFile] } });
      await user.click(screen.getByRole('button', { name: /Upload & Index/i }));
      await waitFor(() => {
        expect(adminUploadCount).toBe(2);
      });

      unmount();

      // Verify file input resets and same file can be re-uploaded on /student/documents
      renderWithAuth('/student/documents');
      const vaultInput = await screen.findByLabelText<HTMLInputElement>(/PDF File/i);
      const studentFile = new File(['%PDF-1.4'], 'transcript.pdf', { type: 'application/pdf' });
      fireEvent.change(vaultInput, { target: { files: [studentFile] } });
      await user.click(screen.getByRole('button', { name: /Save to Private Vault/i }));
      expect(await screen.findByText(/Stored personal document/i)).toBeInTheDocument();
      expect(vaultInput.value).toBe('');

      fireEvent.change(vaultInput, { target: { files: [studentFile] } });
      await user.click(screen.getByRole('button', { name: /Save to Private Vault/i }));
      await waitFor(() => {
        expect(studentUploadCount).toBe(2);
      });
    } finally {
      createObjectUrlSpy.mockRestore();
      revokeObjectUrlSpy.mockRestore();
      anchorClickSpy.mockRestore();
    }
  });

  it('assigns initial COLLEGE_ADMIN on /platform with validation and feedback', async () => {
    const user = userEvent.setup();
    let capturedUserId: string | null = null;

    setupCommonHandlers({
      userId: 'user-super-1',
      fullName: 'Root Platform Admin',
      email: 'super@platform.edu',
      enabled: true,
      emailVerified: true,
      platformRole: 'PLATFORM_ADMIN',
      effectiveRoles: ['ROLE_PLATFORM_ADMIN'],
      memberships: [],
    });

    server.use(
      http.get('/api/v1/platform/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            totalColleges: 1,
            activeColleges: 1,
            pendingApprovalColleges: 0,
            suspendedColleges: 0,
            totalUsers: 1,
            totalEnquiries: 0,
            totalDocuments: 0,
            totalAiMessages: 0,
            openSupportTickets: 0,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/colleges', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [{ collegeId: 'pune-inst', name: 'Pune Institute', status: 'ACTIVE' }],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/plans', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/users', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              userId: 'user-candidate-42',
              fullName: 'Rohan Kulkarni',
              email: 'rohan@pune.edu',
              platformRole: 'USER',
              enabled: true,
              emailVerified: true,
              createdAt: '2026-12-04T09:00:00Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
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
            totalEnquiries: 0,
            totalDocuments: 0,
            totalAiQueries: 0,
            totalAbstainedQueries: 0,
            collegesByStatus: [],
            enquiriesByStatus: [],
            tenantBreakdown: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/platform/colleges/pune-inst/admins', async ({ request }) => {
        const body = (await request.json()) as { userId: string };
        capturedUserId = body.userId;
        return HttpResponse.json(
          {
            success: true,
            message: 'College admin assigned',
            data: body.userId,
            timestamp: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
    );

    renderWithAuth('/platform');

    const assignButton = await screen.findByRole('button', { name: /Assign College Admin/i });
    await user.click(assignButton);
    expect(await screen.findByText(/Select a college tenant/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('College for admin assignment'), 'pune-inst');
    await user.click(assignButton);
    expect(await screen.findByText(/Select or enter a user account/i)).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('User for admin assignment'),
      'user-candidate-42',
    );
    await user.click(assignButton);

    expect(
      await screen.findByText(/Assigned initial COLLEGE_ADMIN role to Rohan Kulkarni/i),
    ).toBeInTheDocument();
    expect(capturedUserId).toBe('user-candidate-42');
  });

  it('closes AppHeader notifications popover on Escape, outside click, and route change while displaying active role', async () => {
    const user = userEvent.setup();
    setupCommonHandlers(multiMembershipUser, [
      {
        notificationId: 'n-1',
        type: 'SYSTEM',
        title: 'Quota check',
        message: 'All documents indexed.',
        referenceId: null,
        read: false,
        createdAt: '2026-12-04T10:00:00Z',
        readAt: null,
      },
    ]);

    server.use(
      http.get('/api/v1/admin/colleges/admin-college/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'admin-college',
            collegeName: 'Admin Home College',
            totalEnquiries: 4,
            openEnquiries: 1,
            unassignedEnquiries: 0,
            respondedEnquiries: 2,
            resolvedOrClosedEnquiries: 1,
            activeStaffCount: 2,
            indexedDocumentsCount: 1,
            aiQueriesCount: 5,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/admin-college/memberships', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderWithAuth('/admin/dashboard');

    expect(
      await screen.findByRole('heading', { name: /Admin Home College Dashboard/i }),
    ).toBeInTheDocument();

    // Active COLLEGE_ADMIN selected over earlier REVOKED / COLLEGE_STAFF memberships
    const header = screen.getByRole('banner');
    const userSummary = within(header).getByText('Priya Nair').parentElement;
    expect(userSummary).not.toBeNull();
    expect(userSummary).toHaveTextContent('College Admin');

    const bellButton = screen.getByRole('button', { name: /Notifications/i });
    await user.click(bellButton);
    const popover = await screen.findByRole('region', { name: /Notification center/i });
    expect(popover.className).toContain('max-w-[calc(100vw-2rem)]');

    // Escape closes popover and restores focus
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: /Notification center/i })).not.toBeInTheDocument();
    expect(bellButton).toHaveFocus();

    // Outside click closes popover
    await user.click(bellButton);
    expect(await screen.findByRole('region', { name: /Notification center/i })).toBeInTheDocument();
    await user.click(screen.getByRole('heading', { name: /Admin Home College Dashboard/i }));
    expect(screen.queryByRole('region', { name: /Notification center/i })).not.toBeInTheDocument();

    // Route change closes popover
    await user.click(bellButton);
    expect(await screen.findByRole('region', { name: /Notification center/i })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Staff Management' }));
    expect(await screen.findByRole('heading', { name: /Staff Management/i })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Notification center/i })).not.toBeInTheDocument();
    expect(screen.getByText(/manage memberships for admin-college/i)).toBeInTheDocument();
  });

  it('loads lazy Admin Analytics route and renders Student AI Chat Query Logs from /chat-logs', async () => {
    setupCommonHandlers(multiMembershipUser);

    server.use(
      http.get('/api/v1/admin/colleges/admin-college/analytics', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'admin-college',
            collegeName: 'Admin Home College',
            totalEnquiries: 10,
            openEnquiries: 2,
            resolvedEnquiries: 8,
            totalDocuments: 4,
            indexedDocuments: 4,
            totalAiQueries: 6,
            abstainedAiQueries: 1,
            abstentionRatePercent: 16.7,
            helpfulFeedbackCount: 4,
            unhelpfulFeedbackCount: 1,
            enquiriesByStatus: [{ label: 'RECEIVED', count: 2 }],
            enquiriesByCategory: [{ label: 'FEES', count: 6 }],
            enquiryTrend: [],
            frequentQuestions: [{ question: 'What is the MBA fee?', askCount: 3 }],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/admin-college/subscription', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            subscriptionId: 'sub-admin-1',
            collegeId: 'admin-college',
            collegeName: 'Admin Home College',
            planCode: 'PRO',
            planName: 'Campus Pro',
            status: 'ACTIVE',
            startsAt: '2026-12-01T00:00:00Z',
            endsAt: null,
            currentDocuments: 4,
            maxDocuments: 50,
            currentMonthAiMessages: 6,
            maxAiMessagesPerMonth: 5000,
            currentStaffMembers: 2,
            maxStaffMembers: 15,
            currentStorageBytes: 2048,
            maxStorageMb: 500,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/admin-college/audit-logs', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/admin-college/permissions', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [{ roleName: 'COLLEGE_ADMIN', permissionKey: 'CHAT_LOG_VIEW' }],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/admin-college/support-tickets', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/admin-college/chat-logs', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              messageId: 'msg-1',
              conversationId: 'conv-1',
              studentUserId: 'stu-1',
              studentName: 'Kabir Verma',
              question: 'What is the tuition fee for MBA?',
              answer: 'Annual MBA tuition fee is INR 1,40,000. [Source 1]',
              abstained: false,
              createdAt: '2026-12-04T11:30:00Z',
            },
            {
              messageId: 'msg-2',
              conversationId: 'conv-2',
              studentUserId: 'stu-2',
              studentName: 'Neha Deshmukh',
              question: 'Is aviation training offered?',
              answer: "I'm sorry, I don't have an answer to that query.",
              abstained: true,
              createdAt: '2026-12-04T11:45:00Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderWithAuth('/admin/analytics');

    expect(
      await screen.findByRole('heading', { name: /Student AI Chat Query Logs/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Kabir Verma')).toBeInTheDocument();
    expect(screen.getByText('What is the tuition fee for MBA?')).toBeInTheDocument();
    expect(
      screen.getByText('Annual MBA tuition fee is INR 1,40,000. [Source 1]'),
    ).toBeInTheDocument();
    expect(screen.getByText('Answered')).toBeInTheDocument();
    expect(screen.getByText('Neha Deshmukh')).toBeInTheDocument();
    expect(screen.getByText('Abstained')).toBeInTheDocument();
  });

  it('displays each college subscription plan from tenantBreakdown in Platform Admin registry', async () => {
    setupCommonHandlers({
      userId: 'user-super-1',
      fullName: 'Root Platform Admin',
      email: 'super@platform.edu',
      enabled: true,
      emailVerified: true,
      platformRole: 'PLATFORM_ADMIN',
      effectiveRoles: ['ROLE_PLATFORM_ADMIN'],
      memberships: [],
    });

    server.use(
      http.get('/api/v1/platform/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            totalColleges: 1,
            activeColleges: 1,
            pendingApprovalColleges: 0,
            suspendedColleges: 0,
            totalUsers: 1,
            totalEnquiries: 5,
            totalDocuments: 2,
            totalAiMessages: 3,
            openSupportTickets: 0,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/colleges', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [{ collegeId: 'mit-coe', name: 'MIT Engineering', status: 'ACTIVE' }],
          timestamp: new Date().toISOString(),
        }),
      ),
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
            {
              planCode: 'PRO',
              name: 'Campus Pro',
              monthlyPriceUsd: 49,
              maxDocuments: 50,
              maxAiMessagesPerMonth: 5000,
              maxStaffMembers: 15,
              maxStorageMb: 500,
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/users', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [],
          timestamp: new Date().toISOString(),
        }),
      ),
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
            totalEnquiries: 5,
            totalDocuments: 2,
            totalAiQueries: 3,
            totalAbstainedQueries: 0,
            collegesByStatus: [],
            enquiriesByStatus: [],
            tenantBreakdown: [
              {
                collegeId: 'mit-coe',
                collegeName: 'MIT Engineering',
                status: 'ACTIVE',
                planCode: 'PRO',
                totalEnquiries: 5,
                totalDocuments: 2,
                totalAiQueries: 3,
                storageBytes: 1024,
              },
            ],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderWithAuth('/platform');

    expect(await screen.findByText('Plan: PRO', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getAllByText('MIT Engineering').length).toBeGreaterThanOrEqual(1);
    const planSelect = screen.getByLabelText<HTMLSelectElement>('Plan for mit-coe');
    expect(planSelect.value).toBe('PRO');
  });
});
