package com.college.enquiry.mail;

/**
 * Sends outbound transactional emails (verification, password reset, staff onboarding,
 * tracking tokens, and enquiry updates) without logging plaintext tokens or credentials.
 */
public interface TransactionalEmailService {

    void send(TransactionalEmailEvent event);

    static String maskEmail(String email) {
        if (email == null || email.isBlank()) {
            return "***";
        }
        String trimmed = email.trim();
        int atIdx = trimmed.indexOf('@');
        if (atIdx <= 1) {
            return atIdx == 1 ? trimmed.charAt(0) + "***" + trimmed.substring(1) : "***";
        }
        return trimmed.charAt(0) + "***" + trimmed.substring(atIdx);
    }

    static String sanitizeHeader(String input) {
        if (input == null) {
            return "";
        }
        return input.replace('\r', ' ').replace('\n', ' ').trim();
    }
}
