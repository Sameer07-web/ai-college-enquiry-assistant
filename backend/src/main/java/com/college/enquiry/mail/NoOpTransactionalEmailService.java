package com.college.enquiry.mail;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/**
 * Safe fallback mailer when {@code app.mail.enabled=false} or unset. Logs event type,
 * masked recipient, and non-sensitive reference identifiers only.
 */
@Service
@ConditionalOnProperty(prefix = "app.mail", name = "enabled", havingValue = "false", matchIfMissing = true)
public class NoOpTransactionalEmailService implements TransactionalEmailService {

    private static final Logger log = LoggerFactory.getLogger(NoOpTransactionalEmailService.class);

    @Override
    public void send(TransactionalEmailEvent event) {
        if (event == null) {
            return;
        }
        log.info(
                "Email delivery disabled (app.mail.enabled=false): skipping type={} recipient={} ref={}",
                event.type(),
                TransactionalEmailService.maskEmail(event.recipientEmail()),
                event.referenceId() != null ? event.referenceId() : "n/a"
        );
    }
}
