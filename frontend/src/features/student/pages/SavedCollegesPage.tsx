import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  BookmarkCheck,
  BookmarkMinus,
  BookmarkPlus,
  Bot,
  GitCompare,
  MessageSquarePlus,
  Search,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  formatCountLabel,
  formatProfileDate,
  getCollegeInitials,
} from '@/features/colleges/collegeDisplay';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  fetchActiveColleges,
  fetchSavedColleges,
  removeSavedCollege,
  saveCollege,
} from '@/services/api/studentApi';
import { cn } from '@/utils/cn';

export function SavedCollegesPage() {
  const queryClient = useQueryClient();
  const [filterText, setFilterText] = useState('');
  const [pendingCollegeId, setPendingCollegeId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const savedQuery = useQuery({
    queryKey: ['student', 'saved-colleges'],
    queryFn: fetchSavedColleges,
  });

  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
  });

  const invalidateShortlistCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] }),
      queryClient.invalidateQueries({ queryKey: ['student', 'dashboard'] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: saveCollege,
    onMutate: (collegeSlug) => {
      setFeedback(null);
      setPendingCollegeId(collegeSlug);
    },
    onSuccess: async (saved) => {
      setFeedback({
        tone: 'success',
        message: `${saved.name} added to your shortlist.`,
      });
      await invalidateShortlistCaches();
    },
    onError: (err) => {
      setFeedback({
        tone: 'error',
        message: normalizeApiError(err).message,
      });
    },
    onSettled: () => {
      setPendingCollegeId(null);
    },
  });

  const removeMutation = useMutation({
    mutationFn: removeSavedCollege,
    onMutate: (collegeSlug) => {
      setFeedback(null);
      setPendingCollegeId(collegeSlug);
    },
    onSuccess: async () => {
      setFeedback({
        tone: 'success',
        message: 'College removed from your saved shortlist.',
      });
      await invalidateShortlistCaches();
    },
    onError: (err) => {
      setFeedback({
        tone: 'error',
        message: normalizeApiError(err).message,
      });
    },
    onSettled: () => {
      setPendingCollegeId(null);
    },
  });

  if (savedQuery.isLoading || activeCollegesQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading saved colleges..." />;
  }

  if (savedQuery.isError || activeCollegesQuery.isError) {
    return (
      <ErrorState
        title="Could not load colleges"
        message="Unable to load saved colleges right now."
        onRetry={() => {
          void savedQuery.refetch();
          void activeCollegesQuery.refetch();
        }}
      />
    );
  }

  const savedList = savedQuery.data ?? [];
  const savedSet = new Set(savedList.map((c) => c.collegeId));
  const activeColleges = activeCollegesQuery.data ?? [];
  const normalizedFilter = filterText.trim().toLowerCase();
  const filteredActive = normalizedFilter
    ? activeColleges.filter(
        (c) =>
          c.name.toLowerCase().includes(normalizedFilter) ||
          c.collegeId.toLowerCase().includes(normalizedFilter),
      )
    : activeColleges;

  const compareIdsParam = savedList
    .slice(0, 4)
    .map((c) => c.collegeId)
    .join(',');
  const compareShortlistedUrl = `/colleges/compare?collegeIds=${encodeURIComponent(compareIdsParam)}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--color-violet)]/15 bg-hero-mesh p-6 shadow-sm sm:flex-row sm:items-end sm:p-8">
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-semibold text-[var(--color-royal-purple)]">Student Workspace</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl">
            Saved Colleges
          </h1>
          <p className="text-sm text-muted-foreground">
            Review bookmarked institutions, launch AI sessions, or compare options side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {savedList.length >= 2 && (
            <Link
              to={compareShortlistedUrl}
              className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-primary/20 bg-primary-tint px-4 text-sm font-medium text-primary-strong transition-colors hover:bg-primary-tint-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <GitCompare className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span>Compare Shortlisted</span>
            </Link>
          )}
          <Link
            to="/enquiries/new"
            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <MessageSquarePlus className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>Submit Enquiry</span>
          </Link>
        </div>
      </header>

      {feedback && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={cn(
            'flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm',
            feedback.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900',
          )}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            aria-label="Dismiss status message"
            onClick={() => {
              setFeedback(null);
            }}
            className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Bookmarked Shortlist */}
      <Card className="border-border p-5 shadow-card sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold text-foreground">Your Shortlist</h2>
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
              {formatCountLabel(savedList.length, 'saved institution')}
            </p>
          </div>
          <Link
            to="/colleges"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-border bg-surface-subtle px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>Browse Full Directory</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>

        {savedList.length === 0 ? (
          <EmptyState
            title="No saved colleges yet"
            description="Bookmark an active college below or from the Explore Colleges directory to build your shortlist."
          />
        ) : (
          <ul aria-label="Saved colleges shortlist" className="divide-y divide-border">
            {savedList.map((college) => {
              const encodedSlug = encodeURIComponent(college.collegeId);
              const detailHref = `/colleges/${encodedSlug}`;
              const isRowBusy = pendingCollegeId === college.collegeId;
              const initials = getCollegeInitials(college.name);

              return (
                <li
                  key={college.collegeId}
                  className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 lg:flex-row lg:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span
                      aria-hidden="true"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-tint text-sm font-semibold text-primary-strong"
                    >
                      {initials}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <Link
                        to={detailHref}
                        className="inline-flex items-baseline gap-1 text-sm font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span className="wrap-break-word">{college.name}</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </Link>
                      <p className="font-mono text-xs text-muted-foreground">
                        ID: {college.collegeId} · Saved {formatProfileDate(college.savedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={detailHref}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span>View Profile</span>
                    </Link>
                    <Link
                      to={`/chat?collegeSlug=${encodedSlug}`}
                      aria-label={`Ask AI about ${college.name}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-xs font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <Bot className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span>Ask AI</span>
                    </Link>
                    <Link
                      to={`/enquiries/new?collegeSlug=${encodedSlug}`}
                      aria-label={`Enquire with ${college.name}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-primary/20 bg-primary-tint px-3.5 text-xs font-medium text-primary-strong transition-colors hover:bg-primary-tint-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span>Enquire</span>
                    </Link>
                    <button
                      type="button"
                      disabled={isRowBusy}
                      aria-label={`Remove ${college.name} from saved colleges`}
                      onClick={() => {
                        removeMutation.mutate(college.collegeId);
                      }}
                      className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-muted-foreground transition-colors hover:border-red-200 hover:bg-red-50 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <BookmarkMinus
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>{isRowBusy ? 'Removing...' : 'Remove'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Active Institutions Quick Add */}
      <Card className="border-border p-5 shadow-card sm:p-6">
        <div className="mb-4 flex flex-col justify-between gap-3 border-b border-border pb-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-foreground">Active Colleges</h2>
            <p className="text-xs text-muted-foreground">
              Approved participating institutions available for bookmarking
            </p>
          </div>
          {activeColleges.length > 0 && (
            <div className="relative w-full sm:w-68">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Filter active colleges"
                placeholder="Search by college or slug..."
                value={filterText}
                onChange={(e) => {
                  setFilterText(e.target.value);
                }}
                className="min-h-10 pl-9"
              />
            </div>
          )}
        </div>

        {activeColleges.length === 0 ? (
          <EmptyState
            title="No active colleges"
            description="No active colleges are currently listed."
          />
        ) : filteredActive.length === 0 ? (
          <EmptyState
            title="No matching colleges"
            description="Try a different institution name or identifier."
          />
        ) : (
          <ul aria-label="Participating active colleges" className="divide-y divide-border">
            {filteredActive.map((college) => {
              const isSaved = savedSet.has(college.collegeId);
              const encodedSlug = encodeURIComponent(college.collegeId);
              const detailHref = `/colleges/${encodedSlug}`;
              const isRowBusy = pendingCollegeId === college.collegeId;
              const initials = getCollegeInitials(college.name);

              return (
                <li
                  key={college.collegeId}
                  className="flex flex-col justify-between gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-tint text-xs font-semibold text-primary-strong"
                    >
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <Link
                        to={detailHref}
                        className="wrap-break-word text-sm font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {college.name}
                      </Link>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        ID: {college.collegeId}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/chat?collegeSlug=${encodedSlug}`}
                      aria-label={`Ask AI for ${college.name}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span>Ask AI</span>
                    </Link>

                    <button
                      type="button"
                      aria-pressed={isSaved}
                      aria-label={
                        isSaved
                          ? `Remove ${college.name} from saved colleges`
                          : `Save ${college.name}`
                      }
                      disabled={isRowBusy}
                      onClick={() => {
                        if (isSaved) {
                          removeMutation.mutate(college.collegeId);
                        } else {
                          saveMutation.mutate(college.collegeId);
                        }
                      }}
                      className={cn(
                        'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
                        isSaved
                          ? 'border-primary/25 bg-primary-tint text-primary-strong hover:bg-primary-tint-border'
                          : 'border-border bg-white text-foreground hover:bg-surface-subtle',
                      )}
                    >
                      {isSaved ? (
                        <BookmarkCheck
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      ) : (
                        <BookmarkPlus
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isRowBusy
                          ? isSaved
                            ? 'Removing...'
                            : 'Saving...'
                          : isSaved
                            ? 'Saved'
                            : 'Save'}
                      </span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
