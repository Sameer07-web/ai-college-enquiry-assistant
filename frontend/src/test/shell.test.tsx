import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { appRoutes } from '@/app/router';
import { resolveRouteContext } from '@/layouts/navigation';

function renderShell(initialEntry = '/') {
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
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('Application Shell & Navigation', () => {
  it('renders PublicLayout on / without sidebar or dashboard breadcrumbs and with 4-column PublicFooter', () => {
    renderShell('/');

    expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.queryByLabelText('Sidebar')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument();

    const publicNav = screen.getByRole('navigation', { name: 'Public navigation' });
    expect(within(publicNav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(publicNav).getByRole('link', { name: 'About' })).toHaveAttribute(
      'href',
      '/about',
    );
    expect(within(publicNav).getByRole('link', { name: 'Colleges' })).toHaveAttribute(
      'href',
      '/colleges',
    );
    expect(screen.getByRole('link', { name: 'Sign In' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/register');

    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent(/Copyright © 2026 College Enquiry Assistant/i);
    expect(within(footer).getByRole('link', { name: 'Explore Colleges' })).toHaveAttribute(
      'href',
      '/colleges',
    );
    expect(within(footer).getByRole('link', { name: 'Help Centre' })).toHaveAttribute(
      'href',
      '/help',
    );
    expect(within(footer).getByRole('link', { name: 'Contact Us' })).toHaveAttribute(
      'href',
      '/contact',
    );
    expect(within(footer).getAllByRole('link', { name: 'Privacy Policy' })[0]).toHaveAttribute(
      'href',
      '/privacy',
    );
  });

  it('renders RootLayout sidebar, guest header auth actions, breadcrumb context, and skip link', async () => {
    renderShell('/health');

    expect(
      await screen.findByRole('heading', { name: /Backend Connectivity/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByLabelText('Sidebar')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign In' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/register');

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb).toHaveTextContent('Backend Health');
  });

  it('highlights the active navigation link when switching routes in RootLayout', async () => {
    const user = userEvent.setup();
    renderShell('/enquiries/new');

    const mainNav = screen.getByRole('navigation', { name: 'Main navigation' });
    const submitLink = within(mainNav).getByRole('link', { name: 'Submit Enquiry' });
    const healthLink = within(mainNav).getByRole('link', { name: 'Backend Health' });

    expect(submitLink).toHaveAttribute('aria-current', 'page');
    expect(healthLink).not.toHaveAttribute('aria-current');

    await user.click(healthLink);

    expect(
      await screen.findByRole('heading', { name: /Backend Connectivity/i }),
    ).toBeInTheDocument();
    expect(healthLink).toHaveAttribute('aria-current', 'page');
    expect(submitLink).not.toHaveAttribute('aria-current');

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb).toHaveTextContent('Backend Health');
  });

  it('traps focus inside the mobile drawer, isolates background content, and restores focus on Escape', async () => {
    const user = userEvent.setup();
    renderShell('/health');

    const openButton = screen.getByRole('button', { name: /Open navigation menu/i });
    const mainElement = screen.getByRole('main');
    const backgroundWrapper = mainElement.parentElement?.parentElement;
    expect(backgroundWrapper).not.toBeNull();

    expect(openButton).toHaveAttribute('aria-expanded', 'false');
    expect(backgroundWrapper).not.toHaveAttribute('inert');
    expect(
      screen.queryByRole('dialog', { name: /Mobile navigation menu/i }),
    ).not.toBeInTheDocument();

    await user.click(openButton);

    expect(openButton).toHaveAttribute('aria-expanded', 'true');
    expect(backgroundWrapper).toHaveAttribute('inert');

    const drawer = screen.getByRole('dialog', { name: /Mobile navigation menu/i });
    const closeButton = within(drawer).getByRole('button', { name: /Close navigation menu/i });
    const brandLink = within(drawer).getByRole('link', { name: /College Enquiry/i });
    const homeLink = within(drawer).getByRole('link', { name: 'Home' });
    const submitEnquiryLink = within(drawer).getByRole('link', { name: 'Submit Enquiry' });
    const trackEnquiryLink = within(drawer).getByRole('link', { name: 'Track Enquiry' });
    const healthLink = within(drawer).getByRole('link', { name: 'Backend Health' });

    expect(closeButton).toHaveFocus();

    // Shift+Tab from first focusable element wraps to last focusable element inside drawer
    await user.tab({ shift: true });
    expect(healthLink).toHaveFocus();
    expect(drawer.contains(document.activeElement)).toBe(true);

    // Tab from last focusable element wraps back to first focusable element inside drawer
    await user.tab();
    expect(closeButton).toHaveFocus();

    // Walk forward through all drawer focusables without escaping
    await user.tab();
    expect(brandLink).toHaveFocus();
    await user.tab();
    expect(homeLink).toHaveFocus();
    await user.tab();
    expect(submitEnquiryLink).toHaveFocus();
    await user.tab();
    expect(trackEnquiryLink).toHaveFocus();
    await user.tab();
    expect(healthLink).toHaveFocus();
    await user.tab();
    expect(closeButton).toHaveFocus();

    // Escape closes drawer, clears inert, and restores focus to menu button
    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('dialog', { name: /Mobile navigation menu/i }),
    ).not.toBeInTheDocument();
    expect(backgroundWrapper).not.toHaveAttribute('inert');
    expect(openButton).toHaveAttribute('aria-expanded', 'false');
    expect(openButton).toHaveFocus();
  });

  it('closes mobile drawer and moves focus to main content after selecting a navigation link', async () => {
    const user = userEvent.setup();
    renderShell('/enquiries/new');

    const openButton = screen.getByRole('button', { name: /Open navigation menu/i });
    await user.click(openButton);

    const drawer = screen.getByRole('dialog', { name: /Mobile navigation menu/i });
    await user.click(within(drawer).getByRole('link', { name: 'Backend Health' }));

    expect(
      await screen.findByRole('heading', { name: /Backend Connectivity/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: /Mobile navigation menu/i }),
    ).not.toBeInTheDocument();

    const mainContent = screen.getByRole('main');
    expect(mainContent).toHaveFocus();
    expect(mainContent.parentElement?.parentElement).not.toHaveAttribute('inert');
  });

  it('closes the drawer, restores scroll and inert state, and moves focus to main when entering desktop breakpoint', async () => {
    type ChangeListener = (event: MediaQueryListEvent) => void;
    const changeListeners = new Set<ChangeListener>();
    let isDesktop = false;

    const matchMediaMock = vi.fn((query: string) => ({
      get matches() {
        return query === '(min-width: 1024px)' ? isDesktop : false;
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          changeListeners.add(listener);
        }
      },
      removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          changeListeners.delete(listener);
        }
      },
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'auto';
    vi.stubGlobal('matchMedia', matchMediaMock);

    try {
      const user = userEvent.setup();
      renderShell('/health');

      const openButton = screen.getByRole('button', { name: /Open navigation menu/i });
      const mainContent = screen.getByRole('main');
      const backgroundWrapper = mainContent.parentElement?.parentElement;

      await user.click(openButton);

      expect(screen.getByRole('dialog', { name: /Mobile navigation menu/i })).toBeInTheDocument();
      expect(backgroundWrapper).toHaveAttribute('inert');
      expect(document.body.style.overflow).toBe('hidden');
      expect(changeListeners.size).toBe(1);

      act(() => {
        isDesktop = true;
        const event = {
          matches: true,
          media: '(min-width: 1024px)',
        } as MediaQueryListEvent;
        for (const listener of changeListeners) {
          listener(event);
        }
      });

      expect(
        screen.queryByRole('dialog', { name: /Mobile navigation menu/i }),
      ).not.toBeInTheDocument();
      expect(backgroundWrapper).not.toHaveAttribute('inert');
      expect(document.body.style.overflow).toBe('auto');
      expect(openButton).not.toHaveFocus();
      expect(mainContent).toHaveFocus();
      expect(changeListeners.size).toBe(0);
    } finally {
      document.body.style.overflow = previousOverflow;
      vi.unstubAllGlobals();
    }
  });

  it('redirects focus back inside the mobile drawer if an outside element receives focus while open', async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/'] });

    const user = userEvent.setup();
    render(
      <QueryClientProvider client={queryClient}>
        <button type="button">Outside trigger</button>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const openButton = screen.getByRole('button', { name: /Open navigation menu/i });
    const outsideButton = screen.getByRole('button', { name: 'Outside trigger' });

    await user.click(openButton);

    const drawer = screen.getByRole('dialog', { name: /Mobile navigation menu/i });
    expect(drawer.contains(document.activeElement)).toBe(true);

    act(() => {
      outsideButton.focus();
    });

    expect(outsideButton).not.toHaveFocus();
    expect(drawer.contains(document.activeElement)).toBe(true);
  });

  it('cleans up media-query and document drawer listeners and restores body overflow on unmount', async () => {
    type ChangeListener = (event: MediaQueryListEvent) => void;
    const changeListeners = new Set<ChangeListener>();

    const matchMediaMock = vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          changeListeners.add(listener);
        }
      },
      removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          changeListeners.delete(listener);
        }
      },
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const addDocListenerSpy = vi.spyOn(document, 'addEventListener');
    const removeDocListenerSpy = vi.spyOn(document, 'removeEventListener');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'scroll';
    vi.stubGlobal('matchMedia', matchMediaMock);

    try {
      const user = userEvent.setup();
      const { unmount } = renderShell('/health');

      await user.click(screen.getByRole('button', { name: /Open navigation menu/i }));

      expect(changeListeners.size).toBe(1);
      expect(document.body.style.overflow).toBe('hidden');

      const keydownCall = addDocListenerSpy.mock.calls.find(([type]) => type === 'keydown');
      const focusinCall = addDocListenerSpy.mock.calls.find(([type]) => type === 'focusin');
      expect(keydownCall).toBeDefined();
      expect(focusinCall).toBeDefined();

      unmount();

      expect(changeListeners.size).toBe(0);
      expect(document.body.style.overflow).toBe('scroll');
      if (keydownCall) {
        expect(removeDocListenerSpy).toHaveBeenCalledWith('keydown', keydownCall[1]);
      }
      if (focusinCall) {
        expect(removeDocListenerSpy).toHaveBeenCalledWith('focusin', focusinCall[1]);
      }
    } finally {
      document.body.style.overflow = previousOverflow;
      addDocListenerSpy.mockRestore();
      removeDocListenerSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('resolves route context for known and enquiry routes without fragile substring matching', () => {
    expect(resolveRouteContext('/')).toEqual({ section: 'Platform', pageTitle: 'Overview' });
    expect(resolveRouteContext('/health')).toEqual({
      section: 'Diagnostics',
      pageTitle: 'Backend Health',
    });
    expect(resolveRouteContext('/enquiries/new')).toEqual({
      section: 'Enquiries',
      pageTitle: 'Submit Enquiry',
    });
    expect(resolveRouteContext('/enquiries/new/')).toEqual({
      section: 'Enquiries',
      pageTitle: 'Submit Enquiry',
    });
    expect(resolveRouteContext('/enquiries/track')).toEqual({
      section: 'Enquiries',
      pageTitle: 'Track Enquiry',
    });

    expect(resolveRouteContext('/enquiries/new/extra')).toEqual({
      section: 'Platform',
      pageTitle: 'Page Not Found',
    });
    expect(resolveRouteContext('/health-check')).toEqual({
      section: 'Platform',
      pageTitle: 'Page Not Found',
    });
    expect(resolveRouteContext('/unknown')).toEqual({
      section: 'Platform',
      pageTitle: 'Page Not Found',
    });
  });
});
