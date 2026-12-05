CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    email VARCHAR(255) NOT NULL,
    email_normalized VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NULL,
    platform_role VARCHAR(30) NOT NULL DEFAULT 'USER',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_users_user_id UNIQUE (user_id),
    CONSTRAINT uk_users_email_normalized UNIQUE (email_normalized)
);

CREATE INDEX idx_users_platform_role ON users (platform_role);

CREATE TABLE colleges (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    college_id VARCHAR(50) NOT NULL,
    name VARCHAR(200) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_colleges_college_id UNIQUE (college_id)
);

CREATE INDEX idx_colleges_status ON colleges (status);

CREATE TABLE college_memberships (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    college_id BIGINT NOT NULL,
    role VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_college_memberships_user_college UNIQUE (user_id, college_id),
    CONSTRAINT fk_college_memberships_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_college_memberships_college FOREIGN KEY (college_id) REFERENCES colleges (id) ON DELETE RESTRICT
);

CREATE INDEX idx_college_memberships_user_id ON college_memberships (user_id);
CREATE INDEX idx_college_memberships_college_id ON college_memberships (college_id);
CREATE INDEX idx_college_memberships_status ON college_memberships (status);

ALTER TABLE enquiries
    ADD COLUMN college_fk_id BIGINT NULL;

ALTER TABLE enquiries
    ADD CONSTRAINT fk_enquiries_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE RESTRICT;

CREATE INDEX idx_enquiries_college_fk_id ON enquiries (college_fk_id);
