import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  Send,
  Settings,
  Upload,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import {
  getEligibleAdminMemberships,
  resolvePrimaryAdminMembership,
} from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import { formatProfileDate } from '@/features/colleges/collegeDisplay';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  fetchCollegeAnalytics,
  fetchCollegeDashboard,
  searchCollegeEnquiries,
  type AdminEnquirySummary,
  type TrendPoint,
} from '@/services/api/adminApi';
import {
  listCollegeDocuments,
  reprocessCollegeDocument,
  type DocumentSummary,
} from '@/services/api/documentsApi';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

const shortDayFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function formatTrendDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return shortDayFormatter.format(parsed);
}

function EnquiryTrendChart({ points }: { points: TrendPoint[] }) {
  const recent = points.slice(-30);
  if (recent.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface-subtle/60 px-4 text-center">
        <p className="text-sm font-medium text-foreground">No daily enquiry activity yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Submitted enquiries will plot here over the last 30 days.
        </p>
      </div>
    );
  }

  const width = 460;
  const height = 176;
  const padX = 28;
  const padTop = 16;
  const padBottom = 26;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const maxCount = Math.max(4, ...recent.map((p) => p.count));
  const coords = recent.map((point, index) => {
    const x =
      recent.length === 1 ? padX + innerW / 2 : padX + (index / (recent.length - 1)) * innerW;
    const y = padTop + innerH - (point.count / maxCount) * innerH;
    return { x, y, ...point };
  });

  const linePoints = coords.map((c) => `${String(c.x)},${String(c.y)}`).join(' ');
  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPoints =
    !first || !last
      ? ''
      : coords.length === 1
        ? `${String(first.x - 24)},${String(padTop + innerH)} ${String(first.x)},${String(first.y)} ${String(first.x + 24)},${String(padTop + innerH)}`
        : `${String(first.x)},${String(padTop + innerH)} ${linePoints} ${String(last.x)},${String(padTop + innerH)}`;

  const labelIndices =
    coords.length <= 5
      ? coords.map((_, i) => i)
      : [0, Math.floor((coords.length - 1) / 2), coords.length - 1];
  const labelPoints = labelIndices
    .map((idx) => coords[idx])
    .filter((pt): pt is NonNullable<typeof pt> => Boolean(pt));

  return (
    <svg
      role="img"
      aria-label="Last 30 days enquiry trend chart"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      className="h-48 w-full overflow-visible"
    >
      {[0, 0.5, 1].map((ratio) => {
        const y = padTop + innerH - ratio * innerH;
        const tick = Math.round(ratio * maxCount);
        return (
          <g key={ratio}>
            <line
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--color-border)"
              strokeDasharray="3 3"
            />
            <text
              x={padX - 6}
              y={y + 3}
              textAnchor="end"
              fontSize="11"
              fill="var(--color-muted-foreground)"
            >
              {tick}
            </text>
          </g>
        );
      })}

      <polygon points={areaPoints} fill="var(--color-primary-tint)" />
      {coords.length > 1 && (
        <polyline
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={linePoints}
        />
      )}

      {coords.map((c) => (
        <circle
          key={c.date}
          cx={c.x}
          cy={c.y}
          r="3.5"
          fill="var(--color-surface)"
          stroke="var(--color-primary)"
          strokeWidth="2"
        >
          <title>{`${formatTrendDate(c.date)}: ${String(c.count)} enquiry(s)`}</title>
        </circle>
      ))}

      {labelPoints.map((c) => (
        <text
          key={c.date}
          x={c.x}
          y={height - 6}
          textAnchor="middle"
          fontSize="11"
          fill="var(--color-muted-foreground)"
        >
          {formatTrendDate(c.date)}
        </text>
      ))}
    </svg>
  );
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const eligibleMemberships = getEligibleAdminMemberships(user);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const activeMembership = resolvePrimaryAdminMembership(user, { selectedCollegeId });
  const collegeSlug = activeMembership?.collegeId ?? '';
  const isCollegeAdmin = activeMembership?.role === 'COLLEGE_ADMIN';

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'dashboard', collegeSlug],
    queryFn: () => fetchCollegeDashboard(collegeSlug),
    enabled: Boolean(collegeSlug),
  });

  const analyticsQuery = useQuery({
    queryKey: ['admin', 'analytics', collegeSlug],
    queryFn: () => fetchCollegeAnalytics(collegeSlug),
    enabled: Boolean(collegeSlug),
    retry: false,
  });

  const recentEnquiriesQuery = useQuery({
    queryKey: ['admin', 'dashboard-recent-enquiries', collegeSlug],
    queryFn: () => searchCollegeEnquiries(collegeSlug, { page: 0, size: 5 }),
    enabled: Boolean(collegeSlug),
  });

  const documentsQuery = useQuery({
    queryKey: ['admin', 'documents', collegeSlug],
    queryFn: () => listCollegeDocuments(collegeSlug),
    enabled: Boolean(collegeSlug && isCollegeAdmin),
  });

  const reprocessMutation = useMutation({
    mutationFn: (documentId: string) => reprocessCollegeDocument(collegeSlug, documentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'documents', collegeSlug] });
    },
  });

  if (isLoading) {
    return <LoadingIndicator variant="panel" label="Loading college dashboard..." />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Could not load college dashboard"
        message="Unable to load KPIs for your college."
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  const inReviewCount = data.inReviewEnquiries ?? data.openEnquiries;
  const pendingCount = data.receivedEnquiries ?? data.unassignedEnquiries;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="College Administration"
        badge={
          <Badge variant="primary" size="sm">
            {collegeSlug}
          </Badge>
        }
        title={`${data.collegeName} Dashboard`}
        description="College Admin · Manage enquiries, documents and AI knowledge base."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {eligibleMemberships.length > 1 && (
              <Select
                aria-label="Active college workspace"
                size="sm"
                value={collegeSlug}
                onChange={(e) => {
                  setSelectedCollegeId(e.target.value);
                }}
              >
                {eligibleMemberships.map((m) => (
                  <option key={m.collegeId} value={m.collegeId}>
                    {m.collegeName} ({m.role})
                  </option>
                ))}
              </Select>
            )}
            <Link
              to="/admin/enquiries"
              className={buttonVariants({ variant: 'primary', size: 'md' })}
            >
              <Inbox className="h-4 w-4" aria-hidden="true" />
              <span>Open Enquiry Queue</span>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-2xl font-semibold text-foreground">{data.totalEnquiries}</p>
              <p className="mt-1 text-xs font-medium text-muted-foreground">Total Enquiries</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
              <Inbox className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="mt-0 text-2xl font-semibold text-foreground">
                {data.respondedEnquiries}
              </p>
              <p className="mt-1 text-xs font-medium text-muted-foreground">Responded</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-2xl font-semibold text-foreground">{inReviewCount}</p>
              <p className="mt-1 text-xs font-medium text-muted-foreground">In Review</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-2xl font-semibold text-foreground">{pendingCount}</p>
              <p className="mt-1 text-xs font-medium text-muted-foreground">Pending</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700">
              <Send className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="flex flex-col justify-between p-6 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-foreground">Enquiry Trend</h2>
                <p className="text-xs text-muted-foreground">Last 30 Days</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="neutral" size="sm">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{data.indexedDocumentsCount} Indexed Docs</span>
                </Badge>
                <Badge variant="neutral" size="sm">
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{data.aiQueriesCount} AI Queries</span>
                </Badge>
                <Badge variant="neutral" size="sm">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{data.activeStaffCount} Staff</span>
                </Badge>
              </div>
            </div>

            {analyticsQuery.isLoading ? (
              <p role="status" className="py-6 text-center text-sm text-muted-foreground">
                Loading enquiry trend...
              </p>
            ) : analyticsQuery.isError ? (
              <ErrorState
                title="Could not load enquiry trend"
                message="Analytics data is temporarily unavailable."
                onRetry={() => {
                  void analyticsQuery.refetch();
                }}
              />
            ) : (
              <EnquiryTrendChart points={analyticsQuery.data?.enquiryTrend ?? []} />
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <span className="text-xs text-muted-foreground">
              {data.unassignedEnquiries} unassigned · {data.resolvedOrClosedEnquiries}{' '}
              resolved/closed
            </span>
            <Link
              to="/admin/analytics"
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              <span>Full Analytics</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-5">
          <h2 className="mb-4 text-base font-semibold text-foreground">Quick Actions</h2>
          <div className="space-y-2.5">
            {isCollegeAdmin && (
              <Link
                to="/admin/documents"
                className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55"
              >
                <span className="flex items-center gap-2.5">
                  <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Upload Documents</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            )}

            {isCollegeAdmin && (
              <Link
                to="/admin/staff"
                className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Invite Staff Member</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            )}

            <Link
              to={isCollegeAdmin ? '/admin/documents' : '/admin/responses'}
              className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55"
            >
              <span className="flex items-center gap-2.5">
                <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  {isCollegeAdmin ? 'Manage Knowledge Base' : 'Review Official Responses'}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>

            {isCollegeAdmin ? (
              <Link
                to="/admin/settings"
                className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55"
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Configure AI Assistant</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                to="/admin/analytics"
                className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55"
              >
                <span className="flex items-center gap-2.5">
                  <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Analytics &amp; Governance</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            )}

            <Link
              to="/admin/chat"
              className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55"
            >
              <span className="flex items-center gap-2.5">
                <Bot className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Open College AI Chat</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </div>

      <div className={`grid items-start gap-6 ${isCollegeAdmin ? 'lg:grid-cols-2' : ''}`}>
        <Card className="min-w-0 space-y-4 p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">Recent enquiries</h2>
              <p className="text-xs text-muted-foreground">
                The latest items in this college's enquiry queue
              </p>
            </div>
            <Link
              to="/admin/enquiries"
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              Open queue
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentEnquiriesQuery.isLoading ? (
            <p role="status" className="py-4 text-sm text-muted-foreground">
              Loading recent enquiries...
            </p>
          ) : recentEnquiriesQuery.isError ? (
            <ErrorState
              title="Could not load recent enquiries"
              message="The enquiry queue summary is temporarily unavailable."
              onRetry={() => {
                void recentEnquiriesQuery.refetch();
              }}
            />
          ) : (recentEnquiriesQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No enquiries in the queue"
              description="New student enquiries will appear here."
            />
          ) : (
            <ul className="divide-y divide-border">
              {(recentEnquiriesQuery.data?.items ?? []).map((enquiry: AdminEnquirySummary) => (
                <li key={enquiry.enquiryId}>
                  <Link
                    to={`/admin/enquiries?enquiryId=${encodeURIComponent(enquiry.enquiryId)}`}
                    className="flex min-h-14 items-start justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:items-center"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block line-clamp-2 text-sm font-medium text-foreground">
                        {enquiry.question}
                      </span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {enquiry.studentName} · {formatProfileDate(enquiry.receivedAt)}
                      </span>
                    </span>
                    <Badge variant={getStatusBadgeVariant(enquiry.status)} size="sm">
                      {enquiry.status}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {isCollegeAdmin && (
          <Card className="min-w-0 space-y-4 p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-foreground">Knowledge base status</h2>
                <p className="text-xs text-muted-foreground">Recent document processing results</p>
              </div>
              <Link
                to="/admin/documents"
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                Manage documents
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {reprocessMutation.isError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                {normalizeApiError(reprocessMutation.error).message}
              </p>
            )}

            {documentsQuery.isLoading ? (
              <p role="status" className="py-4 text-sm text-muted-foreground">
                Loading document status...
              </p>
            ) : documentsQuery.isError ? (
              <ErrorState
                title="Could not load document status"
                message="The college knowledge base is temporarily unavailable."
                onRetry={() => {
                  void documentsQuery.refetch();
                }}
              />
            ) : (documentsQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                title="No knowledge-base documents"
                description="Upload an approved college document to make it available to the assistant."
              />
            ) : (
              <ul className="divide-y divide-border">
                {[...(documentsQuery.data ?? [])]
                  .sort((left: DocumentSummary, right: DocumentSummary) => {
                    return Date.parse(right.updatedAt) - Date.parse(left.updatedAt);
                  })
                  .slice(0, 4)
                  .map((document) => (
                    <li
                      key={document.documentId}
                      className="flex flex-wrap items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="max-w-full truncate text-sm font-medium text-foreground">
                            {document.filename}
                          </p>
                          <Badge variant={getStatusBadgeVariant(document.status)} size="sm">
                            {document.status}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {document.category} · Updated {formatProfileDate(document.updatedAt)}
                        </p>
                        {document.status === 'FAILED' && document.errorMessage && (
                          <p className="mt-2 text-xs text-destructive">{document.errorMessage}</p>
                        )}
                      </div>
                      {document.status === 'FAILED' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={reprocessMutation.isPending}
                          isLoading={
                            reprocessMutation.isPending &&
                            reprocessMutation.variables === document.documentId
                          }
                          onClick={() => {
                            reprocessMutation.mutate(document.documentId);
                          }}
                        >
                          Retry indexing
                        </Button>
                      )}
                    </li>
                  ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
