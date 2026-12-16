import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, LogOut, Menu } from 'lucide-react';
import { type RefObject } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { resolveUserRoleLabel } from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import { resolveRouteContext } from './navigation';
import { NotificationMenu } from './NotificationMenu';

export interface AppHeaderProps {
  isMobileNavOpen: boolean;
  onOpenMobileNav: () => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
}

const GUEST_QUICK_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/colleges', label: 'Explore Colleges' },
  { to: '/colleges/compare', label: 'Compare' },
  { to: '/help', label: 'Help' },
] as const;

export function AppHeader({ isMobileNavOpen, onOpenMobileNav, menuButtonRef }: AppHeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, authStatus, isAuthenticated, logout, refreshUser } = useAuth();
  const { section, pageTitle } = resolveRouteContext(pathname);

  const handleLogout = async () => {
    await queryClient.cancelQueries();
    await navigate('/login', { replace: true, state: null });
    await logout();
    queryClient.clear();
  };

  const roleLabel = resolveUserRoleLabel(user);

  return (
    <header className="sticky top-0 z-30 flex h-15 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-violet)]/12 bg-white/80 px-3.5 shadow-2xs backdrop-blur-md sm:h-16 sm:gap-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          ref={menuButtonRef}
          variant="ghost"
          size="icon"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          aria-expanded={isMobileNavOpen}
          aria-controls="mobile-navigation-drawer"
          className="h-11 w-11 shrink-0 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          <span className="hidden truncate font-medium text-muted-foreground sm:inline">
            {section}
          </span>
          <ChevronRight
            className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/70 sm:inline"
            aria-hidden="true"
          />
          <span className="truncate font-semibold text-foreground">{pageTitle}</span>
        </nav>
      </div>

      <div className="relative flex shrink-0 items-center gap-2 sm:gap-3">
        {authStatus === 'unauthenticated' && (
          <nav
            aria-label="Public quick navigation"
            className="mr-1 hidden items-center gap-1 md:flex"
          >
            {GUEST_QUICK_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex min-h-10 items-center rounded-lg px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isActive
                      ? 'bg-primary-tint font-semibold text-primary-strong'
                      : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}

        {isAuthenticated && user ? (
          <>
            <NotificationMenu />

            <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-subtle py-1 pr-1 pl-2 sm:px-2.5 sm:py-1">
              <Avatar name={user.fullName} size="sm" />
              <div className="hidden max-w-36 text-left sm:block">
                <p className="truncate text-xs font-semibold leading-tight text-foreground">
                  {user.fullName}
                </p>
                <p className="truncate text-xs leading-tight text-muted-foreground">{roleLabel}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => {
                  void handleLogout();
                }}
                className="h-10 w-10 rounded-lg text-muted-foreground hover:bg-red-50 hover:text-destructive"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </>
        ) : authStatus === 'unauthenticated' ? (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className={buttonVariants({
                variant: 'outline',
                size: 'md',
                className: 'min-h-10 px-3.5 text-xs sm:text-sm',
              })}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className={buttonVariants({
                variant: 'primary',
                size: 'md',
                className: 'min-h-10 px-3.5 text-xs sm:text-sm',
              })}
            >
              Get Started
            </Link>
          </div>
        ) : authStatus === 'unavailable' ? (
          <Button
            type="button"
            variant="outline"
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
    </header>
  );
}
