import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronRight, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from '@/services/api/notificationsApi';
import { cn } from '@/utils/cn';

const TIMESTAMP_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatNotificationTime(isoTimestamp: string): string {
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) {
    return 'Recent update';
  }
  return TIMESTAMP_FORMATTER.format(new Date(parsed));
}

function resolveNotificationTarget(item: NotificationItem): string | null {
  if (!item.referenceId) {
    return null;
  }
  if (item.type === 'ENQUIRY_REPLY' || item.type === 'ENQUIRY_STATUS_UPDATED') {
    return `/student/enquiries?enquiryId=${encodeURIComponent(item.referenceId)}`;
  }
  return null;
}

export function NotificationMenu() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [notifOpen, setNotifOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const notifContainerRef = useRef<HTMLDivElement>(null);
  const notifButtonRef = useRef<HTMLButtonElement>(null);

  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    if (notifOpen) {
      setNotifOpen(false);
    }
    if (feedback) {
      setFeedback(null);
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
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: fetchNotifications,
    enabled: notifOpen,
  });

  const syncNotificationCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
      queryClient.invalidateQueries({ queryKey: ['student', 'dashboard'] }),
    ]);
  };

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      setFeedback({ tone: 'success', message: 'Notification marked as read.' });
      await syncNotificationCaches();
    },
    onError: (err) => {
      setFeedback({ tone: 'error', message: normalizeApiError(err).message });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: async () => {
      setFeedback({ tone: 'success', message: 'All notifications marked as read.' });
      await syncNotificationCaches();
    },
    onError: (err) => {
      setFeedback({ tone: 'error', message: normalizeApiError(err).message });
    },
  });

  const unreadCount = unreadQuery.data ?? 0;
  const notifications = notificationsQuery.data ?? [];

  const handleOpenNotification = (item: NotificationItem, targetPath: string) => {
    if (!item.read) {
      markReadMutation.mutate(item.notificationId);
    }
    setNotifOpen(false);
    void navigate(targetPath);
  };

  return (
    <div ref={notifContainerRef} className="relative">
      <Button
        ref={notifButtonRef}
        variant="outline"
        size="md"
        aria-label="Notifications"
        aria-expanded={notifOpen}
        aria-haspopup="dialog"
        onClick={() => {
          setFeedback(null);
          setNotifOpen((prev) => !prev);
        }}
        className="relative min-h-10 gap-1.5 rounded-xl border-border bg-white px-3 text-sm text-foreground hover:bg-surface-subtle"
      >
        <Bell className="h-4 w-4 text-primary" strokeWidth={1.5} aria-hidden="true" />
        <span className="hidden md:inline">Notifications</span>
        {unreadCount > 0 && (
          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-white">
            {unreadCount}
          </span>
        )}
      </Button>

      {notifOpen && (
        <div
          role="region"
          aria-label="Notification center"
          className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-white p-3.5 shadow-[0_8px_24px_rgba(24,21,38,0.12)] sm:w-96"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-border pb-2.5">
            <span className="text-sm font-semibold text-foreground">Notifications</span>
            <button
              type="button"
              disabled={unreadCount === 0 || markAllMutation.isPending}
              onClick={() => {
                setFeedback(null);
                markAllMutation.mutate();
              }}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-lg px-2 text-xs font-medium text-primary transition-colors hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
            >
              {markAllMutation.isPending ? 'Marking...' : 'Mark all read'}
            </button>
          </div>

          {feedback && (
            <div
              role={feedback.tone === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={cn(
                'mb-2.5 rounded-xl border px-3 py-2 text-xs',
                feedback.tone === 'error'
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800',
              )}
            >
              {feedback.message}
            </div>
          )}

          {notificationsQuery.isLoading ? (
            <div role="status" aria-label="Loading notifications" className="space-y-2 py-2">
              <div className="h-14 rounded-xl bg-surface-subtle" />
              <div className="h-14 rounded-xl bg-surface-subtle" />
            </div>
          ) : notificationsQuery.isError ? (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <p>Unable to load notifications right now.</p>
              <button
                type="button"
                onClick={() => {
                  void notificationsQuery.refetch();
                }}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-800 hover:bg-red-100/40"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">You are all caught up.</p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
              {notifications.map((n) => {
                const targetPath = resolveNotificationTarget(n);
                return (
                  <li
                    key={n.notificationId}
                    className={cn(
                      'rounded-xl border p-3 text-xs transition-colors',
                      n.read ? 'border-border bg-white' : 'border-primary/20 bg-primary-tint/65',
                    )}
                  >
                    {targetPath ? (
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenNotification(n, targetPath);
                        }}
                        className="group flex w-full cursor-pointer items-start justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-semibold text-foreground group-hover:text-primary">
                            {n.title}
                          </p>
                          <p className="text-muted-foreground">{n.message}</p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {formatNotificationTime(n.createdAt)}
                          </p>
                        </div>
                        <ChevronRight
                          className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <div className="space-y-1">
                        <p className="font-semibold text-foreground">{n.title}</p>
                        <p className="text-muted-foreground">{n.message}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {formatNotificationTime(n.createdAt)}
                        </p>
                      </div>
                    )}

                    {!n.read && (
                      <div className="mt-2 flex justify-end border-t border-border pt-1.5">
                        <button
                          type="button"
                          disabled={markReadMutation.isPending}
                          onClick={() => {
                            setFeedback(null);
                            markReadMutation.mutate(n.notificationId);
                          }}
                          className="inline-flex min-h-10 cursor-pointer items-center rounded-lg px-2.5 text-xs font-medium text-primary hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                        >
                          Mark read
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
