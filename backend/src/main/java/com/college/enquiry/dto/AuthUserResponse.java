package com.college.enquiry.dto;

import java.util.List;

/**
 * Safe authenticated user profile returned by /api/v1/auth/me and login/register.
 * Never includes password hashes or session identifiers.
 */
public record AuthUserResponse(
        String userId,
        String fullName,
        String email,
        boolean enabled,
        boolean emailVerified,
        String platformRole,
        List<String> effectiveRoles,
        List<MembershipSummary> memberships,
        boolean mfaEnabled
) {
    public AuthUserResponse(
            String userId,
            String fullName,
            String email,
            boolean enabled,
            boolean emailVerified,
            String platformRole,
            List<String> effectiveRoles,
            List<MembershipSummary> memberships) {
        this(userId, fullName, email, enabled, emailVerified, platformRole, effectiveRoles, memberships, false);
    }

    public record MembershipSummary(
            String collegeId,
            String collegeName,
            String role,
            String status
    ) {
    }
}
