import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import {
  getEligibleAdminMemberships,
  resolvePrimaryAdminMembership,
} from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import { ENQUIRY_CATEGORIES, ENQUIRY_STATUSES } from '@/features/enquiries/types/enquiry.types';
import {
  addEnquiryResponse,
  assignEnquiryToStaff,
  fetchAdminEnquiryDetail,
  fetchCollegeDashboard,
  fetchCollegeMembers,
  searchCollegeEnquiries,
  updateEnquiryStatus,
} from '@/services/api/adminApi';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

const PAGE_SIZE = 20;

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatSubmittedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return dateFormatter.format(date);
}

export interface AdminEnquiriesPageProps {
  initialStatusFilter?: string;
  heading?: string;
  description?: string;
}

export function AdminEnquiriesPage({
  initialStatusFilter = '',
  heading = 'Enquiry Management',
  description = 'View, filter, and manage all student enquiries.',
}: AdminEnquiriesPageProps = {}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const eligibleMemberships = getEligibleAdminMemberships(user);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const activeMembership = resolvePrimaryAdminMembership(user, { selectedCollegeId });
  const collegeSlug = activeMembership?.collegeId ?? '';
  const isCollegeAdmin = activeMembership?.role === 'COLLEGE_ADMIN';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [page, setPage] = useState(0);
  const selectedId = searchParams.get('enquiryId');
  const setSelectedId = (enquiryId: string | null) => {
    const nextParams = new URLSearchParams(searchParams);
    if (enquiryId) {
      nextParams.set('enquiryId', enquiryId);
    } else {
      nextParams.delete('enquiryId');
    }
    setSearchParams(nextParams, { replace: true });
  };
  const [replyType, setReplyType] = useState<'PUBLIC' | 'INTERNAL_NOTE'>('PUBLIC');
  const [replyBody, setReplyBody] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState('IN_REVIEW');
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false,
  );
  const replyTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mediaQuery = window.matchMedia('(max-width: 639px)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobileViewport(event.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  const dashboardQuery = useQuery({
    queryKey: ['admin', 'dashboard', collegeSlug],
    queryFn: () => fetchCollegeDashboard(collegeSlug),
    enabled: Boolean(collegeSlug),
    retry: false,
  });

  const listQuery = useQuery({
    queryKey: [
      'admin',
      'enquiries',
      collegeSlug,
      statusFilter,
      categoryFilter,
      search,
      unassignedOnly,
      page,
      PAGE_SIZE,
    ],
    queryFn: () =>
      searchCollegeEnquiries(collegeSlug, {
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        q: search || undefined,
        unassignedOnly: unassignedOnly || undefined,
        page,
        size: PAGE_SIZE,
      }),
    enabled: Boolean(collegeSlug),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'enquiry-detail', collegeSlug, selectedId],
    queryFn: () => {
      if (!selectedId) {
        return Promise.reject(new Error('No enquiry selected'));
      }
      return fetchAdminEnquiryDetail(collegeSlug, selectedId);
    },
    enabled: Boolean(collegeSlug && selectedId),
  });

  const membersQuery = useQuery({
    queryKey: ['admin', 'members', collegeSlug],
    queryFn: () => fetchCollegeMembers(collegeSlug),
    enabled: Boolean(collegeSlug && isCollegeAdmin),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'enquiries', collegeSlug] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard', collegeSlug] });
    if (selectedId) {
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'enquiry-detail', collegeSlug, selectedId],
      });
    }
  };

  const statusMutation = useMutation({
    mutationFn: ({ enquiryId, status }: { enquiryId: string; status: string }) =>
      updateEnquiryStatus(collegeSlug, enquiryId, status),
    onSuccess: invalidate,
  });

  const assignMutation = useMutation({
    mutationFn: ({ enquiryId, userId }: { enquiryId: string; userId: string | null }) =>
      assignEnquiryToStaff(collegeSlug, enquiryId, userId),
    onSuccess: invalidate,
  });

  const replyMutation = useMutation({
    mutationFn: ({
      enquiryId,
      responseType,
      body,
    }: {
      enquiryId: string;
      responseType: 'PUBLIC' | 'INTERNAL_NOTE';
      body: string;
    }) => addEnquiryResponse(collegeSlug, enquiryId, responseType, body),
    onSuccess: async () => {
      setReplyBody('');
      setReplyError(null);
      await invalidate();
    },
  });

  const activeError =
    (statusMutation.error instanceof Error && statusMutation.error.message) ||
    (assignMutation.error instanceof Error && assignMutation.error.message) ||
    (replyMutation.error instanceof Error && replyMutation.error.message) ||
    null;

  const enquiryItems = listQuery.data?.items ?? [];
  const currentPage = listQuery.data?.page ?? page;
  const totalPages = Math.max(1, listQuery.data?.totalPages ?? 1);
  const dash = dashboardQuery.data;

  const statusTabs: ReadonlyArray<{ value: string; label: string; count?: number }> = [
    { value: '', label: 'All', count: dash?.totalEnquiries },
    { value: 'IN_REVIEW', label: 'In Review', count: dash?.inReviewEnquiries },
    { value: 'RESPONDED', label: 'Responded', count: dash?.respondedEnquiries },
    { value: 'RECEIVED', label: 'Pending', count: dash?.receivedEnquiries },
    { value: 'RESOLVED', label: 'Resolved', count: dash?.resolvedOrClosedEnquiries },
  ];

  const handleNewResponseClick = () => {
    setReplyType('PUBLIC');
    setReplyError(null);
    if (selectedId) {
      replyTextareaRef.current?.focus();
      return;
    }
    const candidate =
      enquiryItems.find((e) => e.status === 'IN_REVIEW' || e.status === 'RECEIVED') ??
      enquiryItems[0];
    if (candidate) {
      setSelectedId(candidate.enquiryId);
      setNextStatus(candidate.status);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admissions Queue"
        badge={
          <Badge variant="primary" size="sm">
            {listQuery.data ? `${String(listQuery.data.totalElements)} Total` : collegeSlug}
          </Badge>
        }
        title={heading}
        description={description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {eligibleMemberships.length > 1 && (
              <Select
                aria-label="Active college workspace"
                size="sm"
                value={collegeSlug}
                onChange={(e) => {
                  setSelectedCollegeId(e.target.value);
                  setPage(0);
                  setSelectedId(null);
                }}
              >
                {eligibleMemberships.map((m) => (
                  <option key={m.collegeId} value={m.collegeId}>
                    {m.collegeName} ({m.role})
                  </option>
                ))}
              </Select>
            )}
            <Button
              type="button"
              size="md"
              disabled={enquiryItems.length === 0}
              onClick={handleNewResponseClick}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Response</span>
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Status quick filters" className="flex flex-wrap gap-2">
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value || 'ALL'}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(0);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'border border-border bg-surface text-muted-foreground hover:border-primary-tint-border hover:bg-primary-tint/55 hover:text-primary-strong'
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-surface-subtle text-foreground'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          aria-label="Search enquiries"
          placeholder="Search enquiries..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <Select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All Statuses</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All Categories</option>
          {ENQUIRY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface-subtle px-3 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            checked={unassignedOnly}
            className="accent-primary"
            onChange={(e) => {
              setUnassignedOnly(e.target.checked);
              setPage(0);
            }}
          />
          <span>Unassigned only</span>
        </label>
      </Card>

      {listQuery.isLoading ? (
        <LoadingIndicator variant="panel" label="Loading enquiry queue..." />
      ) : listQuery.isError ? (
        <ErrorState
          title="Could not load enquiries"
          message="Unable to fetch college enquiries."
          onRetry={() => {
            void listQuery.refetch();
          }}
        />
      ) : enquiryItems.length === 0 ? (
        <EmptyState
          title="No matching enquiries"
          description="Try clearing your filters or check back when new enquiries arrive."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div
            className={
              selectedId ? 'min-w-0 space-y-3 lg:col-span-6' : 'min-w-0 space-y-3 lg:col-span-12'
            }
          >
            <Card className="overflow-hidden">
              {isMobileViewport ? (
                <div className="divide-y divide-border">
                  {enquiryItems.map((item) => {
                    const isSelected = selectedId === item.enquiryId;
                    return (
                      <div
                        key={item.enquiryId}
                        className={`space-y-3 p-4 transition-colors ${
                          isSelected ? 'bg-primary-tint/35' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[11px] font-semibold text-primary">
                              {item.category}
                            </span>
                            <p className="mt-0.5 line-clamp-2 text-sm font-medium text-foreground">
                              {item.question}
                            </p>
                          </div>
                          <Badge variant={getStatusBadgeVariant(item.status)}>{item.status}</Badge>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {item.studentName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.studentEmail} · {formatSubmittedDate(item.receivedAt)}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant={isSelected ? 'secondary' : 'outline'}
                            onClick={() => {
                              setSelectedId(item.enquiryId);
                              setNextStatus(item.status);
                              setReplyError(null);
                            }}
                          >
                            Triage
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-surface-subtle/80 text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Subject</th>
                        <th className="px-4 py-3">Student</th>
                        <th className="hidden px-4 py-3 sm:table-cell">Submitted On</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="hidden px-4 py-3 md:table-cell">Assigned To</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {enquiryItems.map((item) => {
                        const isSelected = selectedId === item.enquiryId;
                        return (
                          <tr
                            key={item.enquiryId}
                            className={`transition-colors ${
                              isSelected ? 'bg-primary-tint/35' : 'hover:bg-surface-subtle/60'
                            }`}
                          >
                            <td className="max-w-xs px-4 py-3.5 align-top">
                              <p className="line-clamp-2 font-medium text-foreground">
                                {item.question}
                              </p>
                              <span className="mt-1 inline-block text-[11px] font-semibold text-primary">
                                {item.category}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 align-top">
                              <p className="font-semibold text-foreground">{item.studentName}</p>
                              <p className="text-xs text-muted-foreground">{item.studentEmail}</p>
                            </td>
                            <td className="hidden whitespace-nowrap px-4 py-3.5 align-top text-xs text-muted-foreground sm:table-cell">
                              {formatSubmittedDate(item.receivedAt)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 align-top">
                              <Badge variant={getStatusBadgeVariant(item.status)}>
                                {item.status}
                              </Badge>
                            </td>
                            <td className="hidden whitespace-nowrap px-4 py-3.5 align-top text-xs text-muted-foreground md:table-cell">
                              {item.assignedToName ? item.assignedToName : 'Unassigned'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                              <Button
                                size="sm"
                                variant={isSelected ? 'secondary' : 'outline'}
                                onClick={() => {
                                  setSelectedId(item.enquiryId);
                                  setNextStatus(item.status);
                                  setReplyError(null);
                                }}
                              >
                                Triage
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {`Page ${String(currentPage + 1)} of ${String(totalPages)}`}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={currentPage <= 0 || listQuery.isFetching}
                  onClick={() => {
                    setPage((prev) => Math.max(0, prev - 1));
                  }}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={currentPage + 1 >= totalPages || listQuery.isFetching}
                  onClick={() => {
                    setPage((prev) => prev + 1);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>

          {selectedId && (
            <Card className="min-w-0 p-6 lg:col-span-6">
              {detailQuery.isLoading ? (
                <LoadingIndicator variant="panel" label="Loading enquiry detail..." />
              ) : detailQuery.isError || !detailQuery.data ? (
                <ErrorState
                  title="Failed to load detail"
                  message="Could not load enquiry details."
                  onRetry={() => {
                    void detailQuery.refetch();
                  }}
                />
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-foreground">
                        {detailQuery.data.studentName}
                      </h2>
                      <p className="break-all text-xs text-muted-foreground">
                        {detailQuery.data.studentEmail} · {detailQuery.data.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={getStatusBadgeVariant(detailQuery.data.status)}>
                        {detailQuery.data.status}
                      </Badge>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label="Close triage drawer"
                        onClick={() => {
                          setSelectedId(null);
                        }}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-surface-subtle p-4">
                    <p className="text-sm leading-relaxed text-foreground">
                      {detailQuery.data.question}
                    </p>
                  </div>

                  {activeError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                    >
                      {activeError}
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="triage-status"
                        className="text-xs font-semibold text-foreground"
                      >
                        Workflow Status
                      </label>
                      <div className="flex gap-2">
                        <Select
                          id="triage-status"
                          value={nextStatus}
                          onChange={(e) => {
                            setNextStatus(e.target.value);
                          }}
                        >
                          {ENQUIRY_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </Select>
                        <Button
                          size="md"
                          onClick={() => {
                            statusMutation.mutate({ enquiryId: selectedId, status: nextStatus });
                          }}
                          isLoading={statusMutation.isPending}
                        >
                          Update
                        </Button>
                      </div>
                    </div>

                    {isCollegeAdmin && (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="triage-assign"
                          className="text-xs font-semibold text-foreground"
                        >
                          Assigned Staff
                        </label>
                        <Select
                          id="triage-assign"
                          value={detailQuery.data.assignedToUserId ?? ''}
                          onChange={(e) => {
                            assignMutation.mutate({
                              enquiryId: selectedId,
                              userId: e.target.value || null,
                            });
                          }}
                        >
                          <option value="">Unassigned</option>
                          {(membersQuery.data ?? []).map((m) => (
                            <option key={m.userId} value={m.userId}>
                              {m.fullName} ({m.role})
                            </option>
                          ))}
                        </Select>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-muted-foreground">
                      Conversation &amp; Internal Notes
                    </h3>
                    {detailQuery.data.responses.length === 0 ? (
                      <p className="rounded-xl border border-border bg-surface-subtle p-3 text-xs text-muted-foreground">
                        No replies or notes yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {detailQuery.data.responses.map((r) => (
                          <div
                            key={r.responseId}
                            className={`rounded-xl border p-3.5 text-sm ${
                              r.responseType === 'INTERNAL_NOTE'
                                ? 'border-amber-200 bg-amber-50'
                                : 'border-primary-tint-border bg-primary-tint/45'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                              <span className="font-semibold text-foreground">
                                {r.authorName} ({r.responseType})
                              </span>
                              <span>{new Date(r.createdAt).toLocaleString()}</span>
                            </div>
                            <p className="mt-1.5 text-foreground">{r.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = replyBody.trim();
                      if (trimmed.length < 2) {
                        setReplyError('Please enter at least 2 characters for your reply or note.');
                        return;
                      }
                      setReplyError(null);
                      replyMutation.mutate({
                        enquiryId: selectedId,
                        responseType: replyType,
                        body: trimmed,
                      });
                    }}
                    className="space-y-3 border-t border-border pt-4"
                  >
                    <div className="flex items-center gap-3">
                      <Select
                        aria-label="Response type"
                        value={replyType}
                        onChange={(e) => {
                          setReplyType(e.target.value as 'PUBLIC' | 'INTERNAL_NOTE');
                        }}
                      >
                        <option value="PUBLIC">Official Reply (Visible to Student)</option>
                        <option value="INTERNAL_NOTE">Internal Staff Note (Private)</option>
                      </Select>
                    </div>
                    <Textarea
                      ref={replyTextareaRef}
                      aria-label="Reply or note body"
                      rows={3}
                      placeholder="Write an official reply or internal staff note..."
                      value={replyBody}
                      error={replyError ?? undefined}
                      onChange={(e) => {
                        const nextValue = e.target.value;
                        setReplyBody(nextValue);
                        if (replyError && nextValue.trim().length >= 2) {
                          setReplyError(null);
                        }
                      }}
                    />
                    <Button type="submit" isLoading={replyMutation.isPending}>
                      {replyType === 'PUBLIC' ? 'Send Official Reply' : 'Save Internal Note'}
                    </Button>
                  </form>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
