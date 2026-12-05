import { useQuery } from '@tanstack/react-query';
import { Bot, MessageSquarePlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { fetchStudentEnquiries, fetchStudentEnquiryDetail } from '@/services/api/studentApi';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

export function StudentEnquiriesPage() {
  const [searchParams] = useSearchParams();
  const initialEnquiryId = searchParams.get('enquiryId');
  const [selectedId, setSelectedId] = useState<string | null>(initialEnquiryId);

  const listQuery = useQuery({
    queryKey: ['student', 'enquiries'],
    queryFn: fetchStudentEnquiries,
  });

  const detailQuery = useQuery({
    queryKey: ['student', 'enquiry-detail', selectedId],
    queryFn: () => {
      if (!selectedId) {
        return Promise.reject(new Error('No enquiry selected'));
      }
      return fetchStudentEnquiryDetail(selectedId);
    },
    enabled: selectedId !== null,
  });

  if (listQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading your enquiries..." />;
  }

  if (listQuery.isError || !listQuery.data) {
    return (
      <ErrorState
        title="Could not load enquiries"
        message="Unable to retrieve your enquiry history."
        onRetry={() => {
          void listQuery.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Portal"
        title="My Enquiries"
        description="Track status updates and read official replies from college admissions teams."
        actions={
          <Link to="/enquiries/new" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            <span>Submit Enquiry</span>
          </Link>
        }
      />

      {listQuery.data.length === 0 ? (
        <EmptyState
          title="No enquiries submitted"
          description="Your submitted enquiries will appear here once you contact a college."
          action={
            <Link
              to="/enquiries/new"
              className={buttonVariants({ variant: 'primary', size: 'md' })}
            >
              Submit First Enquiry
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-3 lg:col-span-5">
            {listQuery.data.map((item) => {
              const isSelected = selectedId === item.enquiryId;
              return (
                <Card
                  key={item.enquiryId}
                  className={`p-4 transition-colors ${
                    isSelected
                      ? 'border-primary bg-primary-tint/30 ring-2 ring-primary/15'
                      : 'hover:border-primary-tint-border'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {item.collegeId} · {item.category}
                      </p>
                      <p className="mt-1 line-clamp-2 wrap-break-word text-xs text-muted-foreground">
                        {item.question}
                      </p>
                    </div>
                    <Badge variant={getStatusBadgeVariant(item.status)} className="shrink-0">
                      {item.status}
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>{new Date(item.receivedAt).toLocaleString()}</span>
                    <Button
                      variant={isSelected ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => {
                        setSelectedId(item.enquiryId);
                      }}
                    >
                      View Conversation
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="min-w-0 p-6 lg:col-span-7">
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
                message="Could not fetch enquiry conversation."
                onRetry={() => {
                  void detailQuery.refetch();
                }}
              />
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-foreground">
                      {detailQuery.data.collegeId} · {detailQuery.data.category}
                    </h2>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {detailQuery.data.enquiryId}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/chat?collegeSlug=${encodeURIComponent(detailQuery.data.collegeId)}`}
                      className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                    >
                      <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ask AI</span>
                    </Link>
                    <Badge variant={getStatusBadgeVariant(detailQuery.data.status)}>
                      {detailQuery.data.status}
                    </Badge>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-surface-subtle p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Your Question
                  </p>
                  <p className="mt-1.5 wrap-break-word text-sm leading-relaxed text-foreground">
                    {detailQuery.data.question}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Official Replies
                  </p>
                  {detailQuery.data.publicResponses.length === 0 ? (
                    <p className="mt-2 rounded-xl border border-border bg-surface-subtle p-3.5 text-sm text-muted-foreground">
                      No official reply yet. You will be notified when the college responds.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2.5">
                      {detailQuery.data.publicResponses.map((reply) => (
                        <div
                          key={reply.responseId}
                          className="rounded-xl border border-primary-tint-border bg-primary-tint/45 p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span className="font-semibold text-primary-strong">
                              {reply.authorName}
                            </span>
                            <span>{new Date(reply.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                            {reply.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {detailQuery.data.statusHistory.length > 0 && (
                  <div className="border-t border-border pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Status Timeline
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                      {detailQuery.data.statusHistory.map((h, idx) => (
                        <li key={idx} className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-primary"
                            aria-hidden="true"
                          />
                          <span>{h.fromStatus ?? 'NEW'} &rarr;</span>
                          <strong className="text-foreground">{h.toStatus}</strong>
                          <span>({new Date(h.createdAt).toLocaleString()})</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
