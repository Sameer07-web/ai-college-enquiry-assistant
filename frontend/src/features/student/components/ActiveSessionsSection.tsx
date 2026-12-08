import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Laptop, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { formatCountLabel, formatProfileDate } from '@/features/colleges/collegeDisplay';
import { normalizeApiError } from '@/services/api/apiErrors';
import { fetchActiveSessions, revokeOtherSessions, revokeSession } from '@/services/api/authApi';

const SESSION_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatSessionTimestamp(isoTimestamp: string): string {
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) {
    return formatProfileDate(isoTimestamp);
  }
  return SESSION_TIME_FORMATTER.format(new Date(parsed));
}

export interface ActiveSessionsSectionProps {
  onStatus: (message: string) => void;
  onError: (message: string) => void;
}

export function ActiveSessionsSection({ onStatus, onError }: ActiveSessionsSectionProps) {
  const queryClient = useQueryClient();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [confirmSignOutOthers, setConfirmSignOutOthers] = useState(false);

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: fetchActiveSessions,
  });

  const revokeOneMutation = useMutation({
    mutationFn: (sessionId: string) => revokeSession(sessionId),
    onMutate: (sessionId) => {
      setRevokingId(sessionId);
    },
    onSuccess: async () => {
      onStatus('Session revoked successfully.');
      await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: (err) => {
      onError(normalizeApiError(err).message);
    },
    onSettled: () => {
      setRevokingId(null);
    },
  });

  const revokeOthersMutation = useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: async (count) => {
      setConfirmSignOutOthers(false);
      onStatus(`Signed out ${formatCountLabel(count, 'other active session')}.`);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: (err) => {
      onError(normalizeApiError(err).message);
    },
  });

  const sessions = sessionsQuery.data ?? [];
  const otherSessionsCount = sessions.filter((s) => !s.current).length;

  return (
    <Card className="space-y-4 border-border p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Laptop className="h-4 w-4 text-primary" strokeWidth={1.5} aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Active Sessions</h2>
        </div>

        {!sessionsQuery.isLoading &&
          !sessionsQuery.isError &&
          otherSessionsCount > 0 &&
          !confirmSignOutOthers && (
            <button
              type="button"
              onClick={() => {
                setConfirmSignOutOthers(true);
              }}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
            >
              Sign Out Other Sessions
            </button>
          )}
      </div>

      {confirmSignOutOthers && (
        <div
          role="alertdialog"
          aria-label="Confirm signing out all other sessions"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs text-amber-950"
        >
          <span className="font-medium">
            Sign out {formatCountLabel(otherSessionsCount, 'other active session')}?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={revokeOthersMutation.isPending}
              onClick={() => {
                revokeOthersMutation.mutate();
              }}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] bg-destructive px-3.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
            >
              {revokeOthersMutation.isPending ? 'Signing out...' : 'Confirm Sign Out Others'}
            </button>
            <button
              type="button"
              disabled={revokeOthersMutation.isPending}
              onClick={() => {
                setConfirmSignOutOthers(false);
              }}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground hover:bg-surface-subtle"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {sessionsQuery.isLoading ? (
        <div role="status" aria-label="Loading active sessions" className="space-y-2 py-1">
          <div className="h-16 rounded-xl bg-surface-subtle" />
        </div>
      ) : sessionsQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
        >
          <span>Unable to load active sessions right now.</span>
          <button
            type="button"
            onClick={() => {
              void sessionsQuery.refetch();
            }}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-red-200 bg-white px-3 font-medium text-red-800 hover:bg-red-100/40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : sessions.length > 0 ? (
        <ul aria-label="Active sessions list" className="space-y-2.5 text-sm">
          {sessions.map((s, index) => {
            const isRevoking = revokingId === s.sessionId;
            return (
              <li
                key={s.sessionId}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface-subtle p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {s.current
                        ? 'Current browser session'
                        : `Signed-in session ${String(index + 1)}`}
                    </span>
                    {s.current && (
                      <Badge variant="primary" size="sm">
                        Current Session
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
                    <span>Created: {formatSessionTimestamp(s.createdAt)}</span>
                    <span>Last accessed: {formatSessionTimestamp(s.lastAccessedAt)}</span>
                    <span>Expires: {formatSessionTimestamp(s.expiresAt)}</span>
                  </div>
                </div>

                {!s.current && (
                  <button
                    type="button"
                    disabled={isRevoking}
                    aria-label={`Revoke signed-in session ${String(index + 1)}`}
                    onClick={() => {
                      revokeOneMutation.mutate(s.sessionId);
                    }}
                    className="inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground transition-colors hover:border-red-200 hover:bg-red-50 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                  >
                    {isRevoking ? 'Revoking...' : 'Revoke'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Active server session tracked via HttpOnly cookie.
        </p>
      )}
    </Card>
  );
}
