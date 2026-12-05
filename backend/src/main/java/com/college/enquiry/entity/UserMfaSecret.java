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
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * Per-user TOTP MFA enrollment secret stored server-side and never serialized in auth responses (B-09).
 */
@Entity
@Table(name = "user_mfa_secrets")
public class UserMfaSecret {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_fk_id", nullable = false, unique = true)
    private User user;

    @Column(name = "secret_base32", nullable = false, length = 255)
    private String secretBase32;

    @Column(name = "enabled", nullable = false)
    private boolean enabled;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @Column(name = "last_used_time_step")
    private Long lastUsedTimeStep;

    @Column(name = "recovery_codes_hash", length = 1000)
    private String recoveryCodesHash;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UserMfaSecret() {
    }

    public UserMfaSecret(User user, String secretBase32) {
        this.user = user;
        this.secretBase32 = secretBase32;
        this.enabled = false;
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getSecretBase32() {
        return secretBase32;
    }

    public void setSecretBase32(String secretBase32) {
        this.secretBase32 = secretBase32;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public Instant getVerifiedAt() {
        return verifiedAt;
    }

    public void setVerifiedAt(Instant verifiedAt) {
        this.verifiedAt = verifiedAt;
    }

    public Long getLastUsedTimeStep() {
        return lastUsedTimeStep;
    }

    public void setLastUsedTimeStep(Long lastUsedTimeStep) {
        this.lastUsedTimeStep = lastUsedTimeStep;
    }

    public String getRecoveryCodesHash() {
        return recoveryCodesHash;
    }

    public void setRecoveryCodesHash(String recoveryCodesHash) {
        this.recoveryCodesHash = recoveryCodesHash;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
