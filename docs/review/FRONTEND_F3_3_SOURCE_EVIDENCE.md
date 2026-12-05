# Frontend F3.3 Independent-Review Source & Evidence Bundle
## AI College Enquiry Assistant

**Milestone:** Frontend F3.3 — Secure Enquiry Tracking (Privacy-Gated)  
**Evidence Date:** 2026-12-04  
**Current `SECURE_TRACKING_BACKEND_READY`:** `false`  
**Status:** Frozen for Independent Technical Review (No Staging or Commits)  

---

## 1. Complete Working-Tree Source Files (10 Files)

### 1. `frontend/src/features/enquiries/types/enquiry.types.ts`

```ts
export const ENQUIRY_CATEGORIES = [
  'ADMISSIONS',
  'COURSES',
  'FEES',
  'SCHOLARSHIPS',
  'HOSTEL',
  'GENERAL',
] as const;

export type EnquiryCategory = (typeof ENQUIRY_CATEGORIES)[number];

export const ENQUIRY_STATUSES = [
  'RECEIVED',
  'IN_REVIEW',
  'RESPONDED',
  'RESOLVED',
  'CLOSED',
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export interface EnquiryRequest {
  collegeId: string;
  studentName: string;
  studentEmail: string;
  category: EnquiryCategory;
  question: string;
}

export interface EnquiryResponse {
  enquiryId: string;
  collegeId: string;
  studentName: string;
  studentEmail: string;
  category: EnquiryCategory;
  question: string;
  status: string;
  receivedAt: string;
}

/**
 * Planned request contract for privacy-hardened public enquiry tracking
 * (POST /api/v1/enquiries/track) using an opaque tracking token in the POST body.
 * Token must never be placed in URL query parameters.
 */
export interface SecureEnquiryTrackingRequest {
  enquiryId: string;
  collegeId: string;
  trackingToken: string;
}

/**
 * Privacy-minimized public tracking response contract.
 * Excludes studentEmail, studentName, and raw question PII from unauthenticated lookups.
 */
export interface SecureEnquiryTrackingResponse {
  enquiryId: string;
  collegeId: string;
  category: EnquiryCategory;
  status: EnquiryStatus;
  receivedAt: string;
  lastUpdatedAt?: string;
}
```

### 2. `frontend/src/features/enquiries/schemas/enquiry.schema.ts`

```ts
import { z } from 'zod';
import { ENQUIRY_CATEGORIES, ENQUIRY_STATUSES } from '../types/enquiry.types';

export const COLLEGE_ID_PATTERN = /^[a-z0-9-]+$/;

/**
 * Normalizes a college identifier to trimmed lowercase form matching backend CollegeTenant.normalize().
 */
export function normalizeCollegeId(collegeId: string): string {
  return collegeId.trim().toLowerCase();
}

export const collegeIdSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(2, 'College identifier must be between 2 and 50 characters')
      .max(50, 'College identifier must be between 2 and 50 characters')
      .regex(
        COLLEGE_ID_PATTERN,
        'College identifier must contain only lowercase alphanumeric characters and hyphens',
      ),
  );

export const enquiryRequestSchema = z.object({
  collegeId: collegeIdSchema,
  studentName: z
    .string()
    .trim()
    .min(2, 'Student name must be between 2 and 100 characters')
    .max(100, 'Student name must be between 2 and 100 characters'),
  studentEmail: z
    .string()
    .trim()
    .min(1, 'Student email is required')
    .max(255, 'Student email must not exceed 255 characters')
    .pipe(z.email('Student email must be a well-formed email address')),
  category: z.enum(ENQUIRY_CATEGORIES),
  question: z
    .string()
    .trim()
    .min(10, 'Question must be between 10 and 1000 characters')
    .max(1000, 'Question must be between 10 and 1000 characters'),
});

export type EnquiryFormValues = z.infer<typeof enquiryRequestSchema>;

export const enquiryIdSchema = z
  .string()
  .trim()
  .min(1, 'Enquiry identifier is required')
  .pipe(z.uuid('Enquiry identifier must be a valid UUID'));

export const enquiryLookupSchema = z.object({
  enquiryId: enquiryIdSchema,
  collegeId: collegeIdSchema,
});

export type EnquiryLookupValues = z.infer<typeof enquiryLookupSchema>;

/**
 * Canonical encoding format for backend 256-bit (32-byte) CSPRNG opaque tracking tokens:
 * unpadded Base64url (RFC 4648 Section 5), which is always exactly 43 characters.
 * Tokens are generated exclusively by the backend, never by the frontend.
 */
export const TRACKING_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Verifies that a 43-character Base64url string decodes to exactly 32 bytes
 * and re-encodes canonically to the exact original string (rejecting non-zero
 * trailing unused bits in the 43rd character).
 */
export function isCanonicalBase64Url32Bytes(token: string): boolean {
  if (!TRACKING_TOKEN_PATTERN.test(token)) {
    return false;
  }

  try {
    const standardBase64 = `${token.replace(/-/g, '+').replace(/_/g, '/')}=`;
    const binary = atob(standardBase64);
    if (binary.length !== 32) {
      return false;
    }
    const reencoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return reencoded === token;
  } catch {
    return false;
  }
}

export const trackingTokenSchema = z
  .string()
  .trim()
  .regex(TRACKING_TOKEN_PATTERN, 'Tracking token must be a valid 43-character Base64url token')
  .refine(
    isCanonicalBase64Url32Bytes,
    'Tracking token must be a canonical Base64url encoding of 32 bytes',
  );

export const secureEnquiryLookupSchema = z.object({
  enquiryId: enquiryIdSchema,
  collegeId: collegeIdSchema,
  trackingToken: trackingTokenSchema,
});

export type SecureEnquiryLookupValues = z.infer<typeof secureEnquiryLookupSchema>;

const ISO_8601_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export function isValidIso8601Timestamp(value: string): boolean {
  const match = ISO_8601_TIMESTAMP_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return false;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return false;
  }

  return !Number.isNaN(Date.parse(value));
}

const isoTimestampSchema = z
  .string()
  .trim()
  .refine(isValidIso8601Timestamp, 'Must be a valid ISO-8601 timestamp');

export const secureEnquiryTrackingResponseSchema = z.object({
  enquiryId: enquiryIdSchema,
  collegeId: collegeIdSchema,
  category: z.enum(ENQUIRY_CATEGORIES),
  status: z.enum(ENQUIRY_STATUSES),
  receivedAt: isoTimestampSchema,
  lastUpdatedAt: isoTimestampSchema.optional(),
});
```

### 3. `frontend/src/services/api/enquiriesApi.ts`

```ts
import {
  normalizeCollegeId,
  secureEnquiryTrackingResponseSchema,
} from '@/features/enquiries/schemas/enquiry.schema';
import type {
  EnquiryRequest,
  EnquiryResponse,
  SecureEnquiryTrackingRequest,
  SecureEnquiryTrackingResponse,
} from '@/features/enquiries/types/enquiry.types';
import { ApiClientError } from './apiErrors';
import type { ApiResponse } from './apiTypes';
import { httpClient, unwrapApiResponse } from './httpClient';

/**
 * Feature gate reflecting backend readiness for privacy-hardened public tracking.
 *
 * The current backend GET /api/v1/enquiries/{id} endpoint is unauthenticated and
 * returns student PII (studentName, studentEmail, question). Public tracking UI
 * must remain disconnected from that unsafe endpoint until POST /api/v1/enquiries/track
 * (with a 256-bit CSPRNG opaque tracking token hash) is implemented on the backend.
 */
export const SECURE_TRACKING_BACKEND_READY: boolean = false;

/**
 * Submits a prospective student enquiry to POST /api/v1/enquiries.
 */
export async function submitEnquiry(
  payload: EnquiryRequest,
  signal?: AbortSignal,
): Promise<EnquiryResponse> {
  const normalizedPayload: EnquiryRequest = {
    ...payload,
    collegeId: normalizeCollegeId(payload.collegeId),
  };

  const response = await httpClient.post<ApiResponse<EnquiryResponse>>(
    '/enquiries',
    normalizedPayload,
    {
      signal,
    },
  );
  return unwrapApiResponse(response.data);
}

/**
 * Prepared frontend integration contract for privacy-hardened enquiry tracking
 * via POST /api/v1/enquiries/track (token submitted in POST body, never in URL).
 * Fails closed while SECURE_TRACKING_BACKEND_READY is false and validates
 * responses at runtime with secureEnquiryTrackingResponseSchema.
 */
export async function trackEnquiryWithToken(
  payload: SecureEnquiryTrackingRequest,
  signal?: AbortSignal,
): Promise<SecureEnquiryTrackingResponse> {
  if (!SECURE_TRACKING_BACKEND_READY) {
    throw new ApiClientError({
      status: 501,
      code: 'HTTP_ERROR',
      message:
        'Secure enquiry tracking is awaiting backend support for token-verified POST /api/v1/enquiries/track.',
      validationErrors: [],
    });
  }

  const normalizedPayload: SecureEnquiryTrackingRequest = {
    enquiryId: payload.enquiryId.trim(),
    collegeId: normalizeCollegeId(payload.collegeId),
    trackingToken: payload.trackingToken.trim(),
  };

  const response = await httpClient.post<ApiResponse<unknown>>(
    '/enquiries/track',
    normalizedPayload,
    {
      signal,
    },
  );
  const unwrapped = unwrapApiResponse(response.data);
  const parsed = secureEnquiryTrackingResponseSchema.safeParse(unwrapped);
  if (!parsed.success) {
    throw new ApiClientError({
      status: response.status,
      code: 'HTTP_ERROR',
      message: 'The server returned an unexpected response. Please try again later.',
      validationErrors: [],
    });
  }
  return parsed.data;
}
```

### 4. `frontend/src/features/enquiries/services/enquiryQueries.ts`

```ts
import { useMutation } from '@tanstack/react-query';
import { submitEnquiry, trackEnquiryWithToken } from '@/services/api/enquiriesApi';
import { normalizeCollegeId } from '../schemas/enquiry.schema';
import type { EnquiryRequest, SecureEnquiryTrackingRequest } from '../types/enquiry.types';

export const enquiryKeys = {
  all: ['enquiries'] as const,
  detail: (enquiryId: string, collegeId: string) =>
    [...enquiryKeys.all, 'detail', normalizeCollegeId(collegeId), enquiryId.trim()] as const,
};

export function useSubmitEnquiryMutation() {
  return useMutation({
    mutationFn: (payload: EnquiryRequest) => submitEnquiry(payload),
  });
}

export function useSecureTrackEnquiryMutation() {
  return useMutation({
    mutationFn: (payload: SecureEnquiryTrackingRequest) => trackEnquiryWithToken(payload),
  });
}
```

### 5. `frontend/src/features/enquiries/pages/TrackEnquiryPage.tsx`

```tsx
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
```

### 6. `frontend/src/features/enquiries/components/EnquiryTrackingForm.tsx`

```tsx
import { zodResolver } from '@hookform/resolvers/zod';
import { Search } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SECURE_TRACKING_BACKEND_READY } from '@/services/api/enquiriesApi';
import {
  secureEnquiryLookupSchema,
  type SecureEnquiryLookupValues,
} from '../schemas/enquiry.schema';

export interface EnquiryTrackingFormProps {
  initialValues: SecureEnquiryLookupValues;
  isSearching: boolean;
  isBackendReady?: boolean;
  onSearch: (values: SecureEnquiryLookupValues) => void;
}

export function EnquiryTrackingForm({
  initialValues,
  isSearching,
  isBackendReady = SECURE_TRACKING_BACKEND_READY,
  onSearch,
}: EnquiryTrackingFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SecureEnquiryLookupValues>({
    resolver: zodResolver(secureEnquiryLookupSchema),
    defaultValues: initialValues,
  });

  useEffect(() => {
    reset(initialValues);
  }, [initialValues, reset]);

  const handleValidSubmit = (values: SecureEnquiryLookupValues) => {
    if (!isBackendReady || isSearching) {
      return;
    }
    onSearch(values);
  };

  const isDisabled = !isBackendReady || isSearching;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void handleSubmit(handleValidSubmit)(event);
      }}
      className="space-y-5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          label="Enquiry Identifier"
          placeholder="e.g. 6c3a697e-884f-4a9a-96a0-562c2216216e"
          hint="UUID provided when your enquiry was submitted"
          required
          disabled={isSearching}
          error={errors.enquiryId?.message}
          {...register('enquiryId')}
        />

        <Input
          label="College Identifier"
          placeholder="e.g. mit-coe"
          hint="2–50 lowercase letters, numbers, or hyphens"
          required
          disabled={isSearching}
          error={errors.collegeId?.message}
          {...register('collegeId')}
        />

        <div className="sm:col-span-2">
          <Input
            type="password"
            autoComplete="off"
            label="Tracking Token"
            placeholder="Enter the private tracking token issued at submission"
            hint="Submitted securely in the POST request body (never stored in URLs or localStorage)"
            required
            disabled={isSearching}
            error={errors.trackingToken?.message}
            {...register('trackingToken')}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {!isBackendReady
            ? 'Lookup is disabled until the backend implements token-verified POST /api/v1/enquiries/track.'
            : isSearching
              ? 'Verifying tracking token and retrieving status...'
              : 'Enter your enquiry UUID, college identifier, and private tracking token.'}
        </p>

        <Button
          type="submit"
          variant="primary"
          size="md"
          isLoading={isSearching}
          disabled={isDisabled}
          leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
        >
          {isSearching ? 'Searching...' : 'Track Enquiry'}
        </Button>
      </div>
    </form>
  );
}
```

### 7. `frontend/src/features/enquiries/components/EnquiryTrackingResult.tsx`

```tsx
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
          <div className="rounded-lg border border-border bg-background p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Enquiry Identifier
            </dt>
            <dd className="mt-1 break-all font-mono text-sm font-semibold text-foreground">
              {displayValue(enquiry.enquiryId)}
            </dd>
          </div>

          <div className="rounded-lg border border-border bg-background p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              College Identifier
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
              {displayValue(enquiry.collegeId)}
            </dd>
          </div>

          <div className="rounded-lg border border-border bg-background p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Category
            </dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">
              {displayValue(enquiry.category)}
            </dd>
          </div>

          <div className="rounded-lg border border-border bg-background p-4">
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
```

### 8. `frontend/src/test/enquiryTracking.test.tsx`

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { appRoutes } from '@/app/router';
import { EnquiryTrackingForm } from '@/features/enquiries/components/EnquiryTrackingForm';
import { EnquiryTrackingResult } from '@/features/enquiries/components/EnquiryTrackingResult';
import { secureEnquiryLookupSchema } from '@/features/enquiries/schemas/enquiry.schema';
import type { SecureEnquiryTrackingResponse } from '@/features/enquiries/types/enquiry.types';
import { SECURE_TRACKING_BACKEND_READY, trackEnquiryWithToken } from '@/services/api/enquiriesApi';
import { mockEnquiryResponse } from './msw/handlers';
import { server } from './msw/server';

function renderAtRoute(initialEntry = '/enquiries/track') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('Enquiry Tracking (/enquiries/track) — Privacy Gate & Secure Contract', () => {
  it('renders tracking page, privacy gate notice, required fields, and disables submission while backend is unready', () => {
    expect(SECURE_TRACKING_BACKEND_READY).toBe(false);
    renderAtRoute('/enquiries/track');

    expect(screen.getByRole('heading', { name: /Track Your Enquiry/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Public Tracking Paused Pending Backend Token Verification/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Enquiry Identifier/i)).toBeRequired();
    expect(screen.getByLabelText(/College Identifier/i)).toBeRequired();
    expect(screen.getByLabelText(/Tracking Token/i)).toBeRequired();
    expect(screen.getByRole('button', { name: /Track Enquiry/i })).toBeDisabled();

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb).toHaveTextContent('Track Enquiry');
  });

  it('never calls unsafe GET /api/v1/enquiries/:id even when query params are present, and never pre-fills trackingToken from URL', () => {
    let unsafeEndpointCalled = false;
    server.use(
      http.get('/api/v1/enquiries/:id', () => {
        unsafeEndpointCalled = true;
        return HttpResponse.json({}, { status: 200 });
      }),
    );

    renderAtRoute(
      `/enquiries/track?enquiryId=${encodeURIComponent(mockEnquiryResponse.enquiryId)}&collegeId=MIT-COE&trackingToken=leaked-token-in-url`,
    );

    expect(unsafeEndpointCalled).toBe(false);
    expect(screen.getByLabelText(/Enquiry Identifier/i)).toHaveValue(mockEnquiryResponse.enquiryId);
    expect(screen.getByLabelText(/College Identifier/i)).toHaveValue('MIT-COE');
    expect(screen.getByLabelText(/Tracking Token/i)).toHaveValue('');
    expect(screen.getByText(/Saved Enquiry Reference/i)).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
  });

  it('fails closed in trackEnquiryWithToken while SECURE_TRACKING_BACKEND_READY is false', async () => {
    await expect(
      trackEnquiryWithToken({
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        trackingToken: 'a'.repeat(32),
      }),
    ).rejects.toThrow(/awaiting backend support/i);
  });

  it('validates enquiryId, collegeId, and trackingToken in EnquiryTrackingForm when backend ready flag is enabled in isolation', async () => {
    const onSearch = vi.fn();
    const user = userEvent.setup({ delay: null });

    render(
      <EnquiryTrackingForm
        initialValues={{ enquiryId: '', collegeId: '', trackingToken: '' }}
        isSearching={false}
        isBackendReady={true}
        onSearch={onSearch}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Track Enquiry/i }));
    expect(await screen.findByText(/Enquiry identifier is required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/College identifier must be between 2 and 50 characters/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tracking token must be a valid 43-character Base64url token/i),
    ).toBeInTheDocument();
    expect(onSearch).not.toHaveBeenCalled();

    const validToken = 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s';
    await user.type(screen.getByLabelText(/Enquiry Identifier/i), mockEnquiryResponse.enquiryId);
    await user.type(screen.getByLabelText(/College Identifier/i), '  MIT-COE  ');
    await user.type(screen.getByLabelText(/Tracking Token/i), validToken);
    await user.click(screen.getByRole('button', { name: /Track Enquiry/i }));

    expect(onSearch).toHaveBeenCalledWith({
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      trackingToken: validToken,
    });
  });

  it('disables form submission while searching', () => {
    render(
      <EnquiryTrackingForm
        initialValues={{ enquiryId: '', collegeId: '', trackingToken: '' }}
        isSearching={true}
        isBackendReady={true}
        onSearch={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Searching/i })).toBeDisabled();
    expect(screen.getByLabelText(/Enquiry Identifier/i)).toBeDisabled();
    expect(screen.getByLabelText(/College Identifier/i)).toBeDisabled();
    expect(screen.getByLabelText(/Tracking Token/i)).toBeDisabled();
  });

  it('renders privacy-minimized SecureEnquiryTrackingResponse without student PII and supports Track another enquiry', async () => {
    const onTrackAnother = vi.fn();
    const user = userEvent.setup({ delay: null });
    const safeResponse: SecureEnquiryTrackingResponse = {
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      category: 'ADMISSIONS',
      status: 'RECEIVED',
      receivedAt: '2026-12-01T10:00:00Z',
    };

    render(<EnquiryTrackingResult enquiry={safeResponse} onTrackAnother={onTrackAnother} />);

    expect(screen.getByRole('heading', { name: /^Enquiry Status$/i })).toBeInTheDocument();
    expect(screen.getByText('RECEIVED')).toBeInTheDocument();
    expect(screen.getByText('ADMISSIONS')).toBeInTheDocument();
    expect(screen.queryByText(mockEnquiryResponse.studentEmail)).not.toBeInTheDocument();
    expect(screen.queryByText(mockEnquiryResponse.studentName)).not.toBeInTheDocument();
    expect(screen.queryByText(mockEnquiryResponse.question)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Track another enquiry/i }));
    expect(onTrackAnother).toHaveBeenCalledTimes(1);
  });

  it('validates canonical 43-char Base64url 32-byte tokens and rejects invalid/non-canonical/padded/empty values', () => {
    const validToken = 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s';
    const validUrlSafeToken = '_-A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0w';

    for (const token of [validToken, validUrlSafeToken]) {
      const parsed = secureEnquiryLookupSchema.safeParse({
        enquiryId: ` ${mockEnquiryResponse.enquiryId} `,
        collegeId: '  MIT-COE  ',
        trackingToken: `  ${token}  `,
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.collegeId).toBe('mit-coe');
        expect(parsed.data.trackingToken).toBe(token);
      }
    }

    const invalidCases = [
      '', // empty
      '     ', // whitespace-only
      'too-short-token', // invalid length (< 43)
      `${validToken}a`, // invalid length (> 43)
      'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1+', // invalid character '+'
      'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1/', // invalid character '/'
      'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1=', // contains padding '='
      'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1v', // non-canonical (non-zero trailing 2 bits)
    ];

    for (const badToken of invalidCases) {
      expect(
        secureEnquiryLookupSchema.safeParse({
          enquiryId: mockEnquiryResponse.enquiryId,
          collegeId: 'mit-coe',
          trackingToken: badToken,
        }).success,
      ).toBe(false);
    }
  });
});
```

### 9. `frontend/src/test/enquiryQueries.test.tsx`

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import {
  collegeIdSchema,
  normalizeCollegeId,
  secureEnquiryTrackingResponseSchema,
} from '@/features/enquiries/schemas/enquiry.schema';
import {
  enquiryKeys,
  useSecureTrackEnquiryMutation,
  useSubmitEnquiryMutation,
} from '@/features/enquiries/services/enquiryQueries';
import type { EnquiryRequest } from '@/features/enquiries/types/enquiry.types';
import { ApiClientError } from '@/services/api/apiErrors';
import { mockEnquiryResponse } from './msw/handlers';
import { server } from './msw/server';

function createHookWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }

  return Wrapper;
}

describe('Enquiry Queries & Validation Normalization', () => {
  it('normalizes collegeId consistently across schema, query keys, and API requests', () => {
    expect(normalizeCollegeId('  MIT-COE  ')).toBe('mit-coe');

    const normalizedValid = collegeIdSchema.safeParse('  MIT-COE  ');
    expect(normalizedValid.success).toBe(true);
    if (normalizedValid.success) {
      expect(normalizedValid.data).toBe('mit-coe');
    }

    expect(collegeIdSchema.safeParse('INVALID_UPPERCASE').success).toBe(false);
    expect(collegeIdSchema.safeParse('a').success).toBe(false);
    expect(collegeIdSchema.safeParse('   ').success).toBe(false);
    expect(collegeIdSchema.safeParse('mit coe').success).toBe(false);

    expect(enquiryKeys.detail(' 6c3a697e-884f-4a9a-96a0-562c2216216e ', '  MIT-COE  ')).toEqual([
      'enquiries',
      'detail',
      'mit-coe',
      '6c3a697e-884f-4a9a-96a0-562c2216216e',
    ]);
  });

  it('validates SecureEnquiryTrackingResponse at runtime including optional lastUpdatedAt and rejects malformed payloads', () => {
    const valid = secureEnquiryTrackingResponseSchema.safeParse({
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      category: 'ADMISSIONS',
      status: 'RECEIVED',
      receivedAt: '2026-12-01T10:00:00Z',
      lastUpdatedAt: '2026-12-02T12:00:00Z',
    });
    expect(valid.success).toBe(true);

    const validWithoutOptional = secureEnquiryTrackingResponseSchema.safeParse({
      enquiryId: mockEnquiryResponse.enquiryId,
      collegeId: 'mit-coe',
      category: 'FEES',
      status: 'IN_REVIEW',
      receivedAt: '2026-12-01T10:00:00Z',
    });
    expect(validWithoutOptional.success).toBe(true);

    expect(
      secureEnquiryTrackingResponseSchema.safeParse({
        enquiryId: 'not-a-uuid',
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
      }).success,
    ).toBe(false);

    expect(
      secureEnquiryTrackingResponseSchema.safeParse({
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'INVALID_CAT',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
      }).success,
    ).toBe(false);

    expect(
      secureEnquiryTrackingResponseSchema.safeParse({
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: 'not-a-date',
        lastUpdatedAt: 'also-not-a-date',
      }).success,
    ).toBe(false);

    // Reject impossible calendar dates (no JS Date rollover), non-ISO strings, invalid statuses, missing fields, wrong types
    const malformedResponses: unknown[] = [
      null,
      {},
      { enquiryId: mockEnquiryResponse.enquiryId }, // missing required fields
      {
        enquiryId: '',
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
      },
      {
        enquiryId: 12345,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
      },
      {
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'ARBITRARY_INVALID_STATUS',
        receivedAt: '2026-12-01T10:00:00Z',
      },
      {
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-02-30T10:00:00Z', // impossible calendar date
      },
      {
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01', // missing time component
      },
      {
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        category: 'ADMISSIONS',
        status: 'RECEIVED',
        receivedAt: '2026-12-01T10:00:00Z',
        lastUpdatedAt: '2026-13-01T10:00:00Z', // invalid month
      },
    ];

    for (const badResponse of malformedResponses) {
      expect(secureEnquiryTrackingResponseSchema.safeParse(badResponse).success).toBe(false);
    }
  });

  it('fails closed in useSecureTrackEnquiryMutation while backend tracking is unready', async () => {
    const wrapper = createHookWrapper();
    const { result } = renderHook(() => useSecureTrackEnquiryMutation(), { wrapper });

    act(() => {
      result.current.mutate({
        enquiryId: mockEnquiryResponse.enquiryId,
        collegeId: 'mit-coe',
        trackingToken: 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s',
      });
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeInstanceOf(ApiClientError);
    expect(result.current.error).toMatchObject({
      status: 501,
    });
  });

  it('submits enquiry via useSubmitEnquiryMutation with normalized collegeId and propagates errors', async () => {
    let capturedBody: EnquiryRequest | null = null;

    server.use(
      http.post('/api/v1/enquiries', async ({ request }) => {
        capturedBody = (await request.json()) as EnquiryRequest;
        return HttpResponse.json(
          {
            success: true,
            message: 'Enquiry submitted successfully',
            data: mockEnquiryResponse,
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 201 },
        );
      }),
    );

    const wrapper = createHookWrapper();
    const { result } = renderHook(() => useSubmitEnquiryMutation(), { wrapper });

    const payload: EnquiryRequest = {
      collegeId: '  MIT-COE  ',
      studentName: 'Aditi Sharma',
      studentEmail: 'aditi.sharma@example.com',
      category: 'ADMISSIONS',
      question: 'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
    };

    act(() => {
      result.current.mutate(payload);
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(capturedBody).toEqual({
      ...payload,
      collegeId: 'mit-coe',
    });

    server.use(
      http.post('/api/v1/enquiries', () => {
        return HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: [
              {
                field: 'studentEmail',
                message: 'Invalid email domain',
                rejectedValue: 'aditi.sharma@example.com',
              },
            ],
            timestamp: '2026-12-01T10:00:00Z',
          },
          { status: 400 },
        );
      }),
    );

    act(() => {
      result.current.mutate(payload);
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeInstanceOf(ApiClientError);
    expect(result.current.error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });
});
```

### 10. `frontend/src/test/msw/handlers.ts`

```ts
import { http, HttpResponse } from 'msw';
import type { EnquiryRequest, EnquiryResponse } from '@/features/enquiries/types/enquiry.types';
import type { ApiResponse, HealthResponse } from '@/services/api/apiTypes';

export const mockHealthResponse: HealthResponse = {
  status: 'UP',
  service: 'AI College Enquiry Assistant',
  version: '1.0.0',
};

export const mockEnquiryResponse: EnquiryResponse = {
  enquiryId: '6c3a697e-884f-4a9a-96a0-562c2216216e',
  collegeId: 'mit-coe',
  studentName: 'Aditi Sharma',
  studentEmail: 'aditi.sharma@example.com',
  category: 'ADMISSIONS',
  question: 'What are the cutoff ranks for Computer Engineering for the 2026 academic year?',
  status: 'RECEIVED',
  receivedAt: '2026-12-01T10:00:00Z',
};

export const defaultHandlers = [
  http.get('/api/v1/health', () => {
    return HttpResponse.json(mockHealthResponse, { status: 200 });
  }),

  http.post('/api/v1/enquiries', async ({ request }) => {
    const payload = (await request.json()) as Partial<EnquiryRequest>;
    const body: ApiResponse<EnquiryResponse> = {
      success: true,
      message: 'Enquiry submitted successfully',
      data: {
        ...mockEnquiryResponse,
        collegeId: payload.collegeId ?? mockEnquiryResponse.collegeId,
        studentName: payload.studentName ?? mockEnquiryResponse.studentName,
        studentEmail: payload.studentEmail ?? mockEnquiryResponse.studentEmail,
        category: payload.category ?? mockEnquiryResponse.category,
        question: payload.question ?? mockEnquiryResponse.question,
      },
      timestamp: '2026-12-01T10:00:00Z',
    };
    return HttpResponse.json(body, { status: 201 });
  }),
];
```

---

## 2. Verification Evidence (Latest Run in `frontend/`)

All five verification gates exited with code `0`:

| Command | Result | Details |
|---|---|---|
| `npm run format:check` | **PASS** | `All matched files use Prettier code style!` |
| `npm run typecheck` | **PASS** | `tsc --noEmit` (0 errors) |
| `npm run lint` | **PASS** | `eslint .` (0 errors, 0 warnings) |
| `npm run test -- --run` | **PASS** | `vitest --run` — **7 test files passed (7), 50 passed (50), 0 failed, 0 skipped** (Duration: `7.48s`) |
| `npm run build` | **PASS** | `tsc --noEmit && vite build` — `dist/index.html` (`0.46 kB`), `dist/assets/index-DFNkpCjQ.css` (`27.45 kB`), `dist/assets/index-BLeVsM83.js` (`587.25 kB`) in `1.11s` |

### Vitest Per-File Breakdown (`50/50` Passed, `0` Failed, `0` Skipped)

| Test File | Passed | Failed | Skipped | Duration |
|---|---:|---:|---:|---:|
| `src/test/api.test.ts` | 6 | 0 | 0 | 158ms |
| `src/test/designSystem.test.tsx` | 7 | 0 | 0 | 425ms |
| `src/test/enquiryQueries.test.tsx` | 4 | 0 | 0 | 291ms |
| `src/test/enquiryTracking.test.tsx` | 7 | 0 | 0 | 487ms |
| `src/test/app.test.tsx` | 8 | 0 | 0 | 708ms |
| `src/test/shell.test.tsx` | 8 | 0 | 0 | 1155ms |
| `src/test/enquirySubmission.test.tsx` | 10 | 0 | 0 | 1640ms |
| **Total** | **50** | **0** | **0** | **7.48s** |

---

## 3. Full Frontend Legacy-Endpoint Search Results

Searched all files under `frontend/` (excluding `node_modules/` and `dist/`) for `getEnquiryById|useEnquiryQuery|/enquiries/`:
- **Production components/hooks/services (`frontend/src/`):** `0` callers of `getEnquiryById()`, `0` callers of `useEnquiryQuery()`, `0` callers of `GET /api/v1/enquiries/{id}`.
- **Remaining mentions:**
  - `TrackEnquiryPage.tsx` (status notice text explaining `GET /api/v1/enquiries/{id}` is disconnected and awaiting `POST /api/v1/enquiries/track`).
  - `enquiriesApi.ts` (JSDoc comment documenting disconnection from `GET /api/v1/enquiries/{id}` and prepared `POST /api/v1/enquiries/track` contract).
  - `frontend/README.md` lines 87–88 (pre-existing Phase 2/F1 documentation).
  - `enquiryTracking.test.tsx` & `enquirySubmission.test.tsx` (negative test assertions proving `GET /api/v1/enquiries/:id` is never called).

---

## 4. Git Status & Change Attribution

### Change Attribution
- **F3.3 Scope (Untracked files modified/created for F3.3 & review):**
  - `frontend/src/features/enquiries/types/enquiry.types.ts`
  - `frontend/src/features/enquiries/schemas/enquiry.schema.ts`
  - `frontend/src/services/api/enquiriesApi.ts`
  - `frontend/src/features/enquiries/services/enquiryQueries.ts`
  - `frontend/src/features/enquiries/pages/TrackEnquiryPage.tsx`
  - `frontend/src/features/enquiries/components/EnquiryTrackingForm.tsx`
  - `frontend/src/features/enquiries/components/EnquiryTrackingResult.tsx`
  - `frontend/src/test/api.test.ts`
  - `frontend/src/test/enquiryQueries.test.tsx`
  - `frontend/src/test/enquiryTracking.test.tsx`
  - `frontend/src/test/enquirySubmission.test.tsx`
  - `frontend/src/test/msw/handlers.ts`
  - `docs/review/FRONTEND_F3_3_FINAL_REVIEW.md`
  - `docs/review/FRONTEND_F3_3_SOURCE_EVIDENCE.md`
- **Pre-Existing Working-Tree Changes (Untouched by F3.3):**
  - Tracked modifications in `git diff --stat`: `DatabaseConfigValidator.java`, `EnquiryEntity.java`, `GlobalExceptionHandler.java`, `CollegeTenant.java`, `DatabaseConfigValidatorTests.java`, `CollegeTenantTests.java`, `D deployment/docker-compose.yml`, `frontend/README.md`.
  - Untracked backend `V2`/`V3` & tenant persistence files, `docs/planning/`, `docs/product/`, `docs/architecture/`, `docs/audits/`, `docs/frontend/`, and earlier review ZIPs.

### `git status --short --untracked-files=all`
```text
M backend/src/main/java/com/college/enquiry/config/DatabaseConfigValidator.java
 M backend/src/main/java/com/college/enquiry/entity/EnquiryEntity.java
 M backend/src/main/java/com/college/enquiry/exception/GlobalExceptionHandler.java
 M backend/src/main/java/com/college/enquiry/tenant/CollegeTenant.java
 M backend/src/test/java/com/college/enquiry/config/DatabaseConfigValidatorTests.java
 M backend/src/test/java/com/college/enquiry/tenant/CollegeTenantTests.java
 D deployment/docker-compose.yml
 M frontend/README.md
?? ai-college-planning-review-v1.0.1.zip
?? ai-college-planning-review-v1.0.2.zip
?? ai-college-planning-review-v1.0.3-final.zip
?? ai-college-planning-review-v1.0.3.zip
?? ai-college-planning-review.zip
?? backend/src/main/java/com/college/enquiry/entity/College.java
?? backend/src/main/java/com/college/enquiry/entity/CollegeMembership.java
?? backend/src/main/java/com/college/enquiry/entity/CollegeStatus.java
?? backend/src/main/java/com/college/enquiry/entity/MembershipRole.java
?? backend/src/main/java/com/college/enquiry/entity/MembershipStatus.java
?? backend/src/main/java/com/college/enquiry/entity/PlatformRole.java
?? backend/src/main/java/com/college/enquiry/entity/User.java
?? backend/src/main/java/com/college/enquiry/exception/DuplicateResourceException.java
?? backend/src/main/java/com/college/enquiry/repository/CollegeMembershipRepository.java
?? backend/src/main/java/com/college/enquiry/repository/CollegeRepository.java
?? backend/src/main/java/com/college/enquiry/repository/UserRepository.java
?? backend/src/main/java/com/college/enquiry/service/CollegeMembershipService.java
?? backend/src/main/java/com/college/enquiry/service/CollegeService.java
?? backend/src/main/java/com/college/enquiry/service/UserService.java
?? backend/src/main/resources/db/migration/V2__create_users_colleges_and_memberships.sql
?? backend/src/main/resources/db/migration/V3__increase_timestamp_precision.sql
?? backend/src/test/java/com/college/enquiry/migration/FlywaySchemaAndCompatibilityTests.java
?? backend/src/test/java/com/college/enquiry/repository/CollegeMembershipRepositoryTests.java
?? backend/src/test/java/com/college/enquiry/repository/CollegeRepositoryTests.java
?? backend/src/test/java/com/college/enquiry/repository/UserRepositoryTests.java
?? backend/src/test/java/com/college/enquiry/service/TenantPersistenceServiceTests.java
?? backend/src/test/resources/application-mysqltest.yaml
?? docs/architecture/PRODUCT_ARCHITECTURE_ROADMAP.md
?? docs/audits/BACKEND_F3_ARCHIVE_MANIFEST.md
?? docs/audits/F3.1_REMEDIATION_REPORT.md
?? docs/audits/F3_BACKEND_READINESS_AUDIT.md
?? docs/audits/backend-f3-readiness-review.zip
?? docs/deployment/docker-compose.yml
?? docs/frontend/F3.1_IMPLEMENTATION_REPORT.md
?? docs/frontend/F3.1_REMEDIATION_REPORT.md
?? docs/frontend/F3.2_IMPLEMENTATION_REPORT.md
?? docs/frontend/F3.2_REMEDIATION_REPORT.md
?? docs/frontend/F3.3_IMPLEMENTATION_REPORT.md
?? docs/frontend/F3_FINAL_COMPLETION_REPORT.md
?? docs/frontend/F3_IMPLEMENTATION_ROADMAP.md
?? docs/frontend/F3_READINESS_AUDIT.md
?? docs/planning/DEPENDENCY_MATRIX.md
?? docs/planning/IMPLEMENTATION_ROADMAP.md
?? docs/planning/RELEASE_STRATEGY.md
?? docs/product/COMPLETE_FEATURE_INVENTORY.md
?? docs/product/PRODUCT_REQUIREMENTS.md
?? docs/review/FINAL_PLANNING_VALIDATION_REPORT.md
?? docs/review/FRONTEND_F3_3_FINAL_REVIEW.md
?? docs/review/MYSQL_8_VERIFICATION_REPORT.md
?? docs/review/PLANNING_REVIEW_INDEX.md
?? docs/review/PLANNING_REVIEW_REMEDIATION_REPORT.md
?? docs/review/PLANNING_REVIEW_REMEDIATION_V1.0.2.md
?? docs/review/PLANNING_REVIEW_REMEDIATION_V1.0.3.md
?? docs/review/PLANNING_REVIEW_REMEDIATION_V1.0.3_FINAL.md
?? frontend-f3.2-remediation-review.zip
?? frontend-f3.2-review.zip
?? frontend-f3.3-review.zip
?? frontend/.env.example
?? frontend/.nvmrc
?? frontend/.prettierignore
?? frontend/.prettierrc
?? frontend/eslint.config.js
?? frontend/index.html
?? frontend/package-lock.json
?? frontend/package.json
?? frontend/src/app/App.tsx
?? frontend/src/app/pages/HealthPage.tsx
?? frontend/src/app/pages/HomePage.tsx
?? frontend/src/app/pages/NotFoundPage.tsx
?? frontend/src/app/queryClient.ts
?? frontend/src/app/router.tsx
?? frontend/src/components/feedback/EmptyState.tsx
?? frontend/src/components/feedback/ErrorBoundary.tsx
?? frontend/src/components/feedback/ErrorState.tsx
?? frontend/src/components/feedback/LoadingIndicator.tsx
?? frontend/src/components/shared/PageHeader.tsx
?? frontend/src/components/ui/Avatar.tsx
?? frontend/src/components/ui/Badge.tsx
?? frontend/src/components/ui/Button.tsx
?? frontend/src/components/ui/Card.tsx
?? frontend/src/components/ui/Input.tsx
?? frontend/src/components/ui/Select.tsx
?? frontend/src/components/ui/Separator.tsx
?? frontend/src/components/ui/Textarea.tsx
?? frontend/src/components/ui/buttonVariants.ts
?? frontend/src/features/enquiries/components/EnquiryForm.tsx
?? frontend/src/features/enquiries/components/EnquirySuccessCard.tsx
?? frontend/src/features/enquiries/components/EnquiryTrackingForm.tsx
?? frontend/src/features/enquiries/components/EnquiryTrackingResult.tsx
?? frontend/src/features/enquiries/pages/NewEnquiryPage.tsx
?? frontend/src/features/enquiries/pages/TrackEnquiryPage.tsx
?? frontend/src/features/enquiries/schemas/enquiry.schema.ts
?? frontend/src/features/enquiries/services/enquiryQueries.ts
?? frontend/src/features/enquiries/types/enquiry.types.ts
?? frontend/src/layouts/AppHeader.tsx
?? frontend/src/layouts/AppSidebar.tsx
?? frontend/src/layouts/RootLayout.tsx
?? frontend/src/layouts/navigation.ts
?? frontend/src/main.tsx
?? frontend/src/services/api/apiErrors.ts
?? frontend/src/services/api/apiTypes.ts
?? frontend/src/services/api/enquiriesApi.ts
?? frontend/src/services/api/healthApi.ts
?? frontend/src/services/api/httpClient.ts
?? frontend/src/styles/index.css
?? frontend/src/test/api.test.ts
?? frontend/src/test/app.test.tsx
?? frontend/src/test/designSystem.test.tsx
?? frontend/src/test/enquiryQueries.test.tsx
?? frontend/src/test/enquirySubmission.test.tsx
?? frontend/src/test/enquiryTracking.test.tsx
?? frontend/src/test/msw/handlers.ts
?? frontend/src/test/msw/server.ts
?? frontend/src/test/setup.ts
?? frontend/src/test/shell.test.tsx
?? frontend/src/utils/cn.ts
?? frontend/src/vite-env.d.ts
?? frontend/tsconfig.json
?? frontend/vite.config.ts
```

### `git diff --stat`
```text
.../enquiry/config/DatabaseConfigValidator.java    | 112 +++++++++++++--
 .../com/college/enquiry/entity/EnquiryEntity.java  |  19 +++
 .../enquiry/exception/GlobalExceptionHandler.java  |  11 ++
 .../com/college/enquiry/tenant/CollegeTenant.java  |   3 +-
 .../config/DatabaseConfigValidatorTests.java       | 154 +++++++++++++++++++++
 .../college/enquiry/tenant/CollegeTenantTests.java |  15 ++
 deployment/docker-compose.yml                      |  33 -----
 frontend/README.md                                 | 104 ++++++++++++--
 8 files changed, 396 insertions(+), 55 deletions(-)
```
