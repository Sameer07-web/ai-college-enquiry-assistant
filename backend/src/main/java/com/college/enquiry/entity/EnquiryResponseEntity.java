package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
 * Official public reply or internal staff note attached to an enquiry.
 */
@Entity
@Table(name = "enquiry_responses")
public class EnquiryResponseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "response_id", nullable = false, unique = true, length = 36)
    private String responseId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "enquiry_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_enquiry_responses_enquiry"))
    private EnquiryEntity enquiry;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_user_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_enquiry_responses_author"))
    private User author;

    @Enumerated(EnumType.STRING)
    @Column(name = "response_type", nullable = false, length = 20)
    private EnquiryResponseType responseType;

    @Column(name = "body", nullable = false, length = 2000)
    private String body;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public EnquiryResponseEntity() {
    }

    public EnquiryResponseEntity(
            String responseId,
            EnquiryEntity enquiry,
            User author,
            EnquiryResponseType responseType,
            String body) {
        this.responseId = responseId;
        this.enquiry = enquiry;
        this.author = author;
        this.responseType = responseType;
        this.body = body;
    }

    public Long getId() {
        return id;
    }

    public String getResponseId() {
        return responseId;
    }

    public EnquiryEntity getEnquiry() {
        return enquiry;
    }

    public User getAuthor() {
        return author;
    }

    public EnquiryResponseType getResponseType() {
        return responseType;
    }

    public String getBody() {
        return body;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
