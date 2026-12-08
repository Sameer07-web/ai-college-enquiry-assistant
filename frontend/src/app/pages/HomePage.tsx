import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpenCheck, Building2, FileText, MessagesSquare } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/useAuth';
import { fetchActiveColleges } from '@/services/api/studentApi';

const platformCapabilities = [
  {
    code: '01',
    icon: BookOpenCheck,
    title: 'Page-cited document answers',
    description:
      'Responses are synthesized from indexed college brochures, fee schedules, and policy handbooks with document names and page numbers.',
  },
  {
    code: '02',
    icon: Building2,
    title: 'Multi-College Isolation',
    description:
      'Each participating college operates inside a strictly isolated tenant boundary so fees, seats, and eligibility rules never mix across institutions.',
  },
  {
    code: '03',
    icon: MessagesSquare,
    title: 'Direct admissions escalation',
    description:
      'When published documents do not cover an edge case, the assistant abstains cleanly and directs students to trackable admissions enquiries.',
  },
] as const;

export function HomePage() {
  const { authStatus } = useAuth();
  const navigate = useNavigate();
  const [collegeSearch, setCollegeSearch] = useState('');
  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
  });

  const handleCollegeSearch = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = collegeSearch.trim();
    const search = query ? `?${new URLSearchParams({ query })}` : '';
    void navigate(`/colleges${search}`);
  };
  const activeColleges = activeCollegesQuery.data ?? [];

  return (
    <div className="space-y-16 pt-2 pb-12 sm:space-y-20 sm:pt-6 lg:space-y-24 lg:pt-8 lg:pb-16">
      {/* Asymmetric 5/7 Editorial Hero */}
      <section aria-labelledby="hero-heading">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-6 lg:col-span-5">
            <h1
              id="hero-heading"
              className="font-[family-name:var(--font-display)] text-[2.5rem] leading-[1.06] font-normal tracking-[-0.02em] text-foreground sm:text-[3.25rem] lg:text-[3.75rem]"
            >
              Verified college answers, cited to the source page
            </h1>

            <p className="max-w-[34rem] text-base leading-relaxed font-normal text-muted-foreground sm:text-lg">
              Explore participating institutions, compare programs and fee policies, and question
              official college PDFs with traceable citations and direct admissions follow-up.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/chat"
                className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-medium whitespace-nowrap text-white transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span>Ask AI Assistant</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
              <Link
                to="/colleges"
                className="inline-flex h-11 items-center rounded-[10px] border border-border bg-white px-5 text-sm font-medium whitespace-nowrap text-foreground transition-colors duration-150 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Explore Colleges
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative">
              <img
                src="/campus-hero.jpg"
                alt="University academic building surrounded by trees in clear daylight"
                width={1200}
                height={720}
                className="h-56 w-full rounded-2xl border border-border object-cover sm:h-72 lg:h-80"
              />

              <div className="relative mx-2 -mt-12 rounded-xl border border-border bg-white p-5 shadow-card sm:mx-6 sm:-mt-16 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <FileText
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-foreground">
                      Source-cited knowledge response
                    </span>
                  </div>
                  <span className="rounded-md border border-border bg-surface-subtle px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    Illustrative preview
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <p className="font-mono text-xs text-muted-foreground">
                    Query &mdash; &ldquo;How are tuition installments and hostel policies answered
                    for an active college?&rdquo;
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Answers draw strictly from verified PDF documents uploaded by the selected
                    college, attaching document citations to every factual claim or abstaining when
                    a figure is absent.
                  </p>
                </div>

                <div className="mt-4 flex flex-col gap-3 border-t border-border pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-subtle px-2.5 py-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                      Source document and page citations appear with supported answers
                    </span>
                  </div>

                  <Link
                    to="/chat"
                    className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-primary transition-colors duration-150 hover:text-primary-strong hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span>Open AI Assistant</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="active-colleges-heading"
        className="space-y-6 border-t border-border pt-12 lg:pt-16"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-xs text-muted-foreground">College discovery</p>
            <h2
              id="active-colleges-heading"
              className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl"
            >
              Explore active colleges
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Browse institutions currently published in the college directory.
            </p>
          </div>
          <form
            role="search"
            onSubmit={handleCollegeSearch}
            className="flex w-full max-w-xl flex-col gap-2 sm:flex-row"
          >
            <Input
              type="search"
              aria-label="Search colleges"
              placeholder="Search colleges"
              value={collegeSearch}
              onChange={(event) => {
                setCollegeSearch(event.target.value);
              }}
              className="min-w-0 flex-1"
            />
            <Button type="submit" className="shrink-0">
              Search
            </Button>
          </form>
        </div>

        {activeCollegesQuery.isLoading ? (
          <div
            role="status"
            aria-label="Loading active colleges"
            className="grid gap-4 sm:grid-cols-3"
          >
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-24 rounded-xl border border-border bg-surface" />
            ))}
          </div>
        ) : activeCollegesQuery.isError ? (
          <ErrorState
            title="Could not load active colleges"
            message="The directory is temporarily unavailable. Try again."
            onRetry={() => {
              void activeCollegesQuery.refetch();
            }}
          />
        ) : activeColleges.length === 0 ? (
          <EmptyState
            title="No active colleges published yet"
            description="Participating colleges will appear here when available."
          />
        ) : (
          <ul aria-label="Active colleges" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeColleges.slice(0, 3).map((college) => (
              <li key={college.collegeId}>
                <Link
                  to={`/colleges/${encodeURIComponent(college.collegeId)}`}
                  className="flex min-h-24 items-center justify-between gap-4 rounded-xl border border-border bg-white p-5 transition-colors hover:border-primary/35 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Building2
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {college.name}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        Active college
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}

        <Link
          to="/colleges"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary-strong hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Browse all colleges
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </Link>
      </section>

      {/* Capabilities / Editorial Breakdown */}
      <section
        id="about"
        aria-labelledby="capabilities-heading"
        className="space-y-8 border-t border-border pt-12 lg:pt-16"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h2
              id="capabilities-heading"
              className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl"
            >
              AI College Enquiry Assistant for prospective students and admissions teams
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Built for verifiable retrieval, clear institutional boundaries, and structured enquiry
              follow-up across colleges.
            </p>
          </div>
          <Link
            to="/colleges/compare"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary transition-colors duration-150 hover:text-primary-strong hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>Compare active colleges</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {platformCapabilities.map((item) => {
            const Icon = item.icon;
            return (
              <section
                key={item.code}
                className="flex flex-col justify-between rounded-2xl border border-border bg-white p-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <Icon className="h-4.5 w-4.5" strokeWidth={1.5} aria-hidden="true" />
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {item.code}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-base font-semibold tracking-tight text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </section>

      {/* Role & Enquiry Pathways */}
      <section
        aria-labelledby="pathways-heading"
        className="space-y-8 border-t border-border pt-12 lg:pt-16"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h2
              id="pathways-heading"
              className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl"
            >
              Enquiries and role portals
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Submit and track admissions enquiries directly or enter your role workspace.
            </p>
          </div>
          {authStatus === 'unauthenticated' && (
            <Link
              to="/login"
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary transition-colors duration-150 hover:text-primary-strong hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>Sign in to portal</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-white p-6">
            <div className="space-y-2">
              <p className="font-mono text-xs text-muted-foreground">Students</p>
              <h3 className="text-base font-semibold text-foreground">
                Student Portal &amp; Enquiries
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Submit admissions questions to verified institutions, track status updates with
                private tokens, or manage saved colleges.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-border pt-4 text-xs font-medium">
              <Link
                to="/enquiries/new"
                className="text-primary transition-colors duration-150 hover:text-primary-strong hover:underline"
              >
                Submit Enquiry
              </Link>
              <Link
                to="/enquiries/track"
                className="text-muted-foreground transition-colors duration-150 hover:text-foreground hover:underline"
              >
                Track Enquiry
              </Link>
              <Link
                to="/student/dashboard"
                className="text-muted-foreground transition-colors duration-150 hover:text-foreground hover:underline"
              >
                Student Portal
              </Link>
            </div>
          </div>

          <Link
            to="/admin/dashboard"
            className="group flex flex-col justify-between rounded-2xl border border-border bg-white p-6 transition-colors duration-150 hover:border-border-strong hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <div className="space-y-2">
              <p className="font-mono text-xs text-muted-foreground">Institutions</p>
              <h3 className="text-base font-semibold text-foreground">College Admin Console</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Manage incoming student enquiries, assign admissions counselors, upload official
                PDFs, and inspect enquiry analytics.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 border-t border-border pt-4 text-xs font-medium text-muted-foreground group-hover:text-primary">
              <span>Open admin workspace</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/platform"
            className="group flex flex-col justify-between rounded-2xl border border-border bg-white p-6 transition-colors duration-150 hover:border-border-strong hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <div className="space-y-2">
              <p className="font-mono text-xs text-muted-foreground">Platform Ops</p>
              <h3 className="text-base font-semibold text-foreground">Platform Governance</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Approve institution onboarding, monitor tenant quotas, review support escalations,
                and evaluate RAG retrieval quality.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 border-t border-border pt-4 text-xs font-medium text-muted-foreground group-hover:text-primary">
              <span>Open platform console</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
