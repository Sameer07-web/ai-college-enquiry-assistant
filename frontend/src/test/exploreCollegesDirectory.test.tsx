import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { server } from './msw/server';

function renderDirectory() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ['/colleges'],
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const fiveColleges = [
  { collegeId: 'aurora-inst', name: 'Aurora Institute of Technology', status: 'ACTIVE' },
  { collegeId: 'horizon-univ', name: 'Horizon State University', status: 'ACTIVE' },
  { collegeId: 'mit-coe', name: 'MIT College of Engineering', status: 'ACTIVE' },
  { collegeId: 'stanford-eng', name: 'Stanford Engineering', status: 'ACTIVE' },
  { collegeId: 'veritas-nat', name: 'Veritas National University', status: 'ACTIVE' },
];

const studentUser = {
  userId: 'user-student-dir',
  fullName: 'Neha Verma',
  email: 'neha@example.com',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [],
};

describe('Phase 2 Public College Directory (/colleges)', () => {
  it('supports search, clear button, empty state reset, sorting, and 3-column layout for 5+ colleges', async () => {
    const user = userEvent.setup();

    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: fiveColleges,
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderDirectory();

    const list = await screen.findByRole('list', { name: /Participating institutions/i });
    expect(list.className).toContain('xl:grid-cols-3');
    expect(screen.queryByText('ACTIVE')).not.toBeInTheDocument();

    // Verify dynamic monogram initials are rendered
    expect(screen.getByText('AI')).toBeInTheDocument();
    expect(screen.getByText('MC')).toBeInTheDocument();

    // Sort Z-A
    await user.selectOptions(screen.getByLabelText(/Sort institutions/i), 'name-desc');
    const headingsDesc = within(list)
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(headingsDesc[0]).toContain('Veritas National University');

    // Search -> 0 matches -> Reset filters
    const searchInput = screen.getByLabelText(/Search active colleges/i);
    await user.type(searchInput, 'nonexistent-campus');
    expect(await screen.findByText(/No matching colleges found/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reset filters/i }));

    expect(
      await screen.findByRole('link', { name: /Aurora Institute of Technology/i }),
    ).toBeInTheDocument();

    // Type search then clear via Clear search button
    await user.type(searchInput, 'stanford-eng');
    expect(screen.queryByText('Aurora Institute of Technology')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Clear search/i }));
    expect(screen.getByText('Aurora Institute of Technology')).toBeInTheDocument();
  });

  it('enforces the 4-college compare limit, manages dock removal, and supports In Compare tab', async () => {
    const user = userEvent.setup();

    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: fiveColleges,
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderDirectory();

    await screen.findByText('Aurora Institute of Technology');

    const compareButtons = screen.getAllByRole('button', { name: /Compare/i });
    expect(compareButtons).toHaveLength(5);
    const [b0, b1, b2, b3, b4] = compareButtons;
    if (!b0 || !b1 || !b2 || !b3 || !b4) {
      throw new Error('Expected 5 compare toggle buttons');
    }

    await user.click(b0);
    await user.click(b1);
    await user.click(b2);
    await user.click(b3);

    const dock = await screen.findByRole('complementary', {
      name: /Selected colleges comparison tray/i,
    });
    expect(within(dock).getByText(/Compare queue \(4\/4\)/i)).toBeInTheDocument();
    expect(within(dock).getByText(/Maximum 4 reached/i)).toBeInTheDocument();

    // 5th unselected college Compare button is disabled with clear feedback
    expect(b4).toBeDisabled();

    // Filter via In Compare tab (4 items -> switches grid cleanly to 2-column mode)
    await user.click(screen.getByRole('tab', { name: /In Compare \(4\)/i }));
    const listAfterTab = screen.getByRole('list', { name: /Participating institutions/i });
    expect(listAfterTab.className).not.toContain('xl:grid-cols-3');
    expect(within(listAfterTab).getAllByRole('listitem')).toHaveLength(4);

    // Remove one via dock chip and clear remaining
    await user.click(
      within(dock).getByRole('button', {
        name: /Remove Aurora Institute of Technology from comparison/i,
      }),
    );
    expect(within(dock).getByText(/Compare queue \(3\/4\)/i)).toBeInTheDocument();

    await user.click(within(dock).getByRole('button', { name: /Clear all/i }));
    expect(
      screen.queryByRole('complementary', { name: /Selected colleges comparison tray/i }),
    ).not.toBeInTheDocument();
  });

  it('supports Saved filter and Saved First sorting for authenticated students', async () => {
    const user = userEvent.setup();
    let savedIds = ['stanford-eng'];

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
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: fiveColleges.slice(0, 4),
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/student/saved-colleges', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: savedIds.map((id) => ({
            collegeId: id,
            name: fiveColleges.find((c) => c.collegeId === id)?.name ?? id,
            status: 'ACTIVE',
            savedAt: new Date().toISOString(),
          })),
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/student/saved-colleges/:slug', ({ params }) => {
        const slug = String(params.slug);
        savedIds = [...new Set([...savedIds, slug])];
        return HttpResponse.json({
          success: true,
          message: 'Saved',
          data: {
            collegeId: slug,
            name: slug,
            status: 'ACTIVE',
            savedAt: new Date().toISOString(),
          },
          timestamp: new Date().toISOString(),
        });
      }),
    );

    renderDirectory();

    await screen.findByText('Stanford Engineering');

    const savedTab = await screen.findByRole('tab', { name: /Saved \(1\)/i });
    await user.selectOptions(screen.getByLabelText(/Sort institutions/i), 'saved-first');

    const list = screen.getByRole('list', { name: /Participating institutions/i });
    const firstTitle = within(list).getAllByRole('heading', { level: 2 })[0];
    expect(firstTitle?.textContent).toContain('Stanford Engineering');

    await user.click(savedTab);
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);

    // Switch back to All and bookmark Aurora
    await user.click(screen.getByRole('tab', { name: /All \(4\)/i }));
    await user.click(screen.getByRole('button', { name: /Save Aurora Institute of Technology/i }));
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Saved \(2\)/i })).toBeInTheDocument();
    });
  });

  it('renders error state with retry when loading colleges fails', async () => {
    const user = userEvent.setup();
    let shouldFail = true;

    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/active', () => {
        if (shouldFail) {
          return HttpResponse.json(
            { success: false, message: 'Server error', timestamp: new Date().toISOString() },
            { status: 500 },
          );
        }
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: fiveColleges.slice(0, 2),
          timestamp: new Date().toISOString(),
        });
      }),
    );

    renderDirectory();

    expect(await screen.findByText(/Could not load colleges/i)).toBeInTheDocument();
    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(await screen.findByText('Aurora Institute of Technology')).toBeInTheDocument();
  });
});
