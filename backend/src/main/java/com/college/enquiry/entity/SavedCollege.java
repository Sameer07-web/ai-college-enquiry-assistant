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

import java.time.Instant;

/**
 * Bookmark linking a registered student user to a saved active college (C-04).
 */
@Entity
@Table(
        name = "saved_colleges",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_saved_colleges_user_college", columnNames = {"user_fk_id", "college_fk_id"}),
                @UniqueConstraint(name = "uk_saved_colleges_user_public_college", columnNames = {"user_fk_id", "public_college_fk_id"})
        }
)
public class SavedCollege {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_saved_colleges_user"))
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "college_fk_id", foreignKey = @ForeignKey(name = "fk_saved_colleges_college"))
    private College college;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "public_college_fk_id", foreignKey = @ForeignKey(name = "fk_saved_colleges_public_college"))
    private PublicCollege publicCollege;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public SavedCollege() {
    }

    public SavedCollege(User user, College college) {
        this.user = user;
        this.college = college;
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public College getCollege() {
        return college;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
