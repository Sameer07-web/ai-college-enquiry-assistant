package com.college.enquiry.service;

import com.college.enquiry.dto.NotificationDtos.NotificationItem;
import com.college.enquiry.entity.Notification;
import com.college.enquiry.entity.NotificationPreference;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.repository.NotificationPreferenceRepository;
import com.college.enquiry.repository.NotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Manages user-scoped in-app notifications for enquiry replies, status changes, and staff assignments.
 */
@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final NotificationPreferenceRepository preferenceRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            NotificationPreferenceRepository preferenceRepository) {
        this.notificationRepository = notificationRepository;
        this.preferenceRepository = preferenceRepository;
    }

    @Transactional
    public void notifyUser(User user, String type, String title, String message, String referenceId) {
        if (user == null) {
            return;
        }
        boolean inAppEnabled = preferenceRepository.findByUser_Id(user.getId())
                .map(NotificationPreference::isInAppEnabled)
                .orElse(true);
        if (!inAppEnabled) {
            return;
        }
        Notification notification = new Notification(
                UUID.randomUUID().toString(),
                user,
                type,
                title,
                message,
                referenceId
        );
        notificationRepository.save(notification);
    }

    @Transactional(readOnly = true)
    public List<NotificationItem> getNotifications(Long userId) {
        return notificationRepository.findTop50ByUser_IdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toItem)
                .toList();
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return notificationRepository.countByUser_IdAndReadFalse(userId);
    }

    @Transactional
    public NotificationItem markAsRead(String notificationId, Long userId) {
        Notification notification = notificationRepository
                .findByNotificationIdAndUser_Id(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (!notification.isRead()) {
            notification.setRead(true);
            notification.setReadAt(Instant.now());
            notification = notificationRepository.save(notification);
        }
        return toItem(notification);
    }

    @Transactional
    public int markAllAsRead(Long userId) {
        return notificationRepository.markAllAsReadByUserId(userId, Instant.now());
    }

    private NotificationItem toItem(Notification n) {
        return new NotificationItem(
                n.getNotificationId(),
                n.getType(),
                n.getTitle(),
                n.getMessage(),
                n.getReferenceId(),
                n.isRead(),
                n.getCreatedAt(),
                n.getReadAt()
        );
    }
}
