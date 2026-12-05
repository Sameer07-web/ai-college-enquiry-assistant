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
 * Validated citation reference tying an AI response to a tenant's document chunk and page number.
 */
@Entity
@Table(name = "message_citations")
public class MessageCitationEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "message_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_citations_message"))
    private MessageEntity message;

    @Column(name = "document_id", nullable = false, length = 36)
    private String documentId;

    @Column(name = "document_name", nullable = false, length = 255)
    private String documentName;

    @Column(name = "chunk_id", nullable = false, length = 36)
    private String chunkId;

    @Column(name = "chunk_index", nullable = false)
    private int chunkIndex;

    @Column(name = "page_number", nullable = false)
    private int pageNumber;

    @Column(name = "excerpt", nullable = false, length = 500)
    private String excerpt;

    @Column(name = "score", nullable = false)
    private double score;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public MessageCitationEntity() {
    }

    public MessageCitationEntity(
            MessageEntity message,
            String documentId,
            String documentName,
            String chunkId,
            int chunkIndex,
            int pageNumber,
            String excerpt,
            double score) {
        this.message = message;
        this.documentId = documentId;
        this.documentName = documentName;
        this.chunkId = chunkId;
        this.chunkIndex = chunkIndex;
        this.pageNumber = pageNumber;
        this.excerpt = excerpt;
        this.score = score;
    }

    public Long getId() {
        return id;
    }

    public MessageEntity getMessage() {
        return message;
    }

    public String getDocumentId() {
        return documentId;
    }

    public String getDocumentName() {
        return documentName;
    }

    public String getChunkId() {
        return chunkId;
    }

    public int getChunkIndex() {
        return chunkIndex;
    }

    public int getPageNumber() {
        return pageNumber;
    }

    public String getExcerpt() {
        return excerpt;
    }

    public double getScore() {
        return score;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
