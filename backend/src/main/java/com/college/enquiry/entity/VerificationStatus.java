package com.college.enquiry.entity;

/**
 * Provenance verification status for ingested college profile, course, and fee records.
 */
public enum VerificationStatus {
    VERIFIED,
    NEEDS_REVIEW,
    NOT_VERIFIED,
    OUTDATED
}
