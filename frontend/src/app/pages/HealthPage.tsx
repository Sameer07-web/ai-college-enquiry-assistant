import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, RefreshCw, Server } from 'lucide-react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Separator } from '@/components/ui/Separator';
import { ApiClientError } from '@/services/api/apiErrors';
import { getBackendHealth } from '@/services/api/healthApi';
import { API_BASE_URL } from '@/services/api/httpClient';

export function HealthPage() {
  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['backend', 'health'],
    queryFn: ({ signal }) => getBackendHealth(signal),
  });

  const normalizedError = error instanceof ApiClientError ? error : null;
  const errorMessage =
    normalizedError?.message ??
    (error instanceof Error ? error.message : 'Unable to fetch backend health status.');
  const isBackendUp = data ? data.status.trim().toUpperCase() === 'UP' : false;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Diagnostics"
        title="Backend Connectivity"
        description={
          <>
            Queries{' '}
            <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
              {API_BASE_URL}/health
            </code>{' '}
            to verify Spring Boot API reachability.
          </>
        }
        actions={
          <Button
            variant="outline"
            size="md"
            disabled={isFetching}
            onClick={() => {
              void refetch();
            }}
            leftIcon={
              <RefreshCw
                className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            }
          >
            <span>{isFetching ? 'Checking...' : 'Retry check'}</span>
          </Button>
        }
      />

      {isLoading ? (
        <LoadingIndicator variant="panel" label="Checking backend service health..." />
      ) : error ? (
        <ErrorState
          title="Backend Connection Failed"
          message={errorMessage}
          details={
            normalizedError && (
              <p>
                Error code: <code>{normalizedError.code}</code>
                {normalizedError.status !== null && (
                  <>
                    {' '}
                    · HTTP status: <code>{normalizedError.status}</code>
                  </>
                )}
              </p>
            )
          }
          onRetry={() => {
            void refetch();
          }}
        />
      ) : data ? (
        <Card
          aria-live="polite"
          className={isBackendUp ? undefined : 'border-amber-300 bg-amber-50/40'}
        >
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-2.5">
              <Server className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              <CardTitle>Backend Service Status</CardTitle>
            </div>
            <Badge
              data-testid="health-status-badge"
              aria-label={`Backend status: ${data.status}`}
              variant={isBackendUp ? 'success' : 'destructive'}
              size="md"
              className="font-semibold"
            >
              {isBackendUp ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{data.status}</span>
            </Badge>
          </CardHeader>

          <Separator />

          <CardContent className="space-y-4 pt-5">
            {!isBackendUp && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                <span>
                  Backend responded with non-healthy status: <strong>{data.status}</strong>.
                </span>
              </div>
            )}

            <dl className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-surface-subtle p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Connection Status
                </dt>
                <dd className="mt-1 text-base font-semibold text-foreground">{data.status}</dd>
              </div>

              <div className="rounded-xl border border-border bg-surface-subtle p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Service Name
                </dt>
                <dd className="mt-1 text-base font-semibold text-foreground">{data.service}</dd>
              </div>

              <div className="rounded-xl border border-border bg-surface-subtle p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Service Version
                </dt>
                <dd className="mt-1 font-mono text-base font-semibold text-foreground">
                  {data.version}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
