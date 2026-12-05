package com.college.enquiry.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class RagDtos {

    private RagDtos() {
    }

    public record DocumentSummaryResponse(
            String documentId,
            String collegeId,
            String filename,
            String contentType,
            long fileSizeBytes,
            String contentHash,
            String category,
            String status,
            int pageCount,
            int chunkCount,
            String errorMessage,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record ChatQueryRequest(
            @NotBlank(message = "Question is required")
            @Size(min = 2, max = 500, message = "Question must be between 2 and 500 characters")
            String question,
            String conversationId,
            @Size(max = 50, message = "College identifier must not exceed 50 characters")
            String collegeSlug
    ) {
        public ChatQueryRequest(String question, String conversationId) {
            this(question, conversationId, null);
        }
    }

    public record CitationItem(
            String documentId,
            String documentName,
            String chunkId,
            int chunkIndex,
            int pageNumber,
            String excerpt,
            double score
    ) {
    }

    public record ChatQueryResponse(
            String conversationId,
            String messageId,
            String collegeId,
            String collegeName,
            String question,
            String answer,
            boolean abstained,
            List<CitationItem> citations,
            List<String> suggestedFollowUps,
            long latencyMs,
            Instant createdAt
    ) {
    }

    public record ConversationSummaryResponse(
            String conversationId,
            String collegeId,
            String collegeName,
            String title,
            long messageCount,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record ConversationMessageResponse(
            String messageId,
            String question,
            String answer,
            boolean abstained,
            List<CitationItem> citations,
            Boolean helpfulFeedback,
            long latencyMs,
            Instant createdAt
    ) {
    }

    public record ConversationDetailResponse(
            String conversationId,
            String collegeId,
            String collegeName,
            String title,
            Instant createdAt,
            Instant updatedAt,
            List<ConversationMessageResponse> messages
    ) {
    }

    public record ChatFeedbackRequest(
            @NotNull(message = "Helpful flag is required")
            Boolean helpful,
            @Size(max = 500, message = "Comment must not exceed 500 characters")
            String comment
    ) {
    }

    public record CollegeChatLogItem(
            String messageId,
            String conversationId,
            String studentUserId,
            String studentName,
            String question,
            String answer,
            boolean abstained,
            Instant createdAt
    ) {
    }
}
