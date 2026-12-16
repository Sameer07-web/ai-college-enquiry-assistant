package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Normalized official source record in {@code public_college_sources}.
 */
@Entity
@Table(name = "public_college_sources")
public class PublicCollegeSource {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "public_college_fk_id", nullable = false)
    private PublicCollege publicCollege;

    @NotBlank
    @Size(max = 1000)
    @Column(name = "source_url", nullable = false, length = 1000)
    private String sourceUrl;

    @NotBlank
    @Size(min = 64, max = 64)
    @Column(name = "source_url_hash", nullable = false, length = 64)
    private String sourceUrlHash;

    @NotBlank
    @Size(max = 100)
    @Column(name = "source_type", nullable = false, length = 100)
    private String sourceType;

    @NotNull
    @Column(name = "date_collected", nullable = false)
    private LocalDate dateCollected;

    @Column(name = "last_verified_at")
    private Instant lastVerifiedAt;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    private VerificationStatus verificationStatus = VerificationStatus.NEEDS_REVIEW;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Long getId() {
        return id;
    }

    public PublicCollege getPublicCollege() {
        return publicCollege;
    }

    public void setPublicCollege(PublicCollege publicCollege) {
        this.publicCollege = publicCollege;
    }

    public String getSourceUrl() {
        return sourceUrl;
    }

    public void setSourceUrl(String sourceUrl) {
        this.sourceUrl = sourceUrl;
    }

    public String getSourceUrlHash() {
        return sourceUrlHash;
    }

    public void setSourceUrlHash(String sourceUrlHash) {
        this.sourceUrlHash = sourceUrlHash;
    }

    public String getSourceType() {
        return sourceType;
    }

    public void setSourceType(String sourceType) {
        this.sourceType = sourceType;
    }

    public LocalDate getDateCollected() {
        return dateCollected;
    }

    public void setDateCollected(LocalDate dateCollected) {
        this.dateCollected = dateCollected;
    }

    public Instant getLastVerifiedAt() {
        return lastVerifiedAt;
    }

    public void setLastVerifiedAt(Instant lastVerifiedAt) {
        this.lastVerifiedAt = lastVerifiedAt;
    }

    public VerificationStatus getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(VerificationStatus verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
