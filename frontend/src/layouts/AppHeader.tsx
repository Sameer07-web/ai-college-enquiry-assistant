import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronRight, LogOut, Menu } from 'lucide-react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { resolveUserRoleLabel } from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/api/notificationsApi';
import { resolveRouteContext } from './navigation';

export interface AppHeaderProps {
  isMobileNavOpen: boolean;
  onOpenMobileNav: () => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
}

export function AppHeader({ isMobileNavOpen, onOpenMobileNav, menuButtonRef }: AppHeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, logout } = useAuth();
  const { section, pageTitle } = resolveRouteContext(pathname);
  const [notifOpen, setNotifOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const notifButtonRef = useRef<HTMLButtonElement>(null);

  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    if (notifOpen) {
      setNotifOpen(false);
    }
  }

  useEffect(() => {
    if (!notifOpen) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setNotifOpen(false);
        notifButtonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (
        notifContainerRef.current &&
        target instanceof Node &&
        !notifContainerRef.current.contains(target)
      ) {
        setNotifOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [notifOpen]);

  const unreadQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: fetchUnreadNotificationCount,
    enabled: isAuthenticated,
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: fetchNotifications,
    enabled: isAuthenticated && notifOpen,
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const unreadCount = unreadQuery.data ?? 0;
  const notifications = notificationsQuery.data ?? [];

  const handleLogout = async () => {
    setNotifOpen(false);
    await queryClient.cancelQueries();
    await navigate('/login', { replace: true, state: null });
    await logout();
    queryClient.clear();
  };

  const roleLabel = resolveUserRoleLabel(user);

  return (
    <header className="sticky top-0 z-30 flex h-15 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface/95 px-3.5 backdrop-blur-sm sm:h-16 sm:gap-3 sm:px-6">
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
            className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/60 sm:inline"
            aria-hidden="true"
          />
          <span className="truncate font-semibold text-foreground">{pageTitle}</span>
        </nav>
      </div>

      <div className="relative flex shrink-0 items-center gap-2 sm:gap-3">
        {!isAuthenticated && (
          <nav
            aria-label="Public quick navigation"
            className="mr-1 hidden items-center gap-1 md:flex"
          >
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-primary-tint text-primary-strong underline decoration-primary decoration-2 underline-offset-4'
                    : 'text-muted-foreground hover:bg-primary-tint/60 hover:text-primary-strong'
                }`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/colleges"
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-primary-tint text-primary-strong underline decoration-primary decoration-2 underline-offset-4'
                    : 'text-muted-foreground hover:bg-primary-tint/60 hover:text-primary-strong'
                }`
              }
            >
              Colleges
            </NavLink>
            <NavLink
              to="/chat"
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-primary-tint text-primary-strong underline decoration-primary decoration-2 underline-offset-4'
                    : 'text-muted-foreground hover:bg-primary-tint/60 hover:text-primary-strong'
                }`
              }
            >
              AI Assistant
            </NavLink>
            <a
              href="/#about"
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-primary-tint/60 hover:text-primary-strong"
            >
              About
            </a>
          </nav>
        )}
        {isAuthenticated && user ? (
          <>
            <div ref={notifContainerRef} className="relative">
              <Button
                ref={notifButtonRef}
                variant="outline"
                size="sm"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                }}
                className="relative h-9 gap-1.5 rounded-xl"
              >
                <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="hidden md:inline">Notifications</span>
                {unreadCount > 0 && (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                    {unreadCount}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Notification center"
                  className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-surface p-3.5 shadow-card"
                >
                  <div className="mb-2.5 flex items-center justify-between border-b border-border pb-2">
                    <span className="text-xs font-semibold text-foreground">Notifications</span>
                    <button
                      type="button"
                      onClick={() => {
                        markAllMutation.mutate();
                      }}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>

                  {notificationsQuery.isLoading ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">Loading...</p>
                  ) : notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      You are all caught up.
                    </p>
                  ) : (
                    <ul className="max-h-72 space-y-2 overflow-y-auto">
                      {notifications.map((n) => (
                        <li
                          key={n.notificationId}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.read
                              ? 'border-border bg-surface'
                              : 'border-primary-tint-border bg-primary-tint/55'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-foreground">{n.title}</p>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => {
                                  markReadMutation.mutate(n.notificationId);
                                }}
                                className="shrink-0 text-[11px] font-medium text-primary hover:underline"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="mt-1 text-muted-foreground">{n.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-full border border-border/90 bg-surface-subtle/90 py-1 pr-1.5 pl-1.5 shadow-2xs sm:rounded-xl sm:px-2.5 sm:py-1.5">
              <Avatar name={user.fullName} size="sm" />
              <div className="hidden max-w-36 text-left sm:block">
                <p className="truncate text-xs font-semibold leading-tight text-foreground">
                  {user.fullName}
                </p>
                <p className="truncate text-[10px] font-medium leading-tight text-muted-foreground">
                  {roleLabel}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => {
                  void handleLogout();
                }}
                className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-red-50 hover:text-destructive"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className={buttonVariants({
                variant: 'outline',
                size: 'sm',
                className: 'h-9 px-3.5',
              })}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className={buttonVariants({
                variant: 'primary',
                size: 'sm',
                className: 'h-9 px-3.5',
              })}
            >
              Get Started
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
