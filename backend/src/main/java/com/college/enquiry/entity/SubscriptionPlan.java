package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Subscription plan catalog entry defining institutional feature quotas (G-05).
 */
@Entity
@Table(name = "subscription_plans")
public class SubscriptionPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "plan_code", nullable = false, unique = true, length = 30)
    private String planCode;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "monthly_price_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal monthlyPriceUsd;

    @Column(name = "max_documents", nullable = false)
    private int maxDocuments;

    @Column(name = "max_ai_messages_per_month", nullable = false)
    private int maxAiMessagesPerMonth;

    @Column(name = "max_staff_members", nullable = false)
    private int maxStaffMembers;

    @Column(name = "max_storage_mb", nullable = false)
    private int maxStorageMb;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public SubscriptionPlan() {
    }

    public SubscriptionPlan(
            String planCode,
            String name,
            BigDecimal monthlyPriceUsd,
            int maxDocuments,
            int maxAiMessagesPerMonth,
            int maxStaffMembers,
            int maxStorageMb) {
        this.planCode = planCode;
        this.name = name;
        this.monthlyPriceUsd = monthlyPriceUsd;
        this.maxDocuments = maxDocuments;
        this.maxAiMessagesPerMonth = maxAiMessagesPerMonth;
        this.maxStaffMembers = maxStaffMembers;
        this.maxStorageMb = maxStorageMb;
    }

    public Long getId() {
        return id;
    }

    public String getPlanCode() {
        return planCode;
    }

    public String getName() {
        return name;
    }

    public BigDecimal getMonthlyPriceUsd() {
        return monthlyPriceUsd;
    }

    public int getMaxDocuments() {
        return maxDocuments;
    }

    public int getMaxAiMessagesPerMonth() {
        return maxAiMessagesPerMonth;
    }

    public int getMaxStaffMembers() {
        return maxStaffMembers;
    }

    public int getMaxStorageMb() {
        return maxStorageMb;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
