package com.college.enquiry.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.college.enquiry.CollegeEnquiryAssistantApplication;
import com.college.enquiry.cli.FlywayMigrationCli;
import com.college.enquiry.entity.PlatformAdminBootstrapClaim;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.UserRepository;

@Testcontainers
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PlatformAdminBootstrapMySqlConcurrencyTests {
    private record InjectedFailure(String name, String table, String event, String condition) {}

    private record Attempt(
            String email,
            String source,
            PlatformAdminBootstrapService.BootstrapResult result,
            RuntimeException error) {}

    private static final String APP_USER = "college_app";
    private static final String APP_PASSWORD = "TestAppPassword!2026";
    private static final String MIGRATOR_USER = "college_migrator";
    private static final String MIGRATOR_PASSWORD = "TestMigratorPassword!2026";
    private static final String BOOTSTRAP_USER = "college_bootstrap";
    private static final String BOOTSTRAP_PASSWORD = "TestBootstrapPassword!2026";
    private static final String EXPECTED_ENVIRONMENT_ID = "mysql-testcontainer-dev";
    private static String expectedServerId;

    @Container
    @SuppressWarnings("resource")
    static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.4")
            .withDatabaseName("college_enquiry")
            .withUsername("container_user")
            .withPassword("ContainerPassword!2026");

    @BeforeAll
    void provisionDisposableDatabase() throws Exception {
        String adminUrl = MYSQL.getJdbcUrl().replace("college_enquiry", "mysql");
        try (Connection root = java.sql.DriverManager.getConnection(adminUrl, "root", MYSQL.getPassword());
             Statement statement = root.createStatement()) {
            statement.execute("DROP DATABASE IF EXISTS college_enquiry");
            statement.execute("DROP DATABASE IF EXISTS college_control");
            statement.execute("DROP DATABASE IF EXISTS college_enquiry_migration_probe");
            statement.execute("CREATE DATABASE college_enquiry");
            statement.execute("CREATE DATABASE college_enquiry_migration_probe");
            statement.execute("CREATE USER IF NOT EXISTS 'college_app'@'%' IDENTIFIED BY '" + APP_PASSWORD + "'");
            statement.execute("ALTER USER 'college_app'@'%' IDENTIFIED BY '" + APP_PASSWORD + "'");
            statement.execute("CREATE USER IF NOT EXISTS 'college_migrator'@'%' IDENTIFIED BY '" + MIGRATOR_PASSWORD + "'");
            statement.execute("ALTER USER 'college_migrator'@'%' IDENTIFIED BY '" + MIGRATOR_PASSWORD + "'");
            statement.execute("CREATE USER IF NOT EXISTS 'college_bootstrap'@'%' IDENTIFIED BY '" + BOOTSTRAP_PASSWORD + "'");
            statement.execute("ALTER USER 'college_bootstrap'@'%' IDENTIFIED BY '" + BOOTSTRAP_PASSWORD + "'");
            statement.execute("CREATE USER IF NOT EXISTS 'college_bootstrap_executor'@'localhost' "
                    + "IDENTIFIED BY 'TestExecutorPassword!2026'");
            statement.execute("ALTER USER 'college_bootstrap_executor'@'localhost' "
                    + "IDENTIFIED BY 'TestExecutorPassword!2026' ACCOUNT UNLOCK");
            statement.execute("GRANT CREATE ON *.* TO 'college_bootstrap_executor'@'localhost'");
            statement.execute("CREATE ROLE IF NOT EXISTS 'college_executor_unsafe'@'%'");
            statement.execute("GRANT CREATE ON *.* TO 'college_executor_unsafe'@'%'");
            statement.execute("GRANT 'college_executor_unsafe'@'%' TO 'college_bootstrap_executor'@'localhost'");
            statement.execute("SET DEFAULT ROLE 'college_executor_unsafe'@'%' "
                    + "TO 'college_bootstrap_executor'@'localhost'");
            statement.execute("GRANT ALL PRIVILEGES ON college_enquiry_migration_probe.* TO 'college_app'@'%'");
            statement.execute("GRANT CREATE ON *.* TO 'college_app'@'%'");
            statement.execute("GRANT ALL PRIVILEGES ON college_enquiry_migration_probe.* TO 'college_migrator'@'%'");
            statement.execute("GRANT CREATE ON *.* TO 'college_migrator'@'%'");
            statement.execute("CREATE ROLE IF NOT EXISTS 'college_app_unsafe'@'%'");
            statement.execute("GRANT CREATE ON *.* TO 'college_app_unsafe'@'%'");
            statement.execute("GRANT 'college_app_unsafe'@'%' TO 'college_app'@'%'");
            statement.execute("SET DEFAULT ROLE 'college_app_unsafe'@'%' TO 'college_app'@'%'");
            statement.execute("CREATE ROLE IF NOT EXISTS 'college_migrator_unsafe'@'%'");
            statement.execute("GRANT CREATE ON *.* TO 'college_migrator_unsafe'@'%'");
            statement.execute("GRANT 'college_migrator_unsafe'@'%' TO 'college_migrator'@'%'");
            statement.execute("SET DEFAULT ROLE 'college_migrator_unsafe'@'%' TO 'college_migrator'@'%'");
        }

        try (Connection root = java.sql.DriverManager.getConnection(adminUrl, "root", MYSQL.getPassword())) {
            ScriptUtils.executeSqlScript(root, new ClassPathResource(
                    "db/security/mysql8/provision_database_environment_identity.sql"));
            expectedServerId = readServerId(root);
            org.flywaydb.core.Flyway.configure()
                    .dataSource("jdbc:mysql://localhost:" + MYSQL.getMappedPort(3306) + "/college_enquiry?useSSL=false&allowPublicKeyRetrieval=true", "root", MYSQL.getPassword())
                    .locations("classpath:db/migration")
                    .load()
                    .migrate();
            try (Statement grantStmt = root.createStatement()) {
                grantStmt.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.* TO 'college_app'@'%'");
            }
            try (var insert = root.prepareStatement(
                    "INSERT INTO college_control.database_environment_identity "
                            + "(singleton_id, environment_type, environment_id, server_identity) VALUES (1, ?, ?, ?)")) {
                insert.setString(1, "DEVELOPMENT");
                insert.setString(2, EXPECTED_ENVIRONMENT_ID);
                insert.setString(3, expectedServerId);
                insert.executeUpdate();
            }
        }

        try (Connection root = java.sql.DriverManager.getConnection(adminUrl, "root", MYSQL.getPassword())) {
            executeDelimiterScript(root, "db/security/mysql8/install_principal_reconciler.sql");
            ScriptUtils.executeSqlScript(root, new ClassPathResource(
                    "db/security/mysql8/grant_migrator.sql"));
        }
        runMigrationJob();

        try (Connection root = java.sql.DriverManager.getConnection(adminUrl, "root", MYSQL.getPassword())) {
            executeDelimiterScript(root, "db/security/mysql8/provision_bootstrap_routines.sql");
            ScriptUtils.executeSqlScript(root, new ClassPathResource(
                    "db/security/mysql8/grant_runtime.sql"));
            ScriptUtils.executeSqlScript(root, new ClassPathResource(
                    "db/security/mysql8/grant_bootstrap.sql"));
        }
    }

    @BeforeEach
    void resetBootstrapData() throws Exception {
        try (Connection root = rootConnection();
             Statement statement = root.createStatement()) {
            statement.execute("DROP TRIGGER IF EXISTS college_enquiry.trg_test_bootstrap_claim_race_barrier");
            statement.execute("DROP TABLE IF EXISTS college_enquiry.bootstrap_race_sync");
            statement.executeUpdate("DELETE FROM college_enquiry.platform_admin_bootstrap_stage");
            statement.executeUpdate("DELETE FROM college_enquiry.platform_admin_bootstrap_claim");
            statement.executeUpdate("DELETE FROM college_enquiry.platform_audit_logs");
            statement.executeUpdate("DELETE FROM college_enquiry.users");
        }
        replaceIdentity("DEVELOPMENT", EXPECTED_ENVIRONMENT_ID);
    }

    @Test
    @DisplayName("SHOW GRANTS and account metadata prove least privilege for all four principals")
    void runtimePrivilegesPermitApplicationWritesButProtectControlIdentityAndSchema() throws Exception {
        List<String> appGrants = showGrants(APP_USER);
        assertThat(appGrants).noneMatch(grant -> grant.contains("ALL PRIVILEGES")
                || grant.contains("ON `college_enquiry`.*")
                || grant.contains("college_enquiry_migration_probe")
                || (grant.contains("ON *.*") && !grant.contains("USAGE ON *.*")));
        assertThat(appGrants).anyMatch(grant ->
                grant.contains("GRANT SELECT ON `college_control`.`database_environment_identity`"));
        assertThat(appGrants).anyMatch(grant ->
                grant.contains("SELECT ON `college_enquiry`.`platform_admin_bootstrap_claim`"));
        assertThat(appGrants).anyMatch(grant ->
                grant.contains("SELECT, INSERT ON `college_enquiry`.`platform_audit_logs`"));
        assertThat(appGrants).noneMatch(grant -> grant.contains("platform_admin_bootstrap_claim")
                && grant.contains("INSERT"));
        assertThat(appGrants).noneMatch(grant -> grant.contains("DELETE ON `college_enquiry`.`users`"));
        assertThat(appGrants).noneMatch(grant -> grant.contains("college_app_unsafe"));

        List<String> migratorGrants = showGrants(MIGRATOR_USER);
        assertThat(migratorGrants).noneMatch(grant -> grant.contains("ON *.*")
                && !grant.contains("USAGE ON *.*"));
        assertThat(migratorGrants).noneMatch(grant ->
                grant.contains("college_enquiry_migration_probe"));
        assertThat(migratorGrants).anyMatch(grant ->
                grant.contains("CREATE") && grant.contains("ON `college_enquiry`.*"));
        assertThat(migratorGrants).anyMatch(grant ->
                grant.contains("SELECT ON `college_control`.`database_environment_identity`"));
        assertThat(migratorGrants).noneMatch(grant -> grant.contains("college_migrator_unsafe"));
        try (Connection migrator = migratorConnection();
             Statement roleStatement = migrator.createStatement()) {
            roleStatement.execute("SET ROLE ALL");
            try (var activeRoles = roleStatement.executeQuery("SELECT CURRENT_ROLE()")) {
                assertThat(activeRoles.next()).isTrue();
                assertThat(activeRoles.getString(1)).isEqualTo("NONE");
            }
        }

        List<String> bootstrapGrants = showGrants(BOOTSTRAP_USER);
        assertThat(bootstrapGrants).noneMatch(grant -> grant.contains("INSERT")
                || grant.contains("UPDATE") || grant.contains("DELETE")
                || grant.contains("CREATE") || grant.contains("ALTER") || grant.contains("DROP"));
        assertThat(bootstrapGrants).anyMatch(grant ->
                grant.contains("SELECT ON `college_control`.`database_environment_identity`"));
        assertThat(bootstrapGrants).anyMatch(grant ->
                grant.contains("EXECUTE ON PROCEDURE `college_enquiry`.`bootstrap_initial_platform_admin`"));
        assertThat(bootstrapGrants).noneMatch(grant ->
                grant.contains("stage_initial_platform_admin")
                        || grant.contains("materialize_initial_platform_admin")
                        || grant.contains("complete_initial_platform_admin"));
        try (Connection bootstrap = bootstrapConnection();
             Statement roleStatement = bootstrap.createStatement()) {
            assertThat(queryString(bootstrap, "SELECT CURRENT_USER()")).isEqualTo("college_bootstrap@%");
            assertThat(queryString(bootstrap, "SELECT USER()")).startsWith("college_bootstrap@");
            roleStatement.execute("SET ROLE ALL");
            try (var activeRoles = roleStatement.executeQuery("SELECT CURRENT_ROLE()")) {
                assertThat(activeRoles.next()).isTrue();
                assertThat(activeRoles.getString(1)).isEqualTo("NONE");
            }
        }

        List<String> executorGrants = showGrantsForExecutor();
        assertThat(executorGrants).noneMatch(grant ->
                grant.contains("ON *.*") && !grant.contains("USAGE ON *.*"));
        assertThat(executorGrants).anyMatch(grant ->
                grant.contains("EXECUTE ON PROCEDURE `college_enquiry`.`bootstrap_initial_platform_admin`"));
        assertThat(executorGrants).noneMatch(grant ->
                grant.contains("EXECUTE ON PROCEDURE")
                        && !grant.contains("`college_enquiry`.`bootstrap_initial_platform_admin`"));
        assertThat(executorGrants).anyMatch(grant ->
                grant.contains("platform_admin_bootstrap_stage")
                        && grant.contains("SELECT") && grant.contains("INSERT")
                        && grant.contains("UPDATE") && grant.contains("DELETE"));
        assertThat(executorGrants).noneMatch(grant -> grant.contains("college_executor_unsafe"));
        try (Connection root = rootConnection();
             Statement statement = root.createStatement();
             var account = statement.executeQuery(
                     "SELECT host, account_locked FROM mysql.user "
                             + "WHERE user='college_bootstrap_executor'")) {
            assertThat(account.next()).isTrue();
            assertThat(account.getString("host")).isEqualTo("localhost");
            assertThat(account.getString("account_locked")).isEqualTo("Y");
            assertThat(account.next()).isFalse();
        }
        assertThat(showRoleAssignments("college_bootstrap_executor", "localhost")).isEmpty();
        assertThat(showDefaultRoles("college_bootstrap_executor", "localhost")).isEmpty();
        try (Connection root = rootConnection()) {
            assertThatThrownBy(() -> DriverManager.getConnection(
                    MYSQL.getJdbcUrl(), "college_bootstrap_executor", "TestExecutorPassword!2026"))
                    .isInstanceOf(SQLException.class);
        }
        assertThat(readFlywayVersions()).contains("12");

        try (ConfigurableApplicationContext context = startRuntimeContext();
             Connection runtime = appConnection()) {
            assertThat(context.getBeansOfType(Flyway.class)).isEmpty();
            JdbcTemplate jdbc = context.getBean(JdbcTemplate.class);
            UserRepository users = context.getBean(UserRepository.class);
            com.college.enquiry.service.AuditService auditService =
                    context.getBean(com.college.enquiry.service.AuditService.class);
            try (var identity = runtime.createStatement().executeQuery(
                    "SELECT CURRENT_USER(), USER()")) {
                assertThat(identity.next()).isTrue();
                assertThat(identity.getString(1)).isEqualTo("college_app@%");
                assertThat(identity.getString(2)).startsWith("college_app@");
            }
            try (Statement roleStatement = runtime.createStatement()) {
                roleStatement.execute("SET ROLE ALL");
                try (var activeRoles = roleStatement.executeQuery("SELECT CURRENT_ROLE()")) {
                    assertThat(activeRoles.next()).isTrue();
                    assertThat(activeRoles.getString(1)).isEqualTo("NONE");
                }
            }

            com.college.enquiry.service.AuthService authService =
                    context.getBean(com.college.enquiry.service.AuthService.class);
            authService.registerStudent(new com.college.enquiry.dto.RegisterRequest(
                    "Runtime User", "runtime.user@mysqltest.local", "RuntimeUser!2026"));
            User normalUser = users.findByEmailNormalized("runtime.user@mysqltest.local").orElseThrow();
            assertThat(normalUser.getPlatformRole()).isEqualTo(PlatformRole.USER);
            normalUser.setFullName("Runtime User Updated");
            users.saveAndFlush(normalUser);
            auditService.recordPlatformEvent(null, "RUNTIME_AUDIT_PROBE", "USER",
                    normalUser.getUserId(), "ordinary runtime audit write");

            PlatformAdminBootstrapService service = context.getBean(PlatformAdminBootstrapService.class);
            PlatformAdminBootstrapService.DatabaseTarget target = service.verifyDatabaseTarget();
            assertThat(target.environmentType()).isEqualTo("DEVELOPMENT");
            assertThat(target.environmentId()).isEqualTo(EXPECTED_ENVIRONMENT_ID);
            assertThat(target.serverIdentity()).isEqualTo(expectedServerId);
            PlatformAdminBootstrapService.BootstrapResult result = service.bootstrapInitialPlatformAdmin(
                    "Permission Test Admin",
                    "permission.admin@mysqltest.local",
                    "PermissionAdmin!2026".toCharArray(),
                    "MYSQL_PERMISSION_TEST");

            assertThat(result.email()).isEqualTo("permission.admin@mysqltest.local");
            assertThat(users.findByEmailNormalized("runtime.user@mysqltest.local"))
                    .get().extracting(User::getPlatformRole).isEqualTo(PlatformRole.USER);
            assertThat(jdbc.queryForObject(
                    "SELECT COUNT(*) FROM platform_audit_logs WHERE action = 'RUNTIME_AUDIT_PROBE'",
                    Integer.class)).isEqualTo(1);
            assertThat(jdbc.queryForObject(
                    "SELECT COUNT(*) FROM platform_admin_bootstrap_claim WHERE claim_key = ?",
                    Integer.class, PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY)).isEqualTo(1);
            assertThat(jdbc.queryForObject(
                    "SELECT COUNT(*) FROM platform_audit_logs "
                            + "WHERE action = 'PLATFORM_ADMIN_BOOTSTRAPPED' AND target_id = ?",
                    Integer.class, result.userId())).isEqualTo(1);
            assertThat(jdbc.queryForObject(
                    "SELECT environment_id FROM college_control.database_environment_identity",
                    String.class)).isEqualTo(EXPECTED_ENVIRONMENT_ID);

            try (Connection bootstrap = bootstrapConnection()) {
                assertThat(queryString(bootstrap, "SELECT environment_id FROM "
                        + "college_control.database_environment_identity")).isEqualTo(EXPECTED_ENVIRONMENT_ID);
                assertDenied(bootstrap, "INSERT INTO users "
                        + "(user_id,email,email_normalized,full_name,platform_role,enabled,email_verified) "
                        + "VALUES ('direct-bootstrap','direct@mysqltest.local','direct@mysqltest.local',"
                        + "'Direct Bootstrap','PLATFORM_ADMIN',TRUE,TRUE)");
                assertDenied(bootstrap, "INSERT INTO platform_admin_bootstrap_claim "
                        + "(claim_key,admin_user_fk_id,execution_source) "
                        + "VALUES ('INITIAL_PLATFORM_ADMIN',1,'direct')");
            }

            replaceIdentity(null, null);
            assertThatThrownBy(service::validateExecutionEnvironment)
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("identity is missing");
            replaceIdentity("PRODUCTION", EXPECTED_ENVIRONMENT_ID);
            assertThatThrownBy(service::validateExecutionEnvironment)
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("does not match expected-environment-type");
            replaceIdentity("DEVELOPMENT", "different-environment");
            assertThatThrownBy(service::validateExecutionEnvironment)
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("does not match expected-environment-id");
            replaceIdentity("DEVELOPMENT", EXPECTED_ENVIRONMENT_ID);
            assertThat(service.verifyDatabaseTarget().environmentId()).isEqualTo(EXPECTED_ENVIRONMENT_ID);

            assertDenied(runtime, "INSERT INTO college_control.database_environment_identity "
                    + "(singleton_id, environment_type, environment_id, server_identity) "
                    + "VALUES (1, 'DEVELOPMENT', 'spoofed', 'fake-server')");
            assertDenied(runtime, "UPDATE college_control.database_environment_identity "
                    + "SET environment_type = 'LOCAL' WHERE singleton_id = 1");
            assertDenied(runtime, "DELETE FROM college_control.database_environment_identity WHERE singleton_id = 1");
            assertDenied(runtime, "ALTER TABLE college_control.database_environment_identity ADD COLUMN probe INT");
            assertDenied(runtime, "DROP TABLE college_control.database_environment_identity");
            assertDenied(runtime, "CREATE TABLE college_enquiry.runtime_ddl_probe (id INT)");
            assertDenied(runtime, "INSERT INTO platform_admin_bootstrap_claim "
                    + "(claim_key,admin_user_fk_id,execution_source) VALUES "
                    + "('INITIAL_PLATFORM_ADMIN',1,'runtime')");
            assertDenied(runtime, "UPDATE users SET platform_role='PLATFORM_ADMIN' "
                    + "WHERE email_normalized='runtime.user@mysqltest.local'");
            assertDenied(runtime, "INSERT INTO users "
                    + "(user_id,email,email_normalized,full_name,platform_role,enabled,email_verified) "
                    + "VALUES ('direct-admin','direct.admin@mysqltest.local','direct.admin@mysqltest.local',"
                    + "'Direct Admin','PLATFORM_ADMIN',TRUE,TRUE)");
            assertDenied(runtime, "INSERT INTO platform_audit_logs "
                    + "(audit_id,actor_email,action,target_type,target_id) VALUES "
                    + "(UUID(),'system','PLATFORM_ADMIN_BOOTSTRAPPED','USER','forged')");

            assertThat(jdbc.queryForObject(
                    "SELECT COUNT(*) FROM college_control.database_environment_identity",
                    Integer.class)).isEqualTo(1);
            assertThat(readFlywayVersions()).contains("12");
        }

        String probeUrl = MYSQL.getJdbcUrl().replace("college_enquiry", "college_enquiry_migration_probe");
        assertThatThrownBy(() -> Flyway.configure()
                .dataSource(probeUrl, APP_USER, APP_PASSWORD)
                .locations("classpath:db/migration")
                .load()
                .migrate())
                .satisfies(this::assertMySqlDdlDenied);
    }

    @Test
    @DisplayName("Unexpected host variants are identified by USER and CURRENT_USER and fail closed")
    void unexpectedHostVariantIsRejectedByProvisioning() throws Exception {
        String remoteHost;
        try (Connection runtime = appConnection()) {
            assertThat(queryString(runtime, "SELECT CURRENT_USER()")).isEqualTo("college_app@%");
            String userIdentity = queryString(runtime, "SELECT USER()");
            remoteHost = userIdentity.substring(userIdentity.indexOf('@') + 1);
        }
    }
        @Test
        @DisplayName("Executor provisioning locks and strips an unsafe account and rejects host variants")
        void executorAccountIsLockedReconciledAndHostPinned() throws Exception {
            List<String> grants = showGrantsForExecutor();
            assertThat(grants).noneMatch(grant ->
                    grant.contains("CREATE ON *.*") || grant.contains("college_executor_unsafe"));
            try (Connection root = rootConnection();
                 Statement statement = root.createStatement();
                 var roles = statement.executeQuery(
                         "SELECT COUNT(*) FROM mysql.role_edges "
                                 + "WHERE TO_USER='college_bootstrap_executor' AND TO_HOST='localhost'")) {
                assertThat(roles.next()).isTrue();
                assertThat(roles.getInt(1)).isZero();
            }

            for (String unexpectedHost : List.of("%", "127.0.0.1")) {
                try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                    statement.execute("CREATE USER 'college_bootstrap_executor'@'" + unexpectedHost
                            + "' IDENTIFIED BY 'TestExecutorVariant!2026'");
                }
                try {
                    try (Connection root = rootConnection()) {
                        assertThatThrownBy(() -> ScriptUtils.executeSqlScript(
                                root, new ClassPathResource(
                                        "db/security/mysql8/provision_bootstrap_routines.sql")))
                                .hasStackTraceContaining("Unexpected or missing MySQL account host variant");
                    }
                } finally {
                    try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                        statement.execute("DROP USER IF EXISTS 'college_bootstrap_executor'@'"
                                + unexpectedHost + "'");
                    }
                }
            }
        }

        @Test
        @DisplayName("Mandatory MySQL roles are rejected before principal grants are changed")
        void mandatoryRoleIsRejectedDuringPrincipalReconciliation() throws Exception {
            String oldMandatoryRoles;
            try (Connection root = rootConnection()) {
                oldMandatoryRoles = queryString(root, "SELECT @@GLOBAL.mandatory_roles");
                try (Statement statement = root.createStatement()) {
                    statement.execute("CREATE ROLE IF NOT EXISTS 'bootstrap_mandatory_unsafe'@'%'");
                    statement.execute("GRANT CREATE ON *.* TO 'bootstrap_mandatory_unsafe'@'%'");
                    statement.execute("SET GLOBAL mandatory_roles = 'bootstrap_mandatory_unsafe@%'");
                }
            }
            try {
                try (Connection root = rootConnection()) {
                    assertThatThrownBy(() -> ScriptUtils.executeSqlScript(
                            root, new ClassPathResource("db/security/mysql8/grant_runtime.sql")))
                            .hasStackTraceContaining("Unexpected mandatory MySQL roles");
                }
            } finally {
                try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                    statement.execute("SET GLOBAL mandatory_roles = '"
                            + (oldMandatoryRoles == null ? "" : oldMandatoryRoles.replace("'", "''")) + "'");
                    statement.execute("DROP ROLE IF EXISTS 'bootstrap_mandatory_unsafe'@'%'");
                }
            }
        }

        @Test
        @DisplayName("Database procedure independently rejects existing administrators and user reuse")
        void databaseProcedureEnforcesBootstrapInvariantsWithoutJavaPrechecks() throws Exception {
            invokeBootstrapProcedure("seed-admin", "existing-admin-id", "existing.admin@mysqltest.local");
            try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                statement.executeUpdate("DELETE FROM college_enquiry.platform_admin_bootstrap_claim");
                statement.executeUpdate("DELETE FROM college_enquiry.platform_audit_logs");
            }
            assertThatThrownBy(() -> invokeBootstrapProcedure(
                    "attempt-existing-admin", "candidate-admin-id", "candidate@mysqltest.local"))
                    .satisfies(error -> assertThat((Throwable) findSqlException(error)).isNotNull())
                    .hasMessageContaining("A Platform Admin account already exists");
            assertDatabaseBootstrapState(1, 0, 0, 0);

            try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                statement.executeUpdate("DELETE FROM college_enquiry.users");
            }
            String existingUserId = uuidFor("existing-user-id");
            insertUser(existingUserId, "existing.user@mysqltest.local",
                    "existing.user@mysqltest.local", "USER", true);
            assertThatThrownBy(() -> invokeBootstrapProcedure(
                    "attempt-duplicate-email", "new-user-id", "existing.user@mysqltest.local"))
                    .satisfies(error -> assertThat((Throwable) findSqlException(error)).isNotNull())
                    .hasMessageContaining("normalized email already exists");
            assertThatThrownBy(() -> invokeBootstrapProcedure(
                    "attempt-reuse-user", existingUserId, "different.email@mysqltest.local"))
                    .satisfies(error -> assertThat((Throwable) findSqlException(error)).isNotNull())
                    .hasMessageContaining("reuse an existing user identifier");
            try (Connection root = rootConnection();
                 Statement statement = root.createStatement();
                 var existing = statement.executeQuery(
                         "SELECT platform_role FROM college_enquiry.users WHERE user_id='" + existingUserId + "'")) {
                assertThat(existing.next()).isTrue();
                assertThat(existing.getString(1)).isEqualTo("USER");
            }
            assertDatabaseBootstrapState(1, 0, 0, 0);
        }

        @Test
        @DisplayName("Direct procedure call owns one atomic transaction and rolls back every injected stage failure")
        void singleProcedureOwnsAtomicBoundaryAndRollsBackAtEachStage() throws Exception {
            try (Connection bootstrap = bootstrapConnection()) {
                assertThat(bootstrap.getAutoCommit()).isTrue();
                invokeBootstrapProcedure(bootstrap, "direct-success-attempt", "direct-success-user",
                        "direct.success@mysqltest.local");
            }
            assertDatabaseBootstrapState(1, 1, 1, 0);

            try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                statement.executeUpdate("DELETE FROM college_enquiry.platform_admin_bootstrap_claim");
                statement.executeUpdate("DELETE FROM college_enquiry.platform_audit_logs");
                statement.executeUpdate("DELETE FROM college_enquiry.users");
            }
            List<InjectedFailure> failures = List.of(
                    new InjectedFailure("stage_insert", "platform_admin_bootstrap_stage", "INSERT", "TRUE"),
                    new InjectedFailure("user_insert", "users", "INSERT", "TRUE"),
                    new InjectedFailure("stage_link", "platform_admin_bootstrap_stage", "UPDATE", "TRUE"),
                    new InjectedFailure("user_promote", "users", "UPDATE",
                            "NEW.platform_role='PLATFORM_ADMIN'"),
                    new InjectedFailure("claim_insert", "platform_admin_bootstrap_claim", "INSERT", "TRUE"),
                    new InjectedFailure("audit_insert", "platform_audit_logs", "INSERT", "TRUE"),
                    new InjectedFailure("stage_cleanup", "platform_admin_bootstrap_stage", "DELETE", "TRUE"));

            for (InjectedFailure failure : failures) {
                String trigger = "trg_test_bootstrap_failure_" + failure.name();
                try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                    statement.execute("CREATE TRIGGER college_enquiry." + trigger + " BEFORE "
                            + failure.event() + " ON college_enquiry." + failure.table()
                            + " FOR EACH ROW BEGIN IF " + failure.condition()
                            + " THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='injected "
                            + failure.name() + " failure'; END IF; END");
                }
                try {
                    assertThatThrownBy(() -> invokeBootstrapProcedure(
                            "failure-" + failure.name(), UUID.randomUUID().toString(),
                            "failure." + failure.name() + "@mysqltest.local"))
                            .satisfies(error -> assertThat((Throwable) findSqlException(error)).isNotNull());
                    assertDatabaseBootstrapState(0, 0, 0, 0);
                } finally {
                    try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                        statement.execute("DROP TRIGGER IF EXISTS college_enquiry." + trigger);
                    }
                }
            }
        }

        @Test
        @DisplayName("Bootstrap validates target identity on the transaction-bound procedure connection")
        void bootstrapRejectsTargetSwitchBeforeAnyProcedureWrite() throws Exception {
            try (ConfigurableApplicationContext context = startRuntimeContext()) {
                PlatformAdminBootstrapService service = context.getBean(PlatformAdminBootstrapService.class);
                service.setBeforeTransactionValidationHookForTest(() -> {
                    try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                        statement.executeUpdate("UPDATE college_control.database_environment_identity "
                                + "SET environment_type='STAGING', environment_id='switched-target'");
                    } catch (SQLException ex) {
                        throw new IllegalStateException("Could not simulate target switch", ex);
                    }
                });
                try {
                    assertThatThrownBy(() -> service.bootstrapInitialPlatformAdmin(
                            "Target Switch Admin", "target.switch@mysqltest.local",
                            "TargetSwitch!2026".toCharArray(), "MYSQL_TARGET_SWITCH"))
                            .isInstanceOf(IllegalStateException.class)
                            .hasMessageContaining("does not match expected-environment-type");
                    assertDatabaseBootstrapState(0, 0, 0, 0);
                } finally {
                    service.setBeforeTransactionValidationHookForTest(null);
                    replaceIdentity("DEVELOPMENT", EXPECTED_ENVIRONMENT_ID);
                }
            }
        }

        @Test
        @DisplayName("Runtime grant provisioning fails closed on missing or altered security triggers")
        void runtimeGrantScriptRequiresCorrectSecurityTriggersBeforeUserDml() throws Exception {
            for (boolean altered : List.of(false, true)) {
                try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                    statement.execute("DROP TRIGGER IF EXISTS college_enquiry.trg_users_platform_role_insert");
                    if (altered) {
                        statement.execute("""
                                CREATE TRIGGER college_enquiry.trg_users_platform_role_insert
                                BEFORE INSERT ON college_enquiry.users
                                FOR EACH ROW
                                BEGIN
                                    IF NEW.platform_role = 'PLATFORM_ADMIN' THEN
                                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='incorrect trigger';
                                    END IF;
                                END
                                """);
                    }
                }
                try {
                    try (Connection root = rootConnection()) {
                        assertThatThrownBy(() -> ScriptUtils.executeSqlScript(
                                root, new ClassPathResource("db/security/mysql8/grant_runtime.sql")))
                                .hasStackTraceContaining("Required runtime security trigger");
                    }
                    assertThat(showGrants(APP_USER)).noneMatch(grant ->
                            grant.contains("college_enquiry`.`users`")
                                    && (grant.contains("INSERT") || grant.contains("UPDATE")));
                } finally {
                    try (Connection root = rootConnection()) {
                        executeDelimiterScript(root, "db/security/mysql8/provision_bootstrap_routines.sql");
                        ScriptUtils.executeSqlScript(root,
                                new ClassPathResource("db/security/mysql8/grant_runtime.sql"));
                        ScriptUtils.executeSqlScript(root,
                                new ClassPathResource("db/security/mysql8/grant_bootstrap.sql"));
                    }
                }
            }
        String remoteHost;
        try (Connection appConn = appConnection()) {
            String userIdentity = queryString(appConn, "SELECT USER()");
            remoteHost = userIdentity.substring(userIdentity.indexOf('@') + 1);
        }
        assertThat(remoteHost).isNotBlank();
        try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
            statement.execute("CREATE USER 'college_app'@'" + remoteHost
                    + "' IDENTIFIED BY '" + APP_PASSWORD + "'");
            statement.execute("GRANT CREATE ON *.* TO 'college_app'@'" + remoteHost + "'");
        }
        try {
            try (Connection variant = appConnection()) {
                assertThat(queryString(variant, "SELECT CURRENT_USER()"))
                        .isEqualTo("college_app@" + remoteHost);
                assertThat(queryString(variant, "SELECT USER()")).startsWith("college_app@");
            }
            try (Connection root = rootConnection()) {
                assertThatThrownBy(() -> ScriptUtils.executeSqlScript(
                        root, new ClassPathResource("db/security/mysql8/grant_runtime.sql")))
                        .hasStackTraceContaining("Unexpected or missing MySQL account host variant");
            }
        } finally {
            try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                statement.execute("DROP USER IF EXISTS 'college_app'@'" + remoteHost + "'");
            }
        }

        try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
            statement.execute("CREATE USER 'college_migrator'@'" + remoteHost
                    + "' IDENTIFIED BY '" + MIGRATOR_PASSWORD + "'");
        }
        try {
            try (Connection variant = migratorConnection()) {
                assertThat(queryString(variant, "SELECT CURRENT_USER()"))
                        .isEqualTo("college_migrator@" + remoteHost);
                assertThat(queryString(variant, "SELECT USER()")).startsWith("college_migrator@");
            }
            try (Connection root = rootConnection()) {
                assertThatThrownBy(() -> ScriptUtils.executeSqlScript(
                        root, new ClassPathResource("db/security/mysql8/grant_migrator.sql")))
                        .hasStackTraceContaining("Unexpected or missing MySQL account host variant");
            }
        } finally {
            try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                statement.execute("DROP USER IF EXISTS 'college_migrator'@'" + remoteHost + "'");
            }
        }
    }

    @Test
    @DisplayName("Rejected migration targets create no Flyway history or partial schema")
    void migrationRejectsInvalidCredentialsAndTargetIdentityBeforeFlyway() throws Exception {
        String probeUrl = MYSQL.getJdbcUrl().replace("college_enquiry", "college_enquiry_migration_probe");
        try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
            statement.execute("GRANT SELECT ON college_enquiry_migration_probe.* TO 'college_migrator'@'%'");
        }
        try {
            assertMigrationRejected(probeUrl, MIGRATOR_USER, "", "college_enquiry_migration_probe",
                    "DEVELOPMENT", EXPECTED_ENVIRONMENT_ID, expectedServerId);
            assertMigrationRejected(probeUrl, APP_USER, APP_PASSWORD, "college_enquiry_migration_probe",
                    "DEVELOPMENT", EXPECTED_ENVIRONMENT_ID, expectedServerId);
            assertMigrationRejected(probeUrl, MIGRATOR_USER, MIGRATOR_PASSWORD, "college_enquiry",
                    "DEVELOPMENT", EXPECTED_ENVIRONMENT_ID, expectedServerId);
            assertMigrationRejected(probeUrl, MIGRATOR_USER, MIGRATOR_PASSWORD, "college_enquiry_migration_probe",
                    "STAGING", EXPECTED_ENVIRONMENT_ID, expectedServerId);
            assertMigrationRejected(probeUrl, MIGRATOR_USER, MIGRATOR_PASSWORD, "college_enquiry_migration_probe",
                    "DEVELOPMENT", "different-environment", expectedServerId);
            assertMigrationRejected(probeUrl, MIGRATOR_USER, MIGRATOR_PASSWORD, "college_enquiry_migration_probe",
                    "DEVELOPMENT", EXPECTED_ENVIRONMENT_ID, "wrong-server");

            replaceIdentity(null, null);
            assertMigrationRejected(probeUrl, MIGRATOR_USER, MIGRATOR_PASSWORD, "college_enquiry_migration_probe",
                    "DEVELOPMENT", EXPECTED_ENVIRONMENT_ID, expectedServerId);
            replaceIdentity("DEVELOPMENT", EXPECTED_ENVIRONMENT_ID);
            try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                statement.executeUpdate("UPDATE college_control.database_environment_identity "
                        + "SET server_identity='different-server'");
            }
            assertMigrationRejected(probeUrl, MIGRATOR_USER, MIGRATOR_PASSWORD, "college_enquiry_migration_probe",
                    "DEVELOPMENT", EXPECTED_ENVIRONMENT_ID, expectedServerId);
        } finally {
            replaceIdentity("DEVELOPMENT", EXPECTED_ENVIRONMENT_ID);
            try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                statement.execute("REVOKE SELECT ON college_enquiry_migration_probe.* FROM 'college_migrator'@'%'");
            }
        }
        try (Connection root = rootConnection()) {
            assertThat(tableExists(root, "college_enquiry_migration_probe", "flyway_schema_history"))
                    .isFalse();
        }
    }

    @Test
    @DisplayName("Bootstrap duplicate and audit failure preserve atomic user, claim, audit, and stage state")
    void bootstrapDuplicateAndFailureAreAtomic() throws Exception {
            try (ConfigurableApplicationContext context = startRuntimeContext()) {
                PlatformAdminBootstrapService service = context.getBean(PlatformAdminBootstrapService.class);
                JdbcTemplate jdbc = context.getBean(JdbcTemplate.class);

                PlatformAdminBootstrapService.BootstrapResult created = service.bootstrapInitialPlatformAdmin(
                        "Initial Bootstrap Admin", "initial.admin@mysqltest.local",
                        "InitialAdmin!2026".toCharArray(), "MYSQL_ATOMICITY_TEST");
                assertThat(created.email()).isEqualTo("initial.admin@mysqltest.local");
                assertThatThrownBy(() -> service.bootstrapInitialPlatformAdmin(
                        "Second Bootstrap Admin", "second.admin@mysqltest.local",
                        "SecondAdmin!2026".toCharArray(), "MYSQL_DUPLICATE_TEST"))
                        .isInstanceOf(IllegalStateException.class)
                        .hasMessageContaining("already been claimed");
                assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class)).isEqualTo(1);
                assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM platform_admin_bootstrap_claim",
                        Integer.class)).isEqualTo(1);
                assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM platform_audit_logs",
                        Integer.class)).isEqualTo(1);

                try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                    statement.executeUpdate("DELETE FROM college_enquiry.platform_admin_bootstrap_claim");
                    statement.executeUpdate("DELETE FROM college_enquiry.platform_audit_logs");
                    statement.executeUpdate("DELETE FROM college_enquiry.users");
                }
                try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                    statement.execute("""
                            CREATE TRIGGER college_enquiry.trg_test_force_bootstrap_audit_failure
                            BEFORE INSERT ON college_enquiry.platform_audit_logs
                            FOR EACH ROW
                            BEGIN
                                IF NEW.action = 'PLATFORM_ADMIN_BOOTSTRAPPED' THEN
                                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'forced bootstrap audit failure';
                                END IF;
                            END
                            """);
                }
                try {
                    assertThatThrownBy(() -> service.bootstrapInitialPlatformAdmin(
                            "Rollback Admin", "rollback.admin@mysqltest.local",
                            "RollbackAdmin!2026".toCharArray(), "MYSQL_ROLLBACK_TEST"))
                            .isInstanceOf(RuntimeException.class);
                    assertThat(jdbc.queryForObject(
                            "SELECT COUNT(*) FROM users WHERE email_normalized='rollback.admin@mysqltest.local'",
                            Integer.class)).isZero();
                    assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM platform_admin_bootstrap_claim",
                            Integer.class)).isZero();
                    assertThat(jdbc.queryForObject(
                            "SELECT COUNT(*) FROM platform_audit_logs "
                                    + "WHERE action='PLATFORM_ADMIN_BOOTSTRAPPED'",
                            Integer.class)).isZero();
                    try (Connection root = rootConnection();
                         Statement statement = root.createStatement();
                         var stageRows = statement.executeQuery(
                                 "SELECT COUNT(*) FROM college_enquiry.platform_admin_bootstrap_stage")) {
                        assertThat(stageRows.next()).isTrue();
                        assertThat(stageRows.getInt(1)).isZero();
                    }
                } finally {
                    try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                        statement.execute("DROP TRIGGER IF EXISTS "
                                + "college_enquiry.trg_test_force_bootstrap_audit_failure");
                    }
                }
            }
    }

    @Test
    @DisplayName("Two runtime contexts racing for the singleton claim leave only the actual MySQL constraint winner")
    void concurrentBootstrapHasOneAuditedWinnerAndFullyRolledBackLoser() throws Exception {
        try (ConfigurableApplicationContext first = startRuntimeContext();
             ConfigurableApplicationContext second = startRuntimeContext()) {
            PlatformAdminBootstrapService firstService = first.getBean(PlatformAdminBootstrapService.class);
            PlatformAdminBootstrapService secondService = second.getBean(PlatformAdminBootstrapService.class);
            JdbcTemplate jdbc = first.getBean(JdbcTemplate.class);

            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch start = new CountDownLatch(1);
            ExecutorService pool = Executors.newFixedThreadPool(2);
            try {
                List<Callable<Attempt>> attempts = List.of(
                        () -> bootstrapAttempt(firstService, ready, start,
                                "winner-one@mysqltest.local", "RACE_ONE", "Race One Admin", "RacePass!2026A"),
                        () -> bootstrapAttempt(secondService, ready, start,
                                "winner-two@mysqltest.local", "RACE_TWO", "Race Two Admin", "RacePass!2026B"));
                List<Future<Attempt>> futures = new ArrayList<>();
                for (Callable<Attempt> attempt : attempts) {
                    futures.add(pool.submit(attempt));
                }
                assertThat(ready.await(15, TimeUnit.SECONDS)).isTrue();
                start.countDown();
                List<Attempt> outcomes = new ArrayList<>();
                for (Future<Attempt> future : futures) {
                    outcomes.add(future.get(30, TimeUnit.SECONDS));
                }

                List<Attempt> winners = outcomes.stream().filter(outcome -> outcome.result() != null).toList();
                List<Attempt> losers = outcomes.stream().filter(outcome -> outcome.error() != null).toList();
                assertThat(winners).hasSize(1);
                assertThat(losers).hasSize(1);
                Attempt winner = winners.get(0);
                Attempt loser = losers.get(0);
                SQLException duplicate = findSqlException(loser.error());
                assertThat((Object) duplicate)
                        .as("losing call must fail on MySQL duplicate primary key (1062) or bootstrap-claimed SIGNAL (1644)")
                        .isNotNull();
                assertThat(duplicate.getErrorCode()).isIn(1062, 1644);
                if (duplicate.getErrorCode() == 1062) {
                    assertThat(duplicate.getSQLState()).isEqualTo("23000");
                    assertThat(duplicate.getMessage()).contains("platform_admin_bootstrap_claim.PRIMARY");
                } else {
                    assertThat(duplicate.getSQLState()).isEqualTo("45000");
                }

                assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM users WHERE email_normalized = ?",
                        Integer.class, winner.email())).isEqualTo(1);
                assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM users WHERE email_normalized = ?",
                        Integer.class, loser.email())).isZero();
                assertThat(jdbc.queryForObject(
                        "SELECT platform_role FROM users WHERE email_normalized = ?",
                        String.class, winner.email())).isEqualTo("PLATFORM_ADMIN");
                assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM users",
                        Integer.class)).isEqualTo(1);
                assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM platform_admin_bootstrap_claim WHERE claim_key = ?",
                        Integer.class, PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY)).isEqualTo(1);

                Long winnerPk = jdbc.queryForObject(
                        "SELECT id FROM users WHERE email_normalized = ?", Long.class, winner.email());
                assertThat(jdbc.queryForObject(
                        "SELECT admin_user_fk_id FROM platform_admin_bootstrap_claim WHERE claim_key = ?",
                        Long.class, PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY)).isEqualTo(winnerPk);
                assertThat(jdbc.queryForObject(
                        "SELECT execution_source FROM platform_admin_bootstrap_claim WHERE claim_key = ?",
                        String.class, PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY)).isEqualTo(winner.source());

                assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM platform_audit_logs "
                                + "WHERE action = 'PLATFORM_ADMIN_BOOTSTRAPPED' AND target_type = 'USER' "
                                + "AND target_id = ? AND actor_email = 'system' AND details LIKE ?",
                        Integer.class, winner.result().userId(), "%" + winner.source() + "%")).isEqualTo(1);
                assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM platform_audit_logs",
                        Integer.class)).isEqualTo(1);
                assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM platform_audit_logs WHERE target_id = ?",
                        Integer.class, loser.email())).isZero();
            } finally {
                pool.shutdownNow();
            }
        } finally {
            try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
                statement.execute("DROP TRIGGER IF EXISTS "
                        + "college_enquiry.trg_test_bootstrap_claim_race_barrier");
                statement.execute("DROP TABLE IF EXISTS college_enquiry.bootstrap_race_sync");
            }
        }
    }

    private Attempt bootstrapAttempt(
            PlatformAdminBootstrapService service,
            CountDownLatch ready,
            CountDownLatch start,
            String email,
            String source,
            String fullName,
            String password) throws InterruptedException {
        ready.countDown();
        start.await();
        try {
            return new Attempt(email, source, service.bootstrapInitialPlatformAdmin(
                    fullName, email, password.toCharArray(), source), null);
        } catch (RuntimeException ex) {
            return new Attempt(email, source, null, ex);
        }
    }

    private ConfigurableApplicationContext startRuntimeContext() {
        return new SpringApplicationBuilder(CollegeEnquiryAssistantApplication.class)
                .web(WebApplicationType.SERVLET)
                .run(
                        "--spring.profiles.active=development",
                        "--server.port=0",
                        "--DB_HOST=localhost",
                        "--DB_PORT=" + MYSQL.getMappedPort(3306),
                        "--DB_NAME=college_enquiry",
                        "--DB_USERNAME=" + APP_USER,
                        "--DB_PASSWORD=" + APP_PASSWORD,
                        "--spring.datasource.url=" + MYSQL.getJdbcUrl(),
                        "--spring.datasource.username=" + APP_USER,
                        "--spring.datasource.password=" + APP_PASSWORD,
                        "--spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver",
                        "--spring.flyway.enabled=false",
                        "--BOOTSTRAP_DB_URL=" + MYSQL.getJdbcUrl(),
                        "--BOOTSTRAP_DB_USERNAME=" + BOOTSTRAP_USER,
                        "--BOOTSTRAP_DB_PASSWORD=" + BOOTSTRAP_PASSWORD,
                        "--spring.jpa.hibernate.ddl-auto=validate",
                        "--spring.flyway.enabled=false",
                        "--spring.ai.model.chat=none",
                        "--spring.ai.model.embedding=none",
                        "--spring.ai.vectorstore.type=in-memory",
                        "--spring.ai.vectorstore.qdrant.initialize-schema=false",
                        "--app.rag.provider=local",
                        "--app.rag.strict-config-validation=false",
                        "--app.platform-admin-bootstrap.enabled=true",
                        "--app.platform-admin-bootstrap.expected-catalog=college_enquiry",
                        "--app.platform-admin-bootstrap.expected-environment-type=DEVELOPMENT",
                        "--app.platform-admin-bootstrap.expected-server-id=" + expectedServerId,
                        "--app.platform-admin-bootstrap.expected-environment-id=" + EXPECTED_ENVIRONMENT_ID
                );
    }

    private void runMigrationJob() {
        String[] keys = {
                "MIGRATOR_DB_URL", "MIGRATOR_DB_USERNAME", "MIGRATOR_DB_PASSWORD",
                "MIGRATOR_EXPECTED_CATALOG", "MIGRATOR_EXPECTED_ENVIRONMENT_TYPE",
                "MIGRATOR_EXPECTED_ENVIRONMENT_ID", "MIGRATOR_EXPECTED_SERVER_ID"
        };
        String[] values = {
                MYSQL.getJdbcUrl(), MIGRATOR_USER, MIGRATOR_PASSWORD, "college_enquiry",
                "DEVELOPMENT", EXPECTED_ENVIRONMENT_ID, expectedServerId
        };
        assertThat(runMigrationJob(keys, values)).isZero();
    }

    private int runMigrationJob(String[] keys, String[] values) {
        String[] previous = new String[keys.length];
        for (int i = 0; i < keys.length; i++) {
            previous[i] = System.getProperty(keys[i]);
            if (values[i] == null) {
                System.clearProperty(keys[i]);
            } else {
                System.setProperty(keys[i], values[i]);
            }
        }
        try {
            return FlywayMigrationCli.execute(FlywayMigrationCli.COMMAND);
        } finally {
            for (int i = 0; i < keys.length; i++) {
                if (previous[i] == null) {
                    System.clearProperty(keys[i]);
                } else {
                    System.setProperty(keys[i], previous[i]);
                }
            }
        }
    }

    private void assertMigrationRejected(
            String url,
            String username,
            String password,
            String expectedCatalog,
            String expectedEnvironmentType,
            String expectedEnvironmentId,
            String expectedServerId) throws Exception {
        String[] keys = {
                "MIGRATOR_DB_URL", "MIGRATOR_DB_USERNAME", "MIGRATOR_DB_PASSWORD",
                "MIGRATOR_EXPECTED_CATALOG", "MIGRATOR_EXPECTED_ENVIRONMENT_TYPE",
                "MIGRATOR_EXPECTED_ENVIRONMENT_ID", "MIGRATOR_EXPECTED_SERVER_ID"
        };
        String[] values = {
                url, username, password, expectedCatalog, expectedEnvironmentType,
                expectedEnvironmentId, expectedServerId
        };
        assertThat(runMigrationJob(keys, values)).isEqualTo(1);
        try (Connection root = rootConnection()) {
            assertThat(tableExists(root, "college_enquiry_migration_probe", "flyway_schema_history"))
                    .isFalse();
        }
    }

    private void invokeBootstrapProcedure(String attemptSeed, String userIdSeed, String email)
            throws SQLException {
        try (Connection bootstrap = bootstrapConnection()) {
            invokeBootstrapProcedure(bootstrap, attemptSeed, userIdSeed, email);
        }
    }

    private void invokeBootstrapProcedure(
            Connection bootstrap, String attemptSeed, String userIdSeed, String email) throws SQLException {
        assertThat(bootstrap.getAutoCommit()).isTrue();
        try (PreparedStatement call = bootstrap.prepareStatement(
                "{call college_enquiry.bootstrap_initial_platform_admin(?,?,?,?,?,?,?,?)}")) {
            call.setString(1, uuidFor(attemptSeed));
            call.setString(2, uuidFor(userIdSeed));
            call.setString(3, email);
            call.setString(4, email.trim().toLowerCase(java.util.Locale.ROOT));
            call.setString(5, "Direct Procedure Test");
            call.setString(6, "$2a$12$disposable-test-hash");
            call.setString(7, "DIRECT_TEST");
            call.setTimestamp(8, Timestamp.from(java.time.Instant.now()));
            call.execute();
        }
    }

    private String uuidFor(String value) {
        try {
            return UUID.fromString(value).toString();
        } catch (IllegalArgumentException ignored) {
            return UUID.nameUUIDFromBytes(value.getBytes(StandardCharsets.UTF_8)).toString();
        }
    }

    private void insertUser(
            String userId, String email, String normalizedEmail, String role, boolean enabled)
            throws SQLException {
        try (Connection root = rootConnection();
             PreparedStatement insert = root.prepareStatement("""
                     INSERT INTO college_enquiry.users (
                         user_id, email, email_normalized, full_name, password_hash,
                         platform_role, enabled, email_verified, created_at, updated_at
                     ) VALUES (?, ?, ?, 'Existing User', 'test-hash', ?, ?, TRUE,
                               CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6))
                     """)) {
            insert.setString(1, userId);
            insert.setString(2, email);
            insert.setString(3, normalizedEmail);
            insert.setString(4, role);
            insert.setBoolean(5, enabled);
            insert.executeUpdate();
        }
    }

    private void assertDatabaseBootstrapState(
            int users, int claims, int bootstrapAudits, int stages) throws SQLException {
        try (Connection root = rootConnection()) {
            assertThat(queryInt(root, "SELECT COUNT(*) FROM college_enquiry.users")).isEqualTo(users);
            assertThat(queryInt(root,
                    "SELECT COUNT(*) FROM college_enquiry.platform_admin_bootstrap_claim")).isEqualTo(claims);
            assertThat(queryInt(root,
                    "SELECT COUNT(*) FROM college_enquiry.platform_audit_logs "
                            + "WHERE action='PLATFORM_ADMIN_BOOTSTRAPPED'")).isEqualTo(bootstrapAudits);
            assertThat(queryInt(root,
                    "SELECT COUNT(*) FROM college_enquiry.platform_admin_bootstrap_stage")).isEqualTo(stages);
        }
    }

    private int queryInt(Connection connection, String sql) throws SQLException {
        try (Statement statement = connection.createStatement();
             var results = statement.executeQuery(sql)) {
            if (!results.next()) {
                throw new SQLException("Count query returned no result");
            }
            return results.getInt(1);
        }
    }

    private void installBootstrapClaimRaceBarrier() throws SQLException {
        try (Connection root = rootConnection(); Statement statement = root.createStatement()) {
            statement.execute("CREATE TABLE college_enquiry.bootstrap_race_sync "
                    + "(connection_id BIGINT UNSIGNED NOT NULL PRIMARY KEY) ENGINE=MyISAM");
            statement.execute("""
                    CREATE TRIGGER college_enquiry.trg_test_bootstrap_claim_race_barrier
                    BEFORE INSERT ON college_enquiry.platform_admin_bootstrap_claim
                    FOR EACH ROW
                    BEGIN
                        DECLARE v_count INT DEFAULT 0;
                        DECLARE v_deadline DATETIME(6);
                        SET v_deadline = CURRENT_TIMESTAMP(6) + INTERVAL 25 SECOND;
                        INSERT IGNORE INTO college_enquiry.bootstrap_race_sync(connection_id)
                            VALUES (CONNECTION_ID());
                        race_wait: LOOP
                            SELECT COUNT(*) INTO v_count
                              FROM college_enquiry.bootstrap_race_sync;
                            IF v_count >= 2 THEN
                                LEAVE race_wait;
                            END IF;
                            IF CURRENT_TIMESTAMP(6) > v_deadline THEN
                                SIGNAL SQLSTATE '45000'
                                    SET MESSAGE_TEXT = 'Bootstrap race barrier timed out';
                            END IF;
                            DO SLEEP(0.05);
                        END LOOP;
                    END
                    """);
        }
    }

    private void replaceIdentity(String type, String environmentId) throws SQLException {
        try (Connection root = rootConnection();
             Statement statement = root.createStatement()) {
            statement.executeUpdate("DELETE FROM college_control.database_environment_identity");
            if (type != null && environmentId != null) {
                try (var insert = root.prepareStatement(
                        "INSERT INTO college_control.database_environment_identity "
                                + "(singleton_id, environment_type, environment_id, server_identity) "
                                + "VALUES (1, ?, ?, ?)")) {
                    insert.setString(1, type);
                    insert.setString(2, environmentId);
                    insert.setString(3, expectedServerId);
                    insert.executeUpdate();
                }
            }
        }
    }

    private List<String> showGrants(String user) throws SQLException {
        try (Connection root = rootConnection();
             Statement statement = root.createStatement();
             var results = statement.executeQuery("SHOW GRANTS FOR '" + user + "'@'%'")) {
            List<String> grants = new ArrayList<>();
            while (results.next()) {
                grants.add(results.getString(1));
            }
            return grants;
        }
    }

    private List<String> showGrantsForExecutor() throws SQLException {
        try (Connection root = rootConnection();
             Statement statement = root.createStatement();
             var results = statement.executeQuery(
                     "SHOW GRANTS FOR 'college_bootstrap_executor'@'localhost'")) {
            List<String> grants = new ArrayList<>();
            while (results.next()) {
                grants.add(results.getString(1));
            }
            return grants;
        }
    }

    private List<String> showRoleAssignments(String user, String host) throws SQLException {
        try (Connection root = rootConnection();
             PreparedStatement query = root.prepareStatement(
                     "SELECT FROM_USER, FROM_HOST FROM mysql.role_edges WHERE TO_USER=? AND TO_HOST=?")) {
            query.setString(1, user);
            query.setString(2, host);
            try (var results = query.executeQuery()) {
                List<String> roles = new ArrayList<>();
                while (results.next()) {
                    roles.add(results.getString(1) + "@" + results.getString(2));
                }
                return roles;
            }
        }
    }

    private List<String> showDefaultRoles(String user, String host) throws SQLException {
        try (Connection root = rootConnection();
             PreparedStatement query = root.prepareStatement(
                     "SELECT DEFAULT_ROLE_USER, DEFAULT_ROLE_HOST FROM mysql.default_roles "
                             + "WHERE USER=? AND HOST=?")) {
            query.setString(1, user);
            query.setString(2, host);
            try (var results = query.executeQuery()) {
                List<String> roles = new ArrayList<>();
                while (results.next()) {
                    roles.add(results.getString(1) + "@" + results.getString(2));
                }
                return roles;
            }
        }
    }

    private List<String> readFlywayVersions() throws SQLException {
        try (Connection root = rootConnection();
             Statement statement = root.createStatement();
             var results = statement.executeQuery(
                     "SELECT version FROM college_enquiry.flyway_schema_history "
                             + "WHERE success = 1 AND version IS NOT NULL ORDER BY installed_rank")) {
            List<String> versions = new ArrayList<>();
            while (results.next()) {
                versions.add(results.getString(1));
            }
            return versions;
        }
    }

    private Connection appConnection() throws SQLException {
        return DriverManager.getConnection(MYSQL.getJdbcUrl(), APP_USER, APP_PASSWORD);
    }

    private Connection bootstrapConnection() throws SQLException {
        return DriverManager.getConnection(MYSQL.getJdbcUrl(), BOOTSTRAP_USER, BOOTSTRAP_PASSWORD);
    }

    private Connection migratorConnection() throws SQLException {
        return DriverManager.getConnection(MYSQL.getJdbcUrl(), MIGRATOR_USER, MIGRATOR_PASSWORD);
    }

    private Connection rootConnection() throws SQLException {
        String adminUrl = MYSQL.getJdbcUrl().replace("college_enquiry", "mysql");
        return DriverManager.getConnection(adminUrl, "root", MYSQL.getPassword());
    }

    private String queryString(Connection connection, String sql) throws SQLException {
        try (Statement statement = connection.createStatement();
             var results = statement.executeQuery(sql)) {
            if (!results.next()) {
                throw new SQLException("Identity query returned no result");
            }
            return results.getString(1);
        }
    }

    private boolean tableExists(Connection connection, String schema, String table) throws SQLException {
        try (var statement = connection.prepareStatement(
                "SELECT COUNT(*) FROM information_schema.tables "
                        + "WHERE table_schema = ? AND table_name = ?")) {
            statement.setString(1, schema);
            statement.setString(2, table);
            try (var results = statement.executeQuery()) {
                return results.next() && results.getInt(1) > 0;
            }
        }
    }

    private static String readServerId(Connection connection) throws SQLException {
        try (Statement statement = connection.createStatement();
             var results = statement.executeQuery("SELECT @@server_uuid")) {
            if (!results.next()) {
                throw new SQLException("MySQL server UUID was not returned");
            }
            return results.getString(1);
        }
    }

    private static void executeDelimiterScript(Connection connection, String classpathResource)
            throws Exception {
        String script;
        try (var input = new ClassPathResource(classpathResource).getInputStream()) {
            script = new String(input.readAllBytes(), StandardCharsets.UTF_8);
        }
        String delimiter = ";";
        StringBuilder pending = new StringBuilder();
        try (Statement statement = connection.createStatement()) {
            for (String line : script.split("\\R")) {
                String trimmed = line.trim();
                if (trimmed.startsWith("DELIMITER ")) {
                    delimiter = trimmed.substring("DELIMITER ".length()).trim();
                    continue;
                }
                pending.append(line).append('\n');
                int boundary;
                while ((boundary = pending.indexOf(delimiter)) >= 0) {
                    String sql = pending.substring(0, boundary).trim();
                    pending.delete(0, boundary + delimiter.length());
                    if (!sql.isBlank()) {
                        statement.execute(sql);
                    }
                }
            }
            if (!pending.toString().isBlank()) {
                statement.execute(pending.toString().trim());
            }
        }
    }

    private void assertDenied(Connection connection, String sql) throws Exception {
        assertThatThrownBy(() -> {
            try (Statement statement = connection.createStatement()) {
                statement.execute(sql);
            }
        }).satisfies(this::assertMySqlDdlDenied);
    }

    private void assertMySqlDdlDenied(Throwable error) {
        SQLException sqlException = findSqlException(error);
        assertThat((Object) sqlException).isNotNull();
        assertThat(sqlException.getErrorCode()).isIn(1044, 1142, 1644);
    }

    private SQLException findSqlException(Throwable error) {
        Throwable current = error;
        while (current != null) {
            if (current instanceof org.hibernate.exception.ConstraintViolationException violation
                    && violation.getSQLException() != null) {
                return violation.getSQLException();
            }
            if (current instanceof SQLException sqlException) {
                return sqlException;
            }
            current = current.getCause();
        }
        return null;
    }
}
