package com.college.enquiry.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class EnquiryTrackingDtos {

    private EnquiryTrackingDtos() {
    }

    public record SecureEnquiryTrackingRequest(
            @NotBlank(message = "Enquiry identifier is required")
            @Size(min = 36, max = 36, message = "Enquiry identifier must be a valid UUID")
            String enquiryId,

            @NotBlank(message = "College identifier is required")
            @Size(min = 2, max = 50, message = "College identifier must be between 2 and 50 characters")
            String collegeId,

            @NotBlank(message = "Tracking token is required")
            @Pattern(regexp = "^[A-Za-z0-9_-]{43}$", message = "Tracking token format is invalid")
            String trackingToken
    ) {
    }

    /**
     * Privacy-minimized tracking response matching Frontend F3.3 SecureEnquiryTrackingResponse.
     * Excludes studentEmail, studentName, and question PII.
     */
    public record SecureEnquiryTrackingResponse(
            String enquiryId,
            String collegeId,
            String category,
            String status,
            Instant receivedAt,
            Instant lastUpdatedAt
    ) {
    }
}
