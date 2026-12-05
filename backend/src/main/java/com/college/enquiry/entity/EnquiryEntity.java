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
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * JPA Entity mapping the durable {@code enquiries} relational table.
 */
@Entity
@Table(name = "enquiries")
public class EnquiryEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "enquiry_id", nullable = false, unique = true, length = 36)
    private String enquiryId;

    @Column(name = "college_id", nullable = false, length = 50)
    private String collegeId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(
            name = "college_fk_id",
            foreignKey = @ForeignKey(name = "fk_enquiries_college")
    )
    private College college;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(
            name = "user_fk_id",
            foreignKey = @ForeignKey(name = "fk_enquiries_user")
    )
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(
            name = "assigned_to_user_id",
            foreignKey = @ForeignKey(name = "fk_enquiries_assigned_to")
    )
    private User assignedToUser;

    @Column(name = "tracking_token_hash", length = 64)
    private String trackingTokenHash;

    @Column(name = "tracking_token_expires_at")
    private Instant trackingTokenExpiresAt;

    @Column(name = "tracking_token_revoked_at")
    private Instant trackingTokenRevokedAt;

    @Column(name = "student_name", nullable = false, length = 100)
    private String studentName;

    @Column(name = "student_email", nullable = false, length = 255)
    private String studentEmail;

    @Column(name = "category", nullable = false, length = 50)
    private String category;

    @Column(name = "question", nullable = false, length = 1000)
    private String question;

    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "received_at", nullable = false)
    private Instant receivedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Instant updatedAt;

    public EnquiryEntity() {
    }

    public EnquiryEntity(String enquiryId, String collegeId, String studentName, String studentEmail,
                         String category, String question, String status, Instant receivedAt) {
        this.enquiryId = enquiryId;
        this.collegeId = collegeId;
        this.studentName = studentName;
        this.studentEmail = studentEmail;
        this.category = category;
        this.question = question;
        this.status = status;
        this.receivedAt = receivedAt;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getEnquiryId() {
        return enquiryId;
    }

    public void setEnquiryId(String enquiryId) {
        this.enquiryId = enquiryId;
    }

    public String getCollegeId() {
        return collegeId;
    }

    public void setCollegeId(String collegeId) {
        this.collegeId = collegeId;
    }

    public College getCollege() {
        return college;
    }

    public void setCollege(College college) {
        this.college = college;
    }

    public String getStudentName() {
        return studentName;
    }

    public void setStudentName(String studentName) {
        this.studentName = studentName;
    }

    public String getStudentEmail() {
        return studentEmail;
    }

    public void setStudentEmail(String studentEmail) {
        this.studentEmail = studentEmail;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getQuestion() {
        return question;
    }

    public void setQuestion(String question) {
        this.question = question;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }

    public void setReceivedAt(Instant receivedAt) {
        this.receivedAt = receivedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public User getAssignedToUser() {
        return assignedToUser;
    }

    public void setAssignedToUser(User assignedToUser) {
        this.assignedToUser = assignedToUser;
    }

    public String getTrackingTokenHash() {
        return trackingTokenHash;
    }

    public void setTrackingTokenHash(String trackingTokenHash) {
        this.trackingTokenHash = trackingTokenHash;
    }

    public Instant getTrackingTokenExpiresAt() {
        return trackingTokenExpiresAt;
    }

    public void setTrackingTokenExpiresAt(Instant trackingTokenExpiresAt) {
        this.trackingTokenExpiresAt = trackingTokenExpiresAt;
    }

    public Instant getTrackingTokenRevokedAt() {
        return trackingTokenRevokedAt;
    }

    public void setTrackingTokenRevokedAt(Instant trackingTokenRevokedAt) {
        this.trackingTokenRevokedAt = trackingTokenRevokedAt;
    }
}
