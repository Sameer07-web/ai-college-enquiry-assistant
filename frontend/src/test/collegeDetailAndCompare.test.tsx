import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { server } from './msw/server';

function renderPublicRoute(initialEntry: string) {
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

describe('Public College Detail (/colleges/:collegeSlug) & Side-by-Side Compare (/colleges/compare)', () => {
  it('navigates from /colleges to College Detail with Courses, Fees, and unavailable-data states', async () => {
    const user = userEvent.setup();

    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            { collegeId: 'mit-coe', name: 'MIT College of Engineering', status: 'ACTIVE' },
            { collegeId: 'stanford-eng', name: 'Stanford Engineering', status: 'ACTIVE' },
          ],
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
            welcomeMessage: 'Ask about B.Tech programs, scholarships, and tuition schedules.',
            totalIndexedDocuments: 2,
            categoryCounts: [
              { category: 'GENERAL', documentCount: 0 },
              { category: 'ADMISSIONS', documentCount: 0 },
              { category: 'COURSES', documentCount: 1 },
              { category: 'FEES', documentCount: 1 },
              { category: 'SCHOLARSHIPS', documentCount: 0 },
              { category: 'HOSTEL', documentCount: 0 },
            ],
            coursesDocuments: [
              {
                documentId: 'doc-c1',
                filename: 'mit-btech-courses-2026.pdf',
                category: 'COURSES',
                pageCount: 4,
                chunkCount: 2,
                excerpt: 'B.Tech CSE, AI & Data Science, and Mechanical Engineering.',
                updatedAt: '2026-12-05T10:00:00Z',
              },
            ],
            feesDocuments: [
              {
                documentId: 'doc-f1',
                filename: 'mit-fee-schedule-2026.pdf',
                category: 'FEES',
                pageCount: 2,
                chunkCount: 1,
                excerpt: 'Annual B.Tech tuition fee is INR 1,85,000.',
                updatedAt: '2026-12-05T10:00:00Z',
              },
            ],
            otherDocuments: [],
            updatedAt: '2026-12-05T10:00:00Z',
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderPublicRoute('/colleges');

    expect(await screen.findByText('MIT College of Engineering')).toBeInTheDocument();
    const viewLinks = screen.getAllByRole('link', { name: /View Details/i });
    const firstLink = viewLinks[0];
    expect(firstLink).toBeDefined();
    if (firstLink) {
      await user.click(firstLink);
    }

    expect(await screen.findByText('MIT Admissions Guide')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'MIT College of Engineering' })).toBeInTheDocument();
    expect(screen.getByText('mit-btech-courses-2026.pdf')).toBeInTheDocument();
    expect(screen.getByText(/Annual B\.Tech tuition fee is INR 1,85,000/i)).toBeInTheDocument();
    expect(screen.getByText(/No additional policy documents published yet/i)).toBeInTheDocument();
  });

  it('shows unavailable error state when college profile returns 404', async () => {
    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/missing-inst', () =>
        HttpResponse.json(
          { success: false, message: 'College not found', timestamp: new Date().toISOString() },
          { status: 404 },
        ),
      ),
    );

    renderPublicRoute('/colleges/missing-inst');
    expect(await screen.findByText('College profile unavailable')).toBeInTheDocument();
  });

  it('supports selecting colleges on /colleges and comparing side-by-side on /colleges/compare', async () => {
    const user = userEvent.setup();

    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            { collegeId: 'mit-coe', name: 'MIT College of Engineering', status: 'ACTIVE' },
            { collegeId: 'stanford-eng', name: 'Stanford Engineering', status: 'ACTIVE' },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/colleges/compare', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              collegeId: 'mit-coe',
              name: 'MIT College of Engineering',
              status: 'ACTIVE',
              assistantName: 'MIT Admissions Guide',
              totalIndexedDocuments: 2,
              coursesDocumentsCount: 1,
              feesDocumentsCount: 1,
              admissionsDocumentsCount: 0,
              scholarshipsDocumentsCount: 0,
              hostelDocumentsCount: 0,
              coursesHighlights: [
                {
                  documentId: 'doc-c1',
                  filename: 'mit-courses.pdf',
                  category: 'COURSES',
                  pageCount: 3,
                  chunkCount: 1,
                  excerpt: 'B.Tech Computer Science and AI.',
                  updatedAt: '2026-12-05T10:00:00Z',
                },
              ],
              feesHighlights: [],
              updatedAt: '2026-12-05T10:00:00Z',
            },
            {
              collegeId: 'stanford-eng',
              name: 'Stanford Engineering',
              status: 'ACTIVE',
              assistantName: 'AI Enquiry Assistant',
              totalIndexedDocuments: 0,
              coursesDocumentsCount: 0,
              feesDocumentsCount: 0,
              admissionsDocumentsCount: 0,
              scholarshipsDocumentsCount: 0,
              hostelDocumentsCount: 0,
              coursesHighlights: [],
              feesHighlights: [],
              updatedAt: '2026-12-05T10:00:00Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderPublicRoute('/colleges');
    expect(await screen.findByText('MIT College of Engineering')).toBeInTheDocument();

    const compareButtons = screen.getAllByRole('button', { name: /Compare/i });
    const firstCompare = compareButtons[0];
    const secondCompare = compareButtons[1];
    expect(firstCompare).toBeDefined();
    expect(secondCompare).toBeDefined();
    if (firstCompare && secondCompare) {
      await user.click(firstCompare);
      await user.click(secondCompare);
    }

    const compareCta = screen.getByRole('link', { name: /Compare \(2\)/i });
    await user.click(compareCta);

    expect(await screen.findByRole('heading', { name: 'Compare Colleges' })).toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(within(table).getByText('MIT Admissions Guide')).toBeInTheDocument();
    expect(within(table).getByText('mit-courses.pdf')).toBeInTheDocument();
    expect(within(table).getAllByText('Not published yet').length).toBeGreaterThanOrEqual(2);
  });
});
