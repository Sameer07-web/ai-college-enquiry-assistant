-- Phase 4: Enquiry Workflow, Staff Assignment, Official Replies & Internal Notes,
-- Student Profiles, Saved Colleges, Notifications, and Role Permissions Matrix

ALTER TABLE enquiries ADD COLUMN assigned_to_user_id BIGINT NULL;

ALTER TABLE enquiries
    ADD CONSTRAINT fk_enquiries_assigned_to FOREIGN KEY (assigned_to_user_id) REFERENCES users (id) ON DELETE SET NULL;

CREATE INDEX idx_enquiries_assigned_to ON enquiries (assigned_to_user_id);

CREATE TABLE enquiry_responses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    response_id VARCHAR(36) NOT NULL,
    enquiry_fk_id BIGINT NOT NULL,
    author_user_fk_id BIGINT NOT NULL,
    response_type VARCHAR(20) NOT NULL,
    body VARCHAR(2000) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_enquiry_responses_response_id UNIQUE (response_id),
    CONSTRAINT fk_enquiry_responses_enquiry FOREIGN KEY (enquiry_fk_id) REFERENCES enquiries (id) ON DELETE CASCADE,
    CONSTRAINT fk_enquiry_responses_author FOREIGN KEY (author_user_fk_id) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX idx_enquiry_responses_enquiry_type ON enquiry_responses (enquiry_fk_id, response_type, created_at);

CREATE TABLE enquiry_status_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    enquiry_fk_id BIGINT NOT NULL,
    changed_by_user_fk_id BIGINT NOT NULL,
    from_status VARCHAR(30) NULL,
    to_status VARCHAR(30) NOT NULL,
    note VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_enquiry_status_history_enquiry FOREIGN KEY (enquiry_fk_id) REFERENCES enquiries (id) ON DELETE CASCADE,
    CONSTRAINT fk_enquiry_status_history_user FOREIGN KEY (changed_by_user_fk_id) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX idx_enquiry_status_history_enquiry ON enquiry_status_history (enquiry_fk_id, created_at);

CREATE TABLE student_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_fk_id BIGINT NOT NULL,
    phone VARCHAR(30) NULL,
    city VARCHAR(100) NULL,
    state VARCHAR(100) NULL,
    academic_stream VARCHAR(100) NULL,
    target_degree VARCHAR(100) NULL,
    gpa_or_percentage VARCHAR(40) NULL,
    graduation_year INT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_student_profiles_user UNIQUE (user_fk_id),
    CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE saved_colleges (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_fk_id BIGINT NOT NULL,
    college_fk_id BIGINT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_saved_colleges_user_college UNIQUE (user_fk_id, college_fk_id),
    CONSTRAINT fk_saved_colleges_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_saved_colleges_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE
);

CREATE TABLE notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    notification_id VARCHAR(36) NOT NULL,
    user_fk_id BIGINT NOT NULL,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    reference_id VARCHAR(100) NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    read_at TIMESTAMP(6) NULL,
    CONSTRAINT uk_notifications_notification_id UNIQUE (notification_id),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX idx_notifications_user_read_created ON notifications (user_fk_id, is_read, created_at);

CREATE TABLE role_permissions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    role_name VARCHAR(30) NOT NULL,
    permission_key VARCHAR(80) NOT NULL,
    CONSTRAINT uk_role_permissions_role_perm UNIQUE (role_name, permission_key)
);

INSERT INTO role_permissions (role_name, permission_key) VALUES
    ('COLLEGE_STAFF', 'ENQUIRY_READ'),
    ('COLLEGE_STAFF', 'ENQUIRY_TRIAGE'),
    ('COLLEGE_STAFF', 'ENQUIRY_REPLY'),
    ('COLLEGE_STAFF', 'ENQUIRY_NOTE'),
    ('COLLEGE_ADMIN', 'ENQUIRY_READ'),
    ('COLLEGE_ADMIN', 'ENQUIRY_TRIAGE'),
    ('COLLEGE_ADMIN', 'ENQUIRY_REPLY'),
    ('COLLEGE_ADMIN', 'ENQUIRY_NOTE'),
    ('COLLEGE_ADMIN', 'ENQUIRY_ASSIGN'),
    ('COLLEGE_ADMIN', 'STAFF_MANAGE'),
    ('COLLEGE_ADMIN', 'DASHBOARD_VIEW');
