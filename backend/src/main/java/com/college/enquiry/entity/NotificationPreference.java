package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * Per-user notification delivery preferences (J-04).
 */
@Entity
@Table(name = "notification_preferences")
public class NotificationPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_fk_id", nullable = false, unique = true)
    private User user;

    @Column(name = "email_enquiry_updates", nullable = false)
    private boolean emailEnquiryUpdates = true;

    @Column(name = "email_ai_digest", nullable = false)
    private boolean emailAiDigest = false;

    @Column(name = "in_app_enabled", nullable = false)
    private boolean inAppEnabled = true;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public NotificationPreference() {
    }

    public NotificationPreference(User user) {
        this.user = user;
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public boolean isEmailEnquiryUpdates() {
        return emailEnquiryUpdates;
    }

    public void setEmailEnquiryUpdates(boolean emailEnquiryUpdates) {
        this.emailEnquiryUpdates = emailEnquiryUpdates;
    }

    public boolean isEmailAiDigest() {
        return emailAiDigest;
    }

    public void setEmailAiDigest(boolean emailAiDigest) {
        this.emailAiDigest = emailAiDigest;
    }

    public boolean isInAppEnabled() {
        return inAppEnabled;
    }

    public void setInAppEnabled(boolean inAppEnabled) {
        this.inAppEnabled = inAppEnabled;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
