import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bot, MessageSquarePlus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { formatCountLabel, formatProfileDate } from '@/features/colleges/collegeDisplay';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  fetchActiveColleges,
  fetchStudentEnquiries,
  fetchStudentEnquiryDetail,
} from '@/services/api/studentApi';
import { cn } from '@/utils/cn';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

type EnquiryStatusFilter = 'ALL' | 'RECEIVED' | 'IN_PROGRESS' | 'RESPONDED' | 'CLOSED';

const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: EnquiryStatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESPONDED', label: 'Responded' },
  { value: 'CLOSED', label: 'Closed' },
];

const VALID_STATUS_FILTERS = new Set<string>(STATUS_FILTER_OPTIONS.map((o) => o.value));

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatEnquiryDateTime(isoTimestamp: string): string {
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) {
    return formatProfileDate(isoTimestamp);
  }
  return DATE_TIME_FORMATTER.format(new Date(parsed));
}

export function StudentEnquiriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');

  const selectedId = searchParams.get('enquiryId');
  const rawStatusParam = searchParams.get('status')?.toUpperCase() ?? 'ALL';
  const activeStatusFilter: EnquiryStatusFilter = VALID_STATUS_FILTERS.has(rawStatusParam)
    ? (rawStatusParam as EnquiryStatusFilter)
    : 'ALL';

  const listQuery = useQuery({
    queryKey: ['student', 'enquiries'],
    queryFn: fetchStudentEnquiries,
  });

  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
  });

  const collegeNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const college of activeCollegesQuery.data ?? []) {
      map.set(college.collegeId, college.name);
    }
    return map;
  }, [activeCollegesQuery.data]);

  const detailQuery = useQuery({
    queryKey: ['student', 'enquiry-detail', selectedId],
    queryFn: () => {
      if (!selectedId) {
        return Promise.reject(new Error('No enquiry selected'));
      }
      return fetchStudentEnquiryDetail(selectedId);
    },
    enabled: Boolean(selectedId),
  });

  const updateParams = (updates: { enquiryId?: string | null; status?: EnquiryStatusFilter }) => {
    const next = new URLSearchParams(searchParams);
    if ('enquiryId' in updates) {
      if (updates.enquiryId) {
        next.set('enquiryId', updates.enquiryId);
      } else {
        next.delete('enquiryId');
      }
    }
    if ('status' in updates) {
      if (updates.status && updates.status !== 'ALL') {
        next.set('status', updates.status);
      } else {
        next.delete('status');
      }
    }
    setSearchParams(next);
  };

  if (listQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading your enquiries..." />;
  }

  if (listQuery.isError || !listQuery.data) {
    return (
      <ErrorState
        title="Could not load enquiries"
        message={
          listQuery.error
            ? normalizeApiError(listQuery.error).message
            : 'Unable to retrieve your enquiry history.'
        }
        onRetry={() => {
          void listQuery.refetch();
        }}
      />
    );
  }

  const allEnquiries = listQuery.data;
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredEnquiries = allEnquiries.filter((item) => {
    if (activeStatusFilter !== 'ALL' && item.status !== activeStatusFilter) {
      return false;
    }
    if (!normalizedSearch) {
      return true;
    }
    const collegeName = (collegeNameMap.get(item.collegeId) ?? '').toLowerCase();
    return (
      collegeName.includes(normalizedSearch) ||
      item.collegeId.toLowerCase().includes(normalizedSearch) ||
      item.question.toLowerCase().includes(normalizedSearch) ||
      item.category.toLowerCase().includes(normalizedSearch)
    );
  });

  const detailCollegeName = detailQuery.data
    ? (collegeNameMap.get(detailQuery.data.collegeId) ?? detailQuery.data.collegeId)
    : '';

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--color-violet)]/15 bg-hero-mesh p-6 shadow-sm sm:flex-row sm:items-end sm:p-8">
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-semibold text-[var(--color-royal-purple)]">Student Workspace</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl">
            My Enquiries
          </h1>
          <p className="text-sm text-muted-foreground">
            Track status updates and read official replies from participating college admissions
            teams.
          </p>
        </div>

        <Link
          to="/enquiries/new"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <MessageSquarePlus className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>Submit Enquiry</span>
        </Link>
      </header>

      {allEnquiries.length === 0 ? (
        <EmptyState
          title="No enquiries submitted"
          description="Your submitted enquiries will appear here once you contact a college."
          action={
            <Link
              to="/enquiries/new"
              className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Submit First Enquiry
            </Link>
          }
        />
      ) : (
        <>
          {/* Filter & Search Bar */}
          <section
            aria-label="Filter enquiries"
            className="space-y-3 rounded-2xl border border-border bg-white p-4 shadow-card"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Search enquiries by college or question"
                  placeholder="Search by college name or question..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                  }}
                  className="min-h-10 pr-10 pl-9"
                />
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    aria-label="Clear enquiry search"
                    onClick={() => {
                      setSearchQuery('');
                    }}
                    className="absolute top-1/2 right-1 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Status filter"
              >
                {STATUS_FILTER_OPTIONS.map((option) => {
                  const selected = activeStatusFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        updateParams({ status: option.value });
                      }}
                      className={cn(
                        'inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                        selected
                          ? 'border-primary/25 bg-primary-tint text-primary-strong'
                          : 'border-border bg-surface-subtle text-muted-foreground hover:bg-white hover:text-foreground',
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="font-mono text-xs tabular-nums text-muted-foreground" aria-live="polite">
              Showing {formatCountLabel(filteredEnquiries.length, 'enquiry', 'enquiries')} of{' '}
              {String(allEnquiries.length)}
            </p>
          </section>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Enquiry List Panel (hidden on mobile when an enquiry detail is open) */}
            <div className={cn('min-w-0 space-y-3 lg:col-span-5', selectedId && 'hidden lg:block')}>
              {filteredEnquiries.length === 0 ? (
                <EmptyState
                  title="No matching enquiries"
                  description="Try clearing the search term or choosing All statuses."
                />
              ) : (
                filteredEnquiries.map((item) => {
                  const isSelected = selectedId === item.enquiryId;
                  const collegeDisplay = collegeNameMap.get(item.collegeId) ?? item.collegeId;

                  return (
                    <Card
                      key={item.enquiryId}
                      className={cn(
                        'border-border p-4 shadow-card transition-colors',
                        isSelected
                          ? 'border-primary/35 bg-surface-subtle ring-1 ring-primary/15'
                          : 'hover:border-border-strong',
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {collegeDisplay}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {item.category} · ID: {item.collegeId}
                          </p>
                          <p className="line-clamp-2 wrap-break-word pt-1 text-xs leading-relaxed text-muted-foreground">
                            {item.question}
                          </p>
                        </div>
                        <Badge variant={getStatusBadgeVariant(item.status)} className="shrink-0">
                          {item.status}
                        </Badge>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                        <span className="font-mono text-xs tabular-nums">
                          {formatEnquiryDateTime(item.receivedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            updateParams({ enquiryId: item.enquiryId });
                          }}
                          className={cn(
                            'inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                            isSelected
                              ? 'border-primary/25 bg-primary-tint text-primary-strong'
                              : 'border-border bg-white text-foreground hover:bg-surface-subtle',
                          )}
                        >
                          View Conversation
                        </button>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>

            {/* Enquiry Detail Panel */}
            <div className={cn('min-w-0 lg:col-span-7', !selectedId && 'hidden lg:block')}>
              <Card className="min-w-0 border-border p-5 shadow-card sm:p-6">
                {selectedId && (
                  <div className="mb-4 lg:hidden">
                    <button
                      type="button"
                      onClick={() => {
                        updateParams({ enquiryId: null });
                      }}
                      className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-surface-subtle px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <ArrowLeft
                        className="h-4 w-4 shrink-0"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>Back to Enquiry List</span>
                    </button>
                  </div>
                )}

                {!selectedId ? (
                  <EmptyState
                    title="Select an enquiry"
                    description="Choose an enquiry from the list to view official replies and status timeline."
                  />
                ) : detailQuery.isLoading ? (
                  <LoadingIndicator variant="panel" label="Loading enquiry details..." />
                ) : detailQuery.isError || !detailQuery.data ? (
                  <ErrorState
                    title="Failed to load details"
                    message={
                      detailQuery.error
                        ? normalizeApiError(detailQuery.error).message
                        : 'Could not fetch enquiry conversation.'
                    }
                    onRetry={() => {
                      void detailQuery.refetch();
                    }}
                  />
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                      <div className="min-w-0 space-y-1">
                        <h2 className="text-base font-semibold text-foreground sm:text-lg">
                          {detailCollegeName} · {detailQuery.data.category}
                        </h2>
                        <p className="break-all font-mono text-xs text-muted-foreground">
                          Ref ID: {detailQuery.data.enquiryId}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/chat?collegeSlug=${encodeURIComponent(detailQuery.data.collegeId)}`}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-primary/20 bg-primary-tint px-3.5 text-xs font-medium text-primary-strong transition-colors hover:bg-primary-tint-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <Bot className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                          <span>Ask AI</span>
                        </Link>
                        <Badge variant={getStatusBadgeVariant(detailQuery.data.status)}>
                          {detailQuery.data.status}
                        </Badge>
                      </div>
                    </div>

                    <div className="space-y-1.5 rounded-xl border border-border bg-surface-subtle p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-muted-foreground">Your Question</p>
                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                          {formatEnquiryDateTime(detailQuery.data.receivedAt)}
                        </span>
                      </div>
                      <p className="wrap-break-word text-sm leading-relaxed text-foreground">
                        {detailQuery.data.question}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <p className="text-xs font-medium text-muted-foreground">Official Replies</p>
                      {detailQuery.data.publicResponses.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-border bg-surface-subtle p-4 text-sm text-muted-foreground">
                          No official reply yet. You will be notified when the college admissions
                          team responds.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {detailQuery.data.publicResponses.map((reply) => (
                            <div
                              key={reply.responseId}
                              className="space-y-1.5 rounded-xl border border-primary/20 bg-primary-tint/45 p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-primary-strong">
                                  {reply.authorName}
                                </span>
                                <span className="font-mono tabular-nums text-muted-foreground">
                                  {formatEnquiryDateTime(reply.createdAt)}
                                </span>
                              </div>
                              <p className="text-sm leading-relaxed text-foreground">
                                {reply.body}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {detailQuery.data.statusHistory.length > 0 && (
                      <div className="space-y-2.5 border-t border-border pt-4">
                        <p className="text-xs font-medium text-muted-foreground">Status Timeline</p>
                        <ol className="space-y-2.5">
                          {detailQuery.data.statusHistory.map((h) => (
                            <li
                              key={`${h.createdAt}-${h.toStatus}`}
                              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-xs"
                            >
                              <div className="space-y-0.5">
                                <p className="text-muted-foreground">
                                  <span className="font-medium text-foreground">
                                    {h.fromStatus ?? 'Submitted'} &rarr; {h.toStatus}
                                  </span>{' '}
                                  · Updated by {h.changedByName}
                                </p>
                                {h.note && <p className="text-muted-foreground">{h.note}</p>}
                              </div>
                              <span className="font-mono tabular-nums text-muted-foreground">
                                {formatEnquiryDateTime(h.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
