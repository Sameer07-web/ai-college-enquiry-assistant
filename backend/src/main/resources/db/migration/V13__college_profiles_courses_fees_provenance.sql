-- Additive Phase C migration: normalized real Indian college profiles, courses, fees,
-- and source provenance. Does not modify existing colleges, users, or tenant documents.

CREATE TABLE IF NOT EXISTS college_profiles (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    college_fk_id BIGINT NOT NULL,
    official_website VARCHAR(512) NULL,
    state VARCHAR(100) NOT NULL,
    district VARCHAR(100) NULL,
    city VARCHAR(100) NOT NULL,
    address VARCHAR(500) NULL,
    institution_type VARCHAR(64) NULL,
    affiliated_university VARCHAR(255) NULL,
    accreditation VARCHAR(255) NULL,
    source_url VARCHAR(512) NOT NULL,
    source_type VARCHAR(64) NOT NULL,
    date_collected DATE NOT NULL,
    last_verified_at TIMESTAMP(6) NULL,
    verification_status VARCHAR(32) NOT NULL DEFAULT 'NEEDS_REVIEW',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_college_profiles_college UNIQUE (college_fk_id),
    CONSTRAINT fk_college_profiles_college FOREIGN KEY (college_fk_id)
        REFERENCES colleges (id) ON DELETE RESTRICT,
    CONSTRAINT chk_college_profiles_status CHECK (
        verification_status IN ('VERIFIED', 'NEEDS_REVIEW', 'NOT_VERIFIED', 'OUTDATED')
    )
);

CREATE INDEX idx_college_profiles_state_city ON college_profiles (state, city);
CREATE INDEX idx_college_profiles_status ON college_profiles (verification_status);

CREATE TABLE IF NOT EXISTS college_courses (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    college_fk_id BIGINT NOT NULL,
    course_name VARCHAR(200) NOT NULL,
    degree VARCHAR(64) NOT NULL,
    branch VARCHAR(128) NULL,
    duration VARCHAR(64) NULL,
    eligibility VARCHAR(500) NULL,
    intake INT NULL,
    source_url VARCHAR(512) NOT NULL,
    source_type VARCHAR(64) NOT NULL,
    date_collected DATE NOT NULL,
    last_verified_at TIMESTAMP(6) NULL,
    verification_status VARCHAR(32) NOT NULL DEFAULT 'NEEDS_REVIEW',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_college_courses_unique UNIQUE (college_fk_id, degree, course_name),
    CONSTRAINT uk_college_courses_college_id UNIQUE (college_fk_id, id),
    CONSTRAINT fk_college_courses_college FOREIGN KEY (college_fk_id)
        REFERENCES colleges (id) ON DELETE RESTRICT,
    CONSTRAINT chk_college_courses_status CHECK (
        verification_status IN ('VERIFIED', 'NEEDS_REVIEW', 'NOT_VERIFIED', 'OUTDATED')
    )
);

CREATE INDEX idx_college_courses_college_degree ON college_courses (college_fk_id, degree);

CREATE TABLE IF NOT EXISTS college_fees (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    college_fk_id BIGINT NOT NULL,
    course_fk_id BIGINT NULL,
    tuition_fee DECIMAL(12, 2) NULL,
    hostel_fee DECIMAL(12, 2) NULL,
    currency VARCHAR(8) NOT NULL DEFAULT 'INR',
    academic_year VARCHAR(32) NOT NULL,
    source_url VARCHAR(512) NOT NULL,
    source_type VARCHAR(64) NOT NULL,
    date_collected DATE NOT NULL,
    last_verified_at TIMESTAMP(6) NULL,
    verification_status VARCHAR(32) NOT NULL DEFAULT 'NEEDS_REVIEW',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_college_fees_college FOREIGN KEY (college_fk_id)
        REFERENCES colleges (id) ON DELETE RESTRICT,
    CONSTRAINT fk_college_fees_course FOREIGN KEY (college_fk_id, course_fk_id)
        REFERENCES college_courses (college_fk_id, id) ON DELETE RESTRICT,
    CONSTRAINT chk_college_fees_status CHECK (
        verification_status IN ('VERIFIED', 'NEEDS_REVIEW', 'NOT_VERIFIED', 'OUTDATED')
    )
);

CREATE INDEX idx_college_fees_college_year ON college_fees (college_fk_id, academic_year);
