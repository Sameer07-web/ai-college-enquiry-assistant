import { ShieldAlert } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { ApiClientError } from '@/services/api/apiErrors';
import { SECURE_TRACKING_BACKEND_READY } from '@/services/api/enquiriesApi';
import { EnquiryTrackingForm } from '../components/EnquiryTrackingForm';
import { EnquiryTrackingResult } from '../components/EnquiryTrackingResult';
import {
  secureEnquiryTrackingResponseSchema,
  type SecureEnquiryLookupValues,
} from '../schemas/enquiry.schema';
import { useSecureTrackEnquiryMutation } from '../services/enquiryQueries';
import type { SecureEnquiryTrackingResponse } from '../types/enquiry.types';

function isValidTrackingResponse(value: unknown): value is SecureEnquiryTrackingResponse {
  return secureEnquiryTrackingResponseSchema.safeParse(value).success;
}

function getTrackingErrorDisplay(error: unknown): { title: string; message: string } {
  if (error instanceof ApiClientError) {
    if (error.status === 404 || error.status === 403 || error.status === 401) {
      return {
        title: 'Enquiry Not Found',
        message:
          'No enquiry matched the provided identifier, college, and tracking token. Please verify your details and try again.',
      };
    }
    if (error.status === 400) {
      return {
        title: 'Invalid Tracking Request',
        message:
          'The enquiry identifier, college identifier, or tracking token could not be accepted. Please review your inputs and try again.',
      };
    }
    if (error.status === 429) {
      return {
        title: 'Too Many Attempts',
        message: 'Too many tracking attempts were detected. Please wait a moment and try again.',
      };
    }
    if (error.code === 'NETWORK_ERROR') {
      return {
        title: 'Connection Error',
        message: 'Unable to reach the server. Please check your connection and try again.',
      };
    }
    if (error.code === 'TIMEOUT') {
      return {
        title: 'Request Timed Out',
        message: 'The request timed out while verifying your enquiry. Please try again.',
      };
    }
    if (error.status !== null && error.status >= 500) {
      return {
        title: 'Server Error',
        message:
          'The server encountered an error while verifying your enquiry. Please try again later.',
      };
    }
  }

  return {
    title: 'Unexpected Response',
    message: 'The server returned an unexpected response. Please try again later.',
  };
}

export function TrackEnquiryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawEnquiryId = searchParams.get('enquiryId') ?? '';
  const rawCollegeId = searchParams.get('collegeId') ?? '';

  // Never read trackingToken from URL query parameters; tokens belong only in POST body.
  const initialValues = useMemo<SecureEnquiryLookupValues>(
    () => ({
      enquiryId: rawEnquiryId,
      collegeId: rawCollegeId,
      trackingToken: '',
    }),
    [rawEnquiryId, rawCollegeId],
  );

  const trackMutation = useSecureTrackEnquiryMutation();

  const handleSearch = (values: SecureEnquiryLookupValues) => {
    if (!SECURE_TRACKING_BACKEND_READY) {
      return;
    }
    trackMutation.mutate(values);
  };

  const handleTrackAnother = () => {
    trackMutation.reset();
    setSearchParams({});
  };

  const errorDisplay = trackMutation.error ? getTrackingErrorDisplay(trackMutation.error) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Enquiries"
        title="Track Your Enquiry"
        description="Look up the status of a submitted enquiry using your enquiry UUID, college identifier, and private tracking token."
        actions={
          <Badge variant="warning" size="md">
            Pending Backend Security Endpoint
          </Badge>
        }
      />

      {!SECURE_TRACKING_BACKEND_READY ? (
        <Card role="status" aria-live="polite" className="border-amber-200 bg-amber-50/50">
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-2 text-amber-700">
              <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
              <CardTitle className="text-foreground">
                Public Tracking Paused Pending Backend Token Verification
              </CardTitle>
            </div>
            <CardDescription>
              To protect student privacy, public enquiry tracking is intentionally disconnected from
              the unauthenticated{' '}
              <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
                GET /api/v1/enquiries/{'{id}'}
              </code>{' '}
              endpoint. Live lookup will activate once the backend implements token-verified{' '}
              <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
                POST /api/v1/enquiries/track
              </code>{' '}
              (256-bit opaque tracking token).
            </CardDescription>
          </CardHeader>
          {(rawEnquiryId || rawCollegeId) && (
            <CardContent className="pt-0">
              <div className="rounded-lg border border-border bg-surface p-4 text-sm">
                <p className="font-medium text-foreground">Saved Enquiry Reference</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Keep this identifier for when token-verified tracking or student portal sign-in is
                  enabled:
                </p>
                <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                  {rawEnquiryId ? (
                    <div>
                      <dt className="text-xs text-muted-foreground">Enquiry Identifier</dt>
                      <dd className="break-all font-mono text-xs font-semibold text-foreground">
                        {rawEnquiryId}
                      </dd>
                    </div>
                  ) : null}
                  {rawCollegeId ? (
                    <div>
                      <dt className="text-xs text-muted-foreground">College Identifier</dt>
                      <dd className="font-mono text-xs font-semibold text-foreground">
                        {rawCollegeId}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </CardContent>
          )}
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Enquiry Lookup</CardTitle>
          <CardDescription>
            All three fields are required. College identifiers are normalized to lowercase before
            submission.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EnquiryTrackingForm
            initialValues={initialValues}
            isSearching={trackMutation.isPending}
            isBackendReady={SECURE_TRACKING_BACKEND_READY}
            onSearch={handleSearch}
          />
        </CardContent>
      </Card>

      {trackMutation.isPending ? (
        <LoadingIndicator variant="panel" label="Verifying tracking token..." />
      ) : errorDisplay ? (
        <ErrorState
          title={errorDisplay.title}
          message={errorDisplay.message}
          onRetry={() => {
            if (trackMutation.variables) {
              trackMutation.mutate(trackMutation.variables);
            }
          }}
        />
      ) : trackMutation.isSuccess && isValidTrackingResponse(trackMutation.data) ? (
        <EnquiryTrackingResult enquiry={trackMutation.data} onTrackAnother={handleTrackAnother} />
      ) : trackMutation.isSuccess ? (
        <ErrorState
          title="Unexpected Response"
          message="The server returned an incomplete tracking record. Please try again."
        />
      ) : null}

      <div>
        <Link to="/enquiries/new" className={buttonVariants({ variant: 'outline', size: 'md' })}>
          Submit a New Enquiry
        </Link>
      </div>
    </div>
  );
}
