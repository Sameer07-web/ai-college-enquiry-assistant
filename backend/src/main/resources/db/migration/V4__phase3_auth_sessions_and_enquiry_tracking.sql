-- Phase 3: Authentication, Server-Side Sessions, Verification Tokens,
-- Student Enquiry Ownership, and Secure Enquiry Tracking

ALTER TABLE users
    ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE verification_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    token_hash VARCHAR(64) NOT NULL,
    user_fk_id BIGINT NOT NULL,
    token_type VARCHAR(30) NOT NULL,
    expires_at TIMESTAMP(6) NOT NULL,
    used_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_verification_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_verification_tokens_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX idx_verification_tokens_user_type ON verification_tokens (user_fk_id, token_type);

ALTER TABLE enquiries ADD COLUMN user_fk_id BIGINT NULL;
ALTER TABLE enquiries ADD COLUMN tracking_token_hash VARCHAR(64) NULL;
ALTER TABLE enquiries ADD COLUMN tracking_token_expires_at TIMESTAMP(6) NULL;
ALTER TABLE enquiries ADD COLUMN tracking_token_revoked_at TIMESTAMP(6) NULL;

ALTER TABLE enquiries
    ADD CONSTRAINT fk_enquiries_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE SET NULL;

CREATE INDEX idx_enquiries_user_fk_id ON enquiries (user_fk_id);
CREATE INDEX idx_enquiries_tracking_token_hash ON enquiries (tracking_token_hash);

-- Deterministic backfill of college_fk_id only where an exact college_id slug match exists.
-- Legacy/unmapped rows remain NULL so no historical records are silently deleted or arbitrarily reassigned.
UPDATE enquiries
SET college_fk_id = (
    SELECT c.id FROM colleges c WHERE c.college_id = enquiries.college_id
)
WHERE college_fk_id IS NULL
  AND EXISTS (
    SELECT 1 FROM colleges c WHERE c.college_id = enquiries.college_id
);

-- Spring Session JDBC tables (MySQL 8 & H2 MODE=MySQL compatible)
CREATE TABLE SPRING_SESSION (
    PRIMARY_ID CHAR(36) NOT NULL,
    SESSION_ID CHAR(36) NOT NULL,
    CREATION_TIME BIGINT NOT NULL,
    LAST_ACCESS_TIME BIGINT NOT NULL,
    MAX_INACTIVE_INTERVAL INT NOT NULL,
    EXPIRY_TIME BIGINT NOT NULL,
    PRINCIPAL_NAME VARCHAR(100),
    CONSTRAINT SPRING_SESSION_PK PRIMARY KEY (PRIMARY_ID)
);

CREATE UNIQUE INDEX SPRING_SESSION_IX1 ON SPRING_SESSION (SESSION_ID);
CREATE INDEX SPRING_SESSION_IX2 ON SPRING_SESSION (EXPIRY_TIME);
CREATE INDEX SPRING_SESSION_IX3 ON SPRING_SESSION (PRINCIPAL_NAME);

CREATE TABLE SPRING_SESSION_ATTRIBUTES (
    SESSION_PRIMARY_ID CHAR(36) NOT NULL,
    ATTRIBUTE_NAME VARCHAR(200) NOT NULL,
    ATTRIBUTE_BYTES BLOB NOT NULL,
    CONSTRAINT SPRING_SESSION_ATTRIBUTES_PK PRIMARY KEY (SESSION_PRIMARY_ID, ATTRIBUTE_NAME),
    CONSTRAINT SPRING_SESSION_ATTRIBUTES_FK FOREIGN KEY (SESSION_PRIMARY_ID) REFERENCES SPRING_SESSION (PRIMARY_ID) ON DELETE CASCADE
);
