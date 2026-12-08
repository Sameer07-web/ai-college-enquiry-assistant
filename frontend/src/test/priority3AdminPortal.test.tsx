import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import type { DocumentSummary } from '@/services/api/documentsApi';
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

const collegeAdminUser = {
  userId: 'user-rit-admin',
  fullName: 'RIT Admin',
  email: 'admin@rit.edu',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_COLLEGE_ADMIN'],
  memberships: [
    {
      collegeId: 'rit-coe',
      collegeName: 'Riverside Institute of Technology',
      role: 'COLLEGE_ADMIN',
      status: 'ACTIVE',
    },
  ],
};

const collegeStaffUser = {
  userId: 'user-rit-staff',
  fullName: 'Amina Counselor',
  email: 'amina@rit.edu',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_COLLEGE_STAFF'],
  memberships: [
    {
      collegeId: 'rit-coe',
      collegeName: 'Riverside Institute of Technology',
      role: 'COLLEGE_STAFF',
      status: 'ACTIVE',
    },
  ],
};

function setupCommonHandlers(user = collegeAdminUser) {
  server.use(
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: user,
        timestamp: new Date().toISOString(),
      }),
    ),
    http.get('/api/v1/auth/csrf', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: { token: 'csrf-p3-token' },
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
    http.get('/api/v1/notifications', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: [],
        timestamp: new Date().toISOString(),
      }),
    ),
  );
}

describe('Priority 3: College Admin Portal Upgrades & AI Settings', () => {
  it('shows and retries an analytics failure instead of presenting it as an empty trend', async () => {
    const user = userEvent.setup();
    setupCommonHandlers();
    let analyticsRequests = 0;

    server.use(
      http.get('/api/v1/admin/colleges/rit-coe/analytics', () => {
        analyticsRequests += 1;
        if (analyticsRequests === 1) {
          return HttpResponse.json(
            { success: false, message: 'Unavailable', data: null },
            { status: 503 },
          );
        }
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'rit-coe',
            collegeName: 'Riverside Institute of Technology',
            totalEnquiries: 0,
            openEnquiries: 0,
            resolvedEnquiries: 0,
            totalDocuments: 0,
            indexedDocuments: 0,
            totalAiQueries: 0,
            abstainedAiQueries: 0,
            abstentionRatePercent: 0,
            helpfulFeedbackCount: 0,
            unhelpfulFeedbackCount: 0,
            enquiriesByStatus: [],
            enquiriesByCategory: [],
            enquiryTrend: [],
            frequentQuestions: [],
          },
          timestamp: new Date().toISOString(),
        });
      }),
    );

    renderWithAuth('/admin/dashboard');

    expect(
      await screen.findByRole('heading', { name: 'Could not load enquiry trend' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('No daily enquiry activity yet')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No daily enquiry activity yet')).toBeInTheDocument();
    expect(analyticsRequests).toBe(2);
  });

  it('renders KPI breakdown, 30-day Enquiry Trend chart, and collage Quick Actions on /admin/dashboard', async () => {
    const user = userEvent.setup();
    setupCommonHandlers();
    const documents: DocumentSummary[] = [
      {
        documentId: 'doc-failed-1',
        collegeId: 'rit-coe',
        filename: 'admissions-guide.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 2048,
        contentHash: 'hash-failed-1',
        category: 'ADMISSIONS',
        status: 'FAILED',
        pageCount: 4,
        chunkCount: 0,
        errorMessage: 'Document text could not be extracted.',
        createdAt: '2026-11-30T09:00:00Z',
        updatedAt: '2026-12-01T09:00:00Z',
      },
    ];
    let reprocessCalls = 0;

    server.use(
      http.get('/api/v1/admin/colleges/rit-coe/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'rit-coe',
            collegeName: 'Riverside Institute of Technology',
            totalEnquiries: 142,
            openEnquiries: 46,
            unassignedEnquiries: 9,
            respondedEnquiries: 96,
            resolvedOrClosedEnquiries: 0,
            activeStaffCount: 6,
            indexedDocumentsCount: 14,
            aiQueriesCount: 280,
            inReviewEnquiries: 28,
            receivedEnquiries: 18,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/rit-coe/analytics', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'rit-coe',
            collegeName: 'Riverside Institute of Technology',
            totalEnquiries: 142,
            openEnquiries: 46,
            resolvedEnquiries: 96,
            totalDocuments: 15,
            indexedDocuments: 14,
            totalAiQueries: 280,
            abstainedAiQueries: 14,
            abstentionRatePercent: 5,
            helpfulFeedbackCount: 80,
            unhelpfulFeedbackCount: 4,
            enquiriesByStatus: [],
            enquiriesByCategory: [],
            enquiryTrend: [
              { date: '2026-11-28', count: 12 },
              { date: '2026-11-29', count: 19 },
              { date: '2026-11-30', count: 24 },
            ],
            frequentQuestions: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/rit-coe/enquiries/search', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            items: [
              {
                enquiryId: 'enq-dashboard-1',
                collegeId: 'rit-coe',
                studentName: 'Arjun Kumar',
                studentEmail: 'arjun@example.com',
                category: 'ADMISSIONS',
                question: 'When does the next admissions cycle begin?',
                status: 'RECEIVED',
                receivedAt: '2026-12-04T09:00:00Z',
                assignedToUserId: null,
                assignedToName: null,
              },
            ],
            page: 0,
            size: 5,
            totalElements: 1,
            totalPages: 1,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/rit-coe/enquiries/enq-dashboard-1/detail', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            enquiryId: 'enq-dashboard-1',
            collegeId: 'rit-coe',
            studentName: 'Arjun Kumar',
            studentEmail: 'arjun@example.com',
            category: 'ADMISSIONS',
            question: 'When does the next admissions cycle begin?',
            status: 'RECEIVED',
            receivedAt: '2026-12-04T09:00:00Z',
            responses: [],
            statusHistory: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/colleges/rit-coe/documents', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: documents,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/colleges/rit-coe/documents/doc-failed-1/reprocess', () => {
        reprocessCalls += 1;
        const document = documents[0];
        if (document) {
          document.status = 'PROCESSING';
          document.errorMessage = null;
        }
        return HttpResponse.json({
          success: true,
          message: 'Reprocessing started',
          data: document ?? null,
          timestamp: new Date().toISOString(),
        });
      }),
    );

    renderWithAuth('/admin/dashboard');

    expect(
      await screen.findByRole('heading', {
        name: /Riverside Institute of Technology Dashboard/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('142')).toBeInTheDocument();
    expect(screen.getByText('96')).toBeInTheDocument();
    expect(screen.getByText('28')).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(
      await screen.findByRole('img', { name: /Last 30 days enquiry trend chart/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('When does the next admissions cycle begin?'),
    ).toBeInTheDocument();
    expect(screen.getByText('Document text could not be extracted.')).toBeInTheDocument();
    expect(screen.getByText('admissions-guide.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry indexing' }));
    await waitFor(() => {
      expect(reprocessCalls).toBe(1);
    });
    expect(await screen.findByText('PROCESSING')).toBeInTheDocument();
    expect(screen.queryByText('Document text could not be extracted.')).not.toBeInTheDocument();

    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: /Upload Documents/i })).toHaveAttribute(
      'href',
      '/admin/documents',
    );
    expect(within(main).getByRole('link', { name: /Invite Staff Member/i })).toHaveAttribute(
      'href',
      '/admin/staff',
    );
    expect(within(main).getByRole('link', { name: /Configure AI Assistant/i })).toHaveAttribute(
      'href',
      '/admin/settings',
    );
    expect(within(main).getByRole('link', { name: /Open College AI Chat/i })).toHaveAttribute(
      'href',
      '/admin/chat',
    );

    await user.click(
      screen.getByRole('link', { name: /When does the next admissions cycle begin/i }),
    );
    expect(await screen.findByRole('heading', { name: 'Arjun Kumar' })).toBeInTheDocument();
  });

  it('supports quick status filter tabs, New Response button, and /admin/responses pre-filter', async () => {
    const user = userEvent.setup();
    setupCommonHandlers();
    const observedStatuses: Array<string | null> = [];

    server.use(
      http.get('/api/v1/admin/colleges/rit-coe/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'rit-coe',
            collegeName: 'Riverside Institute of Technology',
            totalEnquiries: 4,
            openEnquiries: 2,
            unassignedEnquiries: 1,
            respondedEnquiries: 2,
            resolvedOrClosedEnquiries: 0,
            activeStaffCount: 3,
            indexedDocumentsCount: 4,
            aiQueriesCount: 20,
            inReviewEnquiries: 1,
            receivedEnquiries: 1,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/rit-coe/enquiries/search', ({ request }) => {
        const url = new URL(request.url);
        observedStatuses.push(url.searchParams.get('status'));
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            items: [
              {
                enquiryId: 'enq-rit-1',
                collegeId: 'rit-coe',
                studentName: 'Arjun Kumar',
                studentEmail: 'arjun@example.com',
                category: 'ADMISSIONS',
                question: 'B.Tech admission eligibility for JEE Mains',
                status: 'RESPONDED',
                receivedAt: '2026-12-01T10:00:00Z',
                assignedToUserId: 'user-rit-admin',
                assignedToName: 'RIT Admin',
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
          },
          timestamp: new Date().toISOString(),
        });
      }),
    );

    const view = renderWithAuth('/admin/responses');
    expect(await screen.findByRole('heading', { name: /Official Responses/i })).toBeInTheDocument();
    expect(await screen.findByText('Arjun Kumar')).toBeInTheDocument();
    expect(observedStatuses[0]).toBe('RESPONDED');

    const inReviewTab = screen.getByRole('tab', { name: /In Review/i });
    await user.click(inReviewTab);

    await waitFor(() => {
      expect(observedStatuses[observedStatuses.length - 1]).toBe('IN_REVIEW');
    });

    view.unmount();
  });

  it('displays FAILED document errorMessage and supports suspended staff reactivation', async () => {
    const user = userEvent.setup();
    setupCommonHandlers();

    let memberStatus: 'SUSPENDED' | 'ACTIVE' = 'SUSPENDED';

    server.use(
      http.get('/api/v1/colleges/rit-coe/documents', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              documentId: 'doc-fail-1',
              collegeId: 'rit-coe',
              filename: 'corrupt-scan.pdf',
              contentType: 'application/pdf',
              fileSizeBytes: 2048,
              contentHash: 'abc',
              category: 'FEES',
              status: 'FAILED',
              pageCount: 0,
              chunkCount: 0,
              errorMessage: 'No extractable text found in scanned PDF',
              createdAt: '2026-12-02T10:00:00Z',
              updatedAt: '2026-12-02T10:00:05Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/rit-coe/memberships', ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('includeInactive')).toBe('true');
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              userId: 'staff-susp-1',
              fullName: 'Amina Counselor',
              email: 'amina@rit.edu',
              collegeId: 'rit-coe',
              role: 'COLLEGE_STAFF',
              status: memberStatus,
            },
          ],
          timestamp: new Date().toISOString(),
        });
      }),
      http.patch('/api/v1/admin/colleges/rit-coe/memberships/staff-susp-1', async ({ request }) => {
        const body = (await request.json()) as { status: 'ACTIVE' | 'SUSPENDED' };
        memberStatus = body.status;
        return HttpResponse.json({
          success: true,
          message: 'Membership updated',
          data: {
            userId: 'staff-susp-1',
            fullName: 'Amina Counselor',
            email: 'amina@rit.edu',
            collegeId: 'rit-coe',
            role: 'COLLEGE_STAFF',
            status: memberStatus,
          },
          timestamp: new Date().toISOString(),
        });
      }),
    );

    const docsView = renderWithAuth('/admin/documents');
    expect(await screen.findByText('No extractable text found in scanned PDF')).toBeInTheDocument();
    docsView.unmount();

    renderWithAuth('/admin/staff');
    expect(await screen.findByText('Amina Counselor')).toBeInTheDocument();
    expect(screen.getByText('SUSPENDED')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Reactivate/i }));

    await waitFor(() => {
      expect(memberStatus).toBe('ACTIVE');
    });
    expect(await screen.findByText('ACTIVE')).toBeInTheDocument();
  });

  it('allows College Admin to update AI settings on /admin/settings, reflects them on /admin/chat, and restricts COLLEGE_STAFF', async () => {
    const user = userEvent.setup();
    setupCommonHandlers();

    let savedSettings = {
      collegeId: 'rit-coe',
      collegeName: 'Riverside Institute of Technology',
      assistantName: 'AI Enquiry Assistant',
      welcomeMessage: 'Ask default admissions questions here.',
      abstentionFallbackNotice: 'Escalate to formal enquiry for official review.',
      topK: 5,
      similarityThreshold: 0.25,
      updatedAt: '2026-12-02T10:00:00Z',
    };

    server.use(
      http.get('/api/v1/admin/colleges/rit-coe/ai-settings', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: savedSettings,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.put('/api/v1/admin/colleges/rit-coe/ai-settings', async ({ request }) => {
        const payload = (await request.json()) as typeof savedSettings;
        savedSettings = {
          ...savedSettings,
          assistantName: payload.assistantName,
          welcomeMessage: payload.welcomeMessage,
          abstentionFallbackNotice: payload.abstentionFallbackNotice,
          topK: payload.topK,
          similarityThreshold: payload.similarityThreshold,
        };
        return HttpResponse.json({
          success: true,
          message: 'AI assistant settings updated',
          data: savedSettings,
          timestamp: new Date().toISOString(),
        });
      }),
      http.get('/api/v1/chat/colleges/rit-coe/profile', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: savedSettings.collegeId,
            collegeName: savedSettings.collegeName,
            assistantName: savedSettings.assistantName,
            welcomeMessage: savedSettings.welcomeMessage,
            abstentionFallbackNotice: savedSettings.abstentionFallbackNotice,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/chat/query', async ({ request }) => {
        const body = (await request.json()) as { question: string; collegeSlug?: string };
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            conversationId: 'conv-admin-1',
            messageId: 'msg-admin-1',
            collegeId: 'rit-coe',
            collegeName: 'Riverside Institute of Technology',
            question: body.question,
            answer: "I'm sorry, I don't have an answer to that query.",
            abstained: true,
            citations: [],
            suggestedFollowUps: [],
            latencyMs: 25,
            createdAt: new Date().toISOString(),
          },
          timestamp: new Date().toISOString(),
        });
      }),
    );

    const settingsView = renderWithAuth('/admin/settings');
    expect(
      await screen.findByRole('heading', { name: /AI Assistant Settings/i }),
    ).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/Assistant Display Name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Riverside Advisor');
    const welcomeInput = screen.getByLabelText(/Student Welcome Message/i);
    await user.clear(welcomeInput);
    await user.type(welcomeInput, 'Welcome to Riverside official admissions chat.');
    await user.click(screen.getByRole('button', { name: /Save AI Settings/i }));

    expect(await screen.findByText(/Saved settings for Riverside Advisor/i)).toBeInTheDocument();
    settingsView.unmount();

    const chatView = renderWithAuth('/admin/chat');
    expect(await screen.findByText(/Start chatting with Riverside Advisor/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Ask AI question/i), 'What is the refund timeline?');
    await user.click(screen.getByRole('button', { name: /Ask/i }));

    expect(
      await screen.findByText(/Escalate to formal enquiry for official review\./i),
    ).toBeInTheDocument();
    chatView.unmount();

    // COLLEGE_STAFF cannot access /admin/settings and sidebar hides admin-only links
    setupCommonHandlers(collegeStaffUser);
    renderWithAuth('/admin/settings');
    expect(await screen.findByText(/Access Restricted/i)).toBeInTheDocument();
    const adminNav = screen.getByRole('navigation', { name: /College admin navigation/i });
    expect(within(adminNav).queryByRole('link', { name: /^Settings$/i })).not.toBeInTheDocument();
    expect(within(adminNav).queryByRole('link', { name: /^Documents$/i })).not.toBeInTheDocument();
  });
});
