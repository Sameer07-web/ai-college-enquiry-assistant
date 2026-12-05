package com.college.enquiry.mail;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Ensures transactional emails are dispatched only after the originating database transaction commits,
 * preventing delivery of rolled-back verification, reset, invite, or tracking tokens.
 */
@Component
public class TransactionalEmailEventListener {

    private final TransactionalEmailService emailService;

    public TransactionalEmailEventListener(TransactionalEmailService emailService) {
        this.emailService = emailService;
    }

    @Async("mailTaskExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onEmailEvent(TransactionalEmailEvent event) {
        emailService.send(event);
    }
}
