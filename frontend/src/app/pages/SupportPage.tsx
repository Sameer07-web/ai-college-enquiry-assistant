import {
  Activity,
  ArrowRight,
  Bot,
  HelpCircle,
  MessageSquarePlus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/shared/PageHeader';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';

const faqs = [
  {
    question: 'How do I submit an enquiry to a specific college?',
    answer:
      'Open Explore Colleges, select an institution, or go directly to Submit Enquiry to send your question to that college’s admissions queue. You will receive an Enquiry ID and secure tracking token.',
  },
  {
    question: 'How do I check the status of an existing enquiry?',
    answer:
      'Use Track Enquiry with your Enquiry ID, College Identifier, and Tracking Token, or sign in to your Student Portal to view official staff responses.',
  },
  {
    question: 'Where do AI Assistant answers come from?',
    answer:
      'AI Assistant answers are retrieved strictly from official PDF prospectuses and fee schedules uploaded by the selected college. Every answer displays source citations, or abstains when the document does not cover your question.',
  },
  {
    question: 'How is my account and personal data protected?',
    answer:
      'The platform uses HttpOnly server-side sessions, CSRF tokens, optional TOTP two-factor authentication, and strict multi-tenant data partitioning.',
  },
] as const;

export function SupportPage({ variant }: { variant: 'help' | 'contact' }) {
  const isHelp = variant === 'help';

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={isHelp ? 'Support Resources' : 'Admissions & Platform Support'}
        title={isHelp ? 'Help Centre' : 'Contact Us'}
        description={
          isHelp
            ? 'Answers to common questions about college enquiries, AI citations, tracking tokens, and account security.'
            : 'Use the official enquiry and tracking workflows below to reach a participating college admissions team or verify platform status.'
        }
      />

      {isHelp ? (
        <div className="grid gap-4 md:grid-cols-2">
          {faqs.map((item) => (
            <Card key={item.question}>
              <CardHeader className="space-y-2">
                <div className="flex items-start gap-2.5">
                  <HelpCircle
                    className="mt-0.5 h-4.5 w-4.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <CardTitle className="text-base">{item.question}</CardTitle>
                </div>
                <CardDescription className="leading-relaxed">{item.answer}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          <Card className="flex flex-col">
            <CardHeader className="flex-1 space-y-2">
              <MessageSquarePlus className="h-5 w-5 text-primary" aria-hidden="true" />
              <CardTitle>College Admissions Enquiry</CardTitle>
              <CardDescription>
                Send an official question regarding courses, fees, scholarships, or hostel
                facilities directly to a participating institution.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                to="/enquiries/new"
                className={buttonVariants({ variant: 'primary', size: 'sm' })}
              >
                <span>Submit Enquiry</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader className="flex-1 space-y-2">
              <Search className="h-5 w-5 text-primary" aria-hidden="true" />
              <CardTitle>Track an Existing Enquiry</CardTitle>
              <CardDescription>
                Already submitted an enquiry? Check its live review status using your Enquiry ID and
                tracking token.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                to="/enquiries/track"
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                <span>Track Enquiry</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader className="flex-1 space-y-2">
              <Activity className="h-5 w-5 text-primary" aria-hidden="true" />
              <CardTitle>Platform Service Status</CardTitle>
              <CardDescription>
                Verify live backend API connectivity or review our privacy and security policies.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Link to="/health" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                Service Health
              </Link>
              <Link to="/help" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                Help Centre
              </Link>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-tint text-primary">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Need quick document-cited answers?
              </p>
              <p className="text-xs text-muted-foreground">
                Sign in to query verified college prospectuses and fee schedules instantly.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/chat" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
              Open AI Assistant
            </Link>
            <Link to="/privacy" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Privacy Policy</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
