package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "public_college_audit_logs")
public class PublicCollegeAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "public_college_fk_id", nullable = false)
    private Long publicCollegeId;

    @Column(name = "college_slug", nullable = false, length = 120)
    private String collegeSlug;

    @Column(name = "action", nullable = false, length = 64)
    private String action;

    @Column(name = "previous_status", nullable = false, length = 32)
    private String previousStatus;

    @Column(name = "new_status", nullable = false, length = 32)
    private String newStatus;

    @Column(name = "actor_username", nullable = false, length = 255)
    private String actorUsername;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected PublicCollegeAuditLog() {
    }

    public PublicCollegeAuditLog(
            Long publicCollegeId,
            String collegeSlug,
            String action,
            String previousStatus,
            String newStatus,
            String actorUsername
    ) {
        this.publicCollegeId = publicCollegeId;
        this.collegeSlug = collegeSlug;
        this.action = action;
        this.previousStatus = previousStatus;
        this.newStatus = newStatus;
        this.actorUsername = actorUsername;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getPublicCollegeId() { return publicCollegeId; }
    public String getCollegeSlug() { return collegeSlug; }
    public String getAction() { return action; }
    public String getPreviousStatus() { return previousStatus; }
    public String getNewStatus() { return newStatus; }
    public String getActorUsername() { return actorUsername; }
    public Instant getCreatedAt() { return createdAt; }
}
