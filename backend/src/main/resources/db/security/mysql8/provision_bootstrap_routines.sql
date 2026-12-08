-- DBA-only provisioning. Run after V11/V12 and the principal reconciler.
-- The public bootstrap API is one transaction-owning procedure.
CREATE USER IF NOT EXISTS 'college_bootstrap_executor'@'localhost' ACCOUNT LOCK;
ALTER USER 'college_bootstrap_executor'@'localhost' ACCOUNT LOCK;
CALL college_control.reconcile_mysql_principal('college_bootstrap_executor', 'localhost');
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'college_bootstrap_executor'@'localhost';
SET DEFAULT ROLE NONE TO 'college_bootstrap_executor'@'localhost';

CREATE TABLE IF NOT EXISTS college_enquiry.platform_admin_bootstrap_stage (
    attempt_id CHAR(36) NOT NULL PRIMARY KEY,
    user_id CHAR(36) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL,
    email_normalized VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    execution_source VARCHAR(64) NOT NULL,
    claimed_at TIMESTAMP(6) NOT NULL,
    admin_user_fk_id BIGINT NULL,
    CONSTRAINT fk_bootstrap_stage_user
        FOREIGN KEY (admin_user_fk_id) REFERENCES college_enquiry.users (id)
        ON DELETE RESTRICT
);

GRANT SELECT, INSERT, UPDATE, DELETE
    ON college_enquiry.platform_admin_bootstrap_stage
    TO 'college_bootstrap_executor'@'localhost';
GRANT SELECT ON college_enquiry.users TO 'college_bootstrap_executor'@'localhost';
GRANT INSERT (user_id, email, email_normalized, full_name, password_hash,
              platform_role, enabled, email_verified, created_at, updated_at)
    ON college_enquiry.users TO 'college_bootstrap_executor'@'localhost';
GRANT UPDATE (platform_role, enabled, email_verified, updated_at)
    ON college_enquiry.users TO 'college_bootstrap_executor'@'localhost';
GRANT SELECT, INSERT ON college_enquiry.platform_admin_bootstrap_claim
    TO 'college_bootstrap_executor'@'localhost';
GRANT INSERT ON college_enquiry.platform_audit_logs
    TO 'college_bootstrap_executor'@'localhost';

DROP TRIGGER IF EXISTS college_enquiry.trg_users_platform_role_insert;
DROP TRIGGER IF EXISTS college_enquiry.trg_users_platform_role_update;
DROP TRIGGER IF EXISTS college_enquiry.trg_platform_audit_bootstrap_guard;

DELIMITER $$

CREATE TRIGGER college_enquiry.trg_users_platform_role_insert
BEFORE INSERT ON college_enquiry.users
FOR EACH ROW
BEGIN
    IF NEW.platform_role <> 'USER'
       AND SUBSTRING_INDEX(USER(), '@', 1) <> 'college_bootstrap' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only the bootstrap principal may create a platform administrator';
    END IF;
END$$

CREATE TRIGGER college_enquiry.trg_users_platform_role_update
BEFORE UPDATE ON college_enquiry.users
FOR EACH ROW
BEGIN
    IF NEW.platform_role <> OLD.platform_role
       AND SUBSTRING_INDEX(USER(), '@', 1) <> 'college_bootstrap' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only the bootstrap principal may change platform_role';
    END IF;
END$$

CREATE TRIGGER college_enquiry.trg_platform_audit_bootstrap_guard
BEFORE INSERT ON college_enquiry.platform_audit_logs
FOR EACH ROW
BEGIN
    IF NEW.action = 'PLATFORM_ADMIN_BOOTSTRAPPED'
       AND SUBSTRING_INDEX(USER(), '@', 1) <> 'college_bootstrap' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only the bootstrap principal may write bootstrap audit state';
    END IF;
END$$

DROP PROCEDURE IF EXISTS college_enquiry.stage_initial_platform_admin$$
DROP PROCEDURE IF EXISTS college_enquiry.materialize_initial_platform_admin$$
DROP PROCEDURE IF EXISTS college_enquiry.complete_initial_platform_admin$$
DROP PROCEDURE IF EXISTS college_enquiry.bootstrap_initial_platform_admin$$

CREATE DEFINER='college_bootstrap_executor'@'localhost'
PROCEDURE college_enquiry.bootstrap_initial_platform_admin(
    IN p_attempt_id CHAR(36),
    IN p_user_id CHAR(36),
    IN p_email VARCHAR(255),
    IN p_email_normalized VARCHAR(255),
    IN p_full_name VARCHAR(150),
    IN p_password_hash VARCHAR(255),
    IN p_execution_source VARCHAR(64),
    IN p_claimed_at TIMESTAMP(6)
)
SQL SECURITY DEFINER
MODIFIES SQL DATA
BEGIN
    DECLARE v_admin_count INT DEFAULT 0;
    DECLARE v_claim_count INT DEFAULT 0;
    DECLARE v_email_count INT DEFAULT 0;
    DECLARE v_user_count INT DEFAULT 0;
    DECLARE v_user_fk_id BIGINT DEFAULT NULL;
    DECLARE v_staged_user_id CHAR(36);
    DECLARE v_staged_email_normalized VARCHAR(255);
    DECLARE v_staged_full_name VARCHAR(150);
    DECLARE v_staged_password_hash VARCHAR(255);
    DECLARE v_staged_source VARCHAR(64);
    DECLARE v_staged_claimed_at TIMESTAMP(6);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    IF p_attempt_id IS NULL OR IS_UUID(p_attempt_id) = 0
       OR p_user_id IS NULL OR IS_UUID(p_user_id) = 0
       OR p_email IS NULL OR p_email_normalized IS NULL
       OR p_email_normalized <> LOWER(TRIM(p_email))
       OR p_full_name IS NULL OR CHAR_LENGTH(TRIM(p_full_name)) = 0
       OR p_password_hash IS NULL OR CHAR_LENGTH(p_password_hash) = 0
       OR p_execution_source IS NULL OR CHAR_LENGTH(TRIM(p_execution_source)) = 0
       OR p_claimed_at IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid initial administrator input';
    END IF;

    SELECT COUNT(*) INTO v_admin_count
      FROM college_enquiry.users
     WHERE platform_role = 'PLATFORM_ADMIN';
    IF v_admin_count <> 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'A Platform Admin account already exists';
    END IF;

    SELECT COUNT(*) INTO v_claim_count
      FROM college_enquiry.platform_admin_bootstrap_claim
     WHERE claim_key = 'INITIAL_PLATFORM_ADMIN';
    IF v_claim_count <> 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Initial Platform Admin bootstrap has already been claimed';
    END IF;

    SELECT COUNT(*) INTO v_email_count
      FROM college_enquiry.users
     WHERE email_normalized = p_email_normalized;
    IF v_email_count <> 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'An account with this normalized email already exists';
    END IF;

    SELECT COUNT(*) INTO v_user_count
      FROM college_enquiry.users
     WHERE user_id = p_user_id;
    IF v_user_count <> 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Bootstrap cannot reuse an existing user identifier';
    END IF;

    INSERT INTO college_enquiry.platform_admin_bootstrap_stage (
        attempt_id, user_id, email, email_normalized, full_name, password_hash,
        execution_source, claimed_at, admin_user_fk_id
    ) VALUES (
        p_attempt_id, p_user_id, TRIM(p_email), p_email_normalized, TRIM(p_full_name),
        p_password_hash, TRIM(p_execution_source), p_claimed_at, NULL
    );

    SELECT user_id, email_normalized, full_name, password_hash, execution_source, claimed_at
      INTO v_staged_user_id, v_staged_email_normalized, v_staged_full_name,
           v_staged_password_hash, v_staged_source, v_staged_claimed_at
      FROM college_enquiry.platform_admin_bootstrap_stage
     WHERE attempt_id = p_attempt_id
     FOR UPDATE;

    IF v_staged_user_id <> p_user_id
       OR v_staged_email_normalized <> p_email_normalized
       OR v_staged_full_name <> TRIM(p_full_name)
       OR v_staged_password_hash <> p_password_hash
       OR v_staged_source <> TRIM(p_execution_source)
       OR v_staged_claimed_at <> p_claimed_at THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Bootstrap stage does not belong to this attempt';
    END IF;

    INSERT INTO college_enquiry.users (
        user_id, email, email_normalized, full_name, password_hash, platform_role,
        enabled, email_verified, created_at, updated_at
    ) VALUES (
        v_staged_user_id, TRIM(p_email), v_staged_email_normalized, v_staged_full_name,
        v_staged_password_hash, 'USER', FALSE, FALSE, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6)
    );
    SET v_user_fk_id = LAST_INSERT_ID();

    UPDATE college_enquiry.platform_admin_bootstrap_stage
       SET admin_user_fk_id = v_user_fk_id
     WHERE attempt_id = p_attempt_id
       AND user_id = v_staged_user_id
       AND admin_user_fk_id IS NULL;
    IF ROW_COUNT() <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Bootstrap attempt is missing or already completed';
    END IF;

    SELECT COUNT(*) INTO v_user_count
      FROM college_enquiry.users
     WHERE id = v_user_fk_id
       AND user_id = v_staged_user_id
       AND email_normalized = v_staged_email_normalized
       AND platform_role = 'USER'
       AND enabled = FALSE
       AND email_verified = FALSE;
    IF v_user_count <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Bootstrap candidate is not the expected disabled USER';
    END IF;

    UPDATE college_enquiry.users
       SET platform_role = 'PLATFORM_ADMIN',
           enabled = TRUE,
           email_verified = TRUE,
           updated_at = CURRENT_TIMESTAMP(6)
     WHERE id = v_user_fk_id
       AND user_id = v_staged_user_id
       AND email_normalized = v_staged_email_normalized
       AND platform_role = 'USER'
       AND enabled = FALSE
       AND email_verified = FALSE;
    IF ROW_COUNT() <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Bootstrap candidate changed before promotion';
    END IF;

    INSERT INTO college_enquiry.platform_admin_bootstrap_claim (
        claim_key, admin_user_fk_id, execution_source, claimed_at
    ) VALUES (
        'INITIAL_PLATFORM_ADMIN', v_user_fk_id, v_staged_source, v_staged_claimed_at
    );

    INSERT INTO college_enquiry.platform_audit_logs (
        audit_id, actor_user_fk_id, actor_email, action, target_type, target_id, details, created_at
    ) VALUES (
        UUID(), NULL, 'system', 'PLATFORM_ADMIN_BOOTSTRAPPED', 'USER', v_staged_user_id,
        CONCAT('Initial platform admin provisioned via ', v_staged_source,
               ' at ', DATE_FORMAT(v_staged_claimed_at, '%Y-%m-%dT%H:%i:%s.%fZ')),
        v_staged_claimed_at
    );

    DELETE FROM college_enquiry.platform_admin_bootstrap_stage
     WHERE attempt_id = p_attempt_id
       AND user_id = v_staged_user_id
       AND admin_user_fk_id = v_user_fk_id;
    IF ROW_COUNT() <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Bootstrap staging cleanup did not complete';
    END IF;

    COMMIT;
END$$

DELIMITER ;

GRANT EXECUTE ON PROCEDURE college_enquiry.bootstrap_initial_platform_admin
    TO 'college_bootstrap'@'%';

ALTER USER 'college_bootstrap_executor'@'localhost' ACCOUNT LOCK;
CALL college_control.reconcile_mysql_principal('college_bootstrap_executor', 'localhost');
GRANT EXECUTE ON PROCEDURE college_enquiry.bootstrap_initial_platform_admin
    TO 'college_bootstrap_executor'@'localhost';
