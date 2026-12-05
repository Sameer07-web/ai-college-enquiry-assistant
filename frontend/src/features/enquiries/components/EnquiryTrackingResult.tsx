import { CheckCircle2, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Separator } from '@/components/ui/Separator';
import type { SecureEnquiryTrackingResponse } from '../types/enquiry.types';

export interface EnquiryTrackingResultProps {
  enquiry: SecureEnquiryTrackingResponse;
  onTrackAnother: () => void;
}

function formatTimestamp(timestamp?: string): string {
  if (!timestamp || timestamp.trim().length === 0) {
    return '—';
  }
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return timestamp;
  }
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function displayValue(value?: string): string {
  if (!value || value.trim().length === 0) {
    return '—';
  }
  return value;
}

export function EnquiryTrackingResult({ enquiry, onTrackAnother }: EnquiryTrackingResultProps) {
  const statusText = displayValue(enquiry.status);
  const isReceived = statusText.trim().toUpperCase() === 'RECEIVED';

  return (
    <Card role="status" aria-live="polite">
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-primary">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <CardTitle className="text-foreground">Enquiry Status</CardTitle>
          </div>
          <Badge variant={isReceived ? 'info' : 'neutral'} size="md">
            {statusText}
          </Badge>
        </div>
        <CardDescription>
          Privacy-minimized status summary for enquiry{' '}
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
            {enquiry.enquiryId}
          </code>
          .
        </CardDescription>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-4 pt-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface-subtle p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Enquiry Identifier
            </dt>
            <dd className="mt-1 break-all font-mono text-sm font-semibold text-foreground">
              {displayValue(enquiry.enquiryId)}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              College Identifier
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
              {displayValue(enquiry.collegeId)}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Category
            </dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">
              {displayValue(enquiry.category)}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Submitted At
            </dt>
            <dd className="mt-1 text-sm text-foreground">{formatTimestamp(enquiry.receivedAt)}</dd>
          </div>
        </dl>
      </CardContent>

      <CardFooter>
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={onTrackAnother}
          leftIcon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
        >
          Track another enquiry
        </Button>
      </CardFooter>
    </Card>
  );
}
