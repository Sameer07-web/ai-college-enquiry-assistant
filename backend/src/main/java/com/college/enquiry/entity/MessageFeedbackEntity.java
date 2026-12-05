package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * Thumbs up/down student feedback on an AI response message (D-06).
 */
@Entity
@Table(
        name = "message_feedback",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_message_feedback_msg_user", columnNames = {"message_fk_id", "user_fk_id"})
        }
)
public class MessageFeedbackEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "message_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_feedback_message"))
    private MessageEntity message;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_feedback_user"))
    private User user;

    @Column(name = "helpful", nullable = false)
    private boolean helpful;

    @Column(name = "comment", length = 500)
    private String comment;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public MessageFeedbackEntity() {
    }

    public MessageFeedbackEntity(MessageEntity message, User user, boolean helpful, String comment) {
        this.message = message;
        this.user = user;
        this.helpful = helpful;
        this.comment = comment;
    }

    public Long getId() {
        return id;
    }

    public MessageEntity getMessage() {
        return message;
    }

    public User getUser() {
        return user;
    }

    public boolean isHelpful() {
        return helpful;
    }

    public void setHelpful(boolean helpful) {
        this.helpful = helpful;
    }

    public String getComment() {
        return comment;
    }

    public void setComment(String comment) {
        this.comment = comment;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
