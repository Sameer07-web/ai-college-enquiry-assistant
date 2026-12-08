import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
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

describe('Phase 4 Portals, Auth, Triage & Notifications', () => {
  it('signs in a student, loads dashboard KPIs, and displays live notification bell', async () => {
    const user = userEvent.setup();
    let loggedIn = false;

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
        if (!loggedIn) {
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
          data: studentUser,
          timestamp: new Date().toISOString(),
        });
      }),
      http.post('/api/v1/auth/login', () => {
        loggedIn = true;
        return HttpResponse.json({
          success: true,
          message: 'Login successful',
          data: studentUser,
          timestamp: new Date().toISOString(),
        });
      }),
      http.get('/api/v1/notifications/unread-count', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: { unreadCount: 2 },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/notifications', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              notificationId: 'notif-1',
              type: 'ENQUIRY_REPLY',
              title: 'New official reply from mit-coe',
              message: 'Admissions replied to your enquiry.',
              referenceId: 'enq-1',
              read: false,
              createdAt: '2026-12-04T10:00:00Z',
              readAt: null,
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/student/dashboard', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            totalEnquiries: 3,
            openEnquiries: 1,
            savedCollegesCount: 2,
            unreadNotificationsCount: 2,
            respondedEnquiriesCount: 1,
            aiChatsCount: 4,
            recentEnquiries: [
              {
                enquiryId: 'enq-1',
                collegeId: 'mit-coe',
                studentName: 'Aarav Sharma',
                studentEmail: 'aarav@example.com',
                category: 'ADMISSIONS',
                question: 'When do admissions open?',
                status: 'RESPONDED',
                receivedAt: '2026-12-04T09:00:00Z',
              },
            ],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderWithAuth('/login');

    await user.type(screen.getByLabelText(/Email Address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'Password#123');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByRole('heading', { name: /Student Dashboard/i })).toBeInTheDocument();
    expect(await screen.findByText('MIT College of Engineering · ADMISSIONS')).toBeInTheDocument();

    const notifButton = screen.getByRole('button', { name: /Notifications/i });
    expect(notifButton).toHaveTextContent('2');
    await user.click(notifButton);

    const region = await screen.findByRole('region', { name: /Notification center/i });
    expect(within(region).getByText('New official reply from mit-coe')).toBeInTheDocument();
  });

  it('blocks student from accessing /admin/dashboard', async () => {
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
          data: { unreadCount: 0 },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderWithAuth('/admin/dashboard');

    expect(await screen.findByText(/Access Restricted/i)).toBeInTheDocument();
  });

  it('allows college admin to triage an enquiry and post an official reply', async () => {
    const user = userEvent.setup();
    let currentStatus = 'RECEIVED';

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
      http.get('/api/v1/admin/colleges/mit-coe/enquiries/search', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            items: [
              {
                enquiryId: 'enq-100',
                collegeId: 'mit-coe',
                studentName: 'Aarav Sharma',
                studentEmail: 'aarav@example.com',
                category: 'FEES',
                question: 'What is the annual hostel fee?',
                status: currentStatus,
                receivedAt: '2026-12-04T08:00:00Z',
                assignedToUserId: null,
                assignedToName: null,
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/mit-coe/memberships', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              userId: 'user-staff-1',
              fullName: 'Counselor One',
              email: 'c1@mit-coe.edu',
              collegeId: 'mit-coe',
              role: 'COLLEGE_STAFF',
              status: 'ACTIVE',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/admin/colleges/mit-coe/enquiries/enq-100/detail', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            enquiryId: 'enq-100',
            collegeId: 'mit-coe',
            studentName: 'Aarav Sharma',
            studentEmail: 'aarav@example.com',
            category: 'FEES',
            question: 'What is the annual hostel fee?',
            status: currentStatus,
            receivedAt: '2026-12-04T08:00:00Z',
            assignedToUserId: null,
            assignedToName: null,
            responses: [],
            statusHistory: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/admin/colleges/mit-coe/enquiries/enq-100/responses', () => {
        currentStatus = 'RESPONDED';
        return HttpResponse.json(
          {
            success: true,
            message: 'Response recorded',
            data: {
              responseId: 'resp-1',
              responseType: 'PUBLIC',
              body: 'Annual hostel fee is INR 95,000.',
              authorUserId: 'user-admin-1',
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

    const triageBtn = await screen.findByRole('button', { name: 'Triage' });
    await user.click(triageBtn);

    expect(await screen.findByLabelText(/Reply or note body/i)).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/Reply or note body/i),
      'Annual hostel fee is INR 95,000.',
    );
    await user.click(screen.getByRole('button', { name: /Send Official Reply/i }));

    await waitFor(() => {
      expect(currentStatus).toBe('RESPONDED');
    });
  });
});
