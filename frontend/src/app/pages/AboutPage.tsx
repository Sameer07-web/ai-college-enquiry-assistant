import {
  ArrowRight,
  Bot,
  Building2,
  FileCheck2,
  Lock,
  MessageSquarePlus,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';

const pillars = [
  {
    icon: Bot,
    badge: 'Document-Grounded AI',
    title: 'Verified Answers with Page Citations',
    description:
      'Every AI response retrieves excerpts strictly from official PDFs uploaded by the selected college and abstains whenever verified evidence is unavailable.',
  },
  {
    icon: Lock,
    badge: 'Multi-Tenant Isolation',
    title: 'Strict Institutional Boundaries',
    description:
      'College enquiries, knowledge-base PDFs, Qdrant vectors, and staff permissions are partitioned per institution on the server.',
  },
  {
    icon: MessageSquarePlus,
    badge: 'Structured Triage',
    title: 'End-to-End Enquiry Workflow',
    description:
      'When prospective students need personalized guidance, enquiries route directly to the target college admissions team with secure token tracking.',
  },
  {
    icon: ShieldCheck,
    badge: 'Privacy & Security',
    title: 'Session, MFA & Data Portability',
    description:
      'HttpOnly server-side sessions, CSRF protection, optional TOTP two-factor authentication, and student personal vault isolation protect every account.',
  },
] as const;

export function AboutPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="About the Platform"
        title="AI College Enquiry Assistant"
        description="A multi-college admissions guidance platform combining document-cited AI answers, side-by-side college comparison, and verified staff enquiry management."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/colleges" className={buttonVariants({ variant: 'primary', size: 'md' })}>
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>Explore Colleges</span>
            </Link>
            <Link
              to="/colleges/compare"
              className={buttonVariants({ variant: 'outline', size: 'md' })}
            >
              <span>Compare Colleges</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        }
      />

      <div className="grid gap-5 md:grid-cols-2">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <Card key={pillar.title} className="flex flex-col">
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <Badge variant="primary" size="sm">
                    {pillar.badge}
                  </Badge>
                </div>
                <CardTitle>{pillar.title}</CardTitle>
                <CardDescription>{pillar.description}</CardDescription>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <Card className="border-primary-tint-border bg-linear-to-r from-surface via-surface-subtle to-primary-tint/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="max-w-2xl space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              <span>Get Started</span>
            </div>
            <h2 className="text-lg font-bold text-foreground">
              Ready to explore participating institutions?
            </h2>
            <p className="text-sm text-muted-foreground">
              Browse active college profiles, compare courses and fees, or create a free student
              account to save colleges and chat with the AI assistant.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/register" className={buttonVariants({ variant: 'primary', size: 'md' })}>
              Create Student Account
            </Link>
            <Link
              to="/enquiries/new"
              className={buttonVariants({ variant: 'secondary', size: 'md' })}
            >
              Submit an Enquiry
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
