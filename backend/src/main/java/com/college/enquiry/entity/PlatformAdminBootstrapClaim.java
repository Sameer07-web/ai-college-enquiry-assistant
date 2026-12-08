package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Singleton claim record guaranteeing at most one initial Platform Admin bootstrap.
 */
@Entity
@Table(name = "platform_admin_bootstrap_claim")
public class PlatformAdminBootstrapClaim {

    public static final String INITIAL_CLAIM_KEY = "INITIAL_PLATFORM_ADMIN";

    @Id
    @Column(name = "claim_key", nullable = false, length = 32)
    private String claimKey;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "admin_user_fk_id", nullable = false, unique = true)
    private User adminUser;

    @Column(name = "execution_source", nullable = false, length = 64)
    private String executionSource;

    @Column(name = "claimed_at", nullable = false, updatable = false)
    private Instant claimedAt;

    public PlatformAdminBootstrapClaim() {
    }

    public PlatformAdminBootstrapClaim(
            String claimKey,
            User adminUser,
            String executionSource,
            Instant claimedAt) {
        this.claimKey = claimKey;
        this.adminUser = adminUser;
        this.executionSource = executionSource;
        this.claimedAt = claimedAt;
    }

    public String getClaimKey() {
        return claimKey;
    }

    public User getAdminUser() {
        return adminUser;
    }

    public String getExecutionSource() {
        return executionSource;
    }

    public Instant getClaimedAt() {
        return claimedAt;
    }
}
