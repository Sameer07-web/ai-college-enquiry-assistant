import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bot, GitCompare, Plus, X } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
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
  comparePublicColleges,
  fetchActiveColleges,
  type PublicCollegeComparisonItem,
  type PublicCollegeDocumentSection,
} from '@/services/api/studentApi';

const MAX_COMPARE_COLLEGES = 4;

function parseCollegeIdsParam(rawParam: string | null): string[] {
  if (!rawParam) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of rawParam.split(',')) {
    const trimmed = part.trim().toLowerCase();
    if (trimmed && !seen.has(trimmed) && result.length < MAX_COMPARE_COLLEGES) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

function HighlightList({
  docs,
  emptyLabel,
}: {
  docs: PublicCollegeDocumentSection[];
  emptyLabel: string;
}) {
  if (docs.length === 0) {
    return <span className="text-xs italic text-muted-foreground">{emptyLabel}</span>;
  }
  return (
    <ul className="space-y-2 text-xs">
      {docs.map((doc) => (
        <li
          key={doc.documentId}
          className="rounded-lg border border-border bg-surface-subtle p-2.5"
        >
          <p className="font-semibold text-foreground">{doc.filename}</p>
          {doc.excerpt && (
            <p className="mt-1 line-clamp-3 leading-relaxed text-muted-foreground">{doc.excerpt}</p>
          )}
        </li>
      ))}
    </ul>
  );
}

function MobileComparisonCard({ item }: { item: PublicCollegeComparisonItem }) {
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-foreground">{item.name}</h3>
          <p className="font-mono text-xs text-muted-foreground">{item.collegeId}</p>
        </div>
        <Badge variant="success" size="sm">
          {item.status}
        </Badge>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-border bg-surface-subtle p-2.5">
          <dt className="text-muted-foreground">AI Assistant</dt>
          <dd className="mt-0.5 font-semibold text-foreground">{item.assistantName}</dd>
        </div>
        <div className="rounded-lg border border-border bg-surface-subtle p-2.5">
          <dt className="text-muted-foreground">Verified Docs</dt>
          <dd className="mt-0.5 font-semibold text-foreground">{item.totalIndexedDocuments}</dd>
        </div>
        <div className="rounded-lg border border-border bg-surface-subtle p-2.5">
          <dt className="text-muted-foreground">Courses / Fees</dt>
          <dd className="mt-0.5 font-semibold text-foreground">
            {item.coursesDocumentsCount} / {item.feesDocumentsCount}
          </dd>
        </div>
        <div className="rounded-lg border border-border bg-surface-subtle p-2.5">
          <dt className="text-muted-foreground">Adm / Sch / Hostel</dt>
          <dd className="mt-0.5 font-semibold text-foreground">
            {item.admissionsDocumentsCount} / {item.scholarshipsDocumentsCount} /{' '}
            {item.hostelDocumentsCount}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Courses Highlights
        </p>
        <HighlightList docs={item.coursesHighlights} emptyLabel="Not published yet" />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Fees Highlights
        </p>
        <HighlightList docs={item.feesHighlights} emptyLabel="Not published yet" />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        <Link
          to={`/colleges/${encodeURIComponent(item.collegeId)}`}
          className={buttonVariants({ variant: 'secondary', size: 'sm' })}
        >
          View Details
        </Link>
        <Link
          to={`/chat?collegeSlug=${encodeURIComponent(item.collegeId)}`}
          className={buttonVariants({ variant: 'primary', size: 'sm' })}
        >
          Ask AI
        </Link>
        <Link
          to={`/enquiries/new?collegeSlug=${encodeURIComponent(item.collegeId)}`}
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          Enquire
        </Link>
      </div>
    </Card>
  );
}

export function CollegeComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedIds = useMemo(
    () => parseCollegeIdsParam(searchParams.get('collegeIds')),
    [searchParams],
  );

  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
  });

  const compareQuery = useQuery({
    queryKey: ['colleges', 'compare', selectedIds],
    queryFn: () => comparePublicColleges(selectedIds),
    enabled: selectedIds.length >= 1,
    retry: false,
  });

  const updateSelected = (nextIds: string[]) => {
    if (nextIds.length === 0) {
      setSearchParams({});
    } else {
      setSearchParams({ collegeIds: nextIds.join(',') });
    }
  };

  const handleAddCollege = (slug: string) => {
    if (!slug || selectedIds.includes(slug) || selectedIds.length >= MAX_COMPARE_COLLEGES) {
      return;
    }
    updateSelected([...selectedIds, slug]);
  };

  const handleRemoveCollege = (slug: string) => {
    updateSelected(selectedIds.filter((id) => id !== slug));
  };

  const activeColleges = activeCollegesQuery.data ?? [];
  const availableToAdd = activeColleges.filter((c) => !selectedIds.includes(c.collegeId));
  const comparedItems = compareQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Link to="/colleges" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Explore Colleges</span>
        </Link>
      </div>

      <PageHeader
        eyebrow="Side-by-Side Comparison"
        badge={
          <Badge variant="primary" size="sm">
            {selectedIds.length} / {MAX_COMPARE_COLLEGES} Selected
          </Badge>
        }
        title="Compare Colleges"
        description="Compare official institutional profiles, verified courses and fee documents, and knowledge coverage side by side."
      />

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.map((slug) => {
              const name = activeColleges.find((c) => c.collegeId === slug)?.name ?? slug;
              return (
                <span
                  key={slug}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary-tint-border bg-primary-tint px-3 py-1 text-xs font-semibold text-primary-strong"
                >
                  <span>{name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${name} from comparison`}
                    onClick={() => {
                      handleRemoveCollege(slug);
                    }}
                    className="rounded-full p-0.5 hover:bg-primary/15"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              );
            })}
          </div>

          {availableToAdd.length > 0 && selectedIds.length < MAX_COMPARE_COLLEGES && (
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
              <Select
                aria-label="Add college to comparison"
                size="sm"
                value=""
                onChange={(e) => {
                  if (e.target.value) {
                    handleAddCollege(e.target.value);
                  }
                }}
              >
                <option value="">Add college to compare...</option>
                {availableToAdd.map((c) => (
                  <option key={c.collegeId} value={c.collegeId}>
                    {c.name} ({c.collegeId})
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </Card>

      {selectedIds.length === 0 ? (
        <EmptyState
          icon={<GitCompare className="h-5 w-5" aria-hidden="true" />}
          title="Select colleges to compare"
          description="Choose up to 4 active participating colleges above or from the Explore Colleges directory."
          action={
            <Link to="/colleges" className={buttonVariants({ variant: 'primary', size: 'md' })}>
              Browse Active Colleges
            </Link>
          }
        />
      ) : compareQuery.isLoading ? (
        <LoadingIndicator variant="panel" label="Comparing official college profiles..." />
      ) : compareQuery.isError ? (
        <ErrorState
          title="Could not compare selected colleges"
          message="One or more selected colleges could not be retrieved or are no longer active."
          onRetry={() => {
            void compareQuery.refetch();
          }}
        />
      ) : (
        <>
          {comparedItems.length === 1 && (
            <div
              role="status"
              className="rounded-xl border border-primary-tint-border bg-primary-tint/45 px-4 py-3 text-xs text-primary-strong"
            >
              Add at least one more active college above for a side-by-side comparison.
            </div>
          )}

          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-border bg-surface-subtle">
                  <tr>
                    <th className="w-48 px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Attribute
                    </th>
                    {comparedItems.map((item) => (
                      <th key={item.collegeId} className="px-4 py-3.5 align-top">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <Link
                              to={`/colleges/${encodeURIComponent(item.collegeId)}`}
                              className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                            >
                              {item.name}
                            </Link>
                            <p className="font-mono text-xs font-normal text-muted-foreground">
                              {item.collegeId}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Remove ${item.name}`}
                            onClick={() => {
                              handleRemoveCollege(item.collegeId);
                            }}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">Status</td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3">
                        <Badge variant="success" size="sm">
                          {item.status}
                        </Badge>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">AI Assistant</td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 font-medium text-foreground">
                        {item.assistantName}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">
                      Total Verified Docs
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 font-semibold text-foreground">
                        {item.totalIndexedDocuments}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 align-top font-medium text-muted-foreground">
                      Courses Docs ({comparedItems.reduce((a, b) => a + b.coursesDocumentsCount, 0)}
                      )
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 align-top">
                        <div className="space-y-2">
                          <Badge
                            variant={item.coursesDocumentsCount > 0 ? 'primary' : 'neutral'}
                            size="sm"
                          >
                            {item.coursesDocumentsCount} Published
                          </Badge>
                          <HighlightList
                            docs={item.coursesHighlights}
                            emptyLabel="Not published yet"
                          />
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 align-top font-medium text-muted-foreground">
                      Fees Docs ({comparedItems.reduce((a, b) => a + b.feesDocumentsCount, 0)})
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 align-top">
                        <div className="space-y-2">
                          <Badge
                            variant={item.feesDocumentsCount > 0 ? 'primary' : 'neutral'}
                            size="sm"
                          >
                            {item.feesDocumentsCount} Published
                          </Badge>
                          <HighlightList
                            docs={item.feesHighlights}
                            emptyLabel="Not published yet"
                          />
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">
                      Admissions / Scholarships / Hostel
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 text-xs text-foreground">
                        {item.admissionsDocumentsCount} Admissions ·{' '}
                        {item.scholarshipsDocumentsCount} Scholarships · {item.hostelDocumentsCount}{' '}
                        Hostel
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">Actions</td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Link
                            to={`/colleges/${encodeURIComponent(item.collegeId)}`}
                            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                          >
                            Details
                          </Link>
                          <Link
                            to={`/chat?collegeSlug=${encodeURIComponent(item.collegeId)}`}
                            className={buttonVariants({ variant: 'primary', size: 'sm' })}
                          >
                            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ask AI</span>
                          </Link>
                          <Link
                            to={`/enquiries/new?collegeSlug=${encodeURIComponent(item.collegeId)}`}
                            className={buttonVariants({ variant: 'outline', size: 'sm' })}
                          >
                            Enquire
                          </Link>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>

          <div className="space-y-4 md:hidden">
            {comparedItems.map((item) => (
              <MobileComparisonCard key={item.collegeId} item={item} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
