-- Forward-only Phase 6 Security Audit Remediations:
-- 1. Widen user_mfa_secrets.secret_base32 for AES-256-GCM ciphertext
-- 2. Add last_used_time_step (OTP replay protection) and hashed recovery codes

ALTER TABLE user_mfa_secrets
    MODIFY COLUMN secret_base32 VARCHAR(255) NOT NULL;

ALTER TABLE user_mfa_secrets
    ADD COLUMN last_used_time_step BIGINT NULL;

ALTER TABLE user_mfa_secrets
    ADD COLUMN recovery_codes_hash VARCHAR(1000) NULL;
