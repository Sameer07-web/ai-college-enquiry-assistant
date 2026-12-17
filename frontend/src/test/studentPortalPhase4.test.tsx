import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { appRoutes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import {
  primaryNavItems,
  studentAccountNavItems,
  studentPortalNavItems,
} from '@/layouts/navigation';
import { generateLocalQrMatrix } from '@/utils/localQrSvg';
import { server } from './msw/server';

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

function renderStudentRoute(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );

  return { ...view, router };
}

function setupBaseStudentSession(options?: { unreadCount?: number }) {
  let unreadCount = options?.unreadCount ?? 1;
  let notifications = [
    {
      notificationId: 'notif-1',
      type: 'ENQUIRY_REPLY',
      title: 'Admissions Office replied',
      message: 'We have posted a hostel fee breakdown for your enquiry.',
      referenceId: 'enq-201',
      read: unreadCount === 0,
      createdAt: '2026-04-10T09:15:00Z',
      readAt: unreadCount === 0 ? '2026-04-10T09:20:00Z' : null,
    },
    {
      notificationId: 'notif-2',
      type: 'ENQUIRY_STATUS_UPDATED',
      title: 'Enquiry marked IN_PROGRESS',
      message: 'Your scholarship question is being reviewed.',
      referenceId: 'enq-202',
      read: true,
      createdAt: '2026-04-09T14:00:00Z',
      readAt: '2026-04-09T15:00:00Z',
    },
  ];

  server.use(
    http.get('/api/v1/auth/csrf', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: { headerName: 'X-XSRF-TOKEN', token: 'mock-csrf-token' },
      }),
    ),
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json({ success: true, message: 'OK', data: studentUser }),
    ),
    http.get('/api/v1/colleges/active', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: [
          { collegeId: 'mit-coe', name: 'MIT College of Engineering', status: 'ACTIVE' },
          { collegeId: 'rv-ce', name: 'RV College of Engineering', status: 'ACTIVE' },
        ],
      }),
    ),
    http.get('/api/v1/student/dashboard', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: {
          savedCollegesCount: 2,
          totalEnquiriesCount: 2,
          repliedEnquiriesCount: 1,
          chatConversationsCount: 1,
          unreadNotificationsCount: unreadCount,
          recentEnquiries: [
            {
              enquiryId: 'enq-201',
              collegeId: 'mit-coe',
              category: 'HOSTEL',
              status: 'RESPONDED',
              receivedAt: '2026-04-08T10:00:00Z',
              questionPreview: 'What is the annual hostel and mess fee?',
            },
          ],
          savedColleges: [
            {
              collegeId: 'mit-coe',
              name: 'MIT College of Engineering',
              savedAt: '2026-04-01T10:00:00Z',
            },
            {
              collegeId: 'rv-ce',
              name: 'RV College of Engineering',
              savedAt: '2026-04-02T10:00:00Z',
            },
          ],
        },
      }),
    ),
    http.get('/api/v1/notifications', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: notifications,
      }),
    ),
    http.get('/api/v1/notifications/unread-count', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: { unreadCount },
      }),
    ),
    http.patch('/api/v1/notifications/:id/read', ({ params }) => {
      notifications = notifications.map((item) =>
        item.notificationId === params.id
          ? { ...item, read: true, readAt: '2026-04-10T10:00:00Z' }
          : item,
      );
      unreadCount = notifications.filter((item) => !item.read).length;
      return HttpResponse.json({
        success: true,
        message: 'Marked read',
        data: notifications.find((item) => item.notificationId === params.id) ?? null,
      });
    }),
    http.post('/api/v1/notifications/read-all', () => {
      notifications = notifications.map((item) => ({
        ...item,
        read: true,
        readAt: '2026-04-10T10:00:00Z',
      }));
      unreadCount = 0;
      return HttpResponse.json({ success: true, message: 'All marked read', data: null });
    }),
    http.get('/api/v1/student/enquiries', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: [
          {
            enquiryId: 'enq-201',
            collegeId: 'mit-coe',
            category: 'HOSTEL',
            question: 'What is the annual hostel and mess fee?',
            status: 'RESPONDED',
            receivedAt: '2026-04-08T10:00:00Z',
            updatedAt: '2026-04-09T12:00:00Z',
          },
          {
            enquiryId: 'enq-202',
            collegeId: 'rv-ce',
            category: 'SCHOLARSHIPS',
            question: 'Are merit scholarships renewable yearly?',
            status: 'IN_PROGRESS',
            receivedAt: '2026-04-09T11:00:00Z',
            updatedAt: '2026-04-09T15:00:00Z',
          },
        ],
      }),
    ),
    http.get('/api/v1/student/enquiries/:id/detail', ({ params }) => {
      const id = String(params.id);
      if (id === 'enq-202') {
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            enquiryId: 'enq-202',
            collegeId: 'rv-ce',
            fullName: 'Aarav Sharma',
            email: 'aarav@example.com',
            category: 'SCHOLARSHIPS',
            question: 'Are merit scholarships renewable yearly?',
            status: 'IN_PROGRESS',
            receivedAt: '2026-04-09T11:00:00Z',
            updatedAt: '2026-04-09T15:00:00Z',
            publicResponses: [],
            statusHistory: [],
          },
        });
      }
      return HttpResponse.json({
        success: true,
        message: 'OK',
        data: {
          enquiryId: 'enq-201',
          collegeId: 'mit-coe',
          fullName: 'Aarav Sharma',
          email: 'aarav@example.com',
          category: 'HOSTEL',
          question: 'What is the annual hostel and mess fee?',
          status: 'RESPONDED',
          receivedAt: '2026-04-08T10:00:00Z',
          updatedAt: '2026-04-09T12:00:00Z',
          publicResponses: [
            {
              responseId: 'resp-1',
              authorName: 'Admissions Dean',
              body: 'Annual hostel + mess fees are INR 1,10,000 per academic year.',
              createdAt: '2026-04-09T12:00:00Z',
            },
          ],
          statusHistory: [],
        },
      });
    }),
  );
}

describe('Phase 4 Student Portal Regression Suite', () => {
  it('generates valid local QR matrices (including 7x7 finder patterns) offline with zero network calls', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const standardUri =
      'otpauth://totp/College%20Enquiry:aarav%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=CollegeEnquiry';
    const matrix = generateLocalQrMatrix(standardUri);
    expect(matrix).not.toBeNull();
    expect(matrix?.length).toBeGreaterThanOrEqual(29);
    expect(matrix?.[0]?.length).toBe(matrix?.length);

    // Top-left 7x7 finder pattern outer ring & center 3x3
    for (let i = 0; i < 7; i += 1) {
      expect(matrix?.[0]?.[i]).toBe(true);
      expect(matrix?.[6]?.[i]).toBe(true);
      expect(matrix?.[i]?.[0]).toBe(true);
      expect(matrix?.[i]?.[6]).toBe(true);
    }
    expect(matrix?.[3]?.[3]).toBe(true);

    // Longer 150-char URI selects higher version and remains square
    const longUri = `otpauth://totp/CollegeEnquiry:${'a'.repeat(85)}@example.com?secret=JBSWY3DPEHPK3PXP`;
    const longMatrix = generateLocalQrMatrix(longUri);
    expect(longMatrix).not.toBeNull();
    expect(longMatrix?.length).toBeGreaterThanOrEqual(45);

    expect(generateLocalQrMatrix('')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('enforces Stage A navigation cleanup, sidebar groups, dynamic titles, and notification deep-links', async () => {
    // Static navigation invariants
    expect(new Set(primaryNavItems.map((item) => item.to)).size).toBe(primaryNavItems.length);
    const allStudentItems = [...studentPortalNavItems, ...studentAccountNavItems];
    expect(allStudentItems.some((item) => item.to === '/health')).toBe(false);
    expect(allStudentItems.find((item) => item.label === 'Help Centre')?.to).toBe('/help');

    setupBaseStudentSession({ unreadCount: 1 });
    const user = userEvent.setup();
    const { router } = renderStudentRoute('/student/dashboard');

    expect(await screen.findByRole('heading', { name: /Student Dashboard/i })).toBeInTheDocument();
    expect(document.title).toMatch(/Student Dashboard/);

    // Sidebar lacks Backend Health & promo SaaS card; renders organized Student groups
    const desktopAside = screen.getByRole('complementary');
    expect(within(desktopAside).getByText('Student Portal')).toBeInTheDocument();
    expect(within(desktopAside).getByText('Account & Documents')).toBeInTheDocument();
    expect(within(desktopAside).queryByText(/Backend Health/i)).not.toBeInTheDocument();
    expect(within(desktopAside).queryByText(/Multi-Tenant SaaS/i)).not.toBeInTheDocument();
    expect(within(desktopAside).getByRole('link', { name: /Help Centre/i })).toHaveAttribute(
      'href',
      '/help',
    );

    // NotificationMenu deep-links to enquiryId, marks read, syncs unread count to 0, and disables Mark all read
    const bellButton = screen.getByRole('button', { name: /Notifications/i });
    await user.click(bellButton);

    const popover = await screen.findByRole('region', { name: /Notification center/i });
    expect(within(popover).getByText('Admissions Office replied')).toBeInTheDocument();
    const markAllButton = within(popover).getByRole('button', { name: /Mark all read/i });
    expect(markAllButton).toBeEnabled();

    await user.click(within(popover).getByRole('button', { name: /Admissions Office replied/i }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/student/enquiries');
      expect(router.state.location.search).toContain('enquiryId=enq-201');
    });

    await waitFor(() => {
      expect(document.title).toMatch(/My Enquiries/);
    });

    await user.click(screen.getByRole('button', { name: /Notifications/i }));
    const updatedPopover = await screen.findByRole('region', { name: /Notification center/i });
    expect(within(updatedPopover).getByRole('button', { name: /Mark all read/i })).toBeDisabled();
  });

  it('supports Stage B dashboard KPI navigation and Saved Colleges compare + per-row mutation state', async () => {
    setupBaseStudentSession();
    let savedColleges = [
      {
        collegeId: 'mit-coe',
        name: 'MIT College of Engineering',
        status: 'ACTIVE',
        savedAt: '2026-04-01T10:00:00Z',
      },
      {
        collegeId: 'rv-ce',
        name: 'RV College of Engineering',
        status: 'ACTIVE',
        savedAt: '2026-04-02T10:00:00Z',
      },
    ];

    server.use(
      http.get('/api/v1/student/saved-colleges', () =>
        HttpResponse.json({ success: true, message: 'OK', data: savedColleges }),
      ),
      http.delete('/api/v1/student/saved-colleges/:slug', async ({ params }) => {
        await new Promise((r) => setTimeout(r, 80));
        savedColleges = savedColleges.filter((c) => c.collegeId !== params.slug);
        return HttpResponse.json({ success: true, message: 'Removed', data: null });
      }),
    );

    const user = userEvent.setup();
    renderStudentRoute('/student/dashboard');

    expect(await screen.findByRole('heading', { name: /Student Dashboard/i })).toBeInTheDocument();

    // All 4 KPI cards render full untruncated labels and friendly college names appear
    const main = screen.getByRole('main');
    const savedCardLink = within(main).getByRole('link', { name: /2\s*Saved Colleges/i });
    expect(savedCardLink).toHaveAttribute('href', '/student/saved-colleges');
    expect(screen.getAllByText(/MIT College of Engineering/i).length).toBeGreaterThanOrEqual(1);

    await user.click(savedCardLink);

    expect(await screen.findByRole('heading', { name: 'Saved Colleges' })).toBeInTheDocument();
    const compareLink = screen.getByRole('link', { name: /Compare Shortlisted/i });
    expect(compareLink).toHaveAttribute('href', '/colleges/compare?collegeIds=mit-coe%2Crv-ce');
    expect(
      screen.getByRole('link', { name: /Ask AI about MIT College of Engineering/i }),
    ).toHaveAttribute('href', '/chat?collegeSlug=mit-coe');
    expect(
      screen.getByRole('link', { name: /Enquire with MIT College of Engineering/i }),
    ).toHaveAttribute('href', '/enquiries/new?collegeSlug=mit-coe');

    // Removing one college disables only that row's button while keeping sibling enabled
    const removeMitBtn = screen.getAllByRole('button', {
      name: /Remove MIT College of Engineering from saved colleges/i,
    })[0];
    const removeRvBtn = screen.getAllByRole('button', {
      name: /Remove RV College of Engineering from saved colleges/i,
    })[0];
    if (!removeMitBtn || !removeRvBtn) {
      throw new Error('Expected remove buttons for both saved colleges');
    }

    await user.click(removeMitBtn);
    await waitFor(() => {
      expect(screen.getByText(/College removed from your saved shortlist/i)).toBeInTheDocument();
    });
    expect(removeRvBtn).toBeEnabled();
    await waitFor(() => {
      expect(screen.queryByRole('link', { name: /Compare Shortlisted/i })).not.toBeInTheDocument();
    });
  });

  it('supports Stage C Enquiries filtering/URL sync, Knowledge Chat reset/votes, Chat History delete confirmation & EnquiryForm prefill', async () => {
    setupBaseStudentSession();
    let conversations = [
      {
        conversationId: 'conv-1',
        collegeId: 'mit-coe',
        collegeName: 'MIT College of Engineering',
        title: 'Hostel Fees',
        createdAt: '2026-04-08T10:00:00Z',
        updatedAt: '2026-04-08T10:05:00Z',
        messageCount: 1,
      },
    ];

    server.use(
      http.get('/api/v1/chat/colleges/mit-coe/profile', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            assistantName: 'MIT Guide',
            welcomeMessage: 'Ask about MIT admissions and hostels.',
            abstentionFallbackNotice: 'Contact admissions staff directly.',
          },
        }),
      ),
      http.post('/api/v1/chat/query', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            conversationId: 'conv-new',
            messageId: 'msg-1',
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            question: 'What is hostel caution deposit?',
            answer: 'Caution deposit is INR 15,000 refundable.',
            abstained: false,
            citations: [
              {
                chunkId: 'chunk-1',
                documentName: 'hostel-rules.pdf',
                pageNumber: 3,
                excerpt: 'A refundable caution deposit of INR 15,000 applies to all residents.',
              },
            ],
            suggestedFollowUps: [],
          },
        }),
      ),
      http.post('/api/v1/chat/messages/:id/feedback', () =>
        HttpResponse.json({ success: true, message: 'Recorded', data: null }),
      ),
      http.get('/api/v1/chat/history', () =>
        HttpResponse.json({ success: true, message: 'OK', data: conversations }),
      ),
      http.get('/api/v1/chat/history/:id', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            conversationId: 'conv-1',
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            title: 'Hostel Fees',
            messages: [
              {
                messageId: 'hist-msg-1',
                question: 'Is Wi-Fi included?',
                answer: 'Yes, campus Wi-Fi is included in hostel charges.',
                abstained: false,
                helpfulFeedback: true,
                citations: [
                  {
                    chunkId: 'c-1',
                    documentName: 'hostel-rules.pdf',
                    pageNumber: 2,
                    excerpt: 'High-speed campus Wi-Fi is bundled for all hostel students.',
                  },
                ],
              },
            ],
          },
        }),
      ),
      http.delete('/api/v1/chat/history/:id', ({ params }) => {
        conversations = conversations.filter((c) => c.conversationId !== params.id);
        return HttpResponse.json({ success: true, message: 'Deleted', data: null });
      }),
    );

    const user = userEvent.setup();

    // 1. Enquiries filtering + URL query sync + mobile back control
    const enquiriesRender = renderStudentRoute('/student/enquiries?enquiryId=enq-201');
    expect(
      await screen.findByText(/Annual hostel \+ mess fees are INR 1,10,000/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'In Progress' }));
    expect(enquiriesRender.router.state.location.search).toContain('status=IN_PROGRESS');
    expect(screen.getByText(/Are merit scholarships renewable yearly/i)).toBeInTheDocument();
    expect(screen.queryByText(/HOSTEL · ID: mit-coe/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Back to Enquiry List/i }));
    expect(enquiriesRender.router.state.location.search).not.toContain('enquiryId=');
    expect(screen.queryByText(/What is the annual hostel and mess fee\?/i)).not.toBeInTheDocument();
    enquiriesRender.unmount();

    // 2. Knowledge Chat ask + vote aria-pressed + New Conversation reset
    const chatRender = renderStudentRoute('/chat?collegeSlug=mit-coe');
    expect(await screen.findByText(/Start chatting with MIT Guide/i)).toBeInTheDocument();

    const textarea = screen.getByLabelText('Ask AI question');
    await user.type(textarea, 'What is hostel caution deposit?');
    await user.click(screen.getByRole('button', { name: /^Ask$/i }));

    expect(
      await screen.findByText(/Caution deposit is INR 15,000 refundable/i),
    ).toBeInTheDocument();
    const helpfulBtn = screen.getByRole('button', { name: /^Helpful answer$/i });
    await user.click(helpfulBtn);
    await waitFor(() => {
      expect(helpfulBtn).toHaveAttribute('aria-pressed', 'true');
    });

    await user.click(screen.getByRole('button', { name: /New Conversation/i }));
    expect(await screen.findByText(/Start chatting with MIT Guide/i)).toBeInTheDocument();
    chatRender.unmount();

    // 3. Chat History expandable excerpt + two-step cancel then delete
    const historyRender = renderStudentRoute('/student/chat-history');
    expect(await screen.findByText('Hostel Fees')).toBeInTheDocument();
    expect(screen.getByText('1 message')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Open$/i }));
    expect(await screen.findByText('MIT College of Engineering: Hostel Fees')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Show excerpt/i }));
    expect(
      screen.getByText(/High-speed campus Wi-Fi is bundled for all hostel students/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Delete conversation Hostel Fees/i }));
    await user.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(screen.getByText('MIT College of Engineering: Hostel Fees')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Delete conversation Hostel Fees/i }));
    await user.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    expect(await screen.findByText(/No AI conversations yet/i)).toBeInTheDocument();
    historyRender.unmount();

    // 4. Signed-in EnquiryForm prefills student identity without overwriting manual edits
    const newEnqRender = renderStudentRoute('/enquiries/new?collegeSlug=mit-coe');
    const fullNameInput = await screen.findByLabelText(/Student Name/i);
    await waitFor(() => {
      expect(fullNameInput).toHaveValue('Aarav Sharma');
      expect(screen.getByLabelText(/Student Email/i)).toHaveValue('aarav@example.com');
    });
    await user.clear(fullNameInput);
    await user.type(fullNameInput, 'Aarav K. Sharma');
    expect(fullNameInput).toHaveValue('Aarav K. Sharma');
    newEnqRender.unmount();
  });

  it('supports Stage D Vault two-step delete, Profile validation & field error mapping, and Settings security modules', async () => {
    setupBaseStudentSession();
    let vaultDocs = [
      {
        documentId: 'vdoc-1',
        title: 'Transcript PDF',
        filename: 'transcript.pdf',
        fileSizeBytes: 2048,
        notes: 'Verified marks',
        createdAt: '2026-04-05T10:00:00Z',
      },
    ];
    let sessions = [
      {
        sessionId: 'sess-current-uuid',
        createdAt: '2026-04-10T08:00:00Z',
        lastAccessedAt: '2026-04-10T10:00:00Z',
        expiresAt: '2026-04-17T08:00:00Z',
        current: true,
      },
      {
        sessionId: 'sess-mobile-uuid',
        createdAt: '2026-04-09T08:00:00Z',
        lastAccessedAt: '2026-04-09T18:30:00Z',
        expiresAt: '2026-04-16T08:00:00Z',
        current: false,
      },
    ];
    let mfaEnabled = true;

    server.use(
      http.get('/api/v1/student/documents', () =>
        HttpResponse.json({ success: true, message: 'OK', data: vaultDocs }),
      ),
      http.post('/api/v1/student/documents', () =>
        HttpResponse.json({
          success: true,
          message: 'Uploaded',
          data: {
            documentId: 'vdoc-2',
            title: 'ID Card',
            filename: 'id.pdf',
            fileSizeBytes: 4096,
            notes: null,
            createdAt: '2026-04-10T11:00:00Z',
          },
        }),
      ),
      http.delete('/api/v1/student/documents/:id', ({ params }) => {
        vaultDocs = vaultDocs.filter((d) => d.documentId !== params.id);
        return HttpResponse.json({ success: true, message: 'Deleted', data: null });
      }),
      http.get('/api/v1/student/profile', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            userId: 'user-student-1',
            fullName: 'Aarav Sharma',
            email: 'aarav@example.com',
            emailVerified: true,
            phone: '+91 9876543210',
            city: 'Pune',
            state: 'Maharashtra',
            academicStream: 'Computer Science',
            targetDegree: 'B.Tech',
            gpaOrPercentage: '94%',
            graduationYear: 2026,
            updatedAt: '2026-04-01T10:00:00Z',
          },
        }),
      ),
      http.put('/api/v1/student/profile', () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: [
              {
                field: 'phone',
                message: 'Phone number format is invalid',
                rejectedValue: '+91 9876543210',
              },
            ],
          },
          { status: 400 },
        ),
      ),
      http.get('/api/v1/auth/mfa/status', async () => {
        await new Promise((r) => setTimeout(r, 40));
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: { enabled: mfaEnabled, verifiedAt: '2026-04-01T10:00:00Z' },
        });
      }),
      http.post('/api/v1/auth/mfa/disable', () => {
        mfaEnabled = false;
        return HttpResponse.json({ success: true, message: 'MFA disabled', data: null });
      }),
      http.get('/api/v1/auth/sessions', () =>
        HttpResponse.json({ success: true, message: 'OK', data: sessions }),
      ),
      http.delete('/api/v1/auth/sessions/:id', ({ params }) => {
        sessions = sessions.filter((s) => s.sessionId !== params.id);
        return HttpResponse.json({ success: true, message: 'Session revoked', data: null });
      }),
      http.get('/api/v1/notifications/preferences', async () => {
        await new Promise((r) => setTimeout(r, 40));
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            emailEnquiryUpdates: true,
            emailAiDigest: false,
            inAppEnabled: true,
          },
        });
      }),
      http.get('/api/v1/student/data-export', () =>
        HttpResponse.json({ success: true, message: 'OK', data: { exportedAt: '2026-04-10' } }),
      ),
    );

    const user = userEvent.setup();

    // 1. Personal Vault upload + two-step delete cancel & confirm
    const vaultRender = renderStudentRoute('/student/documents');
    expect(await screen.findByText('Transcript PDF')).toBeInTheDocument();
    expect(screen.getByText(/transcript\.pdf · 2\.0 KB · Added/i)).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/^PDF File$/i);
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4'], 'id.pdf', { type: 'application/pdf' })] },
    });
    await user.type(screen.getByLabelText(/Document Title/i), 'ID Card');
    await user.click(screen.getByRole('button', { name: /Save to Private Vault/i }));
    expect(await screen.findByText(/Stored personal document/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Delete personal document Transcript PDF/i }),
    );
    await user.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(screen.getByText('Transcript PDF')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Delete personal document Transcript PDF/i }),
    );
    await user.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    await waitFor(() => {
      expect(screen.queryByText('Transcript PDF')).not.toBeInTheDocument();
    });
    vaultRender.unmount();

    // 2. Profile Zod graduationYear validation + server field error mapping
    const profileRender = renderStudentRoute('/student/profile');
    expect(await screen.findByRole('heading', { name: /Academic Profile/i })).toBeInTheDocument();

    const gradInput = screen.getByLabelText(/Graduation Year/i);
    await user.clear(gradInput);
    await user.type(gradInput, '1800');
    await user.click(screen.getByRole('button', { name: /Save Profile/i }));
    expect(
      await screen.findByText(/Graduation year must be between 1990 and 2040/i),
    ).toBeInTheDocument();

    await user.clear(gradInput);
    await user.type(gradInput, '2027');
    await user.click(screen.getByRole('button', { name: /Save Profile/i }));
    expect(await screen.findByText(/Phone number format is invalid/i)).toBeInTheDocument();
    profileRender.unmount();

    // 3. Settings MFA loading guard, confirm disable, sessions revoke, notification loading skeleton & export
    const createObjectUrlSpy = vi.fn(() => 'blob:mock-export');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrlSpy,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectUrlSpy,
      configurable: true,
      writable: true,
    });

    const settingsRender = renderStudentRoute('/student/settings');
    expect(
      await screen.findByRole('heading', { name: /Account Settings & Security/i }),
    ).toBeInTheDocument();

    // Initially loading MFA shows loading status and NOT premature "Not enabled" badge
    expect(
      screen.getByRole('status', { name: /Loading two-factor authentication settings/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Not enabled')).not.toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: /Loading notification preferences/i }),
    ).toBeInTheDocument();

    // After load finishes, confirm two-step MFA disable
    await user.click(await screen.findByRole('button', { name: /^Disable MFA$/i }));
    await user.type(screen.getByLabelText(/Current password to disable MFA/i), 'Password123!');
    await user.type(screen.getByLabelText(/Current 6-digit MFA code/i), '123456');
    await user.click(screen.getByRole('button', { name: /Confirm Disable MFA/i }));
    expect(await screen.findByText(/Two-factor authentication disabled\./i)).toBeInTheDocument();

    // Active sessions render timestamps + revoke non-current session
    expect(screen.getByText('Current browser session')).toBeInTheDocument();
    expect(screen.getByText('Signed-in session 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Revoke Signed-in session 2/i }));
    expect(await screen.findByText(/Session revoked successfully\./i)).toBeInTheDocument();

    // Data Export invokes object URL creation & cleanup
    await user.click(screen.getByRole('button', { name: /Export My Data \(JSON\)/i }));
    expect(await screen.findByText(/Personal data export downloaded/i)).toBeInTheDocument();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-export');
    settingsRender.unmount();
  });
});
