import { X } from 'lucide-react';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Button } from '@/components/ui/Button';
import { FloatingAIAssistant } from '@/features/chat/components/FloatingAIAssistant';
import { useDocumentMeta } from '@/utils/useDocumentMeta';
import { AppHeader } from './AppHeader';
import { AppSidebar, SidebarContent } from './AppSidebar';

const DESKTOP_BREAKPOINT_QUERY = '(min-width: 1024px)';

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

export function RootLayout() {
  const { pathname } = useLocation();
  useDocumentMeta(pathname);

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

  const closeForDesktopBreakpoint = useCallback(() => {
    closeReasonRef.current = 'breakpoint';
    setIsMobileNavOpen(false);
  }, []);

  useEffect(() => {
    if (isMobileNavOpen) {
      wasOpenRef.current = true;

      const mediaQuery =
        typeof window.matchMedia === 'function'
          ? window.matchMedia(DESKTOP_BREAKPOINT_QUERY)
          : null;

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
        const target = event.target;
        if (target instanceof Node && !drawerRef.current.contains(target)) {
          const focusable = getFocusableElements(drawerRef.current);
          const fallbackTarget = focusable[0] ?? drawerRef.current;
          fallbackTarget.focus();
        }
      };

      const handleBreakpointChange = (event: MediaQueryListEvent) => {
        if (event.matches) {
          closeForDesktopBreakpoint();
        }
      };

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('focusin', handleFocusIn);
      if (typeof mediaQuery?.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleBreakpointChange);
      }

      return () => {
        document.body.style.overflow = previousOverflow;
        document.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('focusin', handleFocusIn);
        if (typeof mediaQuery?.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', handleBreakpointChange);
        }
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
  }, [isMobileNavOpen, dismissMobileNav, closeForDesktopBreakpoint]);

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-background text-foreground">
      <div inert={isMobileNavOpen} className="flex min-h-screen min-w-0 flex-1">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3.5 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md"
        >
          Skip to main content
        </a>

        <AppSidebar />

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            isMobileNavOpen={isMobileNavOpen}
            onOpenMobileNav={() => {
              if (
                typeof window.matchMedia === 'function' &&
                window.matchMedia(DESKTOP_BREAKPOINT_QUERY).matches
              ) {
                return;
              }
              closeReasonRef.current = null;
              setIsMobileNavOpen(true);
            }}
            menuButtonRef={menuButtonRef}
          />

          <main
            ref={mainContentRef}
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-screen-2xl flex-1 px-4 pt-5 pb-24 focus:outline-none sm:px-6 lg:px-8 lg:pt-7 lg:pb-24"
          >
            <Suspense fallback={<LoadingIndicator variant="panel" label="Loading workspace..." />}>
              <Outlet />
            </Suspense>
          </main>

          <footer className="border-t border-border bg-surface/90">
            <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-xs text-muted-foreground sm:px-6 lg:px-8">
              <span>AI College Enquiry Assistant · Multi-College Platform</span>
              <div className="flex items-center gap-4">
                <Link
                  to="/privacy"
                  className="transition-colors hover:text-primary hover:underline"
                >
                  Privacy Policy
                </Link>
                <Link to="/terms" className="transition-colors hover:text-primary hover:underline">
                  Terms of Service
                </Link>
              </div>
            </div>
          </footer>
          <FloatingAIAssistant />
        </div>
      </div>

      {isMobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            aria-hidden="true"
            onClick={dismissMobileNav}
            className="fixed inset-0 bg-foreground/30"
          />
          <div
            ref={drawerRef}
            id="mobile-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
            tabIndex={-1}
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface shadow-xl focus:outline-none"
          >
            <div className="flex shrink-0 items-center justify-end border-b border-border px-3 py-1.5">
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
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <SidebarContent
                navAriaLabel="Mobile navigation"
                compactHeader
                onNavigate={handleMobileNavigate}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
