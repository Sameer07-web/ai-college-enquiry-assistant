import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Bookmark,
  Bot,
  Building2,
  CheckCircle2,
  FolderLock,
  GitCompare,
  GraduationCap,
  HelpCircle,
  MessageSquare,
  MessageSquarePlus,
  MessageSquareText,
  Wallet,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/features/auth/useAuth';
import { formatCountLabel, formatProfileDate } from '@/features/colleges/collegeDisplay';
import { fetchChatHistory, fetchConversationDetail } from '@/services/api/chatApi';
import {
  fetchActiveColleges,
  fetchSavedColleges,
  fetchStudentDashboard,
} from '@/services/api/studentApi';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

const CATEGORY_ICON_STYLES: Record<
  string,
  { icon: typeof MessageSquareText; containerClass: string }
> = {
  ADMISSIONS: {
    icon: GraduationCap,
    containerClass: 'border-primary/20 bg-primary-tint text-primary-strong',
  },
  FEES: {
    icon: Wallet,
    containerClass: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  SCHOLARSHIPS: {
    icon: BookOpen,
    containerClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  HOSTEL: {
    icon: Building2,
    containerClass: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  COURSES: {
    icon: BookOpen,
    containerClass: 'border-primary/20 bg-primary-tint text-primary-strong',
  },
  GENERAL: {
    icon: HelpCircle,
    containerClass: 'border-border bg-surface-subtle text-muted-foreground',
  },
};

function getCategoryStyle(category: string) {
  return (
    CATEGORY_ICON_STYLES[category.trim().toUpperCase()] ?? {
      icon: MessageSquareText,
      containerClass: 'border-primary/20 bg-primary-tint text-primary-strong',
    }
  );
}

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function formatEnquiryDate(receivedAt: string): string | null {
  const parsed = new Date(receivedAt);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return shortDateFormatter.format(parsed);
}

export function StudentDashboardPage() {
  const { user } = useAuth();
  const dashboardQuery = useQuery({
    queryKey: ['student', 'dashboard'],
    queryFn: fetchStudentDashboard,
  });

  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
  });

  const savedCollegesQuery = useQuery({
    queryKey: ['student', 'saved-colleges'],
    queryFn: fetchSavedColleges,
    enabled: (dashboardQuery.data?.savedCollegesCount ?? 0) > 0,
  });

  const chatHistoryQuery = useQuery({
    queryKey: ['chat', 'history'],
    queryFn: fetchChatHistory,
    enabled: (dashboardQuery.data?.aiChatsCount ?? 0) > 0,
  });

  const latestConversationId = chatHistoryQuery.data?.[0]?.conversationId;
  const latestConversationQuery = useQuery({
    queryKey: ['chat', 'history-detail', latestConversationId],
    queryFn: () => {
      if (!latestConversationId) {
        return Promise.reject(new Error('No recent conversation is available'));
      }
      return fetchConversationDetail(latestConversationId);
    },
    enabled: Boolean(latestConversationId),
  });

  const collegeNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const college of activeCollegesQuery.data ?? []) {
      map.set(college.collegeId, college.name);
    }
    return map;
  }, [activeCollegesQuery.data]);

  if (dashboardQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading student dashboard..." />;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <ErrorState
        title="Could not load dashboard"
        message="Unable to fetch your student summary right now."
        onRetry={() => {
          void dashboardQuery.refetch();
        }}
      />
    );
  }

  const data = dashboardQuery.data;
  const studentName = user?.fullName.trim() || 'Student';

  const kpiCards = [
    {
      label: 'Total Enquiries',
      value: data.totalEnquiries,
      to: '/student/enquiries',
      icon: MessageSquareText,
      iconTone: 'border-primary/20 bg-primary-tint text-primary-strong',
    },
    {
      label: 'Official Replies',
      value: data.respondedEnquiriesCount,
      to: '/student/enquiries?status=RESPONDED',
      icon: CheckCircle2,
      iconTone: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Saved Colleges',
      value: data.savedCollegesCount,
      to: '/student/saved-colleges',
      icon: Bookmark,
      iconTone: 'border-amber-200 bg-amber-50 text-amber-700',
    },
    {
      label: 'AI Conversations',
      value: data.aiChatsCount,
      to: '/student/chat-history',
      icon: MessageSquare,
      iconTone: 'border-primary/20 bg-primary-tint text-primary-strong',
    },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Workspace Context Header */}
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--color-violet)]/15 bg-hero-mesh p-6 shadow-sm sm:flex-row sm:items-end sm:p-8">
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-semibold text-[var(--color-royal-purple)]">Student Workspace</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl">
            Student Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Admissions enquiries, saved institutions, and AI guidance overview for {studentName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data.unreadNotificationsCount > 0 && (
            <Link
              to="/student/enquiries"
              className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-primary/20 bg-primary-tint px-3.5 text-xs font-medium text-primary-strong transition-colors hover:bg-primary-tint-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Bell className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span>{formatCountLabel(data.unreadNotificationsCount, 'unread update')}</span>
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

      {/* Interactive KPI Grid */}
      <section aria-label="Account summary metrics">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {kpiCards.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.label}
                to={kpi.to}
                className="group flex flex-col justify-between gap-3 rounded-2xl border border-border bg-white p-4 shadow-card transition-colors hover:border-primary/35 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${kpi.iconTone}`}
                  >
                    <Icon className="h-4.5 w-4.5" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-muted-foreground opacity-70 transition-opacity group-hover:text-primary group-hover:opacity-100"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </div>
                <div className="space-y-0.5">
                  <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-3xl">
                    {kpi.value}
                  </p>
                  <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                    {kpi.label}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <Card className="flex min-w-0 flex-col border-border p-5 shadow-card sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Recent Enquiries
              </h2>
              <p className="text-xs text-muted-foreground">
                {formatCountLabel(data.openEnquiries, 'active institutional thread')}
              </p>
            </div>
            <Link
              to="/student/enquiries"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium text-primary transition-colors hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          {data.recentEnquiries.length === 0 ? (
            <EmptyState
              title="No enquiries yet"
              description="Submit an enquiry to a college admissions team and track official replies here."
              action={
                <Link
                  to="/enquiries/new"
                  className={buttonVariants({
                    variant: 'secondary',
                    size: 'md',
                    className: 'min-h-10',
                  })}
                >
                  Ask a question
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-border">
              {data.recentEnquiries.map((enquiry) => {
                const { icon: CategoryIcon, containerClass } = getCategoryStyle(enquiry.category);
                const formattedDate = formatEnquiryDate(enquiry.receivedAt);
                const collegeDisplay = collegeNameMap.get(enquiry.collegeId) ?? enquiry.collegeId;

                return (
                  <Link
                    key={enquiry.enquiryId}
                    to={`/student/enquiries?enquiryId=${encodeURIComponent(enquiry.enquiryId)}`}
                    className="-mx-2.5 flex min-h-11 items-start justify-between gap-3 rounded-xl px-2.5 py-3.5 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${containerClass}`}
                      >
                        <CategoryIcon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="line-clamp-2 wrap-break-word text-sm font-semibold text-foreground sm:line-clamp-1">
                          {enquiry.question}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          <p className="truncate">
                            {collegeDisplay} · {enquiry.category}
                          </p>
                          {formattedDate && (
                            <span className="shrink-0 font-mono text-xs text-muted-foreground">
                              {formattedDate}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <Badge
                      variant={getStatusBadgeVariant(enquiry.status)}
                      size="sm"
                      className="shrink-0"
                    >
                      {enquiry.status}
                    </Badge>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          {/* Focused AI Conversation Launcher */}
          <section
            aria-labelledby="dashboard-ai-launcher-heading"
            className="space-y-4 rounded-2xl border border-primary/20 bg-white p-5 shadow-card sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-tint text-primary-strong"
              >
                <Bot className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div className="space-y-1">
                <h2
                  id="dashboard-ai-launcher-heading"
                  className="text-base font-semibold text-foreground sm:text-lg"
                >
                  AI Knowledge Assistant
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Question verified college prospectuses, fee schedules, and hostel policies with
                  page-level citations.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/chat"
                className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span>Start Chat</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
              <Link
                to="/student/chat-history"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-border bg-surface-subtle px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span>Past Threads</span>
              </Link>
            </div>
          </section>

          {/* Quick Actions */}
          <Card className="min-w-0 border-border p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold tracking-tight text-foreground">
              Quick Actions
            </h2>
            <div className="space-y-2">
              <Link
                to="/colleges"
                className="group flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary-tint/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary-strong">
                    <Building2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">
                      Explore Colleges
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      Browse verified institutional profiles
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/student/saved-colleges"
                className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary-tint/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                    <Bookmark className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">
                      Saved Colleges
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      Manage and compare shortlisted campuses
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/colleges/compare"
                className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary-tint/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary-strong">
                    <GitCompare className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">
                      Compare Colleges
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      Evaluate programs and fee schedules side by side
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/student/documents"
                className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary-tint/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                    <FolderLock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">
                      Personal Vault
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      Manage private admission documents
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="min-w-0 space-y-4 p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">Saved colleges</h2>
              <p className="text-xs text-muted-foreground">Your shortlisted institutions</p>
            </div>
            <Link
              to="/student/saved-colleges"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium text-primary transition-colors hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {data.savedCollegesCount === 0 || savedCollegesQuery.data?.length === 0 ? (
            <EmptyState
              title="No saved colleges yet"
              description="Save colleges from the directory to keep your shortlist in one place."
              action={
                <Link
                  to="/colleges"
                  className={buttonVariants({ variant: 'secondary', size: 'md' })}
                >
                  Explore colleges
                </Link>
              }
            />
          ) : savedCollegesQuery.isLoading ? (
            <p role="status" className="py-4 text-sm text-muted-foreground">
              Loading saved colleges...
            </p>
          ) : savedCollegesQuery.isError ? (
            <ErrorState
              title="Could not load saved colleges"
              message="Your saved-college list is temporarily unavailable."
              onRetry={() => {
                void savedCollegesQuery.refetch();
              }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {(savedCollegesQuery.data ?? []).slice(0, 3).map((college) => (
                <li key={college.collegeId}>
                  <Link
                    to={`/colleges/${encodeURIComponent(college.collegeId)}`}
                    className="flex min-h-14 items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {college.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Saved {formatProfileDate(college.savedAt)}
                      </span>
                    </span>
                    <Badge variant={getStatusBadgeVariant(college.status)} size="sm">
                      {college.status}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="min-w-0 space-y-4 p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">Recent AI answer</h2>
              <p className="text-xs text-muted-foreground">
                Latest response and source details from your conversation history
              </p>
            </div>
            <Link
              to="/student/chat-history"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium text-primary transition-colors hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>Chat history</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {data.aiChatsCount === 0 || chatHistoryQuery.data?.length === 0 ? (
            <EmptyState
              title="No AI conversations yet"
              description="Start a conversation to get answers grounded in participating colleges' published information."
              action={
                <Link to="/chat" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
                  Open AI assistant
                </Link>
              }
            />
          ) : chatHistoryQuery.isLoading ? (
            <p role="status" className="py-4 text-sm text-muted-foreground">
              Loading recent AI answer...
            </p>
          ) : chatHistoryQuery.isError ? (
            <ErrorState
              title="Could not load recent AI answer"
              message="Conversation history is temporarily unavailable."
              onRetry={() => {
                void chatHistoryQuery.refetch();
              }}
            />
          ) : latestConversationQuery.isLoading ? (
            <p role="status" className="py-4 text-sm text-muted-foreground">
              Loading recent AI answer...
            </p>
          ) : latestConversationQuery.isError ? (
            <ErrorState
              title="Could not load recent AI answer"
              message="The latest conversation details are temporarily unavailable."
              onRetry={() => {
                void latestConversationQuery.refetch();
              }}
            />
          ) : (
            (() => {
              const latestMessage = latestConversationQuery.data?.messages.slice(-1)[0];
              if (!latestMessage || !latestConversationQuery.data) {
                return (
                  <EmptyState
                    title="No recent answer available"
                    description="Open chat history to review your saved conversations."
                  />
                );
              }

              return (
                <div className="space-y-3">
                  <div className="rounded-xl border border-border bg-surface-subtle p-4">
                    <p className="text-xs font-medium text-muted-foreground">Question</p>
                    <p className="mt-1 text-sm font-medium text-foreground">
                      {latestMessage.question}
                    </p>
                    <div className="mt-3 border-t border-border pt-3">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <p className="text-xs font-medium text-muted-foreground">Answer</p>
                        {latestMessage.abstained && (
                          <Badge variant="warning" size="sm">
                            Insufficient information
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-foreground">
                        {latestMessage.answer}
                      </p>
                    </div>
                  </div>

                  {latestMessage.citations.length > 0 ? (
                    <div className="space-y-2">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-primary-strong">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        Sources returned with this answer
                      </p>
                      <ul className="space-y-1.5">
                        {latestMessage.citations.map((citation) => (
                          <li
                            key={`${citation.documentId}:${citation.chunkId}:${String(citation.pageNumber)}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs"
                          >
                            <span className="min-w-0 truncate font-medium text-foreground">
                              {citation.documentName}
                            </span>
                            <span className="shrink-0 font-mono text-muted-foreground">
                              Page {citation.pageNumber}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No source citations were returned for this answer.
                    </p>
                  )}

                  <Link
                    to={`/chat?conversationId=${encodeURIComponent(latestConversationQuery.data.conversationId)}&collegeSlug=${encodeURIComponent(latestConversationQuery.data.collegeId)}`}
                    className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-border bg-white px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Continue conversation
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              );
            })()
          )}
        </Card>
      </div>
    </div>
  );
}
