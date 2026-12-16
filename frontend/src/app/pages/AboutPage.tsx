import {
  ArrowRight,
  Bot,
  Building2,
  FileCheck2,
  Lock,
  MessageSquarePlus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router';
import { MotionReveal, Tilt3DCard } from '@/components/motion/MotionPrimitives';
import { Badge } from '@/components/ui/Badge';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';

const pillars = [
  {
    icon: Bot,
    badge: 'Source-Cited AI',
    title: 'Verified Answers with Official Citations',
    description:
      'Every AI response is grounded strictly in official college information and clearly states when verified details are unavailable.',
  },
  {
    icon: Lock,
    badge: 'Institutional Boundaries',
    title: 'Accurate, College-Specific Information',
    description:
      'Courses, fee schedules, and eligibility rules are kept strictly separated per institution so details never mix across colleges.',
  },
  {
    icon: MessageSquarePlus,
    badge: 'Structured Triage',
    title: 'End-to-End Enquiry Workflow',
    description:
      'When prospective students need personalized guidance, enquiries route directly to the target college admissions team with trackable updates.',
  },
  {
    icon: ShieldCheck,
    badge: 'Privacy & Security',
    title: 'Protected Student & Family Accounts',
    description:
      'Secure sessions, optional two-factor authentication, and private student shortlists protect every account.',
  },
] as const;

export function AboutPage() {
  return (
    <div className="space-y-12 py-4 sm:py-8">
      <MotionReveal className="rounded-3xl bg-hero-mesh p-8 sm:p-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-violet)]/20 bg-white/80 px-3.5 py-1 text-xs font-semibold text-[var(--color-royal-purple)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--color-violet)]" />
          About College Enquiry Assistant
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--color-midnight-navy)] sm:text-4xl">
          Transparent college discovery for students and families
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Choosing the right college is one of the most important decisions a family makes. We bring
          verified institutional profiles, courses, fee schedules, and source-cited admission
          guidance together in one clear platform.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/colleges"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--color-violet)] to-[var(--color-indigo)] px-5 text-sm font-semibold text-white shadow-md hover:opacity-95"
          >
            <span>Explore Colleges</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/chat"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--color-violet)]/25 bg-white px-5 text-sm font-semibold text-[var(--color-midnight-navy)] hover:bg-[var(--color-pale-lavender)]"
          >
            <span>Ask AI Assistant</span>
          </Link>
        </div>
      </MotionReveal>

      <div className="grid gap-6 md:grid-cols-2">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <Tilt3DCard key={pillar.title} className="glass-card rounded-2xl p-2">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-pale-lavender)] text-[var(--color-violet)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <Badge>{pillar.badge}</Badge>
                </div>
                <CardTitle className="mt-3 text-lg text-[var(--color-midnight-navy)]">
                  {pillar.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm leading-relaxed">
                  {pillar.description}
                </CardDescription>
              </CardContent>
            </Tilt3DCard>
          );
        })}
      </div>

      <MotionReveal className="glass-panel grid gap-6 rounded-3xl p-8 md:grid-cols-2">
        <div className="flex items-start gap-3">
          <Building2 className="mt-1 h-5 w-5 shrink-0 text-[var(--color-violet)]" />
          <div>
            <h2 className="text-base font-semibold text-[var(--color-midnight-navy)]">
              Verified Institutions Only
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Only approved institutions appear in the public directory, with clear academic-year
              labels and official source links.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <FileCheck2 className="mt-1 h-5 w-5 shrink-0 text-[var(--color-indigo)]" />
          <div>
            <h2 className="text-base font-semibold text-[var(--color-midnight-navy)]">
              Honest Unavailable-Data Handling
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              When an official fee or admission detail is not yet published, we state that clearly
              instead of guessing.
            </p>
          </div>
        </div>
      </MotionReveal>
    </div>
  );
}
