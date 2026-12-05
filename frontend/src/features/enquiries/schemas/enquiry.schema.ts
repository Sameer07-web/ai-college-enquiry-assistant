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
  category: z.enum(ENQUIRY_CATEGORIES, 'Please select an enquiry category'),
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
  category: z.enum(ENQUIRY_CATEGORIES, 'Please select an enquiry category'),
  status: z.enum(ENQUIRY_STATUSES),
  receivedAt: isoTimestampSchema,
  lastUpdatedAt: isoTimestampSchema.optional(),
});
