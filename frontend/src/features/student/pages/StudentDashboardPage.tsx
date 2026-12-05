import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Building2,
  CheckCircle2,
  FolderLock,
  GraduationCap,
  HelpCircle,
  MessageSquarePlus,
  MessageSquareText,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';
import aiBotIllustration from '@/assets/ai-assistant-bot.svg';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/features/auth/useAuth';
import { fetchStudentDashboard } from '@/services/api/studentApi';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

const CATEGORY_ICON_STYLES: Record<
  string,
  { icon: typeof MessageSquareText; containerClass: string }
> = {
  ADMISSIONS: {
    icon: GraduationCap,
    containerClass: 'border-primary-tint-border bg-primary-tint text-primary',
  },
  FEES: {
    icon: Wallet,
    containerClass: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  SCHOLARSHIPS: {
    icon: Sparkles,
    containerClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  HOSTEL: {
    icon: Building2,
    containerClass: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  COURSES: {
    icon: BookOpen,
    containerClass: 'border-violet-200 bg-violet-50 text-violet-700',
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
      containerClass: 'border-primary-tint-border bg-primary-tint text-primary',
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
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['student', 'dashboard'],
    queryFn: fetchStudentDashboard,
  });

  if (isLoading) {
    return <LoadingIndicator variant="panel" label="Loading student dashboard..." />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Could not load dashboard"
        message="Unable to fetch your student summary right now."
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  const studentName = user?.fullName.trim() || 'Student';
  const responsesCount = data.respondedEnquiriesCount;
  const aiChatsCount = data.aiChatsCount;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Portal"
        title={
          <>
            Assalamu Alaikum, {studentName} 👋
            <span className="sr-only"> — Student Dashboard</span>
          </>
        }
        description="Here's your enquiry activity and saved colleges."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {data.unreadNotificationsCount > 0 && (
              <Badge variant="primary" size="md">
                {data.unreadNotificationsCount} Unread Update(s)
              </Badge>
            )}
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

      <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
        <Card className="flex h-full items-center gap-3.5 p-4 transition-shadow hover:shadow-md sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
            <MessageSquareText className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
              {data.totalEnquiries}
            </p>
            <p className="truncate text-xs font-medium text-muted-foreground">My Enquiries</p>
          </div>
        </Card>

        <Card className="flex h-full items-center gap-3.5 p-4 transition-shadow hover:shadow-md sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
              {responsesCount}
            </p>
            <p className="truncate text-xs font-medium text-muted-foreground">Responses</p>
          </div>
        </Card>

        <Card className="flex h-full items-center gap-3.5 p-4 transition-shadow hover:shadow-md sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
              {data.savedCollegesCount}
            </p>
            <p className="truncate text-xs font-medium text-muted-foreground">Saved Colleges</p>
          </div>
        </Card>

        <Card className="flex h-full items-center gap-3.5 p-4 transition-shadow hover:shadow-md sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-violet-700">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
              {aiChatsCount}
            </p>
            <p className="truncate text-xs font-medium text-muted-foreground">AI Chats</p>
          </div>
        </Card>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <Card className="flex min-w-0 flex-col p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Recent Enquiries
              </h2>
              <p className="text-xs text-muted-foreground">
                Latest institutional threads ({data.openEnquiries} active)
              </p>
            </div>
            <Link
              to="/student/enquiries"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-primary transition-colors hover:bg-primary-tint/50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {data.recentEnquiries.length === 0 ? (
            <EmptyState
              title="No enquiries yet"
              description="Submit an enquiry to a college and track replies here."
              action={
                <Link
                  to="/enquiries/new"
                  className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                >
                  Ask a question
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-border/80">
              {data.recentEnquiries.map((enquiry) => {
                const { icon: CategoryIcon, containerClass } = getCategoryStyle(enquiry.category);
                const formattedDate = formatEnquiryDate(enquiry.receivedAt);

                return (
                  <Link
                    key={enquiry.enquiryId}
                    to={`/student/enquiries?enquiryId=${encodeURIComponent(enquiry.enquiryId)}`}
                    className="-mx-2.5 flex items-start justify-between gap-3 rounded-xl px-2.5 py-3.5 transition-colors hover:bg-primary-tint/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${containerClass}`}
                      >
                        <CategoryIcon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 wrap-break-word text-sm font-semibold text-foreground sm:line-clamp-1">
                          {enquiry.question}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          <p className="truncate">
                            {enquiry.collegeId} · {enquiry.category}
                          </p>
                          {formattedDate && (
                            <span className="shrink-0 text-[11px] text-muted-foreground/80">
                              • {formattedDate}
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
          <section className="relative min-w-0 overflow-hidden rounded-2xl bg-primary bg-linear-to-br from-accent via-primary to-primary-strong p-5 text-primary-foreground shadow-primary sm:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-white/10 blur-xl"
            />
            <div className="relative flex flex-col gap-4 min-[440px]:flex-row min-[440px]:items-center min-[440px]:justify-between">
              <div className="min-w-0 flex-1 space-y-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Verified Knowledge Base</span>
                </span>
                <h2 className="text-lg font-bold tracking-tight sm:text-xl">
                  Ask the AI Assistant
                </h2>
                <p className="text-xs leading-relaxed text-white/85 sm:text-[13px]">
                  Get instant, accurate answers from verified college documents and prospectuses.
                </p>
                <div className="pt-1.5">
                  <Link
                    to="/chat"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-primary-strong shadow-xs transition-colors hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span>Start Chat</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <img
                src={aiBotIllustration}
                alt=""
                aria-hidden="true"
                className="h-24 w-24 shrink-0 self-end object-contain drop-shadow-md select-none min-[440px]:self-center sm:h-32 sm:w-32"
              />
            </div>
          </section>

          <Card className="min-w-0 p-5">
            <h2 className="mb-3 text-sm font-semibold tracking-tight text-foreground">
              Quick Actions
            </h2>
            <div className="space-y-2">
              <Link
                to="/colleges"
                className="group flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 transition-colors hover:border-primary-tint-border hover:bg-primary-tint/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary-tint-border bg-primary-tint text-primary">
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-foreground">
                      Explore Colleges
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      Browse verified campus profiles
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/student/saved-colleges"
                className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 transition-colors hover:border-primary-tint-border hover:bg-primary-tint/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-foreground">
                      Saved Colleges
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      Compare shortlisted institutions
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/student/documents"
                className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 transition-colors hover:border-primary-tint-border hover:bg-primary-tint/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                    <FolderLock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-foreground">
                      Personal Vault
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      Manage private admission documents
                    </span>
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
