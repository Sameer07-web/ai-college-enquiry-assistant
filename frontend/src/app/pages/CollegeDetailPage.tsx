import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Bot,
  Building2,
  FileText,
  GitCompare,
  GraduationCap,
  MessageSquarePlus,
  Receipt,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useParams } from 'react-router';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { useAuth } from '@/features/auth/useAuth';
import {
  formatCountLabel,
  formatDocumentCategoryLabel,
  formatProfileDate,
  getCollegeInitials,
  resolveExplorerFilterForCategory,
  type KnowledgeExplorerTab,
} from '@/features/colleges/collegeDisplay';
import { ApiClientError, normalizeApiError } from '@/services/api/apiErrors';
import { getPublicCatalogDetail } from '@/features/colleges/publicCatalogApi';
import {
  fetchPublicCollegeDetail,
  fetchSavedColleges,
  type PublicCollegeDocumentSection,
  removeSavedCollege,
  saveCollege,
} from '@/services/api/studentApi';
import { cn } from '@/utils/cn';

interface ExplorerFilterState {
  collegeId: string;
  tab: KnowledgeExplorerTab;
  exactCategory: string | null;
}

interface BookmarkFeedbackState {
  collegeId: string;
  tone: 'success' | 'error';
  message: string;
}

const EXPLORER_TAB_ORDER: readonly KnowledgeExplorerTab[] = ['all', 'courses', 'fees', 'policies'];

function BackToCollegesBreadcrumb() {
  return (
    <nav aria-label="Breadcrumb">
      <Link
        to="/colleges"
        className="inline-flex min-h-10 items-center gap-2 rounded-[10px] px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span>Back to Explore Colleges</span>
      </Link>
    </nav>
  );
}

function EmptySectionNotice({ message, onShowAll }: { message: string; onShowAll?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-white px-4 py-3.5 text-sm text-muted-foreground">
      <p>{message}</p>
      {onShowAll && (
        <button
          type="button"
          onClick={onShowAll}
          className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border border-border bg-surface-subtle px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          View all documents
        </button>
      )}
    </div>
  );
}

function KnowledgeDocumentGrid({
  documents,
  collegeId,
  collegeName,
  columns = 2,
}: {
  documents: PublicCollegeDocumentSection[];
  collegeId: string;
  collegeName: string;
  columns?: 1 | 2;
}) {
  const scopedChatUrl = `/chat?collegeSlug=${encodeURIComponent(collegeId)}`;
  const gridClass =
    columns === 1
      ? 'grid grid-cols-1 gap-4'
      : documents.length === 1
        ? 'grid grid-cols-1 max-w-2xl gap-4'
        : 'grid grid-cols-1 gap-4 md:grid-cols-2';

  return (
    <ul className={gridClass}>
      {documents.map((doc) => (
        <li key={doc.documentId} className="flex">
          <article className="flex w-full flex-col justify-between gap-4 rounded-xl border border-border bg-white p-4 shadow-[0_1px_2px_rgba(24,21,38,0.03)] sm:p-5">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary-strong"
                  >
                    <FileText className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-sm font-semibold leading-snug text-foreground break-words">
                      {doc.filename}
                    </h4>
                    <p className="font-mono text-xs tabular-nums text-muted-foreground">
                      {formatCountLabel(doc.pageCount, 'page')} ·{' '}
                      {formatCountLabel(doc.chunkCount, 'chunk')} · Updated{' '}
                      {formatProfileDate(doc.updatedAt)}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-md border border-primary/20 bg-primary-tint px-2 py-0.5 font-mono text-xs font-medium text-primary-strong">
                  {formatDocumentCategoryLabel(doc.category)}
                </span>
              </div>

              {doc.excerpt ? (
                <p className="rounded-lg border border-border bg-surface-subtle px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
                  {doc.excerpt}
                </p>
              ) : (
                <p className="rounded-lg border border-border bg-surface-subtle px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
                  Indexed official PDF available via the AI Knowledge Assistant (no text preview
                  excerpt available).
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <Link
                to={scopedChatUrl}
                aria-label={`Ask AI about ${doc.filename} for ${collegeName}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-border bg-surface-subtle px-3.5 text-xs font-medium text-foreground transition-colors hover:border-primary/30 hover:bg-primary-tint hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Bot
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Ask AI about this document</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}

export function CollegeDetailPage() {
  const { collegeSlug = '' } = useParams();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [filterState, setFilterState] = useState<ExplorerFilterState>({
    collegeId: '',
    tab: 'all',
    exactCategory: null,
  });
  const [bookmarkFeedback, setBookmarkFeedback] = useState<BookmarkFeedbackState | null>(null);
  const tabRefs = useRef<Partial<Record<KnowledgeExplorerTab, HTMLButtonElement | null>>>({});

  const detailQuery = useQuery({
    queryKey: ['colleges', 'detail', collegeSlug],
    queryFn: async () => {
      try {
        return await fetchPublicCollegeDetail(collegeSlug);
      } catch {
        const pub = await getPublicCatalogDetail(collegeSlug);
        const lastVerifiedAt = pub.sources[0]?.lastVerifiedAt ?? pub.sources[0]?.dateCollected ?? null;
        const courses = pub.courses.map((c, idx) => ({
          id: `${pub.slug}-course-${String(idx)}`,
          filename: `${c.degree} — ${c.courseName} (${c.verificationStatus})`,
          category: 'courses' as const,
          pageCount: 1,
          chunkCount: 1,
          updatedAt: lastVerifiedAt,
          excerpt: [c.duration, c.eligibility].filter(Boolean).join(' • ') || 'Official course record',
        }));
        const fees = pub.courses.flatMap((c, cIdx) =>
          c.fees.map((f, fIdx) => ({
            id: `${pub.slug}-fee-${String(cIdx)}-${String(fIdx)}`,
            filename: `${c.degree} — ${c.courseName} (${f.feeCategory}, ${f.academicYear})`,
            category: 'fees' as const,
            pageCount: 1,
            chunkCount: 1,
            updatedAt: lastVerifiedAt,
            excerpt: f.tuitionFee !== null
              ? `Tuition: ₹${f.tuitionFee.toLocaleString('en-IN')}/year (${f.academicYear}) • Status: ${f.verificationStatus} • Source: ${f.sourceUrl}`
              : `Fee information unavailable (${f.academicYear}) • Status: ${f.verificationStatus} • Source: ${f.sourceUrl}`,
          })),
        );
        const policies = pub.sources.map((s, idx) => ({
          id: `${pub.slug}-source-${String(idx)}`,
          filename: `${s.sourceType} (${s.verificationStatus})`,
          category: 'policies' as const,
          pageCount: 1,
          chunkCount: 1,
          updatedAt: s.lastVerifiedAt ?? s.dateCollected,
          excerpt: `Collected ${s.dateCollected} • Official source: ${s.sourceUrl}`,
        }));
        return {
          collegeId: pub.slug,
          name: pub.name,
          status: pub.status,
          totalDocuments: courses.length + fees.length + policies.length,
          lastUpdatedAt: lastVerifiedAt,
          sections: [],
          categoryCounts: [
            { category: 'courses', count: courses.length },
            { category: 'fees', count: fees.length },
            { category: 'policies', count: policies.length },
          ],
          coursesDocuments: courses,
          feesDocuments: fees,
          otherDocuments: policies,
          courses,
          fees,
          policies,
        } as unknown as Awaited<ReturnType<typeof fetchPublicCollegeDetail>>;
      }
    },
    enabled: Boolean(collegeSlug),
  });

  const savedQuery = useQuery({
    queryKey: ['student', 'saved-colleges'],
    queryFn: fetchSavedColleges,
    enabled: isAuthenticated,
  });

  const resolvedCollegeName = detailQuery.data?.name;
  useEffect(() => {
    if (resolvedCollegeName) {
      document.title = `${resolvedCollegeName} — College Profile & Documents | AI College Enquiry Assistant`;
    }
  }, [resolvedCollegeName]);

  const saveMutation = useMutation({
    mutationFn: saveCollege,
    onSuccess: (_data, targetSlug) => {
      setBookmarkFeedback({
        collegeId: targetSlug,
        tone: 'success',
        message: 'College added to your saved shortlist.',
      });
      void queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] });
    },
    onError: (error, targetSlug) => {
      setBookmarkFeedback({
        collegeId: targetSlug,
        tone: 'error',
        message: normalizeApiError(error).message,
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: removeSavedCollege,
    onSuccess: (_data, targetSlug) => {
      setBookmarkFeedback({
        collegeId: targetSlug,
        tone: 'success',
        message: 'College removed from your saved shortlist.',
      });
      void queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] });
    },
    onError: (error, targetSlug) => {
      setBookmarkFeedback({
        collegeId: targetSlug,
        tone: 'error',
        message: normalizeApiError(error).message,
      });
    },
  });

  const college = detailQuery.data;
  const activeTab: KnowledgeExplorerTab =
    college && filterState.collegeId === college.collegeId ? filterState.tab : 'all';
  const activeExactCategory: string | null =
    college && filterState.collegeId === college.collegeId ? filterState.exactCategory : null;

  const filteredPolicyDocuments = useMemo(() => {
    if (!college) {
      return [];
    }
    if (!activeExactCategory) {
      return college.otherDocuments;
    }
    return college.otherDocuments.filter((doc) => doc.category === activeExactCategory);
  }, [activeExactCategory, college]);

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-6 pt-2 pb-12">
        <BackToCollegesBreadcrumb />
        <LoadingIndicator variant="panel" label="Loading official college profile..." />
      </div>
    );
  }

  if (detailQuery.isError || !college) {
    const errMsg =
      detailQuery.error instanceof ApiClientError && detailQuery.error.status === 404
        ? `No active college profile was found for "${collegeSlug}".`
        : 'This college profile is currently unavailable or not active.';

    return (
      <div className="space-y-6 pt-2 pb-12">
        <BackToCollegesBreadcrumb />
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

  const encodedSlug = encodeURIComponent(college.collegeId);
  const chatUrl = `/chat?collegeSlug=${encodedSlug}`;
  const enquiryUrl = `/enquiries/new?collegeSlug=${encodedSlug}`;
  const compareUrl = `/colleges/compare?collegeIds=${encodedSlug}`;

  const isSaved = (savedQuery.data ?? []).some((item) => item.collegeId === college.collegeId);
  const isBookmarkBusy = saveMutation.isPending || removeMutation.isPending;
  const initials = getCollegeInitials(college.name);
  const visibleBookmarkFeedback =
    bookmarkFeedback?.collegeId === college.collegeId ? bookmarkFeedback : null;

  const handleSelectTab = (tab: KnowledgeExplorerTab) => {
    setFilterState({
      collegeId: college.collegeId,
      tab,
      exactCategory: null,
    });
  };

  const handleCategoryToggle = (category: string) => {
    const mapped = resolveExplorerFilterForCategory(category);
    const isCurrentlySelected =
      (mapped.exactCategory !== null && activeExactCategory === mapped.exactCategory) ||
      (mapped.exactCategory === null && activeTab === mapped.tab && activeExactCategory === null);

    if (isCurrentlySelected) {
      handleSelectTab('all');
      return;
    }

    setFilterState({
      collegeId: college.collegeId,
      tab: mapped.tab,
      exactCategory: mapped.exactCategory,
    });
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex =
      (currentIndex + delta + EXPLORER_TAB_ORDER.length) % EXPLORER_TAB_ORDER.length;
    const nextTab = EXPLORER_TAB_ORDER[nextIndex];
    if (!nextTab) {
      return;
    }
    handleSelectTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const visibleCountForSummary = (() => {
    if (activeTab === 'courses') return college.coursesDocuments.length;
    if (activeTab === 'fees') return college.feesDocuments.length;
    if (activeTab === 'policies') return filteredPolicyDocuments.length;
    return college.totalIndexedDocuments;
  })();

  return (
    <div className="space-y-3 pt-0 pb-24 sm:space-y-6 sm:pt-2 sm:pb-28">
      <BackToCollegesBreadcrumb />

      {/* Institutional Profile Header */}
      <header className="space-y-3 rounded-2xl border border-border bg-white p-3.5 shadow-card sm:space-y-4 sm:p-7">
        <div className="flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary-tint text-base font-semibold tracking-tight text-primary-strong sm:h-14 sm:w-14 sm:text-lg"
            >
              {initials}
            </span>
            <div className="min-w-0 space-y-1.5 sm:space-y-2.5">
              <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground break-words sm:text-3xl">
                {college.name}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="rounded-md border border-border bg-surface-subtle px-2 py-0.5 font-mono text-xs text-muted-foreground sm:px-2.5 sm:py-1">
                  ID: {college.collegeId}
                </span>
                <span className="rounded-md border border-primary/20 bg-primary-tint px-2 py-0.5 font-mono text-xs tabular-nums text-primary-strong sm:px-2.5 sm:py-1">
                  {formatCountLabel(college.totalIndexedDocuments, 'indexed document')}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  Updated {formatProfileDate(college.updatedAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Balanced Action Controls */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:flex-wrap sm:items-center sm:gap-2.5 lg:justify-end">
            <Link
              to={chatUrl}
              className={cn(
                'inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-medium whitespace-nowrap text-white transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto',
                isAuthenticated ? 'col-span-1' : 'col-span-2',
              )}
            >
              <Bot className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span>Ask AI</span>
            </Link>

            {isAuthenticated && (
              <button
                type="button"
                aria-pressed={isSaved}
                aria-label={
                  isSaved ? `Remove ${college.name} from saved colleges` : `Save ${college.name}`
                }
                disabled={isBookmarkBusy}
                onClick={() => {
                  if (isSaved) {
                    removeMutation.mutate(college.collegeId);
                  } else {
                    saveMutation.mutate(college.collegeId);
                  }
                }}
                className={cn(
                  'col-span-1 inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 sm:order-4',
                  isSaved
                    ? 'border-primary/25 bg-primary-tint text-primary-strong hover:bg-primary-tint-border'
                    : 'border-border bg-white text-foreground hover:bg-secondary',
                )}
              >
                {isSaved ? (
                  <BookmarkCheck
                    className="h-4 w-4 shrink-0"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                ) : (
                  <Bookmark className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            )}

            <Link
              to={enquiryUrl}
              className="col-span-1 inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] border border-border bg-white px-3.5 text-sm font-medium whitespace-nowrap text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <MessageSquarePlus
                className="h-4 w-4 shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>Submit Enquiry</span>
            </Link>

            <Link
              to={compareUrl}
              className="col-span-1 inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] border border-primary/20 bg-primary-tint px-3.5 text-sm font-medium whitespace-nowrap text-primary-strong transition-colors hover:bg-primary-tint-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <GitCompare className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span>Compare</span>
            </Link>
          </div>
        </div>

        {visibleBookmarkFeedback && (
          <div
            role={visibleBookmarkFeedback.tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={cn(
              'flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm',
              visibleBookmarkFeedback.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900',
            )}
          >
            <span>{visibleBookmarkFeedback.message}</span>
            <button
              type="button"
              aria-label="Dismiss status message"
              onClick={() => {
                setBookmarkFeedback(null);
              }}
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        )}
      </header>

      {/* Two-Region AI Assistant Summary & Interactive Knowledge Coverage */}
      <div className="grid gap-3 sm:gap-5 md:grid-cols-12">
        <section
          aria-labelledby="assistant-summary-heading"
          className="flex flex-col justify-between gap-2.5 rounded-2xl border border-border bg-white p-3.5 shadow-card sm:gap-4 sm:p-6 md:col-span-6 lg:col-span-7"
        >
          <div className="space-y-2 sm:space-y-3">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-tint text-primary-strong"
              >
                <Bot className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div>
                <h2
                  id="assistant-summary-heading"
                  className="text-lg font-semibold leading-snug text-foreground"
                >
                  {college.assistantName}
                </h2>
                <p className="font-mono text-xs text-muted-foreground">
                  Scoped AI admissions guide
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {college.welcomeMessage}
            </p>
          </div>

          <div>
            <Link
              to={chatUrl}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-primary/20 bg-primary-tint px-4 text-sm font-medium text-primary-strong transition-colors hover:bg-primary-tint-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>Chat with {college.assistantName}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section
          aria-labelledby="knowledge-coverage-heading"
          className="space-y-2.5 rounded-2xl border border-border bg-white p-3.5 shadow-card sm:space-y-4 sm:p-6 md:col-span-6 lg:col-span-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5 sm:space-y-1">
              <div className="flex items-center gap-2">
                <Building2
                  className="h-4 w-4 shrink-0 text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <h2
                  id="knowledge-coverage-heading"
                  className="text-base font-semibold text-foreground"
                >
                  Knowledge Coverage
                </h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Select a category to filter published sources.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 sm:grid sm:grid-cols-2 sm:gap-2">
            {college.categoryCounts.map((entry) => {
              const mapped = resolveExplorerFilterForCategory(entry.category);
              const isSelected =
                (mapped.exactCategory !== null && activeExactCategory === mapped.exactCategory) ||
                (mapped.exactCategory === null &&
                  activeTab === mapped.tab &&
                  activeExactCategory === null);
              const label = formatDocumentCategoryLabel(entry.category);

              return (
                <button
                  key={entry.category}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`Filter documents by ${label} (${String(entry.documentCount)})`}
                  onClick={() => {
                    handleCategoryToggle(entry.category);
                  }}
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center justify-between gap-1.5 rounded-[10px] border px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-full sm:px-3',
                    isSelected
                      ? 'border-primary bg-primary-tint text-primary-strong'
                      : entry.documentCount > 0
                        ? 'border-border bg-surface-subtle text-foreground hover:border-primary/35 hover:bg-primary-tint/60'
                        : 'border-border bg-white text-muted-foreground hover:border-border-strong hover:text-foreground',
                  )}
                >
                  <span className="truncate">{label}</span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 font-mono text-xs tabular-nums',
                      isSelected
                        ? 'bg-primary text-white'
                        : entry.documentCount > 0
                          ? 'bg-white text-primary-strong border border-primary/15'
                          : 'text-muted-foreground',
                    )}
                  >
                    {entry.documentCount}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Unified Knowledge Base Explorer */}
      <section
        id="knowledge-base"
        aria-labelledby="knowledge-base-heading"
        className="space-y-5 rounded-2xl border border-border bg-white p-5 shadow-card sm:p-6"
      >
        <div className="flex flex-col gap-4 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h2
              id="knowledge-base-heading"
              className="text-lg font-semibold text-foreground sm:text-xl"
            >
              Knowledge Base Explorer
            </h2>
            <p className="font-mono text-xs tabular-nums text-muted-foreground" aria-live="polite">
              {college.totalIndexedDocuments === 0
                ? '0 indexed documents published yet'
                : activeExactCategory
                  ? `Showing ${formatCountLabel(visibleCountForSummary, 'document')} in ${formatDocumentCategoryLabel(activeExactCategory)}`
                  : `Showing ${formatCountLabel(visibleCountForSummary, 'published document')}`}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter knowledge base sections"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface-subtle p-1"
          >
            {(
              [
                {
                  id: 'all',
                  label: 'All Documents',
                  count: college.totalIndexedDocuments,
                },
                {
                  id: 'courses',
                  label: 'Courses',
                  count: college.coursesDocuments.length,
                },
                {
                  id: 'fees',
                  label: 'Fees',
                  count: college.feesDocuments.length,
                },
                {
                  id: 'policies',
                  label: 'Admissions & Policies',
                  count: college.otherDocuments.length,
                },
              ] as const
            ).map((tabOption, index) => {
              const selected = activeTab === tabOption.id;
              return (
                <button
                  key={tabOption.id}
                  ref={(node) => {
                    tabRefs.current[tabOption.id] = node;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => {
                    handleSelectTab(tabOption.id);
                  }}
                  onKeyDown={(event) => {
                    handleTabKeyDown(event, index);
                  }}
                  className={cn(
                    'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm',
                    selected
                      ? 'bg-white text-foreground shadow-[0_1px_2px_rgba(24,21,38,0.06)]'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span>{tabOption.label}</span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {tabOption.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeExactCategory && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary-tint/60 px-4 py-2.5">
            <span className="text-xs font-medium text-primary-strong">
              Filtered by category: {formatDocumentCategoryLabel(activeExactCategory)}
            </span>
            <button
              type="button"
              onClick={() => {
                handleSelectTab('policies');
              }}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-primary/20 bg-white px-3 text-xs font-medium text-primary-strong transition-colors hover:bg-primary-tint-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Clear {formatDocumentCategoryLabel(activeExactCategory)} filter
            </button>
          </div>
        )}

        {college.totalIndexedDocuments === 0 ? (
          <div className="space-y-4 rounded-xl border border-dashed border-border bg-surface-subtle p-6 text-center sm:p-8">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary-tint text-primary-strong">
              <FileText className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div className="mx-auto max-w-lg space-y-1.5">
              <h3 className="text-base font-semibold text-foreground">
                No indexed documents published yet
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {college.name} has not uploaded public PDF prospectuses yet. Ask the AI Assistant
                for available institutional guidance, or submit an enquiry above.
              </p>
            </div>
            <div className="flex justify-center">
              <Link
                to={chatUrl}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Bot className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span>Ask AI Assistant</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {(activeTab === 'all' || activeTab === 'courses' || activeTab === 'fees') && (
              <div
                className={cn(
                  'grid gap-5',
                  activeTab === 'all' ? 'lg:grid-cols-2 lg:items-stretch' : 'grid-cols-1',
                )}
              >
                {(activeTab === 'all' || activeTab === 'courses') && (
                  <section
                    aria-labelledby="courses-section-heading"
                    className="flex flex-col space-y-3 rounded-xl border border-border bg-surface-subtle/80 p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <GraduationCap
                          className="h-4.5 w-4.5 shrink-0 text-primary"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <h3
                          id="courses-section-heading"
                          className="text-base font-semibold text-foreground"
                        >
                          Courses &amp; Academic Programs
                        </h3>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {formatCountLabel(college.coursesDocuments.length, 'document')}
                      </span>
                    </div>
                    {college.coursesDocuments.length > 0 ? (
                      <KnowledgeDocumentGrid
                        documents={college.coursesDocuments}
                        collegeId={college.collegeId}
                        collegeName={college.name}
                        columns={activeTab === 'all' ? 1 : 2}
                      />
                    ) : (
                      <EmptySectionNotice
                        message="No official courses catalog published yet."
                        onShowAll={
                          activeTab !== 'all'
                            ? () => {
                                handleSelectTab('all');
                              }
                            : undefined
                        }
                      />
                    )}
                  </section>
                )}

                {(activeTab === 'all' || activeTab === 'fees') && (
                  <section
                    aria-labelledby="fees-section-heading"
                    className="flex flex-col space-y-3 rounded-xl border border-border bg-surface-subtle/80 p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Receipt
                          className="h-4.5 w-4.5 shrink-0 text-primary"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <h3
                          id="fees-section-heading"
                          className="text-base font-semibold text-foreground"
                        >
                          Fees &amp; Tuition Schedules
                        </h3>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {formatCountLabel(college.feesDocuments.length, 'document')}
                      </span>
                    </div>
                    {college.feesDocuments.length > 0 ? (
                      <KnowledgeDocumentGrid
                        documents={college.feesDocuments}
                        collegeId={college.collegeId}
                        collegeName={college.name}
                        columns={activeTab === 'all' ? 1 : 2}
                      />
                    ) : (
                      <EmptySectionNotice
                        message="No official fee schedule published yet."
                        onShowAll={
                          activeTab !== 'all'
                            ? () => {
                                handleSelectTab('all');
                              }
                            : undefined
                        }
                      />
                    )}
                  </section>
                )}
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'policies') && (
              <section
                aria-labelledby="policies-section-heading"
                className="space-y-3 rounded-xl border border-border bg-surface-subtle/80 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen
                      className="h-4.5 w-4.5 shrink-0 text-primary"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <h3
                      id="policies-section-heading"
                      className="text-base font-semibold text-foreground"
                    >
                      Admissions, Scholarships, Hostel &amp; General Policies
                    </h3>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {formatCountLabel(filteredPolicyDocuments.length, 'document')}
                  </span>
                </div>
                {filteredPolicyDocuments.length > 0 ? (
                  <KnowledgeDocumentGrid
                    documents={filteredPolicyDocuments}
                    collegeId={college.collegeId}
                    collegeName={college.name}
                    columns={2}
                  />
                ) : (
                  <EmptySectionNotice
                    message={
                      activeExactCategory
                        ? `No ${formatDocumentCategoryLabel(activeExactCategory).toLowerCase()} documents published yet.`
                        : 'No additional policy documents published yet. Admissions, scholarship, hostel, and general prospectuses uploaded by this college will appear here once indexed.'
                    }
                    onShowAll={
                      activeTab !== 'all'
                        ? () => {
                            handleSelectTab('all');
                          }
                        : undefined
                    }
                  />
                )}
              </section>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
