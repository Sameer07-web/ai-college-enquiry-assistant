import {
  Activity,
  ArrowRight,
  Bot,
  Building2,
  FileCheck2,
  MessageSquarePlus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Separator } from '@/components/ui/Separator';

const platformHighlights = [
  {
    icon: Zap,
    title: 'Instant Answers',
    badge: 'Cited AI',
    description:
      'From verified college documents — admissions criteria, fee structures, scholarships, and hostels with page-level PDF citations.',
  },
  {
    icon: Building2,
    title: 'Multi-College Isolation',
    badge: 'Tenant-Scoped',
    description:
      'Compare and explore active participating colleges inside strictly isolated institutional knowledge boundaries.',
  },
  {
    icon: FileCheck2,
    title: 'Always Up-to-Date',
    badge: 'Official Sources',
    description:
      'Powered by official college prospectuses and direct admissions staff responses when verified documents do not cover a question.',
  },
] as const;

export function HomePage() {
  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-primary-tint-border bg-linear-to-br from-surface via-surface-subtle to-primary-tint p-6 shadow-card sm:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-6">
            <Badge variant="primary" size="md">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI-Powered · Multi-College · Verified Information</span>
            </Badge>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem] lg:leading-tight">
              Explore Colleges &amp; Get <span className="text-primary">Instant Answers</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Ask anything about admissions, courses, fees, eligibility, hostels and more — powered
              by your college&apos;s official information and verified institutional documents.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/chat" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
                <Bot className="h-4 w-4" aria-hidden="true" />
                <span>Ask AI Now</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/colleges" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Explore Colleges</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-muted-foreground">
              <Link
                to="/enquiries/new"
                className="inline-flex items-center gap-1.5 text-primary hover:underline"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Submit Enquiry</span>
              </Link>
              <Link
                to="/enquiries/track"
                className="inline-flex items-center gap-1.5 hover:text-primary hover:underline"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Track Enquiry</span>
              </Link>
              <Link
                to="/health"
                className="inline-flex items-center gap-1.5 hover:text-primary hover:underline"
              >
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Check Backend Health</span>
              </Link>
            </div>
          </div>

          <div className="relative lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-primary-tint-border bg-linear-to-br from-primary-tint/70 via-surface to-primary/15 p-3 shadow-card sm:p-4">
              <img
                src="/campus-hero.jpg"
                alt="Modern university campus building surrounded by greenery"
                className="h-52 w-full rounded-2xl object-cover shadow-2xs sm:h-60"
              />

              <div className="relative -mt-12 mx-1.5 rounded-2xl border border-primary-tint-border bg-surface/95 p-4 shadow-card backdrop-blur-xs sm:mx-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
                      <Bot className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-foreground">Ask the AI Assistant</p>
                      <p className="text-[11px] text-muted-foreground">
                        Cited from official college PDFs
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/chat"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary-tint px-2.5 py-1.5 text-xs font-semibold text-primary-strong transition-colors hover:bg-primary hover:text-primary-foreground"
                  >
                    <span>Open AI Assistant</span>
                    <Send className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
                <p className="mt-2.5 rounded-xl border border-border bg-surface-subtle px-3 py-2 text-xs text-muted-foreground">
                  &ldquo;What is the fee structure for B.Tech CSE?&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="about" aria-label="Platform highlights" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              AI College Enquiry Assistant for Prospective Students &amp; Admissions Teams
            </h2>
            <p className="text-sm text-muted-foreground">
              Unified knowledge retrieval, structured enquiry triage, and institutional governance.
            </p>
          </div>
          <Link to="/login" className="text-sm font-semibold text-primary hover:underline">
            Sign in to portal &rarr;
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {platformHighlights.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="flex flex-col">
                <CardHeader className="flex-1 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <Badge variant="primary" size="sm">
                      {item.badge}
                    </Badge>
                  </div>
                  <div className="space-y-1.5">
                    <CardTitle>{item.title}</CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              <CardTitle>Quick Workspace Entry</CardTitle>
            </div>
            <Badge variant="success" size="sm">
              Session &amp; CSRF Protected
            </Badge>
          </div>
          <CardDescription>
            Jump directly to your student dashboard, personal document vault, institutional triage
            queue, or platform governance console.
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-3">
          <Link
            to="/student/dashboard"
            className="rounded-xl border border-border bg-surface-subtle p-4 transition-colors hover:border-primary-tint-border hover:bg-primary-tint/45"
          >
            <p className="text-sm font-semibold text-foreground">Student Portal</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Track personal enquiries, saved colleges, academic profile, and MFA security.
            </p>
          </Link>

          <Link
            to="/admin/dashboard"
            className="rounded-xl border border-border bg-surface-subtle p-4 transition-colors hover:border-primary-tint-border hover:bg-primary-tint/45"
          >
            <p className="text-sm font-semibold text-foreground">College Admin Console</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Manage incoming enquiries, assign counselors, upload PDFs, and inspect analytics.
            </p>
          </Link>

          <Link
            to="/platform"
            className="rounded-xl border border-border bg-surface-subtle p-4 transition-colors hover:border-primary-tint-border hover:bg-primary-tint/45"
          >
            <p className="text-sm font-semibold text-foreground">Platform Governance</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Approve college tenants, monitor quotas, and oversee global support tickets.
            </p>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
