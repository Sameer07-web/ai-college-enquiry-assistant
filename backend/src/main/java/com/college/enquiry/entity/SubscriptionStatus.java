package com.college.enquiry.entity;

/**
 * Subscription billing/quota lifecycle status for a college tenant.
 */
public enum SubscriptionStatus {
    ACTIVE,
    TRIAL,
    PAST_DUE,
    CANCELLED,
    SUSPENDED
}
