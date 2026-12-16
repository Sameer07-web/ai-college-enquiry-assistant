import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { server } from './msw/server';

function renderApp(initialEntry = '/') {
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
  userId: 'user-stu-float',
  fullName: 'Aarav Kulkarni',
  email: 'aarav.float@example.com',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [],
};

describe('FloatingAIAssistant Robot Launcher & Chat Panel', () => {
  it('keeps the home hero clear, offers guest guidance on demand, and does not call /chat/query unauthenticated', async () => {
    const user = userEvent.setup();
    let chatApiCalled = false;
    server.use(
      http.post('/api/v1/chat/query', () => {
        chatApiCalled = true;
        return HttpResponse.json({}, { status: 401 });
      }),
    );

    renderApp('/');

    const launcher = screen.getByRole('button', { name: 'Ask AI Assistant' });
    expect(launcher).toBeInTheDocument();
    expect(launcher.closest('.fixed')).toHaveClass('fixed', 'right-4', 'bottom-4');
    expect(screen.getByText(/Have doubts\? We're here to help!/i)).toBeInTheDocument();

    await user.click(launcher);

    const dialog = screen.getByRole('dialog', { name: 'AI College Assistant' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Sign In/i })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(within(dialog).getByRole('link', { name: /Create Account/i })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(chatApiCalled).toBe(false);

    await user.click(within(dialog).getByRole('button', { name: 'Minimize AI assistant' }));
    expect(screen.queryByRole('dialog', { name: 'AI College Assistant' })).not.toBeInTheDocument();

    await user.click(launcher);
    expect(screen.getByRole('dialog', { name: 'AI College Assistant' })).toBeInTheDocument();

    await user.click(
      within(screen.getByRole('dialog', { name: 'AI College Assistant' })).getByRole('button', {
        name: 'Close AI assistant',
      }),
    );
    expect(screen.queryByRole('dialog', { name: 'AI College Assistant' })).not.toBeInTheDocument();
  });

  it('sends authenticated RAG queries, displays grounded citations, and hides on /chat and /login', async () => {
    const user = userEvent.setup();
    server.use(
      http.get('/api/v1/auth/csrf', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: null,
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
      http.get('/api/v1/student/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            totalEnquiriesCount: 0,
            respondedEnquiriesCount: 0,
            savedCollegesCount: 0,
            aiChatsCount: 0,
            recentEnquiries: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: studentUser,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [{ collegeId: 'mit-coe', name: 'MIT College of Engineering', status: 'ACTIVE' }],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/chat/colleges/:slug/profile', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            assistantName: 'MIT Admissions AI',
            welcomeMessage: 'Welcome to MIT College of Engineering AI Assistant!',
            abstentionFallbackNotice: 'Submit an official enquiry for further help.',
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/chat/query', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            conversationId: 'conv-float-1',
            messageId: 'msg-float-1',
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            question: 'What is the B.Tech CSE annual tuition fee?',
            answer: 'Annual B.Tech CSE tuition is INR 185,000 [Source 1].',
            abstained: false,
            citations: [
              {
                documentId: 'doc-1',
                documentName: 'mit-fees-2026.pdf',
                chunkId: 'chunk-1',
                chunkIndex: 0,
                pageNumber: 2,
                excerpt: 'B.Tech Computer Science annual tuition is INR 185,000.',
                score: 0.94,
              },
            ],
            suggestedFollowUps: ['What scholarships are available?'],
            latencyMs: 110,
            createdAt: new Date().toISOString(),
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderApp('/student/dashboard');

    const launcher = await screen.findByRole('button', { name: 'Ask AI Assistant' });
    await user.click(launcher);

    const dialog = screen.getByRole('dialog', { name: 'AI College Assistant' });
    expect(
      await within(dialog).findByText(/Welcome to MIT College of Engineering AI Assistant!/i),
    ).toBeInTheDocument();

    const input = within(dialog).getByLabelText('Ask AI College Assistant');
    await user.type(input, 'What is the B.Tech CSE annual tuition fee?');
    await user.click(within(dialog).getByRole('button', { name: 'Send message' }));

    expect(
      await within(dialog).findByText(/Annual B.Tech CSE tuition is INR 185,000/i),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/mit-fees-2026\.pdf \(Page 2\)/i)).toBeInTheDocument();
  });

  it('hides the floating launcher on /login and /chat', () => {
    const { unmount } = renderApp('/login');
    expect(screen.queryByRole('button', { name: 'Ask AI Assistant' })).not.toBeInTheDocument();
    unmount();

    server.use(
      http.get('/api/v1/auth/csrf', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: null,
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
      http.get('/api/v1/student/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            totalEnquiriesCount: 0,
            respondedEnquiriesCount: 0,
            savedCollegesCount: 0,
            aiChatsCount: 0,
            recentEnquiries: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: studentUser,
          timestamp: new Date().toISOString(),
        }),
      ),
    );
    renderApp('/chat');
    expect(screen.queryByRole('button', { name: 'Ask AI Assistant' })).not.toBeInTheDocument();
  });

  it('suppresses auto-expanded greeting banner on /colleges and /colleges/:collegeSlug while preserving launcher, tooltip, and chat context', async () => {
    const user = userEvent.setup();
    server.use(
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [{ collegeId: 'mit-coe', name: 'MIT College of Engineering', status: 'ACTIVE' }],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/colleges/mit-coe', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'mit-coe',
            name: 'MIT College of Engineering',
            status: 'ACTIVE',
            assistantName: 'MIT Admissions Guide',
            welcomeMessage: 'Ask about B.Tech programs.',
            totalIndexedDocuments: 0,
            categoryCounts: [],
            coursesDocuments: [],
            feesDocuments: [],
            otherDocuments: [],
            updatedAt: '2026-12-05T10:00:00Z',
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/chat/colleges/mit-coe/profile', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            assistantName: 'MIT Admissions Guide',
            welcomeMessage: 'Welcome to MIT College of Engineering AI Assistant!',
            abstentionFallbackNotice: 'Submit an official enquiry.',
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    const directoryView = renderApp('/colleges');
    const dirLauncher = await screen.findByRole('button', { name: 'Ask AI Assistant' });
    expect(screen.queryByText(/Have questions\? We're here to help!/i)).not.toBeInTheDocument();
    expect(dirLauncher).toHaveAttribute('aria-describedby', 'floating-ai-assistant-tooltip');
    expect(screen.getByRole('tooltip')).toHaveTextContent('Ask AI Assistant');

    await user.click(dirLauncher);
    expect(screen.getByRole('dialog', { name: 'AI College Assistant' })).toBeInTheDocument();
    directoryView.unmount();

    renderApp('/colleges/mit-coe');
    const detailLauncher = await screen.findByRole('button', { name: 'Ask AI Assistant' });
    expect(screen.queryByText(/Have questions\? We're here to help!/i)).not.toBeInTheDocument();
    expect(detailLauncher).toHaveAttribute('aria-describedby', 'floating-ai-assistant-tooltip');

    await user.click(detailLauncher);
    const dialog = screen.getByRole('dialog', { name: 'AI College Assistant' });
    expect(within(dialog).getByRole('link', { name: 'Open full AI chat' })).toHaveAttribute(
      'href',
      '/chat?collegeSlug=mit-coe',
    );
    expect(within(dialog).getByRole('link', { name: 'Submit Enquiry' })).toHaveAttribute(
      'href',
      '/enquiries/new?collegeId=mit-coe',
    );
  });
});
