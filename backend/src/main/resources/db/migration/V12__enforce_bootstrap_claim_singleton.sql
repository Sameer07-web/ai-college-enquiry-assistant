-- Enforce database-level singleton invariant so only 'INITIAL_PLATFORM_ADMIN'
-- can ever be inserted into platform_admin_bootstrap_claim (MySQL 8.4+ & H2).
ALTER TABLE platform_admin_bootstrap_claim
    ADD CONSTRAINT chk_bootstrap_claim_key
        CHECK (claim_key = 'INITIAL_PLATFORM_ADMIN');
