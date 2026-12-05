import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Bot,
  Building2,
  FileText,
  GitCompare,
  GraduationCap,
  MessageSquarePlus,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/services/api/apiErrors';
import {
  fetchPublicCollegeDetail,
  fetchSavedColleges,
  type PublicCollegeDocumentSection,
  removeSavedCollege,
  saveCollege,
} from '@/services/api/studentApi';

function DocumentSectionList({
  documents,
  emptyTitle,
  emptyDescription,
  collegeSlug,
}: {
  documents: PublicCollegeDocumentSection[];
  emptyTitle: string;
  emptyDescription: string;
  collegeSlug: string;
}) {
  if (documents.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              to={`/chat?collegeSlug=${encodeURIComponent(collegeSlug)}`}
              className={buttonVariants({ variant: 'primary', size: 'sm' })}
            >
              Ask AI Assistant
            </Link>
            <Link
              to={`/enquiries/new?collegeSlug=${encodeURIComponent(collegeSlug)}`}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              Submit Formal Enquiry
            </Link>
          </div>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      {documents.map((doc) => (
        <div
          key={doc.documentId}
          className="space-y-2 rounded-xl border border-border bg-surface-subtle p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate text-sm font-semibold text-foreground">{doc.filename}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary" size="sm">
                {doc.category}
              </Badge>
              <Badge variant="neutral" size="sm">
                {doc.pageCount} page{doc.pageCount === 1 ? '' : 's'} · {doc.chunkCount} chunk
                {doc.chunkCount === 1 ? '' : 's'}
              </Badge>
            </div>
          </div>
          {doc.excerpt ? (
            <p className="text-xs leading-relaxed text-muted-foreground">{doc.excerpt}</p>
          ) : (
            <p className="text-xs italic text-muted-foreground">
              Official indexed PDF available via the AI Knowledge Assistant.
            </p>
          )}
          <p className="text-[11px] text-muted-foreground">
            Updated {new Date(doc.updatedAt).toLocaleDateString()}
          </p>
        </div>
      ))}
    </div>
  );
}

export function CollegeDetailPage() {
  const { collegeSlug = '' } = useParams();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['colleges', 'detail', collegeSlug],
    queryFn: () => fetchPublicCollegeDetail(collegeSlug),
    enabled: Boolean(collegeSlug),
    retry: false,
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

  if (detailQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading official college profile..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    const errMsg =
      detailQuery.error instanceof ApiClientError && detailQuery.error.status === 404
        ? `No active college profile was found for "${collegeSlug}".`
        : 'This college profile is currently unavailable or not active.';

    return (
      <div className="space-y-4">
        <Link to="/colleges" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Explore Colleges</span>
        </Link>
        <ErrorState
          title="College profile unavailable"
          message={errMsg}
          onRetry={() => {
            void detailQuery.refetch();
          }}
        />
      </div>
    );
  }

  const college = detailQuery.data;
  const isSaved = (savedQuery.data ?? []).some((item) => item.collegeId === college.collegeId);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/colleges" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Explore Colleges</span>
        </Link>
      </div>

      <PageHeader
        eyebrow="Official College Profile"
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="success" size="sm">
              {college.status}
            </Badge>
            <Badge variant="primary" size="sm">
              {college.totalIndexedDocuments} Verified Doc(s)
            </Badge>
          </div>
        }
        title={college.name}
        description={`Institution identifier: ${college.collegeId} · Last updated ${new Date(college.updatedAt).toLocaleDateString()}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/chat?collegeSlug=${encodeURIComponent(college.collegeId)}`}
              className={buttonVariants({ variant: 'primary', size: 'md' })}
            >
              <Bot className="h-4 w-4" aria-hidden="true" />
              <span>Ask AI</span>
            </Link>
            <Link
              to={`/enquiries/new?collegeSlug=${encodeURIComponent(college.collegeId)}`}
              className={buttonVariants({ variant: 'outline', size: 'md' })}
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              <span>Submit Enquiry</span>
            </Link>
            <Link
              to={`/colleges/compare?collegeIds=${encodeURIComponent(college.collegeId)}`}
              className={buttonVariants({ variant: 'secondary', size: 'md' })}
            >
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              <span>Compare</span>
            </Link>
            {isAuthenticated && (
              <Button
                type="button"
                variant={isSaved ? 'secondary' : 'ghost'}
                size="md"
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
                    <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                    <span>Save</span>
                  </>
                )}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-3 border-primary-tint-border bg-primary-tint/35 p-5 lg:col-span-7">
          <div className="flex items-center gap-2 text-primary-strong">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-wide">
              {college.assistantName}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-foreground">{college.welcomeMessage}</p>
        </Card>

        <Card className="space-y-3 p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">
              Knowledge Base Coverage
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {college.categoryCounts.map((entry) => (
              <Badge
                key={entry.category}
                variant={entry.documentCount > 0 ? 'primary' : 'neutral'}
                size="sm"
              >
                {entry.category}: {entry.documentCount}
              </Badge>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">
                Courses &amp; Academic Programs
              </h2>
            </div>
            <Badge variant={college.coursesDocuments.length > 0 ? 'success' : 'neutral'} size="sm">
              {college.coursesDocuments.length} Doc(s)
            </Badge>
          </div>
          <DocumentSectionList
            documents={college.coursesDocuments}
            collegeSlug={college.collegeId}
            emptyTitle="No official courses catalog published yet"
            emptyDescription="This institution has not uploaded an indexed COURSES PDF yet. Ask the AI assistant or submit an enquiry for program details."
          />
        </Card>

        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">
                Fees &amp; Tuition Schedules
              </h2>
            </div>
            <Badge variant={college.feesDocuments.length > 0 ? 'success' : 'neutral'} size="sm">
              {college.feesDocuments.length} Doc(s)
            </Badge>
          </div>
          <DocumentSectionList
            documents={college.feesDocuments}
            collegeSlug={college.collegeId}
            emptyTitle="No official fee schedule published yet"
            emptyDescription="This institution has not uploaded an indexed FEES PDF yet. Ask the AI assistant or submit an enquiry for current fee details."
          />
        </Card>
      </div>

      <Card className="space-y-4 p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">
              Admissions, Scholarships, Hostel &amp; General Policies
            </h2>
          </div>
          <Badge variant={college.otherDocuments.length > 0 ? 'primary' : 'neutral'} size="sm">
            {college.otherDocuments.length} Doc(s)
          </Badge>
        </div>
        <DocumentSectionList
          documents={college.otherDocuments}
          collegeSlug={college.collegeId}
          emptyTitle="No additional policy documents published yet"
          emptyDescription="Admissions, scholarship, hostel, and general prospectuses uploaded by this college will appear here once indexed."
        />
      </Card>
    </div>
  );
}
