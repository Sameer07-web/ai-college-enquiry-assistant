-- Phase 6: Platform Super Admin Governance, Onboarding Approvals, Subscription Plans & Quotas,
-- Separated Audit Logs, Support Tickets, Admin TOTP MFA, Personal Student Vault, and Notification Preferences

CREATE TABLE subscription_plans (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    plan_code VARCHAR(30) NOT NULL,
    name VARCHAR(100) NOT NULL,
    monthly_price_usd DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    max_documents INT NOT NULL,
    max_ai_messages_per_month INT NOT NULL,
    max_staff_members INT NOT NULL,
    max_storage_mb INT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_subscription_plans_code UNIQUE (plan_code)
);

INSERT INTO subscription_plans (plan_code, name, monthly_price_usd, max_documents, max_ai_messages_per_month, max_staff_members, max_storage_mb) VALUES
    ('FREE', 'Starter Free', 0.00, 5, 200, 2, 25),
    ('PRO', 'Campus Pro', 199.00, 50, 5000, 15, 500),
    ('ENTERPRISE', 'University Enterprise', 799.00, 500, 100000, 100, 5000);

CREATE TABLE tenant_subscriptions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    subscription_id VARCHAR(36) NOT NULL,
    college_fk_id BIGINT NOT NULL,
    plan_fk_id BIGINT NOT NULL,
    status VARCHAR(30) NOT NULL,
    starts_at TIMESTAMP(6) NOT NULL,
    ends_at TIMESTAMP(6) NULL,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_tenant_subscriptions_sub_id UNIQUE (subscription_id),
    CONSTRAINT uk_tenant_subscriptions_college UNIQUE (college_fk_id),
    CONSTRAINT fk_tenant_subscriptions_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE,
    CONSTRAINT fk_tenant_subscriptions_plan FOREIGN KEY (plan_fk_id) REFERENCES subscription_plans (id) ON DELETE RESTRICT
);

CREATE TABLE usage_metrics (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    college_fk_id BIGINT NOT NULL,
    period_ym VARCHAR(7) NOT NULL,
    ai_messages_count INT NOT NULL DEFAULT 0,
    enquiries_count INT NOT NULL DEFAULT 0,
    documents_count INT NOT NULL DEFAULT 0,
    storage_bytes BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_usage_metrics_college_period UNIQUE (college_fk_id, period_ym),
    CONSTRAINT fk_usage_metrics_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE
);

CREATE TABLE platform_audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    audit_id VARCHAR(36) NOT NULL,
    actor_user_fk_id BIGINT NULL,
    actor_email VARCHAR(255) NOT NULL,
    action VARCHAR(80) NOT NULL,
    target_type VARCHAR(60) NOT NULL,
    target_id VARCHAR(100) NULL,
    details VARCHAR(1000) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_platform_audit_logs_id UNIQUE (audit_id),
    CONSTRAINT fk_platform_audit_actor FOREIGN KEY (actor_user_fk_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_platform_audit_created ON platform_audit_logs (created_at);
CREATE INDEX idx_platform_audit_action ON platform_audit_logs (action, created_at);

CREATE TABLE college_audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    audit_id VARCHAR(36) NOT NULL,
    college_fk_id BIGINT NOT NULL,
    actor_user_fk_id BIGINT NULL,
    actor_email VARCHAR(255) NOT NULL,
    action VARCHAR(80) NOT NULL,
    target_type VARCHAR(60) NOT NULL,
    target_id VARCHAR(100) NULL,
    details VARCHAR(1000) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_college_audit_logs_id UNIQUE (audit_id),
    CONSTRAINT fk_college_audit_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE,
    CONSTRAINT fk_college_audit_actor FOREIGN KEY (actor_user_fk_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_college_audit_college_created ON college_audit_logs (college_fk_id, created_at);

CREATE TABLE support_tickets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ticket_id VARCHAR(36) NOT NULL,
    college_fk_id BIGINT NOT NULL,
    created_by_user_fk_id BIGINT NULL,
    created_by_email VARCHAR(255) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    priority VARCHAR(20) NOT NULL,
    status VARCHAR(30) NOT NULL,
    resolution_note VARCHAR(1000) NULL,
    resolved_by_user_fk_id BIGINT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_support_tickets_id UNIQUE (ticket_id),
    CONSTRAINT fk_support_tickets_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE,
    CONSTRAINT fk_support_tickets_creator FOREIGN KEY (created_by_user_fk_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_support_tickets_resolver FOREIGN KEY (resolved_by_user_fk_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_support_tickets_college_status ON support_tickets (college_fk_id, status, created_at);
CREATE INDEX idx_support_tickets_status ON support_tickets (status, created_at);

CREATE TABLE user_mfa_secrets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_fk_id BIGINT NOT NULL,
    secret_base32 VARCHAR(64) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_user_mfa_secrets_user UNIQUE (user_fk_id),
    CONSTRAINT fk_user_mfa_secrets_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE student_documents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    document_id VARCHAR(36) NOT NULL,
    user_fk_id BIGINT NOT NULL,
    filename VARCHAR(255) NOT NULL,
    title VARCHAR(150) NOT NULL,
    notes VARCHAR(500) NULL,
    storage_key VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_student_documents_doc_id UNIQUE (document_id),
    CONSTRAINT fk_student_documents_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX idx_student_documents_user ON student_documents (user_fk_id, created_at);

CREATE TABLE notification_preferences (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_fk_id BIGINT NOT NULL,
    email_enquiry_updates BOOLEAN NOT NULL DEFAULT TRUE,
    email_ai_digest BOOLEAN NOT NULL DEFAULT FALSE,
    in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_notification_preferences_user UNIQUE (user_fk_id),
    CONSTRAINT fk_notification_preferences_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE
);

INSERT INTO role_permissions (role_name, permission_key) VALUES
    ('COLLEGE_STAFF', 'ANALYTICS_VIEW'),
    ('COLLEGE_ADMIN', 'ANALYTICS_VIEW'),
    ('COLLEGE_ADMIN', 'ENQUIRY_EXPORT'),
    ('COLLEGE_ADMIN', 'AUDIT_VIEW'),
    ('COLLEGE_ADMIN', 'BILLING_VIEW'),
    ('COLLEGE_ADMIN', 'SUPPORT_MANAGE'),
    ('COLLEGE_ADMIN', 'ROLE_MATRIX_VIEW');
