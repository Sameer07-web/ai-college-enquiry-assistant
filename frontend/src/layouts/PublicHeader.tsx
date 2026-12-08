import { ArrowRight, GraduationCap, Menu } from 'lucide-react';
import { type RefObject } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Button } from '@/components/ui/Button';
import { resolvePortalRoute } from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';

import { PUBLIC_NAV_LINKS } from './navigation';

export interface PublicHeaderProps {
  isMobileNavOpen: boolean;
  onOpenMobileNav: () => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
}

export function PublicHeader({
  isMobileNavOpen,
  onOpenMobileNav,
  menuButtonRef,
}: PublicHeaderProps) {
  const { pathname } = useLocation();
  const { user, authStatus, isAuthenticated, refreshUser } = useAuth();
  const portalRoute = resolvePortalRoute(user);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="icon"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            aria-expanded={isMobileNavOpen}
            aria-controls="public-mobile-drawer"
            className="h-9 w-9 shrink-0 rounded-[10px] text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"
          >
            <Menu className="h-4.5 w-4.5" strokeWidth={1.5} aria-hidden="true" />
          </Button>

          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-[10px] py-1 text-foreground transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary text-white">
              <GraduationCap className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight whitespace-nowrap text-foreground">
              College Enquiry
            </span>
          </Link>
        </div>

        <nav aria-label="Public navigation" className="hidden items-center gap-1 lg:flex">
          {PUBLIC_NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => {
                const active =
                  item.to === '/colleges'
                    ? pathname === '/colleges' ||
                      (pathname.startsWith('/colleges/') && pathname !== '/colleges/compare')
                    : isActive;
                return `rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`;
              }}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          {isAuthenticated ? (
            <Link
              to={portalRoute}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm"
            >
              <span>Go to Portal</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          ) : authStatus === 'unauthenticated' ? (
            <>
              <Link
                to="/login"
                className="hidden rounded-lg px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex h-9 items-center rounded-[10px] bg-primary px-3.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm"
              >
                Get Started
              </Link>
            </>
          ) : authStatus === 'unavailable' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void refreshUser();
              }}
            >
              Retry session check
            </Button>
          ) : (
            <span role="status" className="text-xs text-muted-foreground">
              Checking session…
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
