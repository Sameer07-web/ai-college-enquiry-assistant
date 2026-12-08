-- Additive migration for one-time initial Platform Admin bootstrap claim.
-- Enforces singleton claim_key ('INITIAL_PLATFORM_ADMIN') and unique user FK
-- without modifying existing users or seeding credentials.

CREATE TABLE platform_admin_bootstrap_claim (
    claim_key VARCHAR(32) NOT NULL PRIMARY KEY,
    admin_user_fk_id BIGINT NOT NULL,
    execution_source VARCHAR(64) NOT NULL,
    claimed_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_bootstrap_claim_user UNIQUE (admin_user_fk_id),
    CONSTRAINT fk_bootstrap_claim_user FOREIGN KEY (admin_user_fk_id)
        REFERENCES users (id) ON DELETE RESTRICT
);
