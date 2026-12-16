import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '@/app/App';
import { appRoutes } from '@/app/router';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { server } from './msw/server';

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

function renderAtRoute(initialEntry: string) {
  const queryClient = createTestQueryClient();
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('Application and Routing', () => {
  it('renders the application successfully on the default home route', () => {
    const queryClient = createTestQueryClient();
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/'] });

    render(<App queryClient={queryClient} router={router} />);

    expect(
      screen.getByRole('heading', { name: /Your Future Starts With the Right College/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Check Backend Health/i })).toBeInTheDocument();
  });

  it('presents active multi-college, grounded AI, and portal capabilities with navigation links', () => {
    renderAtRoute('/');

    expect(screen.queryByText(/Foundation Preview/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Milestone F3/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Planned Capability/i)).not.toBeInTheDocument();

    const isolationHeading = screen.getByRole('heading', { name: /Three clear steps to your admission decision/i });
    const isolationCard = isolationHeading.closest('section');
    expect(isolationCard).not.toBeNull();
    if (isolationCard) {
      expect(within(isolationCard).getByText('02')).toBeInTheDocument();
    }

    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: /Submit Enquiry/i })).toHaveAttribute(
      'href',
      '/enquiries/new',
    );
    expect(within(main).getByRole('link', { name: /Open AI Assistant/i })).toHaveAttribute(
      'href',
      '/chat',
    );
  });

  it('uses the active-college API for homepage discovery and carries search into the directory', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');

    expect(
      await screen.findByRole('link', { name: /MIT College of Engineering/i }),
    ).toHaveAttribute('href', '/colleges/mit-coe');

    await user.type(screen.getByRole('searchbox', { name: 'Search colleges' }), 'MIT');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    const directorySearch = await screen.findByRole('searchbox', {
      name: 'Search active colleges',
    });
    expect(directorySearch).toHaveValue('MIT');
    expect(
      await screen.findByRole('link', { name: /MIT College of Engineering/i }),
    ).toHaveAttribute('href', '/colleges/mit-coe');
    expect(screen.queryByRole('link', { name: /College Alpha/i })).not.toBeInTheDocument();
  });

  it('renders the not-found page for unknown routes', () => {
    renderAtRoute('/non-existent-route');

    expect(screen.getByRole('heading', { name: /Page not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to Home/i })).toBeInTheDocument();
  });

  it('navigates from home to /health and displays backend health status', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');

    await user.click(screen.getByRole('link', { name: /Check Backend Health/i }));

    expect(
      await screen.findByRole('heading', { name: /Backend Connectivity/i }),
    ).toBeInTheDocument();
    const statusHeading = await screen.findByRole('heading', { name: /Backend Service Status/i });
    const statusCard = statusHeading.closest('section');
    expect(statusCard).not.toBeNull();
    if (statusCard) {
      const card = within(statusCard);
      expect(card.getByText('AI College Enquiry Assistant')).toBeInTheDocument();
      expect(card.getByText('1.0.0')).toBeInTheDocument();
      expect(card.getAllByText('UP').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('displays an error state on /health when the backend returns an error and recovers on retry', async () => {
    server.use(
      http.get('/api/v1/health', () => {
        return HttpResponse.json(
          {
            success: false,
            message: 'Service temporarily unavailable',
            data: null,
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 503 },
        );
      }),
    );

    const user = userEvent.setup();
    renderAtRoute('/health');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Backend Connection Failed/i);
    expect(alert).toHaveTextContent(/Service temporarily unavailable/i);

    server.use(
      http.get('/api/v1/health', () => {
        return HttpResponse.json(
          {
            status: 'UP',
            service: 'AI College Enquiry Assistant',
            version: '1.0.0',
          },
          { status: 200 },
        );
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(screen.getByText('1.0.0')).toBeInTheDocument();
  });

  it('displays healthy green badge when backend reports UP status', async () => {
    server.use(
      http.get('/api/v1/health', () => {
        return HttpResponse.json(
          {
            status: 'UP',
            service: 'AI College Enquiry Assistant',
            version: '1.0.0',
          },
          { status: 200 },
        );
      }),
    );

    renderAtRoute('/health');

    const badge = await screen.findByTestId('health-status-badge');
    expect(badge).toHaveTextContent('UP');
    expect(badge.className).toContain('text-success');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('displays warning/error presentation when backend responds with HTTP 200 and DOWN status', async () => {
    server.use(
      http.get('/api/v1/health', () => {
        return HttpResponse.json(
          {
            status: 'DOWN',
            service: 'AI College Enquiry Assistant',
            version: '1.0.0',
          },
          { status: 200 },
        );
      }),
    );

    renderAtRoute('/health');

    const badge = await screen.findByTestId('health-status-badge');
    expect(badge).toHaveTextContent('DOWN');
    expect(badge.className).toContain('text-destructive');
    expect(badge.className).not.toContain('text-success');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/non-healthy status/i);
    expect(alert).toHaveTextContent('DOWN');
  });

  it('catches render errors in ErrorBoundary and reloads the page on recovery click', async () => {
    function ThrowingComponent(): never {
      throw new Error('Simulated render failure');
    }

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const reloadMock = vi.fn();

    vi.stubGlobal('location', {
      href: window.location.href,
      origin: window.location.origin,
      pathname: window.location.pathname,
      reload: reloadMock,
    });

    try {
      const user = userEvent.setup();
      render(
        <ErrorBoundary>
          <ThrowingComponent />
        </ErrorBoundary>,
      );

      expect(screen.getByRole('heading', { name: /Application Error/i })).toBeInTheDocument();
      expect(
        screen.getByText(
          'Something went wrong while loading this application. Please reload the page.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText(/Simulated render failure/i)).not.toBeInTheDocument();
      expect(consoleErrorSpy).toHaveBeenCalled();

      await user.click(screen.getByRole('button', { name: /Reload page/i }));
      expect(reloadMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
      consoleErrorSpy.mockRestore();
    }
  });
});
