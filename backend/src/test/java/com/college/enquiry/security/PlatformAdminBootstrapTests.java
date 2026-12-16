package com.college.enquiry.security;

import com.college.enquiry.cli.PlatformAdminBootstrapCliRunner;
import com.college.enquiry.entity.PlatformAdminBootstrapClaim;
import com.college.enquiry.entity.PlatformAuditLog;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.repository.PlatformAdminBootstrapClaimRepository;
import com.college.enquiry.repository.PlatformAuditLogRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.service.AuditService;
import com.college.enquiry.service.PlatformAdminBootstrapService;
import com.college.enquiry.service.PlatformAdminBootstrapService.BootstrapResult;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationContext;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.datasource.url=jdbc:h2:mem:bootstrap_isolated_db;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "BOOTSTRAP_DB_URL=jdbc:h2:mem:bootstrap_isolated_db;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1",
        "BOOTSTRAP_DB_USERNAME=sa",
        "BOOTSTRAP_DB_PASSWORD=",
        "BOOTSTRAP_DB_DRIVER_CLASS_NAME=org.h2.Driver",
        "spring.profiles.active=local",
        "app.platform-admin-bootstrap.enabled=true",
        "app.platform-admin-bootstrap.expected-catalog=bootstrap_isolated_db",
        "app.platform-admin-bootstrap.expected-environment-type=LOCAL",
        "app.platform-admin-bootstrap.expected-environment-id=local-h2-dev-identity",
        "app.platform-admin-bootstrap.expected-server-id=h2-bootstrap-test-server"
})
class PlatformAdminBootstrapTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PlatformAdminBootstrapService bootstrapService;

    @Autowired
    private PlatformAdminBootstrapCliRunner cliRunner;

    @Autowired
    private ApplicationContext applicationContext;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PlatformAdminBootstrapClaimRepository claimRepository;

    @Autowired
    private PlatformAuditLogRepository auditLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DataSource dataSource;

    @MockitoSpyBean
    private AuditService auditService;

    @BeforeEach
    void cleanBootstrapState() {
        reset(auditService);
        jdbcTemplate.execute("""
                CREATE SCHEMA IF NOT EXISTS college_control
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS college_control.database_environment_identity (
                    singleton_id INT PRIMARY KEY,
                    environment_type VARCHAR(32) NOT NULL,
                    environment_id VARCHAR(128) NOT NULL,
                    server_identity VARCHAR(128) NOT NULL
                )
                """);
        jdbcTemplate.update("DELETE FROM college_control.database_environment_identity");
        jdbcTemplate.update(
                "INSERT INTO college_control.database_environment_identity "
                        + "(singleton_id, environment_type, environment_id, server_identity) "
                        + "VALUES (1, 'LOCAL', 'local-h2-dev-identity', 'h2-bootstrap-test-server')");
        claimRepository.deleteAllInBatch();
        auditLogRepository.deleteAllInBatch();
        jdbcTemplate.update("DELETE FROM verification_tokens WHERE user_fk_id IN (SELECT id FROM users WHERE email_normalized LIKE '%bootstrap.test%')");
        userRepository.findAll().stream()
                .filter(u -> u.getEmailNormalized().contains("bootstrap.test"))
                .forEach(userRepository::delete);
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Normal startup does not provision any Platform Admin or claim")
    void normalStartupDoesNotProvision() {
        assertThat(applicationContext.getBeansOfType(PasswordEncoder.class)).hasSize(1);
        assertThat(passwordEncoder.encode("EncoderTest!1")).startsWith("$2a$12$");
        assertThat(cliRunner.executeIfRequested()).isEqualTo(-1);
        assertThat(claimRepository.existsById(PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY)).isFalse();
        assertThat(userRepository.existsByPlatformRole(PlatformRole.PLATFORM_ADMIN)).isFalse();
    }

    @Test
    @DisplayName("Production/staging profiles and non-local database targets are rejected")
    void rejectsProdStagingProfilesAndNonLocalDatabase() throws Exception {
        DataSource localDs = mock(DataSource.class);
        Connection localConn = mock(Connection.class);
        DatabaseMetaData localMeta = mock(DatabaseMetaData.class);
        when(localDs.getConnection()).thenReturn(localConn);
        when(localConn.getMetaData()).thenReturn(localMeta);
        when(localMeta.getURL()).thenReturn("jdbc:mysql://localhost:3306/college_enquiry");
        when(localConn.getCatalog()).thenReturn("college_enquiry");

        for (String profile : List.of("prod", "qa")) {
            MockEnvironment env = new MockEnvironment();
            env.setActiveProfiles(profile);
            PlatformAdminBootstrapService svc = serviceFor(env, localDs);
            assertThatThrownBy(() -> svc.bootstrapInitialPlatformAdmin(
                    "Admin", "admin@bootstrap.test", "StrongPass!1".toCharArray(), "CLI_COMMAND"))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("explicitly selected environment profile");
        }

        DataSource remoteDs = mock(DataSource.class);
        Connection remoteConn = mock(Connection.class);
        DatabaseMetaData remoteMeta = mock(DatabaseMetaData.class);
        when(remoteDs.getConnection()).thenReturn(remoteConn);
        when(remoteConn.getMetaData()).thenReturn(remoteMeta);
        when(remoteMeta.getURL()).thenReturn("jdbc:mysql://prod-rds.example.com:3306/college_enquiry");
        when(remoteConn.getCatalog()).thenReturn("college_enquiry");

        MockEnvironment localEnv = new MockEnvironment();
        localEnv.setActiveProfiles("local");
        localEnv.setProperty("app.platform-admin-bootstrap.enabled", "true");
        localEnv.setProperty("app.platform-admin-bootstrap.expected-catalog", "college_enquiry");
        localEnv.setProperty("app.platform-admin-bootstrap.expected-environment-type", "LOCAL");
        PlatformAdminBootstrapService remoteSvc = serviceFor(localEnv, remoteDs);
        assertThatThrownBy(() -> remoteSvc.bootstrapInitialPlatformAdmin(
                "Admin", "admin@bootstrap.test", "StrongPass!1".toCharArray(), "CLI_COMMAND"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("hostname");
    }

    @Test
    @DisplayName("Database catalog must match the explicit expected identity")
    void rejectsUnexpectedDatabaseCatalog() throws Exception {
        DataSource ds = mock(DataSource.class);
        Connection connection = mock(Connection.class);
        DatabaseMetaData metadata = mock(DatabaseMetaData.class);
        when(ds.getConnection()).thenReturn(connection);
        when(connection.getMetaData()).thenReturn(metadata);
        when(metadata.getURL()).thenReturn("jdbc:mysql://localhost:3306/actual_catalog?password=do-not-display");
        when(connection.getCatalog()).thenReturn("actual_catalog");
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("local");
        env.setProperty("app.platform-admin-bootstrap.enabled", "true");
        env.setProperty("app.platform-admin-bootstrap.expected-catalog", "different_catalog");
        env.setProperty("app.platform-admin-bootstrap.expected-environment-type", "LOCAL");
        PlatformAdminBootstrapService svc = serviceFor(env, ds);
        assertThatThrownBy(svc::validateExecutionEnvironment)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("does not match");
    }

    @Test
    @DisplayName("CLI runner rejects password flags, succeeds with masked prompt, creates claim + audit, never auto-logs in, and allows subsequent login + platform auth")
    void cliProvisioningLifecycleSecurityAndIsolation() throws Exception {
        // Reject password passed on command line
        int argRejected = cliRunner.executeIfRequested(
                PlatformAdminBootstrapCliRunner.COMMAND,
                "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=bootstrap_isolated_db",
                "--app.platform-admin-bootstrap.expected-environment-type=LOCAL",
                "--app.platform-admin-bootstrap.expected-environment-id=local-h2-dev-identity",
                "--app.platform-admin-bootstrap.expected-server-id=h2-bootstrap-test-server",
                "--password=Secret!");
        assertThat(argRejected).isEqualTo(1);
        assertThat(claimRepository.count()).isZero();

        // Pre-existing USER account must never be promoted and must remain untouched
        User existingUser = new User(
                UUID.randomUUID().toString(),
                "existing.user@bootstrap.test",
                "existing.user@bootstrap.test",
                "Existing Ordinary User",
                PlatformRole.USER,
                true
        );
        existingUser.setPasswordHash(passwordEncoder.encode("UserPass!123"));
        userRepository.saveAndFlush(existingUser);

        // Duplicate email on existing USER fails and leaves USER untouched
        assertThatThrownBy(() -> bootstrapService.bootstrapInitialPlatformAdmin(
                "Attempt Promote",
                "existing.user@bootstrap.test",
                "AdminPass!123".toCharArray(),
                "CLI_COMMAND"))
                .isInstanceOf(DuplicateResourceException.class);
        User reloadedExisting = userRepository.findByEmailNormalized("existing.user@bootstrap.test").orElseThrow();
        assertThat(reloadedExisting.getPlatformRole()).isEqualTo(PlatformRole.USER);
        assertThat(claimRepository.count()).isZero();

        // Successful CLI provisioning via mocked masked prompt
        PlatformAdminBootstrapCliRunner testCli = new PlatformAdminBootstrapCliRunner(
                bootstrapService,
                applicationContext,
                new PlatformAdminBootstrapCliRunner.CredentialPrompt() {
                    @Override
                    public String readLine(String label) {
                        if (label.contains("Type bootstrap_isolated_db/LOCAL/local-h2-dev-identity")) {
                            return "bootstrap_isolated_db/LOCAL/local-h2-dev-identity";
                        }
                        return label.contains("Email") ? "root.admin@bootstrap.test" : "Root Bootstrap Admin";
                    }

                    @Override
                    public char[] readPassword(String label) {
                        return "RootAdmin!2026".toCharArray();
                    }
                }
        );
        assertThat(testCli.executeIfRequested(
                PlatformAdminBootstrapCliRunner.COMMAND,
                "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=bootstrap_isolated_db",
                "--app.platform-admin-bootstrap.expected-environment-type=LOCAL",
                "--app.platform-admin-bootstrap.expected-environment-id=local-h2-dev-identity",
                "--app.platform-admin-bootstrap.expected-server-id=h2-bootstrap-test-server")).isEqualTo(0);

        // No automatic login
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();

        // Verify persisted admin, claim, and audit log (no secret/password hash leaked)
        User createdAdmin = userRepository.findByEmailNormalized("root.admin@bootstrap.test").orElseThrow();
        assertThat(createdAdmin.getPlatformRole()).isEqualTo(PlatformRole.PLATFORM_ADMIN);
        assertThat(createdAdmin.isEmailVerified()).isTrue();
        assertThat(passwordEncoder.matches("RootAdmin!2026", createdAdmin.getPasswordHash())).isTrue();

        PlatformAdminBootstrapClaim claim = claimRepository
                .findById(PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY).orElseThrow();
        assertThat(claim.getAdminUser().getId()).isEqualTo(createdAdmin.getId());
        assertThat(claim.getExecutionSource()).isEqualTo("CLI_COMMAND");

        List<PlatformAuditLog> logs = auditLogRepository.findAll();
        assertThat(logs).hasSize(1);
        assertThat(logs.get(0).getAction()).isEqualTo("PLATFORM_ADMIN_BOOTSTRAPPED");
        assertThat(logs.get(0).getTargetId()).isEqualTo(createdAdmin.getUserId());
        assertThat(logs.get(0).getDetails()).doesNotContain("RootAdmin!2026");

        // Repeated bootstrap attempt is permanently rejected
        assertThat(testCli.executeIfRequested(PlatformAdminBootstrapCliRunner.COMMAND)).isEqualTo(1);

        // Normal authentication afterward works & grants PLATFORM_ADMIN endpoints
        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"root.admin@bootstrap.test\",\"password\":\"RootAdmin!2026\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.platformRole").value("PLATFORM_ADMIN"))
                .andReturn();
        MockHttpSession adminSession = (MockHttpSession) loginRes.getRequest().getSession(false);
        assertThat(adminSession).isNotNull();

        mockMvc.perform(get("/api/v1/platform/dashboard").session(adminSession))
                .andExpect(status().isOk());

        // Existing public registration still creates USER-only and stays denied on /api/v1/platform/**
        mockMvc.perform(post("/api/v1/auth/register")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Normal Reg\",\"email\":\"normal.reg@bootstrap.test\",\"password\":\"NormalPass!1\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.platformRole").value("USER"));

        MvcResult userLoginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"normal.reg@bootstrap.test\",\"password\":\"NormalPass!1\"}"))
                .andExpect(status().isOk())
                .andReturn();
        MockHttpSession userSession = (MockHttpSession) userLoginRes.getRequest().getSession(false);
        mockMvc.perform(get("/api/v1/platform/dashboard").session(userSession))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Existing Platform Admin account prevents bootstrap even when claim table is empty")
    void existingPlatformAdminPreventsBootstrap() {
        User preExistingAdmin = new User(
                UUID.randomUUID().toString(),
                "pre.admin@bootstrap.test",
                "pre.admin@bootstrap.test",
                "Pre Existing Admin",
                PlatformRole.PLATFORM_ADMIN,
                true
        );
        preExistingAdmin.setPasswordHash(passwordEncoder.encode("PreAdmin!2026"));
        userRepository.saveAndFlush(preExistingAdmin);

        assertThatThrownBy(() -> bootstrapService.bootstrapInitialPlatformAdmin(
                "Second Admin",
                "second.admin@bootstrap.test",
                "SecondAdmin!2026".toCharArray(),
                "CLI_COMMAND"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("already exists");
        assertThat(claimRepository.count()).isZero();
    }

    @Test
    @DisplayName("Transaction rolls back user, claim, and audit records if audit persistence fails")
    void transactionRollsBackOnFailure() {
        doThrow(new RuntimeException("Simulated audit failure"))
                .when(auditService).recordPlatformEvent(any(), any(), any(), any(), any());

        assertThatThrownBy(() -> bootstrapService.bootstrapInitialPlatformAdmin(
                "Rollback Admin",
                "rollback.admin@bootstrap.test",
                "RollbackPass!1".toCharArray(),
                "CLI_COMMAND"))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("Simulated audit failure");

        verify(auditService).recordPlatformEvent(any(), any(), any(), any(), any());
        assertThat(userRepository.findByEmailNormalized("rollback.admin@bootstrap.test")).isEmpty();
        assertThat(claimRepository.count()).isZero();
        assertThat(auditLogRepository.count()).isZero();
    }

    @Test
    @DisplayName("Database environment identity rejects mismatches, missing, and invalid identities")
    void databaseEnvironmentIdentityVerification() throws Exception {
        // 1. Approved LOCAL identity succeeds
        PlatformAdminBootstrapService.DatabaseTarget devTarget = bootstrapService.verifyDatabaseTarget();
        assertThat(devTarget.environmentType()).isEqualTo("LOCAL");
        assertThat(devTarget.environmentId()).isEqualTo("local-h2-dev-identity");

        // 2. An environment-type mismatch is rejected
        jdbcTemplate.update("UPDATE college_control.database_environment_identity "
                + "SET environment_type = 'PRODUCTION', environment_id = 'prod-primary-1'");
        assertThatThrownBy(() -> bootstrapService.verifyDatabaseTarget())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("does not match expected-environment-type");

        // 4. Invalid/blank identity is rejected
        jdbcTemplate.update("UPDATE college_control.database_environment_identity "
                + "SET environment_type = '   ', environment_id = 'dev-1'");
        assertThatThrownBy(() -> bootstrapService.verifyDatabaseTarget())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("incomplete");

        // 5. Missing row is rejected (fail-closed)
        jdbcTemplate.update("DELETE FROM college_control.database_environment_identity");
        assertThatThrownBy(() -> bootstrapService.verifyDatabaseTarget())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("missing");

        // 5b. Wrong expected-environment-id is rejected
        jdbcTemplate.update("INSERT INTO college_control.database_environment_identity "
                + "(singleton_id, environment_type, environment_id, server_identity) "
                + "VALUES (1, 'LOCAL', 'wrong-dev-id', 'h2-bootstrap-test-server')");
        assertThatThrownBy(() -> bootstrapService.verifyDatabaseTarget())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("does not match expected-environment-id");

        // 5c. Multiple identity rows are rejected (ambiguous)
        jdbcTemplate.update("INSERT INTO college_control.database_environment_identity "
                + "(singleton_id, environment_type, environment_id, server_identity) "
                + "VALUES (2, 'LOCAL', 'local-h2-dev-identity', 'h2-bootstrap-test-server')");
        assertThatThrownBy(() -> bootstrapService.verifyDatabaseTarget())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ambiguous");

        // 6. Regression: JDBC reports localhost MySQL tunnel, but DB identity is PRODUCTION -> rejected
        DataSource tunnelDs = mock(DataSource.class);
        Connection tunnelConn = mock(Connection.class);
        DatabaseMetaData tunnelMeta = mock(DatabaseMetaData.class);
        java.sql.PreparedStatement tunnelPs = mock(java.sql.PreparedStatement.class);
        java.sql.ResultSet tunnelRs = mock(java.sql.ResultSet.class);
        when(tunnelDs.getConnection()).thenReturn(tunnelConn);
        when(tunnelConn.getMetaData()).thenReturn(tunnelMeta);
        when(tunnelMeta.getURL()).thenReturn("jdbc:mysql://localhost:3306/college_enquiry");
        when(tunnelConn.getCatalog()).thenReturn("college_enquiry");
        when(tunnelConn.prepareStatement(
                "SELECT environment_type, environment_id, server_identity FROM `college_control`.`database_environment_identity`"))
                .thenReturn(tunnelPs);
        when(tunnelPs.executeQuery()).thenReturn(tunnelRs);
        when(tunnelRs.next()).thenReturn(true, false);
        when(tunnelRs.getString("environment_type")).thenReturn("PRODUCTION");
        when(tunnelRs.getString("environment_id")).thenReturn("prod-ssh-tunnel-db");
        when(tunnelRs.getString("server_identity")).thenReturn("mysql-server-prod");

        MockEnvironment tunnelEnv = new MockEnvironment();
        tunnelEnv.setActiveProfiles("local");
        tunnelEnv.setProperty("app.platform-admin-bootstrap.enabled", "true");
        tunnelEnv.setProperty("app.platform-admin-bootstrap.expected-catalog", "college_enquiry");
        tunnelEnv.setProperty("app.platform-admin-bootstrap.expected-environment-type", "DEVELOPMENT");
        tunnelEnv.setProperty("app.platform-admin-bootstrap.expected-environment-id", "prod-ssh-tunnel-db");
        tunnelEnv.setProperty("app.platform-admin-bootstrap.expected-server-id", "mysql-server-prod");

        PlatformAdminBootstrapService tunnelService = serviceFor(tunnelEnv, tunnelDs);

        assertThatThrownBy(tunnelService::verifyDatabaseTarget)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("does not match expected-environment-type");
    }

    @Test
    @DisplayName("Password buffers are cleared when bootstrap validation fails")
    void passwordBufferIsClearedOnFailure() {
        char[] password = "StrongPass!123".toCharArray();
        assertThatThrownBy(() -> bootstrapService.bootstrapInitialPlatformAdmin(
                "Admin", "bad-email", password, "CLI_COMMAND"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(password).containsOnly('\0');
    }

    private PlatformAdminBootstrapService serviceFor(
            MockEnvironment environment,
            DataSource bootstrapDataSource) {
        return new PlatformAdminBootstrapService(
                userRepository,
                claimRepository,
                entityManager,
                passwordEncoder,
                auditService,
                environment,
                dataSource,
                bootstrapDataSource,
                new JdbcTemplate(bootstrapDataSource),
                new DataSourceTransactionManager(bootstrapDataSource),
                org.mockito.Mockito.mock(org.springframework.transaction.PlatformTransactionManager.class));
    }
}
