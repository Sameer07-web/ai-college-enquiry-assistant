import { ArrowRight, CheckCircle2, FileText, PlusCircle } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Separator } from '@/components/ui/Separator';
import { useAuth } from '@/features/auth/useAuth';
import type { EnquiryResponse } from '../types/enquiry.types';

export interface EnquirySuccessCardProps {
  enquiry: EnquiryResponse;
  onSubmitAnother: () => void;
}

function formatReceivedAt(timestamp: string): string {
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return timestamp;
  }
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function EnquirySuccessCard({ enquiry, onSubmitAnother }: EnquirySuccessCardProps) {
  const { isAuthenticated } = useAuth();
  const trackUrl = `/enquiries/track?enquiryId=${encodeURIComponent(enquiry.enquiryId)}&collegeId=${encodeURIComponent(enquiry.collegeId)}`;
  const studentPortalUrl = `/student/enquiries?enquiryId=${encodeURIComponent(enquiry.enquiryId)}`;

  return (
    <Card role="status" aria-live="polite" className="border-emerald-200">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-success">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <CardTitle className="text-foreground">Enquiry Submitted Successfully</CardTitle>
          </div>
          <Badge variant="success" size="md">
            {enquiry.status}
          </Badge>
        </div>
        <CardDescription>
          {isAuthenticated
            ? 'Your enquiry has been recorded. You can follow its progress in your student portal.'
            : 'Your enquiry has been recorded. Save the enquiry identifier below and use the private tracking token sent to your email to check its status.'}
        </CardDescription>
      </CardHeader>

      <Separator />

      <CardContent className="pt-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface-subtle p-4 sm:col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">Enquiry Identifier</dt>
            <dd
              data-testid="submitted-enquiry-id"
              className="mt-1 break-all font-mono text-sm font-semibold text-foreground"
            >
              {enquiry.enquiryId}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle p-4">
            <dt className="text-xs font-medium text-muted-foreground">College Identifier</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
              {enquiry.collegeId}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle p-4">
            <dt className="text-xs font-medium text-muted-foreground">Category</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">{enquiry.category}</dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle p-4 sm:col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">Received At</dt>
            <dd className="mt-1 text-sm text-foreground">{formatReceivedAt(enquiry.receivedAt)}</dd>
          </div>
        </dl>
      </CardContent>

      <CardFooter className="flex-wrap justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={onSubmitAnother}
          leftIcon={<PlusCircle className="h-4 w-4" aria-hidden="true" />}
        >
          Submit another enquiry
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated && (
            <Link
              to={studentPortalUrl}
              className={buttonVariants({ variant: 'secondary', size: 'md' })}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>View in My Enquiries</span>
            </Link>
          )}
          <Link to={trackUrl} className={buttonVariants({ variant: 'primary', size: 'md' })}>
            <span>{isAuthenticated ? 'Open Enquiry Tracking' : 'Track Enquiry'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}
