import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  GitCompare,
  GraduationCap,
  HelpCircle,
  MapPin,
  MessagesSquare,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { lazy, Suspense, useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import heroWaveSvg from '@/assets/backgrounds/hero-wave.svg';
import meshGlowSvg from '@/assets/backgrounds/mesh-glow.svg';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
const Hero3DScene = lazy(() =>
  import('@/components/home/Hero3DScene').then((m) => ({ default: m.Hero3DScene })),
);
import {
  MotionReveal,
  StaggerContainer,
  StaggerItem,
  Tilt3DCard,
} from '@/components/motion/MotionPrimitives';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  WatermelonSpotlightCard,
} from '@/components/ui/WatermelonPrimitives';
import { ContinuousTabs } from '@/components/watermelon/continuous-tabs';
import { listPublicCatalog } from '@/features/colleges/publicCatalogApi';
import { fetchActiveColleges } from '@/services/api/studentApi';

const howItWorksSteps = [
  {
    step: '01',
    icon: Compass,
    title: 'Discover',
    description:
      'Browse verified colleges and universities with official program lists, locations, and accreditation details.',
    accent: 'from-[var(--color-violet)] to-[var(--color-indigo)]',
  },
  {
    step: '02',
    icon: GitCompare,
    title: 'Compare',
    description:
      'Place institutions side by side to review courses, 2025–26 tuition schedules, and eligibility criteria clearly.',
    accent: 'from-[var(--color-indigo)] to-[var(--color-cyan)]',
  },
  {
    step: '03',
    icon: CheckCircle2,
    title: 'Decide',
    description:
      'Ask the AI Admission Guide grounded questions and submit trackable enquiries directly to admissions teams.',
    accent: 'from-[var(--color-coral)] to-[var(--color-warm-yellow)]',
  },
] as const;

const courseCategories = [
  {
    title: 'Engineering & Technology',
    subtitle: 'B.Tech in Computer Science, ECE, IT & AI',
    query: 'Engineering',
    icon: GraduationCap,
    badge: 'B.Tech / B.E.',
  },
  {
    title: 'Law & Legal Studies',
    subtitle: 'Integrated BA LLB (Hons.) & LL.M. programs',
    query: 'Law',
    icon: BookOpen,
    badge: 'BA LLB / LL.M.',
  },
  {
    title: 'Multidisciplinary Universities',
    subtitle: 'Central & state universities across sciences and humanities',
    query: 'University',
    icon: Building2,
    badge: 'Central & State',
  },
] as const;

const suggestedQuestions = [
  'What is the 2025-26 B.Tech tuition fee at IIIT Hyderabad?',
  'Which engineering colleges offer Computer Science and AI&DS?',
  'What is the BA LLB fee at NALSAR Hyderabad?',
] as const;

const parentTrustPoints = [
  {
    icon: ShieldCheck,
    title: 'Verified official sources only',
    description:
      'Every institution profile, course, and fee schedule is tied to official college websites or government notifications.',
  },
  {
    icon: CheckCircle2,
    title: 'Honest when data is unavailable',
    description:
      'We never invent fees or admission promises. When a fee is not published yet, we clearly state that it is unavailable.',
  },
  {
    icon: MessagesSquare,
    title: 'Direct, trackable enquiries',
    description:
      'Families can save shortlisted colleges, ask follow-up questions, and track official responses in one place.',
  },
] as const;

const faqs = [
  {
    q: 'Where does the college and fee information come from?',
    a: 'All published college profiles, courses, and fee schedules are sourced from official institutional websites and government fee notifications.',
  },
  {
    q: 'Why do some colleges say "Fee information not available yet"?',
    a: 'We only display fee figures that have been verified for the relevant academic year. If an official fee is not yet published, we mark it unavailable rather than guessing.',
  },
  {
    q: 'Can I compare multiple colleges side by side?',
    a: 'Yes. Select up to four colleges from Explore Colleges to compare their courses, fees, locations, and verification status side by side.',
  },
] as const;

const bentoFeatures = [
  {
    icon: Compass,
    title: 'Multi-College Discovery',
    description: 'Explore verified institutions across regions with structured profiles.',
  },
  {
    icon: MessagesSquare,
    title: 'AI Enquiry Assistant',
    description: 'Ask natural-language questions and review grounded institutional answers.',
  },
  {
    icon: GitCompare,
    title: 'College Comparison',
    description: 'Compare courses, locations, and published fee schedules side by side.',
  },
  {
    icon: GraduationCap,
    title: 'Admission Information',
    description: 'Understand eligibility criteria, entrance exams, and counselling steps.',
  },
  {
    icon: BookOpen,
    title: 'Course Discovery',
    description: 'Browse undergraduate and postgraduate programs offered by each college.',
  },
  {
    icon: ShieldCheck,
    title: 'Centralized Enquiries',
    description: 'Submit and track official college enquiries from a single student portal.',
  },
] as const;

const previewTopics = [
  {
    id: 'admissions',
    label: 'Admissions',
    question: 'What is the admission process for B.Tech CSE?',
    answer:
      'Admissions are based on state-level entrance ranks and institutional counselling, followed by document verification.',
    source: 'Official Admissions Handbook · UI Preview',
  },
  {
    id: 'fees',
    label: 'Courses & Fees',
    question: 'What is the annual tuition fee for B.Tech programs?',
    answer:
      'Published 2025–26 tuition schedules vary by institution and program; verified figures are shown on each college profile.',
    source: 'Fee Notification Schedule · UI Preview',
  },
  {
    id: 'scholarships',
    label: 'Scholarships',
    question: 'Are merit or government scholarships supported?',
    answer:
      'Eligible students can apply for state fee-reimbursement schemes and institutional merit scholarships during counselling.',
    source: 'Student Financial Aid Guide · UI Preview',
  },
] as const;

export function HomePage() {
  const navigate = useNavigate();
  const [collegeSearch, setCollegeSearch] = useState('');
  const [activePreviewId, setActivePreviewId] = useState<string>('admissions');
  const activePreview =
    previewTopics.find((t) => t.id === activePreviewId) ?? previewTopics[0];

  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
  });

  const publicCatalogQuery = useQuery<Awaited<ReturnType<typeof listPublicCatalog>>>({
    queryKey: ['public-catalog', 'home-featured'],
    queryFn: () => listPublicCatalog({ page: 0, size: 6 }),
  });

  const handleCollegeSearch = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = collegeSearch.trim();
    const search = query ? `?${new URLSearchParams({ query })}` : '';
    void navigate(`/colleges${search}`);
  };

  const catalogItems = publicCatalogQuery.data ?? [];
  const legacyItems = activeCollegesQuery.data ?? [];
  const isLoadingColleges = publicCatalogQuery.isLoading && activeCollegesQuery.isLoading;
  const isErrorColleges = publicCatalogQuery.isError && activeCollegesQuery.isError;

  return (
    <div className="space-y-14 pt-2 pb-12 sm:space-y-16 sm:pt-4 lg:space-y-20 lg:pt-6">
      {/* 1. Hero Section */}
      <section aria-labelledby="hero-heading" className="relative overflow-hidden">
        <img
          src={meshGlowSvg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 -z-10 hidden h-[420px] w-[560px] opacity-70 md:block"
        />
        <img
          src={heroWaveSvg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 -z-10 h-28 w-full object-cover opacity-60"
        />
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <MotionReveal className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-violet)]/20 bg-[var(--color-pale-lavender)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-royal-purple)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--color-violet)]" />
              <span>Trusted College Discovery for Students &amp; Families</span>
            </div>

            <h1
              id="hero-heading"
              className="text-[2.5rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-[var(--color-midnight-navy)] sm:text-[3.25rem] lg:text-[3.75rem]"
            >
              Your Future Starts With the{' '}
              <span className="gradient-text-brand">Right College.</span>
            </h1>

            <p className="max-w-[36rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
              Explore colleges, compare courses and fees, and get clear answers to your admission
              questions — all in one place.
            </p>

            {/* Quick Search Bar */}
            <form
              onSubmit={handleCollegeSearch}
              className="flex max-w-xl flex-col gap-2.5 sm:flex-row"
              role="search"
              aria-label="Search colleges"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={collegeSearch}
                  onChange={(e) => {
                    setCollegeSearch(e.target.value);
                  }}
                  placeholder="Search by college name, city, or course..."
                  aria-label="Search colleges"
                  className="h-11 rounded-xl border-[var(--color-violet)]/20 bg-white pl-10 shadow-sm"
                />
              </div>
              <Button
                type="submit"
                className="h-11 rounded-xl bg-[var(--color-violet)] px-5 text-white hover:bg-[var(--color-royal-purple)]"
              >
                Search
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/colleges"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--color-violet)] to-[var(--color-indigo)] px-6 text-sm font-semibold text-white shadow-md transition-all hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span>Explore Colleges</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/chat"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--color-violet)]/25 bg-white px-6 text-sm font-semibold text-[var(--color-midnight-navy)] shadow-sm transition-colors hover:bg-[var(--color-pale-lavender)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <MessagesSquare className="h-4 w-4 text-[var(--color-violet)]" aria-hidden="true" />
                <span>Ask AI Assistant</span>
              </Link>
            </div>
          </MotionReveal>

          <div className="lg:col-span-6">
            <Suspense fallback={<Skeleton className="h-[380px] w-full rounded-3xl sm:h-[460px]" />}>
              <Hero3DScene />
            </Suspense>
          </div>
        </div>
      </section>

      {/* 2. How It Works */}
      <section id="how-it-works" aria-labelledby="how-it-works-heading" className="space-y-8">
        <MotionReveal className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-[var(--color-violet)] uppercase">
            How It Works
          </p>
          <h2
            id="how-it-works-heading"
            className="text-2xl font-bold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl"
          >
            Three clear steps to your admission decision
          </h2>
        </MotionReveal>

        <StaggerContainer className="grid gap-6 md:grid-cols-3">
          {howItWorksSteps.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.step}>
                <Tilt3DCard className="glass-card h-full rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white shadow-sm`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-[var(--color-midnight-navy)]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </Tilt3DCard>
              </StaggerItem>
            );
          })}
        </StaggerContainer>
      </section>

      {/* 3. Featured Colleges (Live API Data) */}
      <section aria-labelledby="featured-colleges-heading" className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <MotionReveal className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-[var(--color-violet)] uppercase">
              Verified Directory
            </p>
            <h2
              id="featured-colleges-heading"
              className="text-2xl font-bold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl"
            >
              Featured Colleges
            </h2>
          </MotionReveal>
          <Link
            to="/colleges"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-violet)] hover:text-[var(--color-royal-purple)]"
          >
            <span>View all colleges</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {isLoadingColleges ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <Skeleton key={idx} className="h-56 rounded-2xl" />
            ))}
          </div>
        ) : isErrorColleges ? (
          <ErrorState
            title="Unable to load featured colleges"
            message="Please retry to load the latest verified institutions."
            onRetry={() => {
              void publicCatalogQuery.refetch();
              void activeCollegesQuery.refetch();
            }}
          />
        ) : catalogItems.length > 0 ? (
          <StaggerContainer className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {catalogItems.map((college) => (
              <StaggerItem key={college.slug}>
                <Tilt3DCard className="glass-card flex h-full flex-col justify-between rounded-2xl p-6 transition-shadow hover:shadow-lg">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-success)]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {college.verificationStatus}
                      </span>
                      <span className="rounded-full bg-[var(--color-pale-lavender)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-royal-purple)]">
                        {college.institutionType}
                      </span>
                    </div>

                    <h3 className="text-lg font-semibold leading-snug text-[var(--color-midnight-navy)]">
                      {college.name}
                    </h3>

                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4 shrink-0 text-[var(--color-coral)]" />
                      <span>
                        {college.city}, {college.state}
                      </span>
                    </p>

                    <div className="rounded-xl bg-[var(--color-pale-lavender)]/60 p-3 text-xs text-[var(--color-midnight-navy)]">
                      <p className="font-medium">
                        {college.institutionType}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {college.accreditation ?? 'Official profile published'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                    <Link
                      to={`/colleges/${college.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-violet)] hover:text-[var(--color-royal-purple)]"
                    >
                      <span>View details</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to={`/colleges/compare?colleges=${college.slug}`}
                      className="text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      Compare
                    </Link>
                  </div>
                </Tilt3DCard>
              </StaggerItem>
            ))}
          </StaggerContainer>
        ) : legacyItems.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {legacyItems.slice(0, 6).map((college) => (
              <div key={college.collegeId} className="glass-card rounded-2xl p-6">
                <Link
                  to={`/colleges/${college.collegeId}`}
                  className="text-lg font-semibold text-[var(--color-midnight-navy)] hover:text-[var(--color-violet)]"
                >
                  {college.name}
                </Link>
                <div className="mt-4">
                  <Link
                    to={`/colleges/${college.collegeId}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-violet)]"
                  >
                    <span>View details</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No featured colleges published yet"
            description="Approved institutions will appear here as soon as they are published."
          />
        )}
      </section>

      {/* 4. Explore by Course or Category */}
      <section aria-labelledby="categories-heading" className="space-y-8">
        <MotionReveal className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-[var(--color-violet)] uppercase">
            Academic Streams
          </p>
          <h2
            id="categories-heading"
            className="text-2xl font-bold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl"
          >
            Explore by Course or Category
          </h2>
        </MotionReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {courseCategories.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.title}
                to={`/colleges?${new URLSearchParams({ query: cat.query }).toString()}`}
                className="glass-card group rounded-2xl p-6 transition-all hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-pale-lavender)] text-[var(--color-violet)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-[var(--color-cyan)]/15 px-3 py-1 text-xs font-semibold text-[var(--color-indigo)]">
                    {cat.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[var(--color-midnight-navy)] group-hover:text-[var(--color-violet)]">
                  {cat.title}
                </h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{cat.subtitle}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 5. AI Admission Assistant Preview */}
      <section aria-labelledby="ai-preview-heading">
        <MotionReveal className="glass-panel overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--color-midnight-navy)] via-[#222654] to-[var(--color-royal-purple)] p-8 text-white sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[var(--color-cyan)]">
                <Sparkles className="h-3.5 w-3.5" />
                AI Admission Guide
              </span>
              <h2 id="ai-preview-heading" className="text-2xl font-bold sm:text-3xl">
                Ask clear questions, get source-cited answers
              </h2>
              <p className="text-sm leading-relaxed text-white/80 sm:text-base">
                Unsure about tuition fees, eligibility, or course duration? Ask our assistant and
                receive answers grounded in verified college records.
              </p>
              <Link
                to="/chat"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--color-warm-yellow)] px-6 text-sm font-semibold text-[var(--color-midnight-navy)] transition-opacity hover:opacity-95"
              >
                <span>Open AI Assistant</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="space-y-3 lg:col-span-6">
              <p className="text-xs font-semibold tracking-wider text-white/70 uppercase">
                Try a suggested question
              </p>
              {suggestedQuestions.map((question) => (
                <Link
                  key={question}
                  to={`/chat?${new URLSearchParams({ q: question }).toString()}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white transition-colors hover:bg-white/20"
                >
                  <span>{question}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--color-cyan)]" />
                </Link>
              ))}
            </div>
          </div>
        </MotionReveal>
      </section>

      {/* 6. Why Students and Parents Trust the Platform */}
      <section aria-labelledby="trust-heading" className="space-y-8">
        <MotionReveal className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-[var(--color-violet)] uppercase">
            Built for Families
          </p>
          <h2
            id="trust-heading"
            className="text-2xl font-bold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl"
          >
            Why students and parents trust our platform
          </h2>
        </MotionReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {parentTrustPoints.map((point) => {
            const Icon = point.icon;
            return (
              <WatermelonSpotlightCard key={point.title}>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-pale-lavender)] text-[var(--color-violet)]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-[var(--color-midnight-navy)]">
                  {point.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {point.description}
                </p>
              </WatermelonSpotlightCard>
            );
          })}
        </div>
      </section>

      {/* 6a. Bento Features Grid */}
      <section aria-labelledby="bento-features-heading" className="space-y-8">
        <MotionReveal className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-[var(--color-violet)] uppercase">
            Platform Capabilities
          </p>
          <h2
            id="bento-features-heading"
            className="text-2xl font-bold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl"
          >
            Everything you need to evaluate colleges
          </h2>
        </MotionReveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {bentoFeatures.map((feat, idx) => {
            const Icon = feat.icon;
            const isWide = idx === 0 || idx === 5;
            return (
              <WatermelonSpotlightCard
                key={feat.title}
                className={isWide ? 'sm:col-span-2 lg:col-span-2' : ''}
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-pale-lavender)] text-[var(--color-violet)]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-[var(--color-midnight-navy)]">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feat.description}
                </p>
              </WatermelonSpotlightCard>
            );
          })}
        </div>
      </section>

      {/* 6b. Interactive AI Assistant Preview (UI Preview) */}
      <section aria-labelledby="assistant-preview-heading" className="space-y-6">
        <MotionReveal className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-[var(--color-violet)] uppercase">
              AI Assistant Preview (UI Preview)
            </p>
            <h2
              id="assistant-preview-heading"
              className="text-2xl font-bold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl"
            >
              See how grounded answers look
            </h2>
          </div>
          <ContinuousTabs
            tabs={previewTopics.map((t) => ({ id: t.id, label: t.label }))}
            defaultActiveId={activePreview.id}
            onChange={setActivePreviewId}
          />
        </MotionReveal>

        <WatermelonSpotlightCard className="bg-[var(--color-surface)]">
          <div className="space-y-4">
            <div className="rounded-xl bg-[var(--color-pale-lavender)]/70 p-4 text-sm font-medium text-[var(--color-midnight-navy)]">
              <span className="mr-2 text-xs font-semibold text-[var(--color-violet)] uppercase">
                Student:
              </span>
              {activePreview.question}
            </div>
            <div className="rounded-xl border border-border/70 bg-white p-4 text-sm leading-relaxed text-[var(--color-midnight-navy)]">
              <span className="mr-2 text-xs font-semibold text-[var(--color-indigo)] uppercase">
                Assistant:
              </span>
              {activePreview.answer}
              <p className="mt-2 text-xs text-muted-foreground">Source: {activePreview.source}</p>
            </div>
          </div>
        </WatermelonSpotlightCard>
      </section>

      {/* 7. Frequently Asked Questions */}
      <section aria-labelledby="faq-heading" className="space-y-6">
        <MotionReveal className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-[var(--color-violet)] uppercase">
            FAQ
          </p>
          <h2
            id="faq-heading"
            className="text-2xl font-bold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl"
          >
            Frequently Asked Questions
          </h2>
        </MotionReveal>

        <div className="grid gap-4 md:grid-cols-3">
          {faqs.map((item) => (
            <div key={item.q} className="glass-card rounded-2xl p-6">
              <div className="flex items-start gap-2.5">
                <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-violet)]" />
                <h3 className="text-sm font-semibold text-[var(--color-midnight-navy)]">{item.q}</h3>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Final CTA */}
      <section aria-labelledby="final-cta-heading">
        <MotionReveal className="rounded-3xl bg-hero-mesh p-8 text-center sm:p-12">
          <h2
            id="final-cta-heading"
            className="text-3xl font-extrabold tracking-tight text-[var(--color-midnight-navy)] sm:text-4xl"
          >
            Your College Questions Deserve Better Answers.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
            Start exploring a smarter way to discover college information.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/colleges"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--color-violet)] px-6 text-sm font-semibold text-white shadow-md hover:bg-[var(--color-royal-purple)]"
            >
              <span>Explore Colleges</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/enquiries/new"
              className="inline-flex h-11 items-center rounded-xl border border-[var(--color-violet)]/25 bg-white px-6 text-sm font-semibold text-[var(--color-midnight-navy)] hover:bg-[var(--color-pale-lavender)]"
            >
              Submit Enquiry
            </Link>
            <Link
              to="/register"
              className="inline-flex h-11 items-center rounded-xl border border-[var(--color-violet)]/25 bg-white px-6 text-sm font-semibold text-[var(--color-midnight-navy)] hover:bg-[var(--color-pale-lavender)]"
            >
              Create Free Account
            </Link>
          </div>
        </MotionReveal>
      </section>
    </div>
  );
}
