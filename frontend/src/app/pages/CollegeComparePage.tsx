import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bot, ExternalLink, GitCompare, Plus, X } from 'lucide-react';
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
import { comparePublicCatalog, listPublicCatalog } from '@/features/colleges/publicCatalogApi';
import {
  comparePublicColleges,
  fetchActiveColleges,
  type PublicCollegeComparisonItem,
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

function formatLocation(item: PublicCollegeComparisonItem): string {
  const parts = [item.city, item.state].filter((p): p is string => Boolean(p && p.trim()));
  return parts.length > 0 ? parts.join(', ') : 'Not listed';
}

function formatFeeAmount(amount: number | null, currency: string): string {
  if (amount === null) {
    return 'N/A';
  }
  return `${currency} ${amount.toLocaleString('en-IN')}`;
}

function CoursesList({ item }: { item: PublicCollegeComparisonItem }) {
  if (item.courses.length === 0) {
    return <span className="text-xs italic text-muted-foreground">No courses listed yet</span>;
  }
  return (
    <ul className="space-y-1.5 text-xs">
      {item.courses.slice(0, 4).map((course, idx) => (
        <li
          key={`${course.courseName}-${String(idx)}`}
          className="rounded-lg border border-border bg-surface-subtle p-2"
        >
          <p className="font-semibold text-foreground">{course.courseName}</p>
          <p className="text-muted-foreground">
            {course.degree}
            {course.duration ? ` · ${course.duration}` : ''}
          </p>
        </li>
      ))}
      {item.courses.length > 4 && (
        <li className="text-muted-foreground">+{item.courses.length - 4} more courses</li>
      )}
    </ul>
  );
}

function FeesList({ item }: { item: PublicCollegeComparisonItem }) {
  const courseFees = item.courses.flatMap((course) =>
    course.fees.map((fee) => ({
      courseName: course.courseName,
      ...fee,
    })),
  );
  if (courseFees.length === 0) {
    return <span className="text-xs italic text-muted-foreground">Not published yet</span>;
  }
  return (
    <ul className="space-y-1.5 text-xs">
      {courseFees.slice(0, 4).map((fee, idx) => (
        <li
          key={`${fee.courseName}-${fee.feeCategory}-${String(idx)}`}
          className="rounded-lg border border-border bg-surface-subtle p-2"
        >
          <p className="font-semibold text-foreground">{fee.courseName}</p>
          <p className="text-muted-foreground">
            {fee.feeCategory}: {formatFeeAmount(fee.tuitionFee, fee.currency)}
            {fee.hostelFee !== null
              ? ` · Hostel: ${formatFeeAmount(fee.hostelFee, fee.currency)}`
              : ''}
            {fee.academicYear ? ` (${fee.academicYear})` : ''}
          </p>
        </li>
      ))}
      {courseFees.length > 4 && (
        <li className="text-muted-foreground">+{courseFees.length - 4} more fee records</li>
      )}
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
          <dt className="text-muted-foreground">Location</dt>
          <dd className="mt-0.5 font-semibold text-foreground">{formatLocation(item)}</dd>
        </div>
        <div className="rounded-lg border border-border bg-surface-subtle p-2.5">
          <dt className="text-muted-foreground">Institution Type</dt>
          <dd className="mt-0.5 font-semibold text-foreground">
            {item.institutionType ?? 'Not listed'}
          </dd>
        </div>
        <div className="rounded-lg border border-border bg-surface-subtle p-2.5">
          <dt className="text-muted-foreground">Affiliated University</dt>
          <dd className="mt-0.5 font-semibold text-foreground">
            {item.affiliatedUniversity ?? 'Not listed'}
          </dd>
        </div>
        <div className="rounded-lg border border-border bg-surface-subtle p-2.5">
          <dt className="text-muted-foreground">Accreditation</dt>
          <dd className="mt-0.5 font-semibold text-foreground">
            {item.accreditation ?? 'Not listed'}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">
          Courses Offered ({item.courses.length})
        </p>
        <CoursesList item={item} />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">Course-Level Fees</p>
        <FeesList item={item} />
      </div>

      <div className="text-xs">
        <span className="font-semibold text-muted-foreground">Official Website: </span>
        {item.officialWebsite ? (
          <a
            href={item.officialWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            <span>{item.officialWebsite}</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        ) : (
          <span className="italic text-muted-foreground">Not listed</span>
        )}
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
    queryFn: async () => {
      const [tenants, publics] = await Promise.all([
        fetchActiveColleges(),
        listPublicCatalog().catch(() => []),
      ]);
      const seen = new Set(tenants.map((t) => t.collegeId));
      const merged = [...tenants];
      for (const pub of publics) {
        if (!seen.has(pub.slug)) {
          seen.add(pub.slug);
          merged.push({ collegeId: pub.slug, name: pub.name, status: 'ACTIVE' });
        }
      }
      return merged;
    },
  });

  const compareQuery = useQuery({
    queryKey: ['colleges', 'compare', selectedIds],
    queryFn: () => comparePublicColleges(selectedIds),
    enabled: selectedIds.length >= 1,
    retry: false,
  });

  useQuery({
    queryKey: ['public-catalog', 'compare', selectedIds],
    queryFn: () => comparePublicCatalog(selectedIds),
    enabled: selectedIds.length >= 1 && compareQuery.isError,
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
                    <th className="w-48 px-4 py-3.5 text-xs font-semibold text-muted-foreground">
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
                    <td className="px-4 py-3 font-medium text-muted-foreground">Location</td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 text-foreground">
                        {formatLocation(item)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">
                      Institution Type
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 text-foreground">
                        {item.institutionType ?? (
                          <span className="text-xs italic text-muted-foreground">Not listed</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">
                      Affiliated University
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 text-foreground">
                        {item.affiliatedUniversity ?? (
                          <span className="text-xs italic text-muted-foreground">Not listed</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">Accreditation</td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 text-foreground">
                        {item.accreditation ?? (
                          <span className="text-xs italic text-muted-foreground">Not listed</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 align-top font-medium text-muted-foreground">
                      Courses Offered
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 align-top">
                        <div className="space-y-2">
                          <Badge
                            variant={item.courses.length > 0 ? 'primary' : 'neutral'}
                            size="sm"
                          >
                            {item.courses.length} Listed
                          </Badge>
                          <CoursesList item={item} />
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 align-top font-medium text-muted-foreground">
                      Course-Level Fees
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 align-top">
                        <FeesList item={item} />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-muted-foreground">
                      Official Website
                    </td>
                    {comparedItems.map((item) => (
                      <td key={item.collegeId} className="px-4 py-3 text-xs">
                        {item.officialWebsite ? (
                          <a
                            href={item.officialWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            <span className="max-w-[180px] truncate">{item.officialWebsite}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="italic text-muted-foreground">Not listed</span>
                        )}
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
