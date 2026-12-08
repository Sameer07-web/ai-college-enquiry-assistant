import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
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
  userId: 'user-student-p2',
  fullName: 'Arjun Kumar',
  email: 'arjun.p2@example.com',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [],
};

describe('Priority 2: Student Portal Polish & Landing Page Continuity', () => {
  it('renders collage-aligned landing page CTAs cleanly', async () => {
    renderWithAuth('/');

    expect(
      await screen.findByRole('heading', {
        name: /Verified college answers, cited to the source page/i,
      }),
    ).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: /Ask AI Assistant/i })).toHaveAttribute(
      'href',
      '/chat',
    );
    expect(within(main).getByRole('link', { name: /Explore Colleges/i })).toHaveAttribute(
      'href',
      '/colleges',
    );
  });

  it('shows Responses & AI Chats KPIs and deep-links Recent Enquiries to detail conversation', async () => {
    const user = userEvent.setup();

    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: studentUser,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/notifications/unread-count', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: { unreadCount: 1 },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/student/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            totalEnquiries: 7,
            openEnquiries: 5,
            savedCollegesCount: 2,
            unreadNotificationsCount: 1,
            respondedEnquiriesCount: 4,
            aiChatsCount: 12,
            recentEnquiries: [
              {
                enquiryId: 'enq-deep-1',
                collegeId: 'mit-coe',
                studentName: 'Arjun Kumar',
                studentEmail: 'arjun.p2@example.com',
                category: 'ADMISSIONS',
                question: 'B.Tech admission eligibility criteria?',
                status: 'RESPONDED',
                receivedAt: '2026-12-04T09:00:00Z',
              },
            ],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/student/saved-colleges', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              collegeId: 'mit-coe',
              name: 'MIT College of Engineering',
              status: 'ACTIVE',
              savedAt: '2026-12-03T09:00:00Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/chat/history', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              conversationId: 'conv-recent',
              collegeId: 'mit-coe',
              collegeName: 'MIT College of Engineering',
              title: 'Admissions Eligibility',
              messageCount: 1,
              createdAt: '2026-12-04T08:30:00Z',
              updatedAt: '2026-12-04T09:00:00Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/chat/history/conv-recent', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            conversationId: 'conv-recent',
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            title: 'Admissions Eligibility',
            createdAt: '2026-12-04T08:30:00Z',
            updatedAt: '2026-12-04T09:00:00Z',
            messages: [
              {
                messageId: 'answer-recent',
                question: 'What are the B.Tech admission eligibility criteria?',
                answer:
                  'Applicants need 60 percent aggregate in Physics, Chemistry, and Mathematics.',
                abstained: false,
                citations: [
                  {
                    documentId: 'doc-admissions',
                    documentName: 'admissions-guide.pdf',
                    chunkId: 'chunk-admissions',
                    chunkIndex: 2,
                    pageNumber: 4,
                    excerpt: 'Applicants must meet the published minimum subject requirements.',
                    score: 0.94,
                  },
                ],
                helpfulFeedback: null,
                latencyMs: 120,
                createdAt: '2026-12-04T09:00:00Z',
              },
            ],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/student/enquiries', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              enquiryId: 'enq-deep-1',
              collegeId: 'mit-coe',
              studentName: 'Arjun Kumar',
              studentEmail: 'arjun.p2@example.com',
              category: 'ADMISSIONS',
              question: 'B.Tech admission eligibility criteria?',
              status: 'RESPONDED',
              receivedAt: '2026-12-04T09:00:00Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/student/enquiries/enq-deep-1/detail', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            enquiryId: 'enq-deep-1',
            collegeId: 'mit-coe',
            studentName: 'Arjun Kumar',
            studentEmail: 'arjun.p2@example.com',
            category: 'ADMISSIONS',
            question: 'B.Tech admission eligibility criteria?',
            status: 'RESPONDED',
            receivedAt: '2026-12-04T09:00:00Z',
            publicResponses: [
              {
                responseId: 'resp-1',
                responseType: 'PUBLIC',
                body: 'Minimum 60 percent aggregate in PCM.',
                authorUserId: 'admin-1',
                authorName: 'Admissions Dean',
                createdAt: '2026-12-04T10:00:00Z',
              },
            ],
            statusHistory: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderWithAuth('/student/dashboard');

    expect(await screen.findByRole('heading', { name: /Student Dashboard/i })).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(within(main).getByText(/Arjun Kumar/i)).toBeInTheDocument();
    expect(within(main).getByText(/Admissions enquiries, saved institutions/i)).toBeInTheDocument();
    expect(within(main).getByText('Total Enquiries')).toBeInTheDocument();
    expect(within(main).getByText('7')).toBeInTheDocument();
    expect(within(main).getByText('Official Replies')).toBeInTheDocument();
    // Uses authoritative respondedEnquiriesCount (4), NOT totalEnquiries - openEnquiries (2)
    expect(within(main).getByText('4')).toBeInTheDocument();
    expect(within(main).getByText('AI Conversations')).toBeInTheDocument();
    expect(within(main).getByText('12')).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: /Start Chat/i })).toHaveAttribute(
      'href',
      '/chat',
    );
    expect(await screen.findByRole('heading', { name: 'Saved colleges' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /MIT College of EngineeringSaved/ })).toHaveAttribute(
      'href',
      '/colleges/mit-coe',
    );
    expect(await screen.findByRole('heading', { name: 'Recent AI answer' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Applicants need 60 percent aggregate in Physics, Chemistry, and Mathematics.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('admissions-guide.pdf')).toBeInTheDocument();
    expect(screen.getByText('Page 4')).toBeInTheDocument();
    expect(within(main).getByText('Quick Actions')).toBeInTheDocument();
    expect(screen.getByText('Account & Documents')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Help Centre/i })).toHaveAttribute('href', '/help');

    const recentLink = within(main).getByRole('link', {
      name: /MIT College of Engineering · ADMISSIONS/i,
    });
    await user.click(recentLink);

    expect(await screen.findByText(/Minimum 60 percent aggregate in PCM/i)).toBeInTheDocument();
  });
});
