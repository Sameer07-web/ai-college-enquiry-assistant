package com.college.enquiry.service;

import com.college.enquiry.dto.Phase6GovernanceDtos.ActiveSessionItem;
import com.college.enquiry.exception.ResourceNotFoundException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * Manages user-scoped active Spring Session JDBC records and forced session revocation (B-08).
 */
@Service
public class SessionManagementService {

    private final JdbcTemplate jdbcTemplate;

    public SessionManagementService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public List<ActiveSessionItem> listUserSessions(String normalizedEmail, String currentSessionId) {
        if (normalizedEmail == null || normalizedEmail.isBlank()) {
            return List.of();
        }
        long nowMillis = System.currentTimeMillis();
        return jdbcTemplate.query(
                """
                SELECT SESSION_ID, CREATION_TIME, LAST_ACCESS_TIME, EXPIRY_TIME
                FROM SPRING_SESSION
                WHERE PRINCIPAL_NAME = ? AND EXPIRY_TIME > ?
                ORDER BY LAST_ACCESS_TIME DESC
                """,
                (rs, rowNum) -> {
                    String sid = rs.getString("SESSION_ID");
                    return new ActiveSessionItem(
                            sid,
                            Instant.ofEpochMilli(rs.getLong("CREATION_TIME")),
                            Instant.ofEpochMilli(rs.getLong("LAST_ACCESS_TIME")),
                            Instant.ofEpochMilli(rs.getLong("EXPIRY_TIME")),
                            sid != null && sid.equals(currentSessionId)
                    );
                },
                normalizedEmail,
                nowMillis
        );
    }

    @Transactional
    public void revokeSessionForUser(String normalizedEmail, String sessionId) {
        if (normalizedEmail == null || normalizedEmail.isBlank() || sessionId == null || sessionId.isBlank()) {
            throw new IllegalArgumentException("Session identifier is required");
        }
        int deleted = jdbcTemplate.update(
                "DELETE FROM SPRING_SESSION WHERE PRINCIPAL_NAME = ? AND SESSION_ID = ?",
                normalizedEmail,
                sessionId.trim()
        );
        if (deleted == 0) {
            throw new ResourceNotFoundException("Active session not found");
        }
    }

    @Transactional
    public int revokeOtherSessionsForUser(String normalizedEmail, String currentSessionId) {
        if (normalizedEmail == null || normalizedEmail.isBlank()) {
            return 0;
        }
        if (currentSessionId == null || currentSessionId.isBlank()) {
            return revokeAllSessionsForUser(normalizedEmail);
        }
        return jdbcTemplate.update(
                "DELETE FROM SPRING_SESSION WHERE PRINCIPAL_NAME = ? AND SESSION_ID <> ?",
                normalizedEmail,
                currentSessionId
        );
    }

    @Transactional
    public int revokeAllSessionsForUser(String normalizedEmail) {
        if (normalizedEmail == null || normalizedEmail.isBlank()) {
            return 0;
        }
        return jdbcTemplate.update(
                "DELETE FROM SPRING_SESSION WHERE PRINCIPAL_NAME = ?",
                normalizedEmail
        );
    }

    @Transactional
    public int revokeSessionsForCollegeMembers(Long collegePkId) {
        if (collegePkId == null) {
            return 0;
        }
        return jdbcTemplate.update(
                """
                DELETE FROM SPRING_SESSION
                WHERE PRINCIPAL_NAME IN (
                    SELECT u.email_normalized
                    FROM college_memberships cm
                    JOIN users u ON cm.user_id = u.id
                    WHERE cm.college_id = ?
                      AND cm.role IN ('COLLEGE_STAFF', 'COLLEGE_ADMIN')
                )
                """,
                collegePkId
        );
    }
}
