package com.college.enquiry.dto;

import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.SubscriptionStatus;
import com.college.enquiry.entity.TicketPriority;
import com.college.enquiry.entity.TicketStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Data transfer records for Phase 6 Platform Governance, Analytics, TOTP MFA,
 * Session Management, Personal Student Vault, and Compliance APIs.
 */
public final class Phase6GovernanceDtos {

    private Phase6GovernanceDtos() {
    }

    public record PlatformDashboardResponse(
            long totalColleges,
            long activeColleges,
            long pendingApprovalColleges,
            long suspendedColleges,
            long totalUsers,
            long totalEnquiries,
            long totalDocuments,
            long totalAiMessages,
            long openSupportTickets
    ) {
    }

    public record SubscriptionPlanItem(
            String planCode,
            String name,
            BigDecimal monthlyPriceUsd,
            int maxDocuments,
            int maxAiMessagesPerMonth,
            int maxStaffMembers,
            int maxStorageMb
    ) {
    }

    public record TenantSubscriptionResponse(
            String subscriptionId,
            String collegeId,
            String collegeName,
            String planCode,
            String planName,
            String status,
            Instant startsAt,
            Instant endsAt,
            int currentDocuments,
            int maxDocuments,
            int currentMonthAiMessages,
            int maxAiMessagesPerMonth,
            int currentStaffMembers,
            int maxStaffMembers,
            long currentStorageBytes,
            int maxStorageMb
    ) {
    }

    public record UpdateTenantSubscriptionRequest(
            @NotBlank(message = "Plan code is required") String planCode,
            SubscriptionStatus status
    ) {
    }

    public record AuditLogItem(
            String auditId,
            String actorEmail,
            String action,
            String targetType,
            String targetId,
            String details,
            Instant createdAt
    ) {
    }

    public record SupportTicketItem(
            String ticketId,
            String collegeId,
            String collegeName,
            String createdByEmail,
            String subject,
            String description,
            String priority,
            String status,
            String resolutionNote,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CreateSupportTicketRequest(
            @NotBlank(message = "Subject is required")
            @Size(max = 200, message = "Subject must not exceed 200 characters")
            String subject,
            @NotBlank(message = "Description is required")
            @Size(max = 2000, message = "Description must not exceed 2000 characters")
            String description,
            @NotNull(message = "Priority is required")
            TicketPriority priority
    ) {
    }

    public record UpdateSupportTicketRequest(
            @NotNull(message = "Ticket status is required")
            TicketStatus status,
            @Size(max = 1000, message = "Resolution note must not exceed 1000 characters")
            String resolutionNote
    ) {
    }

    public record PlatformUserItem(
            String userId,
            String fullName,
            String email,
            String platformRole,
            boolean enabled,
            boolean emailVerified,
            Instant createdAt
    ) {
    }

    public record UpdateUserStatusRequest(
            boolean enabled,
            @Size(max = 300) String reason
    ) {
    }

    public record OnboardingCollegeRequest(
            @NotBlank(message = "College identifier is required")
            @Size(min = 2, max = 50)
            String collegeId,
            @NotBlank(message = "College name is required")
            @Size(max = 200)
            String name,
            CollegeStatus initialStatus
    ) {
    }

    public record CountByKeyItem(String label, long count) {
    }

    public record TrendPoint(String date, long count) {
    }

    public record FrequentQuestionItem(String question, long askCount) {
    }

    public record CollegeAnalyticsResponse(
            String collegeId,
            String collegeName,
            long totalEnquiries,
            long openEnquiries,
            long resolvedEnquiries,
            long totalDocuments,
            long indexedDocuments,
            long totalAiQueries,
            long abstainedAiQueries,
            double abstentionRatePercent,
            long helpfulFeedbackCount,
            long unhelpfulFeedbackCount,
            List<CountByKeyItem> enquiriesByStatus,
            List<CountByKeyItem> enquiriesByCategory,
            List<TrendPoint> enquiryTrend,
            List<FrequentQuestionItem> frequentQuestions
    ) {
    }

    public record TenantAnalyticsRow(
            String collegeId,
            String collegeName,
            String status,
            String planCode,
            long totalEnquiries,
            long totalDocuments,
            long totalAiQueries,
            long storageBytes
    ) {
    }

    public record PlatformAnalyticsResponse(
            long totalColleges,
            long totalEnquiries,
            long totalDocuments,
            long totalAiQueries,
            long totalAbstainedQueries,
            List<CountByKeyItem> collegesByStatus,
            List<CountByKeyItem> enquiriesByStatus,
            List<TenantAnalyticsRow> tenantBreakdown
    ) {
    }

    public record RolePermissionItem(String roleName, String permissionKey) {
    }

    public record MfaStatusResponse(boolean enabled, Instant verifiedAt, List<String> recoveryCodes) {
        public MfaStatusResponse(boolean enabled, Instant verifiedAt) {
            this(enabled, verifiedAt, List.of());
        }
    }

    public record MfaSetupResponse(String secretBase32, String otpauthUri) {
    }

    public record MfaVerifyRequest(
            @NotBlank(message = "Verification code is required")
            @Pattern(regexp = "^[0-9]{6}$", message = "Verification code must be a 6-digit numeric code")
            String code
    ) {
    }

    public record MfaDisableRequest(
            @NotBlank(message = "Current password is required")
            String currentPassword,
            @NotBlank(message = "Verification code is required")
            @Pattern(
                    regexp = "^([0-9]{6}|[A-Za-z0-9]{4}-[A-Za-z0-9]{4})$",
                    message = "Verification code must be a 6-digit code or recovery code (XXXX-XXXX)"
            )
            String code
    ) {
    }

    public record ActiveSessionItem(
            String sessionId,
            Instant createdAt,
            Instant lastAccessedAt,
            Instant expiresAt,
            boolean current
    ) {
    }

    public record StudentDocumentItem(
            String documentId,
            String title,
            String filename,
            String notes,
            long fileSizeBytes,
            String contentHash,
            Instant createdAt
    ) {
    }

    public record NotificationPreferencesDto(
            boolean emailEnquiryUpdates,
            boolean emailAiDigest,
            boolean inAppEnabled,
            Instant updatedAt
    ) {
    }

    public record UpdateNotificationPreferencesRequest(
            boolean emailEnquiryUpdates,
            boolean emailAiDigest,
            boolean inAppEnabled
    ) {
    }

    public record StudentDataExportResponse(
            Instant exportedAt,
            String userId,
            String fullName,
            String email,
            boolean emailVerified,
            NotificationPreferencesDto notificationPreferences,
            StudentPortalDtos.StudentProfileResponse academicProfile,
            List<StudentPortalDtos.SavedCollegeItem> savedColleges,
            List<EnquiryResponse> enquiries,
            List<RagDtos.ConversationSummaryResponse> aiConversations,
            List<StudentDocumentItem> personalDocuments
    ) {
    }
}
