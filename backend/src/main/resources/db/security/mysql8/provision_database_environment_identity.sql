-- DBA-only, out-of-band provisioning. This file creates structure only.
-- Do not add a trusted environment row here or to a Flyway migration.
CREATE DATABASE IF NOT EXISTS college_control;

CREATE TABLE IF NOT EXISTS college_control.database_environment_identity (
    singleton_id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    environment_type VARCHAR(16) NOT NULL,
    environment_id VARCHAR(128) NOT NULL,
    server_identity VARCHAR(128) NOT NULL,
    CONSTRAINT chk_database_environment_identity_singleton CHECK (singleton_id = 1),
    CONSTRAINT chk_database_environment_identity_type
        CHECK (environment_type IN ('LOCAL', 'DEVELOPMENT', 'STAGING', 'PRODUCTION')),
    CONSTRAINT chk_database_environment_identity_id
        CHECK (environment_id REGEXP '^[A-Za-z0-9._:-]{1,128}$'),
    CONSTRAINT chk_database_environment_identity_server
        CHECK (server_identity REGEXP '^[A-Za-z0-9._:-]{1,128}$')
);
