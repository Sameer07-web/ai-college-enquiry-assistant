import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { server } from './msw/server';

const studentUser = {
  userId: 'user-student-detail',
  fullName: 'Aarav Kulkarni',
  email: 'aarav@example.com',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [],
};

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
      http.get('/api/v1/public/colleges/mit-coe', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            slug: 'mit-coe',
            name: 'MIT College of Engineering',
            status: 'ACTIVE',
            officialWebsite: 'https://mitcoe.example.edu',
            state: 'Maharashtra',
            district: 'Pune',
            city: 'Pune',
            address: null,
            institutionType: 'Private',
            affiliatedUniversity: 'SPPU',
            accreditation: 'NAAC A+',
            verificationStatus: 'VERIFIED',
            courses: [
              {
                courseName: 'B.Tech CSE',
                degree: 'B.Tech',
                branch: 'CSE',
                duration: '4 Years',
                eligibility: '10+2',
                intake: 120,
                verificationStatus: 'VERIFIED',
                fees: [
                  {
                    feeCategory: 'GENERAL',
                    tuitionFee: 120000,
                    hostelFee: 45000,
                    currency: 'INR',
                    academicYear: '2025-26',
                    verificationStatus: 'VERIFIED',
                    sourceUrl: 'https://mitcoe.example.edu/fees',
                  },
                ],
              },
            ],
            sources: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/public/colleges/stanford-eng', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            slug: 'stanford-eng',
            name: 'Stanford Engineering',
            status: 'ACTIVE',
            officialWebsite: null,
            state: null,
            district: null,
            city: null,
            address: null,
            institutionType: null,
            affiliatedUniversity: null,
            accreditation: null,
            verificationStatus: null,
            courses: [],
            sources: [],
          },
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
    expect(within(table).getByText('MIT College of Engineering')).toBeInTheDocument();
    expect(within(table).getByText('Stanford Engineering')).toBeInTheDocument();
    expect(within(table).getByText(/1,20,000/)).toBeInTheDocument();
    expect(within(table).getAllByText('Not published yet').length).toBeGreaterThanOrEqual(1);
    expect(within(table).getAllByText('Not listed').length).toBeGreaterThanOrEqual(1);
  });

  it('compares 4 anonymous public colleges in order with nested fees, multiple fee records, and missing optional fields', async () => {
    const makeDetail = (
      slug: string,
      name: string,
      opts: {
        city?: string | null;
        state?: string | null;
        courses?: Array<{
          courseName: string;
          degree: string;
          fees: Array<{
            feeCategory: string;
            tuitionFee: number | null;
            hostelFee: number | null;
            currency: string;
            academicYear: string;
          }>;
        }>;
      } = {},
    ) => ({
      slug,
      name,
      status: 'ACTIVE',
      officialWebsite: opts.city ? `https://${slug}.edu.in` : null,
      state: opts.state ?? null,
      district: null,
      city: opts.city ?? null,
      address: null,
      institutionType: opts.city ? 'Autonomous' : null,
      affiliatedUniversity: opts.city ? 'Osmania University' : null,
      accreditation: opts.city ? 'NAAC A+' : null,
      verificationStatus: 'VERIFIED',
      courses: (opts.courses ?? []).map((c) => ({
        courseName: c.courseName,
        degree: c.degree,
        branch: null,
        duration: '4 Years',
        eligibility: null,
        intake: 60,
        verificationStatus: 'VERIFIED',
        fees: c.fees.map((f) => ({
          ...f,
          verificationStatus: 'VERIFIED',
          sourceUrl: 'https://example.edu/fees',
        })),
      })),
      sources: [],
    });

    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({ success: true, message: 'OK', data: [], timestamp: new Date().toISOString() }),
      ),
      http.get('/api/v1/public/colleges', () =>
        HttpResponse.json({ success: true, message: 'OK', data: [], timestamp: new Date().toISOString() }),
      ),
      http.get('/api/v1/public/colleges/cbit-hyderabad', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: makeDetail('cbit-hyderabad', 'CBIT Hyderabad', {
            city: 'Hyderabad',
            state: 'Telangana',
            courses: [
              {
                courseName: 'B.E. CSE',
                degree: 'B.E.',
                fees: [
                  {
                    feeCategory: 'CONVENOR',
                    tuitionFee: 140000,
                    hostelFee: null,
                    currency: 'INR',
                    academicYear: '2025-26',
                  },
                  {
                    feeCategory: 'MANAGEMENT',
                    tuitionFee: 320000,
                    hostelFee: 90000,
                    currency: 'INR',
                    academicYear: '2025-26',
                  },
                ],
              },
            ],
          }),
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/public/colleges/gdc-begumpet-women', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: makeDetail('gdc-begumpet-women', 'GDC Begumpet Women', {
            city: 'Hyderabad',
            state: 'Telangana',
            courses: [{ courseName: 'B.Sc. Computer Science', degree: 'B.Sc.', fees: [] }],
          }),
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/public/colleges/govt-college-of-nursing-hyderabad', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: makeDetail('govt-college-of-nursing-hyderabad', 'Govt College of Nursing Hyderabad'),
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/public/colleges/griet-hyderabad', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: makeDetail('griet-hyderabad', 'GRIET Hyderabad', {
            city: 'Hyderabad',
            state: 'Telangana',
            courses: [],
          }),
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderPublicRoute(
      '/colleges/compare?collegeIds=cbit-hyderabad,gdc-begumpet-women,govt-college-of-nursing-hyderabad,griet-hyderabad',
    );

    const table = await screen.findByRole('table');
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.slice(1).map((h) => h.textContent)).toEqual([
      expect.stringContaining('CBIT Hyderabad'),
      expect.stringContaining('GDC Begumpet Women'),
      expect.stringContaining('Govt College of Nursing Hyderabad'),
      expect.stringContaining('GRIET Hyderabad'),
    ]);
    expect(within(table).getByText(/1,40,000/)).toBeInTheDocument();
    expect(within(table).getByText(/3,20,000/)).toBeInTheDocument();
    expect(within(table).getAllByText('Not published yet').length).toBeGreaterThanOrEqual(3);
    expect(within(table).getAllByText('Not listed').length).toBeGreaterThanOrEqual(4);
  });

  it('fails fast with error state when one of the selected colleges returns 404 (partial API failure)', async () => {
    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/active', () =>
        HttpResponse.json({ success: true, message: 'OK', data: [], timestamp: new Date().toISOString() }),
      ),
      http.get('/api/v1/public/colleges', () =>
        HttpResponse.json({ success: true, message: 'OK', data: [], timestamp: new Date().toISOString() }),
      ),
      http.get('/api/v1/public/colleges/cbit-hyderabad', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            slug: 'cbit-hyderabad',
            name: 'CBIT Hyderabad',
            status: 'ACTIVE',
            officialWebsite: null,
            state: null,
            district: null,
            city: null,
            address: null,
            institutionType: null,
            affiliatedUniversity: null,
            accreditation: null,
            verificationStatus: null,
            courses: [],
            sources: [],
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/public/colleges/missing-college', () =>
        HttpResponse.json(
          { success: false, message: 'Public college not found', data: null },
          { status: 404 },
        ),
      ),
    );

    renderPublicRoute('/colleges/compare?collegeIds=cbit-hyderabad,missing-college');
    expect(await screen.findByText('Could not compare selected colleges')).toBeInTheDocument();
  });

  it('supports interactive category coverage filtering, Explorer tabs, null excerpts, and document metadata on /colleges/:collegeSlug', async () => {
    const user = userEvent.setup();

    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/pune-tech', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'pune-tech',
            name: 'Pune Institute of Technology',
            status: 'ACTIVE',
            assistantName: 'PIT Admissions Desk',
            welcomeMessage: 'Ask about engineering programs, hostel seats, and scholarships.',
            totalIndexedDocuments: 4,
            categoryCounts: [
              { category: 'ADMISSIONS', documentCount: 1 },
              { category: 'COURSES', documentCount: 1 },
              { category: 'FEES', documentCount: 1 },
              { category: 'SCHOLARSHIPS', documentCount: 1 },
              { category: 'HOSTEL', documentCount: 0 },
              { category: 'GENERAL', documentCount: 0 },
            ],
            coursesDocuments: [
              {
                documentId: 'doc-course-1',
                filename: 'pit-curriculum-2026.pdf',
                category: 'COURSES',
                pageCount: 1,
                chunkCount: 1,
                excerpt: 'Four-year Computer Engineering honors track.',
                updatedAt: '2026-12-01T10:00:00Z',
              },
            ],
            feesDocuments: [
              {
                documentId: 'doc-fee-1',
                filename: 'pit-tuition-table.pdf',
                category: 'FEES',
                pageCount: 3,
                chunkCount: 5,
                excerpt: null,
                updatedAt: '2026-12-02T10:00:00Z',
              },
            ],
            otherDocuments: [
              {
                documentId: 'doc-adm-1',
                filename: 'pit-admissions-brochure.pdf',
                category: 'ADMISSIONS',
                pageCount: 6,
                chunkCount: 12,
                excerpt: 'Centralized admission round counseling dates.',
                updatedAt: '2026-12-03T10:00:00Z',
              },
              {
                documentId: 'doc-sch-1',
                filename: 'pit-merit-scholarships.pdf',
                category: 'SCHOLARSHIPS',
                pageCount: 2,
                chunkCount: 4,
                excerpt: 'Full tuition waiver for top 2% entrance scorers.',
                updatedAt: '2026-12-04T10:00:00Z',
              },
            ],
            updatedAt: '2026-12-05T10:00:00Z',
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderPublicRoute('/colleges/pune-tech');

    expect(
      await screen.findByRole('heading', { name: 'Pune Institute of Technology' }),
    ).toBeInTheDocument();

    // Dynamic browser document title + accessibility breadcrumb landmark
    expect(document.title).toContain('Pune Institute of Technology');
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();

    // Primary navigation links preserve collegeSlug
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: /^Ask AI$/i })).toHaveAttribute(
      'href',
      '/chat?collegeSlug=pune-tech',
    );
    expect(within(main).getByRole('link', { name: /Submit Enquiry/i })).toHaveAttribute(
      'href',
      '/enquiries/new?collegeSlug=pune-tech',
    );
    expect(within(main).getByRole('link', { name: /^Compare$/i })).toHaveAttribute(
      'href',
      '/colleges/compare?collegeIds=pune-tech',
    );
    expect(
      within(main).getByRole('link', {
        name: /Ask AI about pit-curriculum-2026\.pdf for Pune Institute of Technology/i,
      }),
    ).toHaveAttribute('href', '/chat?collegeSlug=pune-tech');

    // Readable natural singular/plural counts and non-italic fallback excerpt
    expect(screen.getByText(/1 page · 1 chunk/i)).toBeInTheDocument();
    expect(screen.getByText(/3 pages · 5 chunks/i)).toBeInTheDocument();
    expect(
      screen.getByText(
        /Indexed official PDF available via the AI Knowledge Assistant \(no text preview excerpt available\)\./i,
      ),
    ).toBeInTheDocument();

    // Interactive Knowledge Coverage filters to Scholarships only
    const scholarshipsFilter = screen.getByRole('button', {
      name: /Filter documents by Scholarships \(1\)/i,
    });
    await user.click(scholarshipsFilter);
    expect(scholarshipsFilter).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('pit-merit-scholarships.pdf')).toBeInTheDocument();
    expect(screen.queryByText('pit-admissions-brochure.pdf')).not.toBeInTheDocument();
    expect(screen.queryByText('pit-curriculum-2026.pdf')).not.toBeInTheDocument();

    // Clear sub-category filter shows all policy documents
    await user.click(screen.getByRole('button', { name: /Clear Scholarships filter/i }));
    expect(screen.getByText('pit-admissions-brochure.pdf')).toBeInTheDocument();
    expect(screen.getByText('pit-merit-scholarships.pdf')).toBeInTheDocument();

    // Explorer tab switching & keyboard navigation
    const coursesTab = screen.getByRole('tab', { name: /Courses/i });
    await user.click(coursesTab);
    expect(coursesTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('pit-curriculum-2026.pdf')).toBeInTheDocument();
    expect(screen.queryByText('pit-tuition-table.pdf')).not.toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    const feesTab = screen.getByRole('tab', { name: /^Fees/i });
    expect(feesTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('pit-tuition-table.pdf')).toBeInTheDocument();
  });

  it('renders single primary CTA when entire knowledge base is empty (zero documents)', async () => {
    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/new-campus', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'new-campus',
            name: 'Horizon New Campus',
            status: 'ACTIVE',
            assistantName: 'Horizon Assistant',
            welcomeMessage: 'Reach out while our initial prospectuses are being prepared.',
            totalIndexedDocuments: 0,
            categoryCounts: [
              { category: 'ADMISSIONS', documentCount: 0 },
              { category: 'COURSES', documentCount: 0 },
              { category: 'FEES', documentCount: 0 },
              { category: 'SCHOLARSHIPS', documentCount: 0 },
              { category: 'HOSTEL', documentCount: 0 },
              { category: 'GENERAL', documentCount: 0 },
            ],
            coursesDocuments: [],
            feesDocuments: [],
            otherDocuments: [],
            updatedAt: '2026-12-05T10:00:00Z',
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderPublicRoute('/colleges/new-campus');

    expect(await screen.findByRole('heading', { name: 'Horizon New Campus' })).toBeInTheDocument();
    expect(screen.getByText('0 indexed documents')).toBeInTheDocument();
    expect(screen.getByText('No indexed documents published yet')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Ask AI Assistant/i })).toHaveLength(1);
  });

  it('handles authenticated bookmark save, unsave, and error feedback', async () => {
    const user = userEvent.setup();
    let savedSlugs: string[] = [];
    let failNextSave = false;

    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: studentUser,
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
      http.get('/api/v1/auth/csrf', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            token: 'test-csrf-token',
            headerName: 'X-XSRF-TOKEN',
            parameterName: '_csrf',
          },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/student/saved-colleges', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: savedSlugs.map((slug) => ({
            collegeId: slug,
            name: 'MIT College of Engineering',
            status: 'ACTIVE',
            savedAt: '2026-12-05T10:00:00Z',
          })),
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/student/saved-colleges/:slug', ({ params }) => {
        if (failNextSave) {
          return HttpResponse.json(
            {
              success: false,
              message: 'Unable to save shortlist right now.',
              data: null,
              timestamp: new Date().toISOString(),
            },
            { status: 500 },
          );
        }
        const slug = String(params.slug);
        savedSlugs = [slug];
        return HttpResponse.json({
          success: true,
          message: 'Saved',
          data: {
            collegeId: slug,
            name: 'MIT College of Engineering',
            status: 'ACTIVE',
            savedAt: '2026-12-05T10:00:00Z',
          },
          timestamp: new Date().toISOString(),
        });
      }),
      http.delete('/api/v1/student/saved-colleges/:slug', () => {
        savedSlugs = [];
        return HttpResponse.json({
          success: true,
          message: 'Removed',
          data: null,
          timestamp: new Date().toISOString(),
        });
      }),
    );

    renderPublicRoute('/colleges/mit-coe');

    const saveBtn = await screen.findByRole('button', {
      name: 'Save MIT College of Engineering',
    });
    expect(saveBtn).toHaveAttribute('aria-pressed', 'false');

    // Error state preserves feedback cleanly
    failNextSave = true;
    await user.click(saveBtn);
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(/Unable to save shortlist right now\./i)).toBeInTheDocument();

    // Save succeeds
    failNextSave = false;
    await user.click(saveBtn);
    const savedBtn = await screen.findByRole('button', {
      name: 'Remove MIT College of Engineering from saved colleges',
    });
    expect(savedBtn).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText(/College added to your saved shortlist\./i)).toBeInTheDocument();

    // Unsave succeeds
    await user.click(savedBtn);
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Save MIT College of Engineering' }),
      ).toHaveAttribute('aria-pressed', 'false');
    });
    expect(
      await screen.findByText(/College removed from your saved shortlist\./i),
    ).toBeInTheDocument();
  });

  it('shows loading state and recovers from transient server error via Retry', async () => {
    const user = userEvent.setup();
    let shouldFail = true;

    server.use(
      http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 401 })),
      http.get('/api/v1/colleges/retry-inst', () => {
        if (shouldFail) {
          return HttpResponse.json(
            {
              success: false,
              message: 'Temporary error',
              data: null,
              timestamp: new Date().toISOString(),
            },
            { status: 503 },
          );
        }
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            collegeId: 'retry-inst',
            name: 'Recovered Institute',
            status: 'ACTIVE',
            assistantName: 'Recovered Guide',
            welcomeMessage: 'Recovered after retry.',
            totalIndexedDocuments: 0,
            categoryCounts: [],
            coursesDocuments: [],
            feesDocuments: [],
            otherDocuments: [],
            updatedAt: '2026-12-05T10:00:00Z',
          },
          timestamp: new Date().toISOString(),
        });
      }),
    );

    renderPublicRoute('/colleges/retry-inst');

    expect(screen.getByText(/Loading official college profile/i)).toBeInTheDocument();
    expect(await screen.findByText('College profile unavailable')).toBeInTheDocument();
    expect(
      screen.getByText(/This college profile is currently unavailable or not active\./i),
    ).toBeInTheDocument();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(await screen.findByRole('heading', { name: 'Recovered Institute' })).toBeInTheDocument();
  });
});
