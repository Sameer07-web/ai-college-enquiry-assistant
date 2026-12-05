package com.college.enquiry.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class StudentPortalDtos {

    private StudentPortalDtos() {
    }

    public record StudentProfileResponse(
            String userId,
            String fullName,
            String email,
            String phone,
            String city,
            String state,
            String academicStream,
            String targetDegree,
            String gpaOrPercentage,
            Integer graduationYear,
            Instant updatedAt
    ) {
    }

    public record UpdateStudentProfileRequest(
            @Size(max = 30, message = "Phone must not exceed 30 characters")
            String phone,
            @Size(max = 100, message = "City must not exceed 100 characters")
            String city,
            @Size(max = 100, message = "State must not exceed 100 characters")
            String state,
            @Size(max = 100, message = "Academic stream must not exceed 100 characters")
            String academicStream,
            @Size(max = 100, message = "Target degree must not exceed 100 characters")
            String targetDegree,
            @Size(max = 40, message = "GPA or percentage must not exceed 40 characters")
            String gpaOrPercentage,
            @Min(value = 1990, message = "Graduation year must be valid")
            @Max(value = 2040, message = "Graduation year must be valid")
            Integer graduationYear
    ) {
    }

    public record SavedCollegeItem(
            String collegeId,
            String name,
            String status,
            Instant savedAt
    ) {
    }

    public record PublicCollegeSummary(
            String collegeId,
            String name,
            String status
    ) {
    }

    public record PublicCollegeDocumentSection(
            String documentId,
            String filename,
            String category,
            int pageCount,
            int chunkCount,
            String excerpt,
            Instant updatedAt
    ) {
    }

    public record PublicCollegeCategoryCount(
            String category,
            long documentCount
    ) {
    }

    public record PublicCollegeDetail(
            String collegeId,
            String name,
            String status,
            String assistantName,
            String welcomeMessage,
            long totalIndexedDocuments,
            List<PublicCollegeCategoryCount> categoryCounts,
            List<PublicCollegeDocumentSection> coursesDocuments,
            List<PublicCollegeDocumentSection> feesDocuments,
            List<PublicCollegeDocumentSection> otherDocuments,
            Instant updatedAt
    ) {
    }

    public record PublicCollegeComparisonItem(
            String collegeId,
            String name,
            String status,
            String assistantName,
            long totalIndexedDocuments,
            long coursesDocumentsCount,
            long feesDocumentsCount,
            long admissionsDocumentsCount,
            long scholarshipsDocumentsCount,
            long hostelDocumentsCount,
            List<PublicCollegeDocumentSection> coursesHighlights,
            List<PublicCollegeDocumentSection> feesHighlights,
            Instant updatedAt
    ) {
    }

    public record StudentDashboardResponse(
            long totalEnquiries,
            long openEnquiries,
            long savedCollegesCount,
            long unreadNotificationsCount,
            List<EnquiryResponse> recentEnquiries,
            long respondedEnquiriesCount,
            long aiChatsCount
    ) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Current password is required")
            String currentPassword,
            @NotBlank(message = "New password is required")
            @Size(min = 8, max = 128, message = "Password must be between 8 and 128 characters")
            @Pattern(
                    regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).+$",
                    message = "Password must contain at least one uppercase letter, lowercase letter, digit, and special character"
            )
            String newPassword
    ) {
    }
}
