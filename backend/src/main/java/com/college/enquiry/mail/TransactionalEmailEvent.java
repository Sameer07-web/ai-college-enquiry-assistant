package com.college.enquiry.mail;

import java.util.Objects;

/**
 * Domain event published inside transactional services to dispatch notification emails
 * strictly after database commit. Token values are redacted in {@link #toString()}.
 */
public record TransactionalEmailEvent(
        Type type,
        String recipientEmail,
        String recipientName,
        String collegeId,
        String collegeName,
        String referenceId,
        String secretToken,
        String status,
        String summary
) {

    public enum Type {
        EMAIL_VERIFICATION,
        PASSWORD_RESET,
        STAFF_INVITE,
        STAFF_ASSIGNED,
        ENQUIRY_TRACKING,
        ENQUIRY_UPDATE
    }

    public static TransactionalEmailEvent emailVerification(
            String recipientEmail,
            String recipientName,
            String rawToken) {
        return new TransactionalEmailEvent(
                Type.EMAIL_VERIFICATION,
                Objects.requireNonNull(recipientEmail),
                recipientName,
                null,
                null,
                null,
                Objects.requireNonNull(rawToken),
                null,
                null
        );
    }

    public static TransactionalEmailEvent passwordReset(
            String recipientEmail,
            String recipientName,
            String rawToken) {
        return new TransactionalEmailEvent(
                Type.PASSWORD_RESET,
                Objects.requireNonNull(recipientEmail),
                recipientName,
                null,
                null,
                null,
                Objects.requireNonNull(rawToken),
                null,
                null
        );
    }

    public static TransactionalEmailEvent staffInvite(
            String recipientEmail,
            String recipientName,
            String collegeId,
            String collegeName,
            String rawOnboardingToken) {
        return new TransactionalEmailEvent(
                Type.STAFF_INVITE,
                Objects.requireNonNull(recipientEmail),
                recipientName,
                collegeId,
                collegeName,
                collegeId,
                Objects.requireNonNull(rawOnboardingToken),
                null,
                null
        );
    }

    public static TransactionalEmailEvent staffAssigned(
            String recipientEmail,
            String recipientName,
            String collegeId,
            String collegeName) {
        return new TransactionalEmailEvent(
                Type.STAFF_ASSIGNED,
                Objects.requireNonNull(recipientEmail),
                recipientName,
                collegeId,
                collegeName,
                collegeId,
                null,
                null,
                null
        );
    }

    public static TransactionalEmailEvent enquiryTracking(
            String recipientEmail,
            String recipientName,
            String collegeId,
            String enquiryId,
            String rawTrackingToken) {
        return new TransactionalEmailEvent(
                Type.ENQUIRY_TRACKING,
                Objects.requireNonNull(recipientEmail),
                recipientName,
                collegeId,
                null,
                enquiryId,
                Objects.requireNonNull(rawTrackingToken),
                null,
                null
        );
    }

    public static TransactionalEmailEvent enquiryUpdate(
            String recipientEmail,
            String recipientName,
            String collegeId,
            String enquiryId,
            String status,
            String summary) {
        return new TransactionalEmailEvent(
                Type.ENQUIRY_UPDATE,
                Objects.requireNonNull(recipientEmail),
                recipientName,
                collegeId,
                null,
                enquiryId,
                null,
                status,
                summary
        );
    }

    @Override
    public String toString() {
        return "TransactionalEmailEvent[type=" + type
                + ", recipient=" + TransactionalEmailService.maskEmail(recipientEmail)
                + ", collegeId=" + collegeId
                + ", referenceId=" + referenceId
                + ", secretToken=[REDACTED]]";
    }
}
