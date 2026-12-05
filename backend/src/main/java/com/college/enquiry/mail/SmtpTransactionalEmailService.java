package com.college.enquiry.mail;

import com.college.enquiry.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * SMTP-backed {@link TransactionalEmailService} enabled when {@code app.mail.enabled=true}.
 * Delivers tokens cleanly over configured SMTP transport without logging secret values.
 */
@Service
@ConditionalOnProperty(prefix = "app.mail", name = "enabled", havingValue = "true")
public class SmtpTransactionalEmailService implements TransactionalEmailService {

    private static final Logger log = LoggerFactory.getLogger(SmtpTransactionalEmailService.class);

    private final JavaMailSender mailSender;
    private final AppProperties appProperties;

    public SmtpTransactionalEmailService(JavaMailSender mailSender, AppProperties appProperties) {
        this.mailSender = mailSender;
        this.appProperties = appProperties;
    }

    @Override
    public void send(TransactionalEmailEvent event) {
        if (event == null || event.recipientEmail() == null || event.recipientEmail().isBlank()) {
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(formatFromHeader());
        message.setTo(TransactionalEmailService.sanitizeHeader(event.recipientEmail()));
        message.setSubject(buildSubject(event));
        message.setText(buildBody(event));

        try {
            mailSender.send(message);
            log.info("Dispatched transactional email type={} recipient={} ref={}",
                    event.type(),
                    TransactionalEmailService.maskEmail(event.recipientEmail()),
                    event.referenceId() != null ? event.referenceId() : "n/a");
        } catch (MailException ex) {
            log.error("Failed transactional email dispatch type={} recipient={} ref={}: {}",
                    event.type(),
                    TransactionalEmailService.maskEmail(event.recipientEmail()),
                    event.referenceId() != null ? event.referenceId() : "n/a",
                    ex.getMessage());
        }
    }

    private String formatFromHeader() {
        String address = TransactionalEmailService.sanitizeHeader(appProperties.getMail().getFromAddress());
        String name = TransactionalEmailService.sanitizeHeader(appProperties.getMail().getFromName())
                .replace("<", "")
                .replace(">", "");
        if (name.isBlank()) {
            return address;
        }
        return name + " <" + address + ">";
    }

    private String buildSubject(TransactionalEmailEvent event) {
        String raw = switch (event.type()) {
            case EMAIL_VERIFICATION -> "Verify your College Enquiry Assistant email";
            case PASSWORD_RESET -> "Reset your College Enquiry Assistant password";
            case STAFF_INVITE -> "You have been invited as college staff on " + safeLabel(event.collegeName(), event.collegeId());
            case STAFF_ASSIGNED -> "Your account has been added to " + safeLabel(event.collegeName(), event.collegeId());
            case ENQUIRY_TRACKING -> "Your College Enquiry tracking details (" + safeLabel(event.collegeId(), "Enquiry") + ")";
            case ENQUIRY_UPDATE -> "Update on your enquiry to " + safeLabel(event.collegeId(), "College");
        };
        return TransactionalEmailService.sanitizeHeader(raw);
    }

    private String buildBody(TransactionalEmailEvent event) {
        String greeting = "Hello " + safeLabel(event.recipientName(), "there") + ",\n\n";
        String baseUrl = trimTrailingSlash(appProperties.getMail().getFrontendBaseUrl());

        return switch (event.type()) {
            case EMAIL_VERIFICATION -> greeting
                    + "Please verify your email address for College Enquiry Assistant using the link below (valid for 24 hours):\n\n"
                    + baseUrl + "/verify-email#token=" + urlEncode(event.secretToken()) + "\n\n"
                    + "If you prefer, open " + baseUrl + "/verify-email and paste your verification token:\n"
                    + event.secretToken() + "\n\n"
                    + "If you did not create an account, you can safely ignore this message.\n";
            case PASSWORD_RESET -> greeting
                    + "We received a request to reset your password. Use the link below within 1 hour to set a new password:\n\n"
                    + baseUrl + "/reset-password#token=" + urlEncode(event.secretToken()) + "\n\n"
                    + "If you did not request a password reset, you can safely ignore this message.\n";
            case STAFF_INVITE -> greeting
                    + "You have been invited to join " + safeLabel(event.collegeName(), event.collegeId())
                    + " as a college staff member.\n\n"
                    + "Complete your account setup and choose a password within 48 hours using the link below:\n\n"
                    + baseUrl + "/reset-password#token=" + urlEncode(event.secretToken()) + "\n";
            case STAFF_ASSIGNED -> greeting
                    + "Your existing account has been granted staff access to "
                    + safeLabel(event.collegeName(), event.collegeId()) + ".\n\n"
                    + "Sign in at " + baseUrl + "/login to access the college administration portal.\n";
            case ENQUIRY_TRACKING -> greeting
                    + "Your enquiry to " + safeLabel(event.collegeId(), "the selected college") + " has been received.\n\n"
                    + "Enquiry ID: " + event.referenceId() + "\n"
                    + "College ID: " + event.collegeId() + "\n"
                    + "Private Tracking Token: " + event.secretToken() + "\n\n"
                    + "Track your enquiry status at:\n"
                    + baseUrl + "/enquiries/track?enquiryId=" + urlEncode(event.referenceId())
                    + "&collegeId=" + urlEncode(event.collegeId()) + "\n\n"
                    + "Keep this tracking token private; do not share it publicly.\n";
            case ENQUIRY_UPDATE -> greeting
                    + "There is an update on your enquiry (" + event.referenceId() + ") with "
                    + safeLabel(event.collegeId(), "the college") + ".\n\n"
                    + "Current status: " + safeLabel(event.status(), "UPDATED") + "\n"
                    + (event.summary() != null && !event.summary().isBlank() ? "Summary: " + event.summary() + "\n\n" : "\n")
                    + "Sign in to your Student Portal (" + baseUrl + "/student/enquiries) or use the Track Enquiry page ("
                    + baseUrl + "/enquiries/track) with your private tracking token to review details.\n";
        };
    }

    private static String safeLabel(String value, String fallback) {
        return value != null && !value.isBlank() ? value.trim() : (fallback != null ? fallback : "");
    }

    private static String trimTrailingSlash(String url) {
        if (url == null || url.isBlank()) {
            return "http://localhost:5173";
        }
        String trimmed = url.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    private static String urlEncode(String value) {
        return URLEncoder.encode(value != null ? value : "", StandardCharsets.UTF_8);
    }
}
