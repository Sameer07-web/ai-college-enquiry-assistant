package com.college.enquiry.entity;

import java.util.EnumSet;
import java.util.Set;

/**
 * Valid enquiry lifecycle statuses and state transitions for Phase 4 triage workflow (E-02).
 */
public enum EnquiryStatus {
    RECEIVED,
    IN_REVIEW,
    RESPONDED,
    RESOLVED,
    CLOSED;

    private Set<EnquiryStatus> allowedTargets() {
        return switch (this) {
            case RECEIVED -> EnumSet.of(IN_REVIEW, RESPONDED, CLOSED);
            case IN_REVIEW -> EnumSet.of(RESPONDED, RESOLVED, CLOSED);
            case RESPONDED -> EnumSet.of(IN_REVIEW, RESOLVED, CLOSED);
            case RESOLVED -> EnumSet.of(IN_REVIEW, CLOSED);
            case CLOSED -> EnumSet.noneOf(EnquiryStatus.class);
        };
    }

    public boolean canTransitionTo(EnquiryStatus target) {
        return target != null && allowedTargets().contains(target);
    }

    public void requireValidTransition(EnquiryStatus target) {
        if (!canTransitionTo(target)) {
            throw new IllegalArgumentException(
                    "Invalid enquiry status transition from " + this.name() + " to " + (target != null ? target.name() : "null"));
        }
    }

    public static EnquiryStatus fromString(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Enquiry status is required");
        }
        try {
            return EnquiryStatus.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Unsupported enquiry status: " + raw);
        }
    }
}
