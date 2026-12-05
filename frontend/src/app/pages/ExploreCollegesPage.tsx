import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  BookmarkCheck,
  Bot,
  Building2,
  GitCompare,
  MessageSquarePlus,
  Search,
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
import { useAuth } from '@/features/auth/useAuth';
import {
  fetchActiveColleges,
  fetchSavedColleges,
  removeSavedCollege,
  saveCollege,
} from '@/services/api/studentApi';

export function ExploreCollegesPage() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const toggleCompare = (collegeId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(collegeId)) {
        return prev.filter((id) => id !== collegeId);
      }
      if (prev.length >= 4) {
        return prev;
      }
      return [...prev, collegeId];
    });
  };

  const collegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
  });

  const savedQuery = useQuery({
    queryKey: ['student', 'saved-colleges'],
    queryFn: fetchSavedColleges,
    enabled: isAuthenticated,
  });

  const saveMutation = useMutation({
    mutationFn: saveCollege,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] }),
  });

  const removeMutation = useMutation({
    mutationFn: removeSavedCollege,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] }),
  });

  if (collegesQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading active colleges..." />;
  }

  if (collegesQuery.isError) {
    return (
      <ErrorState
        title="Could not load colleges"
        message="Unable to load active participating colleges right now."
        onRetry={() => {
          void collegesQuery.refetch();
        }}
      />
    );
  }

  const savedSet = new Set((savedQuery.data ?? []).map((item) => item.collegeId));
  const query = search.trim().toLowerCase();
  const colleges = (collegesQuery.data ?? []).filter(
    (college) =>
      !query ||
      college.name.toLowerCase().includes(query) ||
      college.collegeId.toLowerCase().includes(query),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Multi-College Directory"
        badge={
          <Badge variant="primary" size="sm">
            {colleges.length} Active Institution(s)
          </Badge>
        }
        title="Explore Colleges"
        description="Browse approved institutions to query verified AI knowledge bases or submit formal enquiries."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={
                compareIds.length > 0
                  ? `/colleges/compare?collegeIds=${encodeURIComponent(compareIds.join(','))}`
                  : '/colleges/compare'
              }
              className={buttonVariants({ variant: 'secondary', size: 'md' })}
            >
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              <span>
                {compareIds.length > 0
                  ? `Compare (${String(compareIds.length)})`
                  : 'Compare Colleges'}
              </span>
            </Link>
            <Link
              to="/enquiries/new"
              className={buttonVariants({ variant: 'primary', size: 'md' })}
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              <span>Submit Enquiry</span>
            </Link>
          </div>
        }
      />

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Search active colleges"
            placeholder="Search by college name or identifier..."
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
          />
        </div>
      </Card>

      {colleges.length === 0 ? (
        <EmptyState
          title="No matching colleges found"
          description="Try adjusting your search keyword to view active participating colleges."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {colleges.map((college) => {
            const isSaved = savedSet.has(college.collegeId);
            return (
              <Card key={college.collegeId} className="flex flex-col justify-between p-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <Badge variant="success" size="sm">
                      {college.status}
                    </Badge>
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-foreground">{college.name}</h2>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {college.collegeId}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-3.5">
                  <Link
                    to={`/colleges/${encodeURIComponent(college.collegeId)}`}
                    className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                  >
                    <span>View Details</span>
                  </Link>
                  <Link
                    to={`/chat?collegeSlug=${encodeURIComponent(college.collegeId)}`}
                    className={buttonVariants({ variant: 'primary', size: 'sm' })}
                  >
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ask AI</span>
                  </Link>
                  <Link
                    to={`/enquiries/new?collegeSlug=${encodeURIComponent(college.collegeId)}`}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <span>Enquire</span>
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    variant={compareIds.includes(college.collegeId) ? 'secondary' : 'ghost'}
                    onClick={() => {
                      toggleCompare(college.collegeId);
                    }}
                  >
                    <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{compareIds.includes(college.collegeId) ? 'Selected' : 'Compare'}</span>
                  </Button>
                  {isAuthenticated && (
                    <Button
                      size="sm"
                      variant={isSaved ? 'secondary' : 'ghost'}
                      disabled={saveMutation.isPending || removeMutation.isPending}
                      onClick={() => {
                        if (isSaved) {
                          removeMutation.mutate(college.collegeId);
                        } else {
                          saveMutation.mutate(college.collegeId);
                        }
                      }}
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Save</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
