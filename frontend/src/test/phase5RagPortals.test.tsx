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
  memberships: [
    {
      collegeId: 'mit-coe',
      collegeName: 'MIT College of Engineering',
      role: 'COLLEGE_STAFF',
      status: 'ACTIVE',
    },
  ],
};

const adminUser = {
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

describe('Phase 5 Document KB, AI Knowledge Chat & History (C-08)', () => {
  it('validates non-PDF client-side and uploads/indexes a PDF for College Admin (/admin/documents)', async () => {
    const user = userEvent.setup();
    const docs: Array<Record<string, unknown>> = [];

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
          data: adminUser,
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
      http.get('/api/v1/colleges/mit-coe/documents', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: docs,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/colleges/mit-coe/documents', () => {
        const uploaded = {
          documentId: 'doc-1',
          collegeId: 'mit-coe',
          filename: 'prospectus.pdf',
          contentType: 'application/pdf',
          fileSizeBytes: 2048,
          contentHash: 'abc123',
          category: 'ADMISSIONS',
          status: 'INDEXED',
          pageCount: 2,
          chunkCount: 3,
          errorMessage: null,
          createdAt: '2026-12-04T12:00:00Z',
          updatedAt: '2026-12-04T12:00:00Z',
        };
        docs.push(uploaded);
        return HttpResponse.json(
          {
            success: true,
            message: 'Uploaded',
            data: uploaded,
            timestamp: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
    );

    renderWithAuth('/admin/documents');
    const fileInput = await screen.findByLabelText(/PDF File/i);

    const invalidFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [invalidFile] } });
    await user.click(screen.getByRole('button', { name: /Upload & Index/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Only PDF files/i);

    const validPdf = new File(['%PDF-1.4 test'], 'prospectus.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [validPdf] } });
    await user.click(screen.getByRole('button', { name: /Upload & Index/i }));

    expect(await screen.findByText('prospectus.pdf')).toBeInTheDocument();
  });

  it('submits student AI query, renders grounded citations + feedback, and views/deletes history (/chat, /student/chat-history)', async () => {
    const user = userEvent.setup();
    let feedbackSubmitted = false;
    let deleted = false;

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
          data: studentUser,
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
      http.post('/api/v1/chat/query', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            conversationId: 'conv-1',
            messageId: 'msg-1',
            collegeId: 'mit-coe',
            collegeName: 'MIT College of Engineering',
            question: 'What is the hostel fee?',
            answer: 'Annual hostel fee is INR 88000. [Source 1]',
            abstained: false,
            citations: [
              {
                documentId: 'doc-1',
                documentName: 'hostel-fees.pdf',
                chunkId: 'chunk-1',
                chunkIndex: 0,
                pageNumber: 2,
                excerpt: 'Annual hostel fee is INR 88000...',
                score: 0.91,
              },
            ],
            suggestedFollowUps: ['What about mess charges?'],
            latencyMs: 12,
            createdAt: '2026-12-04T12:10:00Z',
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/chat/messages/msg-1/feedback', () => {
        feedbackSubmitted = true;
        return HttpResponse.json({
          success: true,
          message: 'Recorded',
          data: null,
          timestamp: new Date().toISOString(),
        });
      }),
      http.get('/api/v1/chat/history', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: deleted
            ? []
            : [
                {
                  conversationId: 'conv-1',
                  collegeId: 'mit-coe',
                  collegeName: 'MIT College of Engineering',
                  title: 'What is the hostel fee?',
                  messageCount: 1,
                  createdAt: '2026-12-04T12:10:00Z',
                  updatedAt: '2026-12-04T12:10:00Z',
                },
              ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.delete('/api/v1/chat/history/conv-1', () => {
        deleted = true;
        return HttpResponse.json({
          success: true,
          message: 'Deleted',
          data: null,
          timestamp: new Date().toISOString(),
        });
      }),
    );

    renderWithAuth('/chat');
    await user.type(await screen.findByLabelText(/Ask AI question/i), 'What is the hostel fee?');
    await user.click(screen.getByRole('button', { name: /Ask/i }));

    expect(
      await screen.findByText(/Annual hostel fee is INR 88000\. \[Source 1\]/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/hostel-fees.pdf \(Page 2\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Helpful answer$/i }));
    await waitFor(() => {
      expect(feedbackSubmitted).toBe(true);
    });

    await user.click(screen.getByRole('link', { name: /AI Chat History/i }));
    expect(await screen.findByText('What is the hostel fee?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Delete conversation/i }));
    await user.click(await screen.findByRole('button', { name: /Confirm Delete/i }));
    expect(await screen.findByText(/No AI conversations yet/i)).toBeInTheDocument();
  });
});
