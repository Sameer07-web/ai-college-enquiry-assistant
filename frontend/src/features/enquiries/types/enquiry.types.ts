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
