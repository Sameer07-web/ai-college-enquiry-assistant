package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * Monthly tenant usage snapshot for SaaS quota monitoring (G-05).
 */
@Entity
@Table(
        name = "usage_metrics",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_usage_metrics_college_period", columnNames = {"college_fk_id", "period_ym"})
        }
)
public class UsageMetric {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_fk_id", nullable = false)
    private College college;

    @Column(name = "period_ym", nullable = false, length = 7)
    private String periodYm;

    @Column(name = "ai_messages_count", nullable = false)
    private int aiMessagesCount;

    @Column(name = "enquiries_count", nullable = false)
    private int enquiriesCount;

    @Column(name = "documents_count", nullable = false)
    private int documentsCount;

    @Column(name = "storage_bytes", nullable = false)
    private long storageBytes;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UsageMetric() {
    }

    public UsageMetric(College college, String periodYm) {
        this.college = college;
        this.periodYm = periodYm;
    }

    public Long getId() {
        return id;
    }

    public College getCollege() {
        return college;
    }

    public String getPeriodYm() {
        return periodYm;
    }

    public int getAiMessagesCount() {
        return aiMessagesCount;
    }

    public void setAiMessagesCount(int aiMessagesCount) {
        this.aiMessagesCount = aiMessagesCount;
    }

    public int getEnquiriesCount() {
        return enquiriesCount;
    }

    public void setEnquiriesCount(int enquiriesCount) {
        this.enquiriesCount = enquiriesCount;
    }

    public int getDocumentsCount() {
        return documentsCount;
    }

    public void setDocumentsCount(int documentsCount) {
        this.documentsCount = documentsCount;
    }

    public long getStorageBytes() {
        return storageBytes;
    }

    public void setStorageBytes(long storageBytes) {
        this.storageBytes = storageBytes;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
