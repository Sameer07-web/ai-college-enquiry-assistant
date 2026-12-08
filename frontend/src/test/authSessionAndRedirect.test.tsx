import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '@/features/auth/AuthContext';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { useAuth } from '@/features/auth/useAuth';
import { PublicHeader } from '@/layouts/PublicHeader';
import { server } from './msw/server';

const authenticatedUser = {
  userId: 'auth-state-user',
  fullName: 'Arjun Kumar',
  email: 'arjun@example.com',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [],
};

function response(data: unknown, status = 200) {
  return HttpResponse.json(
    {
      success: status < 400,
      message: status < 400 ? 'OK' : 'Request failed',
      data,
      timestamp: new Date().toISOString(),
    },
    { status },
  );
}

function RouteProbe() {
  const location = useLocation();
  return (
    <output data-testid="route-location">
      {location.pathname}
      {location.search}
      {location.hash}
    </output>
  );
}

function AuthStatusProbe() {
  const { authStatus } = useAuth();
  return <output data-testid="auth-status">{authStatus}</output>;
}

function HeaderProbe() {
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  return (
    <PublicHeader
      isMobileNavOpen={false}
      onOpenMobileNav={() => {}}
      menuButtonRef={menuButtonRef}
    />
  );
}

function renderAuthRoute(initialEntry: string, state?: Record<string, unknown>) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const routes = [
    {
      path: '/protected',
      element: (
        <ProtectedRoute>
          <RouteProbe />
        </ProtectedRoute>
      ),
    },
    { path: '/header', element: <HeaderProbe /> },
    { path: '/login', element: <LoginPage /> },
    { path: '*', element: <RouteProbe /> },
  ];
  const router = createMemoryRouter(routes, {
    initialEntries: [state ? { pathname: initialEntry, state } : initialEntry],
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthStatusProbe />
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...view, router };
}

function installLoginHandler() {
  server.use(http.post('/api/v1/auth/login', () => response(authenticatedUser)));
}

describe('authentication session states and safe post-login redirects', () => {
  it('distinguishes loading from authenticated when session lookup completes', async () => {
    let releaseLookup: (() => void) | undefined;
    const lookupGate = new Promise<void>((resolve) => {
      releaseLookup = resolve;
    });

    server.use(
      http.get('/api/v1/auth/me', async () => {
        await lookupGate;
        return response(authenticatedUser);
      }),
    );

    renderAuthRoute('/protected');
    expect(screen.getByTestId('auth-status')).toHaveTextContent('loading');
    expect(screen.getByText('Verifying your session...')).toBeInTheDocument();

    act(() => {
      releaseLookup?.();
    });

    expect(await screen.findByTestId('route-location')).toHaveTextContent('/protected');
    expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
  });

  it('redirects to login only after the session endpoint returns HTTP 401', async () => {
    server.use(http.get('/api/v1/auth/me', () => response(null, 401)));

    const { router } = renderAuthRoute('/protected?tab=activity#latest');

    expect(await screen.findByLabelText('Email Address')).toBeInTheDocument();
    expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated');
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows a retry state for HTTP 5xx without redirecting to login', async () => {
    let lookupCount = 0;
    server.use(
      http.get('/api/v1/auth/me', () => {
        lookupCount += 1;
        return lookupCount === 1 ? response(null, 503) : response(authenticatedUser);
      }),
    );

    const user = userEvent.setup();
    const { router } = renderAuthRoute('/protected?tab=activity#latest');

    expect(await screen.findByText('Unable to verify your session')).toBeInTheDocument();
    expect(screen.getByTestId('auth-status')).toHaveTextContent('unavailable');
    expect(router.state.location.pathname).toBe('/protected');
    expect(screen.queryByLabelText('Email Address')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry session check' }));

    expect(await screen.findByTestId('route-location')).toHaveTextContent(
      '/protected?tab=activity#latest',
    );
    expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
  });

  it('classifies a network failure as unavailable rather than unauthenticated', async () => {
    server.use(http.get('/api/v1/auth/me', () => HttpResponse.error()));

    const { router } = renderAuthRoute('/protected');

    expect(await screen.findByText('Unable to verify your session')).toBeInTheDocument();
    expect(screen.getByTestId('auth-status')).toHaveTextContent('unavailable');
    expect(router.state.location.pathname).toBe('/protected');
    expect(screen.queryByLabelText('Email Address')).not.toBeInTheDocument();
  });

  it('does not show guest sign-in actions while unavailable and restores them after a 401 retry', async () => {
    let lookupCount = 0;
    server.use(
      http.get('/api/v1/auth/me', () => {
        lookupCount += 1;
        return lookupCount === 1 ? response(null, 503) : response(null, 401);
      }),
    );

    const user = userEvent.setup();
    renderAuthRoute('/header');

    expect(await screen.findByRole('button', { name: 'Retry session check' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sign In' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Get Started' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry session check' }));

    expect(await screen.findByRole('link', { name: 'Sign In' })).toHaveAttribute('href', '/login');
    expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated');
  });

  it('restores the original pathname, query and hash after a successful login', async () => {
    const user = userEvent.setup();
    server.use(http.get('/api/v1/auth/me', () => response(null, 401)));
    installLoginHandler();

    const { router } = renderAuthRoute('/protected?tab=notifications#recent');
    await user.type(await screen.findByLabelText('Email Address'), 'arjun@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password#123');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/protected');
      expect(router.state.location.search).toBe('?tab=notifications');
      expect(router.state.location.hash).toBe('#recent');
    });
  });

  it.each(['https://evil.example/steal', '//evil.example/steal', '/\\\\evil.example/steal'])(
    'rejects unsafe login redirect destinations: %s',
    async (from) => {
      const user = userEvent.setup();
      server.use(http.get('/api/v1/auth/me', () => response(null, 401)));
      installLoginHandler();

      const { router } = renderAuthRoute('/login', { from });
      await user.type(await screen.findByLabelText('Email Address'), 'arjun@example.com');
      await user.type(screen.getByLabelText('Password'), 'Password#123');
      await user.click(screen.getByRole('button', { name: 'Sign In' }));

      await waitFor(() => {
        expect(router.state.location.pathname).toBe('/student/dashboard');
      });
      expect(router.state.location.pathname).not.toContain('evil.example');
    },
  );
});
