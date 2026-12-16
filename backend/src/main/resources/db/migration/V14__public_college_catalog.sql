-- V14__public_college_catalog.sql
-- Additive public Indian college catalog decoupled from the tenant registry (colleges).

CREATE TABLE public_colleges (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(50) NOT NULL,
    name VARCHAR(200) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING_REVIEW',
    linked_tenant_college_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_public_colleges_slug UNIQUE (slug),
    CONSTRAINT fk_public_colleges_linked_tenant FOREIGN KEY (linked_tenant_college_id)
        REFERENCES colleges (id) ON DELETE SET NULL,
    CONSTRAINT chk_public_colleges_status CHECK (status IN ('PENDING_REVIEW', 'ACTIVE', 'INACTIVE')),
    INDEX idx_public_colleges_status_name (status, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE public_college_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    public_college_fk_id BIGINT NOT NULL,
    official_website VARCHAR(500) NULL,
    state VARCHAR(100) NOT NULL,
    district VARCHAR(100) NULL,
    city VARCHAR(100) NOT NULL,
    address VARCHAR(500) NULL,
    institution_type VARCHAR(100) NULL,
    affiliated_university VARCHAR(255) NULL,
    accreditation VARCHAR(255) NULL,
    source_url VARCHAR(1000) NOT NULL,
    source_type VARCHAR(100) NOT NULL,
    date_collected DATE NOT NULL,
    last_verified_at TIMESTAMP NULL,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'NEEDS_REVIEW',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_public_college_profiles_college UNIQUE (public_college_fk_id),
    CONSTRAINT fk_public_college_profiles_college FOREIGN KEY (public_college_fk_id)
        REFERENCES public_colleges (id) ON DELETE CASCADE,
    CONSTRAINT chk_public_college_profiles_verification CHECK (verification_status IN ('VERIFIED', 'NEEDS_REVIEW', 'NOT_VERIFIED', 'OUTDATED')),
    INDEX idx_public_college_profiles_state_city (state, city),
    INDEX idx_public_college_profiles_verification (verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE public_college_courses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    public_college_fk_id BIGINT NOT NULL,
    course_name VARCHAR(200) NOT NULL,
    degree VARCHAR(100) NOT NULL,
    branch VARCHAR(150) NULL,
    duration VARCHAR(50) NULL,
    eligibility VARCHAR(500) NULL,
    intake INT NULL,
    source_url VARCHAR(1000) NOT NULL,
    source_type VARCHAR(100) NOT NULL,
    date_collected DATE NOT NULL,
    last_verified_at TIMESTAMP NULL,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'NEEDS_REVIEW',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_public_college_courses_unique UNIQUE (public_college_fk_id, degree, course_name),
    CONSTRAINT uk_public_college_courses_college_id UNIQUE (public_college_fk_id, id),
    CONSTRAINT fk_public_college_courses_college FOREIGN KEY (public_college_fk_id)
        REFERENCES public_colleges (id) ON DELETE CASCADE,
    CONSTRAINT chk_public_college_courses_verification CHECK (verification_status IN ('VERIFIED', 'NEEDS_REVIEW', 'NOT_VERIFIED', 'OUTDATED')),
    INDEX idx_public_college_courses_degree (degree)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE public_college_fees (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    public_college_fk_id BIGINT NOT NULL,
    course_fk_id BIGINT NOT NULL,
    fee_category VARCHAR(20) NOT NULL DEFAULT 'GENERAL',
    tuition_fee DECIMAL(12, 2) NULL,
    hostel_fee DECIMAL(12, 2) NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    academic_year VARCHAR(20) NOT NULL,
    source_url VARCHAR(1000) NOT NULL,
    source_type VARCHAR(100) NOT NULL,
    date_collected DATE NOT NULL,
    last_verified_at TIMESTAMP NULL,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'NEEDS_REVIEW',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_public_college_fees_unique UNIQUE (public_college_fk_id, course_fk_id, academic_year, fee_category),
    CONSTRAINT fk_public_college_fees_college FOREIGN KEY (public_college_fk_id)
        REFERENCES public_colleges (id) ON DELETE CASCADE,
    CONSTRAINT fk_public_college_fees_course FOREIGN KEY (public_college_fk_id, course_fk_id)
        REFERENCES public_college_courses (public_college_fk_id, id) ON DELETE RESTRICT,
    CONSTRAINT chk_public_college_fees_category CHECK (fee_category IN ('GENERAL', 'OBC', 'SC', 'ST', 'EWS', 'PWD', 'ALL', 'OTHER')),
    CONSTRAINT chk_public_college_fees_verification CHECK (verification_status IN ('VERIFIED', 'NEEDS_REVIEW', 'NOT_VERIFIED', 'OUTDATED')),
    INDEX idx_public_college_fees_year_category (academic_year, fee_category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE public_college_sources (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    public_college_fk_id BIGINT NOT NULL,
    source_url VARCHAR(1000) NOT NULL,
    source_url_hash CHAR(64) NOT NULL,
    source_type VARCHAR(100) NOT NULL,
    date_collected DATE NOT NULL,
    last_verified_at TIMESTAMP NULL,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'NEEDS_REVIEW',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_public_college_sources_college_url UNIQUE (public_college_fk_id, source_url_hash),
    CONSTRAINT fk_public_college_sources_college FOREIGN KEY (public_college_fk_id)
        REFERENCES public_colleges (id) ON DELETE CASCADE,
    CONSTRAINT chk_public_college_sources_verification CHECK (verification_status IN ('VERIFIED', 'NEEDS_REVIEW', 'NOT_VERIFIED', 'OUTDATED')),
    INDEX idx_public_college_sources_college (public_college_fk_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
