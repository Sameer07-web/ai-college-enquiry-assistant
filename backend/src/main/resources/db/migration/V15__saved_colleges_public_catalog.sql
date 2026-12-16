-- V15__saved_colleges_public_catalog.sql
-- Extend saved_colleges to support bookmarking either a tenant college or a public catalog institution.

ALTER TABLE saved_colleges
    MODIFY COLUMN college_fk_id BIGINT NULL,
    ADD COLUMN public_college_fk_id BIGINT NULL AFTER college_fk_id,
    ADD CONSTRAINT uk_saved_colleges_user_public_college UNIQUE (user_fk_id, public_college_fk_id),
    ADD CONSTRAINT fk_saved_colleges_public_college FOREIGN KEY (public_college_fk_id)
        REFERENCES public_colleges (id) ON DELETE CASCADE,
    ADD CONSTRAINT chk_saved_colleges_single_target CHECK (
        (college_fk_id IS NOT NULL AND public_college_fk_id IS NULL)
        OR (college_fk_id IS NULL AND public_college_fk_id IS NOT NULL)
    );
