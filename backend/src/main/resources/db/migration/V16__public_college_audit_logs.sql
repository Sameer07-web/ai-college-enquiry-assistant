-- V16__public_college_audit_logs.sql
-- Durable, queryable audit log for Platform Admin public catalog actions.

CREATE TABLE public_college_audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    public_college_fk_id BIGINT NOT NULL,
    college_slug VARCHAR(120) NOT NULL,
    action VARCHAR(64) NOT NULL,
    previous_status VARCHAR(32) NOT NULL,
    new_status VARCHAR(32) NOT NULL,
    actor_username VARCHAR(255) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_public_college_audit_logs PRIMARY KEY (id),
    CONSTRAINT fk_public_college_audit_logs_college FOREIGN KEY (public_college_fk_id)
        REFERENCES public_colleges (id) ON DELETE CASCADE
);

CREATE INDEX idx_public_college_audit_logs_slug ON public_college_audit_logs (college_slug, created_at);
CREATE INDEX idx_public_college_audit_logs_actor ON public_college_audit_logs (actor_username, created_at);
