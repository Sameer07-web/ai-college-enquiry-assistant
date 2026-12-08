-- One-shot controlled Flyway principal. Never provide these credentials to the web service.
CALL college_control.reconcile_mysql_principal('college_migrator', '%');
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'college_migrator'@'%';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES,
      CREATE TEMPORARY TABLES, LOCK TABLES
ON college_enquiry.* TO 'college_migrator'@'%';

-- Read-only verification of the DBA-provisioned target identity before migration.
GRANT SELECT ON college_control.database_environment_identity TO 'college_migrator'@'%';
