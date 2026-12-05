package com.college.enquiry.tenant;

import com.college.enquiry.exception.InvalidTenantException;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Architectural foundation for Multi-College (Multi-Tenant) operations.
 *
 * <p><strong>Design Convention:</strong>
 * College identifiers must be lowercase alphanumeric strings with hyphens, between 2 and 50 characters
 * (e.g., {@code "mit-coe"}, {@code "stanford-eng"}).
 *
 * <p><strong>Phase 2 Scoping vs. Phase 3 Security Invariant:</strong>
 * <ul>
 *   <li><strong>Relational Database (MySQL):</strong> Tenant-scoped entities (such as {@code enquiries})
 *       contain a {@code college_id VARCHAR(50) NOT NULL} column, and repository lookups filter by
 *       {@code college_id}.</li>
 *   <li><strong>Temporary Phase 2 Limitation:</strong> A client-supplied college identifier in an HTTP
 *       header ({@value #TENANT_HEADER}) or request body is strictly a <em>requested context</em>, NEVER
 *       proof of authorization. Authentication, JWT claims, and server-side membership validation are
 *       deferred to Phase 3+.</li>
 * </ul>
 */
public final class CollegeTenant {

    public static final String TENANT_HEADER = "X-College-Id";
    private static final Pattern VALID_IDENTIFIER_PATTERN = Pattern.compile("^[a-z0-9-]{2,50}$");

    private CollegeTenant() {
        // Utility / Value convention class
    }

    /**
     * Validates whether a candidate college identifier conforms to the architectural standard.
     *
     * @param identifier the college identifier string
     * @return true if valid, false otherwise
     */
    public static boolean isValid(String identifier) {
        return identifier != null && VALID_IDENTIFIER_PATTERN.matcher(identifier.trim()).matches();
    }

    /**
     * Normalizes a college identifier to lowercase trimmed form.
     *
     * @param identifier raw identifier
     * @return normalized identifier, or null if input is null
     */
    public static String normalize(String identifier) {
        return identifier == null ? null : identifier.trim().toLowerCase(Locale.ROOT);
    }

    /**
     * Normalizes and validates a college identifier in one centralized step.
     *
     * @param identifier raw college identifier
     * @return normalized lowercase trimmed identifier
     * @throws InvalidTenantException if identifier is missing, blank, or invalid
     */
    public static String requireValid(String identifier) {
        if (identifier == null || identifier.isBlank()) {
            throw new InvalidTenantException("College identifier is required");
        }
        String normalized = normalize(identifier);
        if (!isValid(normalized)) {
            throw new InvalidTenantException(
                    "College identifier must be 2-50 lowercase alphanumeric characters or hyphens");
        }
        return normalized;
    }
}
