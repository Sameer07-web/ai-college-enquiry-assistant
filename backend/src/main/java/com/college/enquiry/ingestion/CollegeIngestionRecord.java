package com.college.enquiry.ingestion;

import com.college.enquiry.entity.VerificationStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Validated ingestion payload for a single college profile, its courses, and fee records.
 */
public record CollegeIngestionRecord(
        String collegeSlug,
        String collegeName,
        String officialWebsite,
        String state,
        String district,
        String city,
        String address,
        String institutionType,
        String affiliatedUniversity,
        String accreditation,
        String sourceUrl,
        String sourceType,
        LocalDate dateCollected,
        Instant lastVerifiedAt,
        VerificationStatus verificationStatus,
        List<CourseRecord> courses
) {
    public record CourseRecord(
            String courseName,
            String degree,
            String branch,
            String duration,
            String eligibility,
            Integer intake,
            String sourceUrl,
            String sourceType,
            LocalDate dateCollected,
            Instant lastVerifiedAt,
            VerificationStatus verificationStatus,
            List<FeeRecord> fees
    ) {
    }

    public record FeeRecord(
            BigDecimal tuitionFee,
            BigDecimal hostelFee,
            String currency,
            String academicYear,
            String sourceUrl,
            String sourceType,
            LocalDate dateCollected,
            Instant lastVerifiedAt,
            VerificationStatus verificationStatus
    ) {
    }
}
