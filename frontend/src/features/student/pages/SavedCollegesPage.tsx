import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookmarkCheck,
  BookmarkMinus,
  BookmarkPlus,
  Building2,
  MessageSquarePlus,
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
import { Input } from '@/components/ui/Input';
import {
  fetchActiveColleges,
  fetchSavedColleges,
  removeSavedCollege,
  saveCollege,
} from '@/services/api/studentApi';

export function SavedCollegesPage() {
  const queryClient = useQueryClient();
  const [filterText, setFilterText] = useState('');

  const savedQuery = useQuery({
    queryKey: ['student', 'saved-colleges'],
    queryFn: fetchSavedColleges,
  });

  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
  });

  const saveMutation = useMutation({
    mutationFn: saveCollege,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] }),
  });

  const removeMutation = useMutation({
    mutationFn: removeSavedCollege,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] }),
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

  const actionError =
    (saveMutation.error instanceof Error && saveMutation.error.message) ||
    (removeMutation.error instanceof Error && removeMutation.error.message) ||
    null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Portal"
        title="Saved Colleges"
        description="Bookmark active colleges to compare options and revisit them quickly."
        actions={
          <Link to="/enquiries/new" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            <span>Submit Enquiry</span>
          </Link>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">Your Bookmarks</h2>
          <Badge variant="primary" size="sm">
            {savedList.length} Saved
          </Badge>
        </div>
        {savedList.length === 0 ? (
          <EmptyState
            title="No saved colleges yet"
            description="Bookmark an active college below to add it to your shortlist."
          />
        ) : (
          <div className="divide-y divide-border">
            {savedList.map((college) => (
              <div
                key={college.collegeId}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
                    <Building2 className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="wrap-break-word text-sm font-semibold text-foreground">
                      {college.name}
                    </p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {college.collegeId}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/chat?collegeSlug=${encodeURIComponent(college.collegeId)}`}
                    className={buttonVariants({ variant: 'primary', size: 'sm' })}
                  >
                    Ask AI
                  </Link>
                  <Link
                    to={`/enquiries/new?collegeSlug=${encodeURIComponent(college.collegeId)}`}
                    className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                  >
                    Enquire
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      removeMutation.mutate(college.collegeId);
                    }}
                    disabled={removeMutation.isPending}
                  >
                    <BookmarkMinus className="h-4 w-4" aria-hidden="true" />
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-6">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-foreground">Active Colleges</h2>
            <p className="text-xs text-muted-foreground">
              Verified active institutions available on the platform
            </p>
          </div>
          {activeColleges.length > 0 && (
            <div className="w-full sm:w-64">
              <Input
                size="sm"
                aria-label="Filter active colleges"
                placeholder="Search by college or slug..."
                value={filterText}
                onChange={(e) => {
                  setFilterText(e.target.value);
                }}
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
          <div className="divide-y divide-border">
            {filteredActive.map((college) => {
              const isSaved = savedSet.has(college.collegeId);
              return (
                <div
                  key={college.collegeId}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
                      <Building2 className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="wrap-break-word text-sm font-semibold text-foreground">
                        {college.name}
                      </p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {college.collegeId}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/chat?collegeSlug=${encodeURIComponent(college.collegeId)}`}
                      className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                    >
                      Ask AI
                    </Link>
                    {isSaved ? (
                      <Badge variant="success" size="md">
                        <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Saved</span>
                      </Badge>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          saveMutation.mutate(college.collegeId);
                        }}
                        disabled={saveMutation.isPending}
                      >
                        <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                        Save
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
