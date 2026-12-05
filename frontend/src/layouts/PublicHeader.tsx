import { ArrowRight, GraduationCap, Menu } from 'lucide-react';
import { type RefObject } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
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
  const { user, isAuthenticated } = useAuth();
  const portalRoute = resolvePortalRoute(user);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="icon"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            aria-expanded={isMobileNavOpen}
            aria-controls="public-mobile-drawer"
            className="h-10 w-10 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>

          <Link
            to="/"
            className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 text-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary bg-linear-to-br from-accent to-primary text-primary-foreground shadow-primary">
              <GraduationCap className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-foreground">
                College Enquiry
              </p>
              <p className="hidden truncate text-[11px] font-medium text-muted-foreground sm:block">
                Assistant Platform
              </p>
            </div>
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
                    ? 'bg-primary-tint font-semibold text-primary-strong'
                    : 'text-muted-foreground hover:bg-primary-tint/60 hover:text-primary-strong'
                }`;
              }}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {isAuthenticated ? (
            <Link to={portalRoute} className={buttonVariants({ variant: 'primary', size: 'sm' })}>
              <span>Go to Portal</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={buttonVariants({
                  variant: 'ghost',
                  size: 'sm',
                  className: 'hidden sm:inline-flex',
                })}
              >
                Sign In
              </Link>
              <Link to="/register" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
