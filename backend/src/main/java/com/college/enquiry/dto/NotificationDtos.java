package com.college.enquiry.dto;

import java.time.Instant;

public final class NotificationDtos {

    private NotificationDtos() {
    }

    public record NotificationItem(
            String notificationId,
            String type,
            String title,
            String message,
            String referenceId,
            boolean read,
            Instant createdAt,
            Instant readAt
    ) {
    }

    public record UnreadCountResponse(long unreadCount) {
    }
}
