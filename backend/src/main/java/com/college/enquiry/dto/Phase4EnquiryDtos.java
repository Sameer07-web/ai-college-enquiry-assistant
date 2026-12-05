package com.college.enquiry.dto;

import com.college.enquiry.entity.EnquiryResponseType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class Phase4EnquiryDtos {

    private Phase4EnquiryDtos() {
    }

    public record AdminEnquirySummary(
            String enquiryId,
            String collegeId,
            String studentName,
            String studentEmail,
            String category,
            String question,
            String status,
            Instant receivedAt,
            String assignedToUserId,
            String assignedToName
    ) {
    }

    public record PagedEnquiryResponse(
            List<AdminEnquirySummary> items,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {
    }

    public record EnquiryResponseItem(
            String responseId,
            String responseType,
            String body,
            String authorUserId,
            String authorName,
            Instant createdAt
    ) {
    }

    public record StatusHistoryItem(
            String fromStatus,
            String toStatus,
            String changedByName,
            String note,
            Instant createdAt
    ) {
    }

    public record AdminEnquiryDetailResponse(
            String enquiryId,
            String collegeId,
            String studentName,
            String studentEmail,
            String category,
            String question,
            String status,
            Instant receivedAt,
            String assignedToUserId,
            String assignedToName,
            List<EnquiryResponseItem> responses,
            List<StatusHistoryItem> statusHistory
    ) {
    }

    /**
     * Student-facing enquiry detail DTO. Contains ONLY PUBLIC official replies,
     * never INTERNAL_NOTE entries.
     */
    public record StudentEnquiryDetailResponse(
            String enquiryId,
            String collegeId,
            String studentName,
            String studentEmail,
            String category,
            String question,
            String status,
            Instant receivedAt,
            List<EnquiryResponseItem> publicResponses,
            List<StatusHistoryItem> statusHistory
    ) {
    }

    public record UpdateEnquiryStatusRequest(
            @NotBlank(message = "Status is required")
            String status,
            @Size(max = 500, message = "Note must not exceed 500 characters")
            String note
    ) {
    }

    public record AssignEnquiryRequest(
            String assignedToUserId
    ) {
    }

    public record CreateEnquiryReplyRequest(
            @NotNull(message = "Response type is required")
            EnquiryResponseType responseType,
            @NotBlank(message = "Response body is required")
            @Size(min = 2, max = 2000, message = "Response body must be between 2 and 2000 characters")
            String body
    ) {
    }

    public record CollegeDashboardResponse(
            String collegeId,
            String collegeName,
            long totalEnquiries,
            long openEnquiries,
            long unassignedEnquiries,
            long respondedEnquiries,
            long resolvedOrClosedEnquiries,
            long activeStaffCount,
            long indexedDocumentsCount,
            long aiQueriesCount,
            long inReviewEnquiries,
            long receivedEnquiries
    ) {
    }
}
