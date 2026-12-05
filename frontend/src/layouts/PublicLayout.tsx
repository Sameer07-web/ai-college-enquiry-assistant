import { GraduationCap, X } from 'lucide-react';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { useAuth } from '@/features/auth/useAuth';
import { resolvePortalRoute } from '@/features/auth/membershipUtils';
import { useDocumentMeta } from '@/utils/useDocumentMeta';
import { PUBLIC_NAV_LINKS } from './navigation';
import { PublicFooter } from './PublicFooter';
import { PublicHeader } from './PublicHeader';

const TABLET_BREAKPOINT_QUERY = '(min-width: 1024px)';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      !element.hasAttribute('disabled') &&
      element.getAttribute('aria-hidden') !== 'true' &&
      element.tabIndex >= 0,
  );
}

type CloseReason = 'dismiss' | 'navigate' | 'breakpoint' | null;

export function PublicLayout() {
  const { pathname } = useLocation();
  useDocumentMeta(pathname);

  const { user, isAuthenticated } = useAuth();
  const portalRoute = resolvePortalRoute(user);

  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const mainContentRef = useRef<HTMLElement>(null);
  const wasOpenRef = useRef(false);
  const closeReasonRef = useRef<CloseReason>(null);

  const dismissMobileNav = useCallback(() => {
    closeReasonRef.current = 'dismiss';
    setIsMobileNavOpen(false);
  }, []);

  const handleMobileNavigate = useCallback(() => {
    closeReasonRef.current = 'navigate';
    setIsMobileNavOpen(false);
  }, []);

  const closeForBreakpoint = useCallback(() => {
    closeReasonRef.current = 'breakpoint';
    setIsMobileNavOpen(false);
  }, []);

  useEffect(() => {
    if (isMobileNavOpen) {
      wasOpenRef.current = true;
      const mediaQuery =
        typeof window.matchMedia === 'function' ? window.matchMedia(TABLET_BREAKPOINT_QUERY) : null;

      const drawer = drawerRef.current;
      if (drawer) {
        const focusable = getFocusableElements(drawer);
        const initialTarget = closeButtonRef.current ?? focusable[0] ?? drawer;
        initialTarget.focus();
      }

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          dismissMobileNav();
          return;
        }
        if (event.key !== 'Tab' || !drawerRef.current) {
          return;
        }
        const focusable = getFocusableElements(drawerRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          drawerRef.current.focus();
          return;
        }
        const firstElement = focusable[0];
        const lastElement = focusable[focusable.length - 1];
        if (!firstElement || !lastElement) {
          event.preventDefault();
          return;
        }
        const activeElement = document.activeElement;
        if (!drawerRef.current.contains(activeElement)) {
          event.preventDefault();
          (event.shiftKey ? lastElement : firstElement).focus();
          return;
        }
        if (event.shiftKey) {
          if (activeElement === firstElement || activeElement === drawerRef.current) {
            event.preventDefault();
            lastElement.focus();
          }
          return;
        }
        if (activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      };

      const handleFocusIn = (event: FocusEvent) => {
        if (!drawerRef.current) {
          return;
        }
        if (event.target instanceof Node && !drawerRef.current.contains(event.target)) {
          const focusable = getFocusableElements(drawerRef.current);
          const fallbackTarget = closeButtonRef.current ?? focusable[0] ?? drawerRef.current;
          fallbackTarget.focus();
        }
      };

      const handleBreakpointChange = (event: MediaQueryListEvent) => {
        if (event.matches) {
          closeForBreakpoint();
        }
      };

      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('focusin', handleFocusIn);
      mediaQuery?.addEventListener('change', handleBreakpointChange);

      return () => {
        document.body.style.overflow = prevOverflow;
        document.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('focusin', handleFocusIn);
        mediaQuery?.removeEventListener('change', handleBreakpointChange);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const reason = closeReasonRef.current;
      closeReasonRef.current = null;
      if (reason === 'navigate' || reason === 'breakpoint') {
        mainContentRef.current?.focus();
      } else {
        menuButtonRef.current?.focus();
      }
    }
    return undefined;
  }, [isMobileNavOpen, dismissMobileNav, closeForBreakpoint]);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-background text-foreground">
      <div
        className="flex min-h-screen flex-col"
        inert={isMobileNavOpen || undefined}
        aria-hidden={isMobileNavOpen || undefined}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3.5 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md"
        >
          Skip to main content
        </a>

        <PublicHeader
          isMobileNavOpen={isMobileNavOpen}
          onOpenMobileNav={() => {
            setIsMobileNavOpen(true);
          }}
          menuButtonRef={menuButtonRef}
        />

        <main
          ref={mainContentRef}
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
        >
          <Suspense fallback={<LoadingIndicator variant="panel" label="Loading page..." />}>
            <Outlet />
          </Suspense>
        </main>

        <PublicFooter />
      </div>

      {isMobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            aria-hidden="true"
            onClick={dismissMobileNav}
            className="fixed inset-0 bg-primary-strong/25 backdrop-blur-xs"
          />
          <div
            ref={drawerRef}
            id="public-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
            tabIndex={-1}
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface shadow-xl focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <Link
                to="/"
                onClick={handleMobileNavigate}
                className="flex items-center gap-2 text-foreground"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary bg-linear-to-br from-accent to-primary text-primary-foreground shadow-primary">
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold">College Enquiry</span>
              </Link>
              <Button
                ref={closeButtonRef}
                variant="ghost"
                size="icon"
                onClick={dismissMobileNav}
                aria-label="Close navigation menu"
                className="h-10 w-10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>

            <nav aria-label="Mobile navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
              {PUBLIC_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={handleMobileNavigate}
                  className={({ isActive }) =>
                    `flex min-h-10 items-center rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:bg-primary-tint/70 hover:text-primary-strong'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              <div className="mt-4 space-y-2 border-t border-border pt-4">
                {isAuthenticated ? (
                  <Link
                    to={portalRoute}
                    onClick={handleMobileNavigate}
                    className={buttonVariants({
                      variant: 'primary',
                      size: 'md',
                      className: 'w-full justify-center',
                    })}
                  >
                    Go to Portal
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={handleMobileNavigate}
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'md',
                        className: 'w-full justify-center',
                      })}
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={handleMobileNavigate}
                      className={buttonVariants({
                        variant: 'primary',
                        size: 'md',
                        className: 'w-full justify-center',
                      })}
                    >
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
