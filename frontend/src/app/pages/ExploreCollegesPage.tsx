import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Bot,
  GitCompare,
  MessageSquarePlus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/useAuth';
import { getCollegeInitials } from '@/features/colleges/collegeDisplay';
import { listPublicCatalog } from '@/features/colleges/publicCatalogApi';
import {
  fetchActiveColleges,
  fetchSavedColleges,
  removeSavedCollege,
  saveCollege,
  type PublicCollegeSummary,
} from '@/services/api/studentApi';
import { cn } from '@/utils/cn';

type DirectoryFilter = 'all' | 'compare' | 'saved';
type DirectorySort = 'name-asc' | 'name-desc' | 'saved-first';

const MAX_COMPARE_COLLEGES = 4;
const PAGE_SIZE = 12;

export function ExploreCollegesPage() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('query') ?? '';
  const [filterMode, setFilterMode] = useState<DirectoryFilter>('all');
  const [sortBy, setSortBy] = useState<DirectorySort>('name-asc');
  const [page, setPage] = useState(1);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);
  const [pendingBookmarkSlug, setPendingBookmarkSlug] = useState<string | null>(null);

  const updateSearch = (value: string) => {
    const nextParams = new URLSearchParams(searchParams);
    if (value) {
      nextParams.set('query', value);
    } else {
      nextParams.delete('query');
    }
    setSearchParams(nextParams, { replace: true });
    setPage(1);
  };

  const collegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: async () => {
      const [tenantColleges, publicCatalog] = await Promise.all([
        fetchActiveColleges(),
        listPublicCatalog().catch(() => []),
      ]);
      const seen = new Set(tenantColleges.map((c) => c.collegeId));
      const merged: PublicCollegeSummary[] = [...tenantColleges];
      for (const pub of publicCatalog) {
        if (!seen.has(pub.slug)) {
          seen.add(pub.slug);
          merged.push({
            collegeId: pub.slug,
            name: pub.name,
          } as PublicCollegeSummary);
        }
      }
      return merged;
    },
  });

  const savedQuery = useQuery({
    queryKey: ['student', 'saved-colleges'],
    queryFn: fetchSavedColleges,
    enabled: isAuthenticated,
  });

  const saveMutation = useMutation({
    mutationFn: saveCollege,
    onMutate: (slug) => {
      setPendingBookmarkSlug(slug);
    },
    onSettled: () => {
      setPendingBookmarkSlug(null);
      void queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: removeSavedCollege,
    onMutate: (slug) => {
      setPendingBookmarkSlug(slug);
    },
    onSettled: () => {
      setPendingBookmarkSlug(null);
      void queryClient.invalidateQueries({ queryKey: ['student', 'saved-colleges'] });
    },
  });

  const allColleges: PublicCollegeSummary[] = useMemo(
    () => collegesQuery.data ?? [],
    [collegesQuery.data],
  );

  const savedSet = useMemo(
    () => new Set((savedQuery.data ?? []).map((item) => item.collegeId)),
    [savedQuery.data],
  );

  const collegeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of allColleges) {
      map.set(c.collegeId, c.name);
    }
    return map;
  }, [allColleges]);

  const effectiveFilterMode: DirectoryFilter =
    !isAuthenticated && filterMode === 'saved' ? 'all' : filterMode;
  const effectiveSort: DirectorySort =
    !isAuthenticated && sortBy === 'saved-first' ? 'name-asc' : sortBy;

  const filteredAndSortedColleges = useMemo(() => {
    const normalizedQuery = search.trim().toLowerCase();

    const filtered = allColleges.filter((college) => {
      const matchesQuery =
        !normalizedQuery ||
        college.name.toLowerCase().includes(normalizedQuery) ||
        college.collegeId.toLowerCase().includes(normalizedQuery);
      if (!matchesQuery) {
        return false;
      }
      if (effectiveFilterMode === 'compare') {
        return compareIds.includes(college.collegeId);
      }
      if (effectiveFilterMode === 'saved') {
        return savedSet.has(college.collegeId);
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (effectiveSort === 'saved-first') {
        const aSaved = savedSet.has(a.collegeId) ? 0 : 1;
        const bSaved = savedSet.has(b.collegeId) ? 0 : 1;
        if (aSaved !== bSaved) {
          return aSaved - bSaved;
        }
      }
      const comparison = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      return effectiveSort === 'name-desc' ? -comparison : comparison;
    });

    return sorted;
  }, [allColleges, compareIds, effectiveFilterMode, effectiveSort, savedSet, search]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedColleges.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedColleges = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredAndSortedColleges.slice(start, start + PAGE_SIZE);
  }, [currentPage, filteredAndSortedColleges]);

  const toggleCompare = (collegeId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(collegeId)) {
        setCompareNotice(null);
        return prev.filter((id) => id !== collegeId);
      }
      if (prev.length >= MAX_COMPARE_COLLEGES) {
        setCompareNotice(
          `Maximum ${String(MAX_COMPARE_COLLEGES)} colleges can be compared at once. Remove a college to add another.`,
        );
        return prev;
      }
      setCompareNotice(null);
      return [...prev, collegeId];
    });
  };

  const resetFilters = () => {
    updateSearch('');
    setFilterMode('all');
    setSortBy('name-asc');
    setPage(1);
    searchInputRef.current?.focus();
  };

  const gridColsClass =
    paginatedColleges.length >= 5
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2';

  const compareHref =
    compareIds.length > 0
      ? `/colleges/compare?collegeIds=${encodeURIComponent(compareIds.join(','))}`
      : '/colleges/compare';

  const activeFilterTabCount = filteredAndSortedColleges.length;
  const isCompareLimitReached = compareIds.length >= MAX_COMPARE_COLLEGES;

  return (
    <div className="space-y-8 pt-2 pb-12">
      {/* Editorial Directory Header */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs text-muted-foreground">
              Participating institutions
            </span>
            {!collegesQuery.isLoading && !collegesQuery.isError && (
              <span className="rounded-md border border-border bg-white px-2 py-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                {allColleges.length} {allColleges.length === 1 ? 'college' : 'colleges'}
              </span>
            )}
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
            Explore Colleges
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Browse approved colleges to inspect published PDFs, question each institutional
            knowledge base, or submit a formal enquiry.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {compareIds.length === 0 && (
            <Link
              to="/colleges/compare"
              className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-border bg-white px-4 text-sm font-medium whitespace-nowrap text-foreground transition-colors duration-150 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <GitCompare className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Compare View</span>
            </Link>
          )}
          <Link
            to="/enquiries/new"
            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-medium whitespace-nowrap text-white transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <MessageSquarePlus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Submit Enquiry</span>
          </Link>
        </div>
      </header>

      {/* Unified Discovery Control Toolbar */}
      <section
        aria-label="Search, filter, and sort colleges"
        className="space-y-3 rounded-2xl border border-border bg-white p-4 shadow-card sm:p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              type="search"
              aria-label="Search active colleges"
              placeholder="Search by college name or slug ID..."
              className="h-10.5 rounded-[10px] border-border bg-surface-subtle pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground"
              value={search}
              onChange={(e) => {
                updateSearch(e.target.value);
              }}
            />
            {search.length > 0 && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  updateSearch('');
                  searchInputRef.current?.focus();
                }}
                className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
            {/* Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter institutions"
              className="inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-border bg-surface-subtle p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveFilterMode === 'all'}
                onClick={() => {
                  setFilterMode('all');
                  setPage(1);
                }}
                className={cn(
                  'min-h-8.5 cursor-pointer rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  effectiveFilterMode === 'all'
                    ? 'bg-white text-foreground shadow-[0_1px_2px_rgba(24,21,38,0.06)]'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                All ({allColleges.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveFilterMode === 'compare'}
                onClick={() => {
                  setFilterMode('compare');
                  setPage(1);
                }}
                className={cn(
                  'min-h-8.5 cursor-pointer rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  effectiveFilterMode === 'compare'
                    ? 'bg-white text-foreground shadow-[0_1px_2px_rgba(24,21,38,0.06)]'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                In Compare ({compareIds.length})
              </button>
              {isAuthenticated && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveFilterMode === 'saved'}
                  onClick={() => {
                    setFilterMode('saved');
                    setPage(1);
                  }}
                  className={cn(
                    'min-h-8.5 cursor-pointer rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                    effectiveFilterMode === 'saved'
                      ? 'bg-white text-foreground shadow-[0_1px_2px_rgba(24,21,38,0.06)]'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  Saved ({savedSet.size})
                </button>
              )}
            </div>

            {/* Sort Control */}
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="h-4 w-4 shrink-0 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <Select
                aria-label="Sort institutions"
                value={effectiveSort}
                onChange={(e) => {
                  setSortBy(e.target.value as DirectorySort);
                  setPage(1);
                }}
                className="min-h-10 rounded-[10px] border-border bg-surface-subtle text-xs font-medium text-foreground sm:w-44"
              >
                <option value="name-asc">Sort: Name A–Z</option>
                <option value="name-desc">Sort: Name Z–A</option>
                {isAuthenticated && <option value="saved-first">Sort: Saved First</option>}
              </Select>
            </div>
          </div>
        </div>

        {/* Live Status & Limit Feedback */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
          <p aria-live="polite" className="font-mono tabular-nums">
            {collegesQuery.isLoading
              ? 'Loading active colleges...'
              : `Showing ${String(activeFilterTabCount)} of ${String(allColleges.length)} ${allColleges.length === 1 ? 'institution' : 'institutions'}`}
          </p>
          {compareNotice ? (
            <p role="status" className="font-medium text-warning">
              {compareNotice}
            </p>
          ) : (
            isCompareLimitReached && (
              <p className="font-mono text-muted-foreground">
                Comparison limit reached ({MAX_COMPARE_COLLEGES}/{MAX_COMPARE_COLLEGES} selected)
              </p>
            )
          )}
        </div>
      </section>

      {/* Persistent Comparison Dock (Inline above grid on mobile, sticky under header on desktop — zero overlap with cards or FloatingAIAssistant) */}
      {compareIds.length > 0 && (
        <aside
          aria-label="Selected colleges comparison tray"
          className="rounded-2xl border border-primary/25 bg-surface-subtle/95 p-3.5 shadow-[0_6px_20px_-6px_rgba(24,21,38,0.08)] backdrop-blur-xs sm:p-4 md:sticky md:top-20 md:z-20"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                  Compare queue ({compareIds.length}/{MAX_COMPARE_COLLEGES})
                </span>
                {isCompareLimitReached && (
                  <span className="rounded-md bg-warning-surface px-2 py-0.5 text-xs font-medium text-warning">
                    Maximum 4 reached
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {compareIds.map((slug) => {
                  const displayName = collegeNameById.get(slug) ?? slug;
                  return (
                    <span
                      key={slug}
                      className="inline-flex items-center gap-1 rounded-lg border border-primary/20 bg-primary-tint py-1 pr-1.5 pl-2.5 text-xs font-medium text-primary-strong"
                    >
                      <span className="max-w-44 truncate">{displayName}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${displayName} from comparison`}
                        onClick={() => {
                          toggleCompare(slug);
                        }}
                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-md text-primary-strong transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
                      >
                        <X className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCompareIds([]);
                  setCompareNotice(null);
                  if (filterMode === 'compare') {
                    setFilterMode('all');
                  }
                }}
                className="min-h-10 cursor-pointer rounded-[10px] px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Clear all
              </button>
              <Link
                to={compareHref}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-xs font-medium whitespace-nowrap text-white transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm"
              >
                <span>Compare ({compareIds.length})</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </aside>
      )}

      {/* Main Content States */}
      {collegesQuery.isLoading ? (
        <div
          role="status"
          aria-label="Loading active colleges"
          className="grid grid-cols-1 gap-5 md:grid-cols-2"
        >
          <span className="sr-only">Loading active colleges...</span>
          {[1, 2, 3, 4].map((slot) => (
            <div key={slot} className="rounded-2xl border border-border bg-white p-6 shadow-card">
              <div className="flex items-start gap-4">
                <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-3/5" />
                  <Skeleton className="h-3.5 w-28" />
                </div>
              </div>
              <Skeleton className="mt-5 h-10 w-full rounded-xl bg-surface-subtle" />
              <div className="mt-5 flex gap-2 border-t border-border pt-4">
                <Skeleton className="h-10 w-28 rounded-[10px]" />
                <Skeleton className="h-10 w-24 rounded-[10px]" />
              </div>
            </div>
          ))}
        </div>
      ) : collegesQuery.isError ? (
        <ErrorState
          title="Could not load colleges"
          message="Unable to load active participating colleges right now."
          onRetry={() => {
            void collegesQuery.refetch();
          }}
        />
      ) : paginatedColleges.length === 0 ? (
        <EmptyState
          title={
            allColleges.length === 0
              ? 'No participating colleges published yet'
              : effectiveFilterMode === 'compare'
                ? 'No colleges in your comparison queue'
                : effectiveFilterMode === 'saved'
                  ? 'No saved colleges match your filter'
                  : 'No matching colleges found'
          }
          description={
            allColleges.length === 0
              ? 'Approved institutions will appear here once active on the platform.'
              : 'Reset your search term or active filter tab to view participating institutions.'
          }
          action={
            allColleges.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                className="min-h-10 rounded-[10px]"
              >
                Reset filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul aria-label="Participating institutions" className={cn('grid gap-5', gridColsClass)}>
            {paginatedColleges.map((college) => {
              const isSaved = savedSet.has(college.collegeId);
              const isCompared = compareIds.includes(college.collegeId);
              const compareDisabled = isCompareLimitReached && !isCompared;
              const isBookmarkBusy = pendingBookmarkSlug === college.collegeId;
              const initials = getCollegeInitials(college.name);
              const detailPath = `/colleges/${encodeURIComponent(college.collegeId)}`;

              return (
                <li key={college.collegeId} className="flex">
                  <article
                    aria-labelledby={`college-title-${college.collegeId}`}
                    className={cn(
                      'group flex w-full flex-col justify-between rounded-2xl border bg-white p-6 transition-colors duration-150',
                      isCompared
                        ? 'border-primary/45 bg-surface-subtle ring-1 ring-primary/15'
                        : 'border-border shadow-card hover:border-border-strong',
                    )}
                  >
                    <div className="flex flex-1 flex-col justify-between gap-4">
                      {/* Card Header: Crest, Linked Title, Header Toggles */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3.5">
                          <span
                            aria-hidden="true"
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-tint text-sm font-semibold tracking-tight text-primary-strong"
                          >
                            {initials}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <h2
                              id={`college-title-${college.collegeId}`}
                              className="text-lg leading-snug font-semibold tracking-tight text-foreground"
                            >
                              <Link
                                to={detailPath}
                                className="inline-flex items-baseline gap-1.5 rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                              >
                                <span className="break-words">{college.name}</span>
                                <ArrowUpRight
                                  className="h-3.5 w-3.5 shrink-0 translate-y-0.5 text-muted-foreground opacity-70 transition-opacity group-hover:text-primary group-hover:opacity-100"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                              </Link>
                            </h2>
                            <p className="font-mono text-xs text-muted-foreground">
                              ID: {college.collegeId}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {isAuthenticated && (
                            <button
                              type="button"
                              aria-pressed={isSaved}
                              aria-label={
                                isSaved
                                  ? `Remove ${college.name} from saved colleges`
                                  : `Save ${college.name}`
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
                                'inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-[10px] border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
                                isSaved
                                  ? 'border-primary/25 bg-primary-tint text-primary-strong'
                                  : 'border-border bg-white text-muted-foreground hover:bg-secondary hover:text-foreground',
                              )}
                            >
                              {isSaved ? (
                                <BookmarkCheck
                                  className="h-4 w-4"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                              ) : (
                                <Bookmark
                                  className="h-4 w-4"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="sr-only sm:not-sr-only sm:ml-1.5">
                                {isSaved ? 'Saved' : 'Save'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            aria-pressed={isCompared}
                            aria-label={
                              isCompared
                                ? `Remove ${college.name} from comparison`
                                : compareDisabled
                                  ? `Compare limit reached for ${college.name}`
                                  : `Compare ${college.name}`
                            }
                            title={
                              compareDisabled
                                ? `Maximum ${String(MAX_COMPARE_COLLEGES)} colleges selected`
                                : undefined
                            }
                            disabled={compareDisabled}
                            onClick={() => {
                              toggleCompare(college.collegeId);
                            }}
                            className={cn(
                              'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45',
                              isCompared
                                ? 'border-primary bg-primary text-white hover:bg-primary-hover'
                                : 'border-border bg-white text-muted-foreground hover:bg-secondary hover:text-foreground',
                            )}
                          >
                            <GitCompare
                              className="h-3.5 w-3.5"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span>{isCompared ? 'Compared' : 'Compare'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Honest Institutional Capability Affordance Strip */}
                      <div className="rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                        Official tenant portal &mdash; view indexed brochures &amp; fee PDFs, query
                        the isolated AI assistant, or open an enquiry.
                      </div>
                    </div>

                    {/* Balanced 3-Action Footer Row */}
                    <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
                      <Link
                        to={detailPath}
                        className="inline-flex min-h-10 flex-1 items-center justify-center rounded-[10px] border border-border bg-secondary px-3.5 text-xs font-medium whitespace-nowrap text-foreground transition-colors duration-150 hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-initial"
                      >
                        <span>View Details</span>
                      </Link>
                      <Link
                        to={`/chat?collegeSlug=${encodeURIComponent(college.collegeId)}`}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-xs font-medium whitespace-nowrap text-white transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-initial"
                      >
                        <Bot className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>Ask AI</span>
                      </Link>
                      <Link
                        to={`/enquiries/new?collegeSlug=${encodeURIComponent(college.collegeId)}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium whitespace-nowrap text-foreground transition-colors duration-150 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span>Enquire</span>
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <nav
              aria-label="College directory pagination"
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"
            >
              <p className="font-mono text-xs tabular-nums text-muted-foreground">
                Page {currentPage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentPage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                  }}
                  className="min-h-10 rounded-[10px]"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentPage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                  }}
                  className="min-h-10 rounded-[10px]"
                >
                  Next
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
