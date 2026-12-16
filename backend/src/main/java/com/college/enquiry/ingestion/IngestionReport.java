package com.college.enquiry.ingestion;

import java.util.List;

/**
 * Summary report produced by {@link CollegeIngestionService} for a batch of college records.
 */
public record IngestionReport(
        int totalRecords,
        int createdColleges,
        int updatedProfiles,
        int upsertedCourses,
        int upsertedFees,
        int rejectedRecords,
        List<String> errors
) {
}
