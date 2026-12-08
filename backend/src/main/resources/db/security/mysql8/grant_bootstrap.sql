-- One-shot CLI principal only. It cannot issue direct table DML.
CALL college_control.reconcile_mysql_principal('college_bootstrap', '%');
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'college_bootstrap'@'%';

GRANT SELECT ON college_control.database_environment_identity TO 'college_bootstrap'@'%';
GRANT EXECUTE ON PROCEDURE college_enquiry.bootstrap_initial_platform_admin
    TO 'college_bootstrap'@'%';
