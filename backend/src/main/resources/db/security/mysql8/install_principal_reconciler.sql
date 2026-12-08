-- DBA-only helper. Install once before running any grant script.
-- It fails closed unless each principal has exactly its approved host identity,
-- mandatory roles are empty, and all direct role/default-role assignments are removed.
DELIMITER $$

DROP PROCEDURE IF EXISTS college_control.reconcile_mysql_principal$$

CREATE PROCEDURE college_control.reconcile_mysql_principal(
    IN p_user VARCHAR(32),
    IN p_host VARCHAR(255)
)
SQL SECURITY INVOKER
BEGIN
    DECLARE v_account_count INT DEFAULT 0;
    DECLARE v_expected_count INT DEFAULT 0;
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    DECLARE v_role_user VARCHAR(32);
    DECLARE v_role_host VARCHAR(255);
    DECLARE v_mandatory_roles TEXT;
    DECLARE v_account_locked CHAR(1);
    DECLARE v_role_count INT DEFAULT 0;
    DECLARE v_default_role_count INT DEFAULT 0;
    DECLARE role_cursor CURSOR FOR
        SELECT FROM_USER, FROM_HOST
        FROM mysql.role_edges
        WHERE TO_USER = p_user AND TO_HOST = p_host;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

    IF NOT ((p_user IN ('college_app', 'college_migrator', 'college_bootstrap') AND p_host = '%')
            OR (p_user = 'college_bootstrap_executor' AND p_host = 'localhost')) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Unapproved database principal or host identity';
    END IF;

    SELECT COALESCE(@@GLOBAL.mandatory_roles, '') INTO v_mandatory_roles;
    IF CHAR_LENGTH(TRIM(v_mandatory_roles)) > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Unexpected mandatory MySQL roles are configured';
    END IF;

    SELECT COUNT(*), COALESCE(SUM(host = p_host), 0)
      INTO v_account_count, v_expected_count
      FROM mysql.user
     WHERE user = p_user;

    IF v_account_count <> 1 OR v_expected_count <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Unexpected or missing MySQL account host variant';
    END IF;

    IF p_user = 'college_bootstrap_executor' THEN
        SELECT account_locked INTO v_account_locked
          FROM mysql.user
         WHERE user = p_user AND host = p_host;
        IF v_account_locked <> 'Y' THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Bootstrap executor account must remain locked';
        END IF;
    END IF;

    OPEN role_cursor;
    role_loop: LOOP
        FETCH role_cursor INTO v_role_user, v_role_host;
        IF v_done THEN
            LEAVE role_loop;
        END IF;
        SET @revoke_role_sql = CONCAT(
            'REVOKE ', QUOTE(v_role_user), '@', QUOTE(v_role_host),
            ' FROM ', QUOTE(p_user), '@', QUOTE(p_host)
        );
        PREPARE revoke_role_stmt FROM @revoke_role_sql;
        EXECUTE revoke_role_stmt;
        DEALLOCATE PREPARE revoke_role_stmt;
    END LOOP;
    CLOSE role_cursor;

    SET @clear_default_role_sql = CONCAT(
        'SET DEFAULT ROLE NONE TO ', QUOTE(p_user), '@', QUOTE(p_host)
    );
    PREPARE clear_default_role_stmt FROM @clear_default_role_sql;
    EXECUTE clear_default_role_stmt;
    DEALLOCATE PREPARE clear_default_role_stmt;

    SELECT COUNT(*) INTO v_role_count
      FROM mysql.role_edges
     WHERE TO_USER = p_user AND TO_HOST = p_host;
    SELECT COUNT(*) INTO v_default_role_count
      FROM mysql.default_roles
     WHERE USER = p_user AND HOST = p_host;
    IF v_role_count <> 0 OR v_default_role_count <> 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Principal role or default-role reconciliation failed';
    END IF;
END$$

DROP PROCEDURE IF EXISTS college_control.assert_runtime_security_triggers$$

CREATE PROCEDURE college_control.assert_runtime_security_triggers()
SQL SECURITY INVOKER
BEGIN
    DECLARE v_insert_count INT DEFAULT 0;
    DECLARE v_update_count INT DEFAULT 0;
    DECLARE v_audit_count INT DEFAULT 0;
    DECLARE v_insert_definition LONGTEXT;
    DECLARE v_update_definition LONGTEXT;
    DECLARE v_audit_definition LONGTEXT;

    SELECT COUNT(*),
           MAX(LOWER(REGEXP_REPLACE(action_statement, '[[:space:]]+', '')))
      INTO v_insert_count, v_insert_definition
      FROM information_schema.triggers
     WHERE trigger_schema = 'college_enquiry'
       AND trigger_name = 'trg_users_platform_role_insert'
       AND event_object_table = 'users'
       AND event_manipulation = 'INSERT'
       AND action_timing = 'BEFORE'
       AND action_orientation = 'ROW'
       AND action_statement IS NOT NULL;

    SELECT COUNT(*),
           MAX(LOWER(REGEXP_REPLACE(action_statement, '[[:space:]]+', '')))
      INTO v_update_count, v_update_definition
      FROM information_schema.triggers
     WHERE trigger_schema = 'college_enquiry'
       AND trigger_name = 'trg_users_platform_role_update'
       AND event_object_table = 'users'
       AND event_manipulation = 'UPDATE'
       AND action_timing = 'BEFORE'
       AND action_orientation = 'ROW'
       AND action_statement IS NOT NULL;

    SELECT COUNT(*),
           MAX(LOWER(REGEXP_REPLACE(action_statement, '[[:space:]]+', '')))
      INTO v_audit_count, v_audit_definition
      FROM information_schema.triggers
     WHERE trigger_schema = 'college_enquiry'
       AND trigger_name = 'trg_platform_audit_bootstrap_guard'
       AND event_object_table = 'platform_audit_logs'
       AND event_manipulation = 'INSERT'
       AND action_timing = 'BEFORE'
       AND action_orientation = 'ROW'
       AND action_statement IS NOT NULL;

    IF v_insert_count <> 1 OR v_update_count <> 1 OR v_audit_count <> 1
       OR LOCATE(CONCAT('ifnew.platform_role<>', CHAR(39), 'user', CHAR(39),
               'andsubstring_index(user(),', CHAR(39), '@', CHAR(39), ',1)<>',
               CHAR(39), 'college_bootstrap', CHAR(39), 'thensignalsqlstate',
               CHAR(39), '45000', CHAR(39)), v_insert_definition) = 0
       OR LOCATE(CONCAT('ifnew.platform_role<>old.platform_roleandsubstring_index(user(),',
               CHAR(39), '@', CHAR(39), ',1)<>', CHAR(39), 'college_bootstrap',
               CHAR(39), 'thensignalsqlstate', CHAR(39), '45000', CHAR(39)),
               v_update_definition) = 0
       OR LOCATE(CONCAT('ifnew.action=', CHAR(39), 'platform_admin_bootstrapped',
               CHAR(39), 'andsubstring_index(user(),', CHAR(39), '@', CHAR(39),
               ',1)<>', CHAR(39), 'college_bootstrap', CHAR(39),
               'thensignalsqlstate', CHAR(39), '45000', CHAR(39)),
               v_audit_definition) = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Required runtime security trigger is missing or does not match policy';
    END IF;
END$$

DELIMITER ;
