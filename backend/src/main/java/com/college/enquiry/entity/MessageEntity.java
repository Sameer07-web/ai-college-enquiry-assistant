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
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/**
 * Single student question / AI answer turn inside a {@link ConversationEntity}.
 */
@Entity
@Table(name = "messages")
public class MessageEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "message_id", nullable = false, unique = true, length = 36)
    private String messageId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_messages_conversation"))
    private ConversationEntity conversation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_messages_user"))
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_messages_college"))
    private College college;

    @Column(name = "question", nullable = false, length = 1000)
    private String question;

    @Column(name = "answer", nullable = false, columnDefinition = "TEXT")
    private String answer;

    @Column(name = "abstained", nullable = false)
    private boolean abstained;

    @Column(name = "latency_ms", nullable = false)
    private long latencyMs;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public MessageEntity() {
    }

    public MessageEntity(
            String messageId,
            ConversationEntity conversation,
            User user,
            College college,
            String question,
            String answer,
            boolean abstained,
            long latencyMs) {
        this.messageId = messageId;
        this.conversation = conversation;
        this.user = user;
        this.college = college;
        this.question = question;
        this.answer = answer;
        this.abstained = abstained;
        this.latencyMs = latencyMs;
    }

    public Long getId() {
        return id;
    }

    public String getMessageId() {
        return messageId;
    }

    public ConversationEntity getConversation() {
        return conversation;
    }

    public User getUser() {
        return user;
    }

    public College getCollege() {
        return college;
    }

    public String getQuestion() {
        return question;
    }

    public String getAnswer() {
        return answer;
    }

    public boolean isAbstained() {
        return abstained;
    }

    public long getLatencyMs() {
        return latencyMs;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
