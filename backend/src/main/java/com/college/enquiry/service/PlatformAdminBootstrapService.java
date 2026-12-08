package com.college.enquiry.service;

import com.college.enquiry.entity.PlatformAdminBootstrapClaim;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.repository.PlatformAdminBootstrapClaimRepository;
import com.college.enquiry.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceUtils;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import javax.sql.DataSource;
import java.net.URI;
import java.net.URISyntaxException;
import java.nio.CharBuffer;
import java.sql.CallableStatement;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

/**
 * One-time transactional initial Platform Admin provisioning service.
 * Relies on {@code platform_admin_bootstrap_claim}'s singleton primary key as the final
 * concurrency guarantee and never promotes existing USER accounts or exposes credentials.
 */
@Service
@ConditionalOnProperty(name = "BOOTSTRAP_DB_URL")
public class PlatformAdminBootstrapService {

    private static final java.util.Set<String> ALLOWED_PROFILES =
            java.util.Set.of("local", "development", "staging", "production");
    private static final java.util.regex.Pattern SIMPLE_EMAIL = java.util.regex.Pattern.compile(
            "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"
    );
    private static final java.util.regex.Pattern SAFE_SCHEMA_NAME = java.util.regex.Pattern.compile(
            "^[A-Za-z0-9_]{1,64}$"
    );

    private final UserRepository userRepository;
    private final PlatformAdminBootstrapClaimRepository claimRepository;
    private final EntityManager entityManager;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final Environment environment;
    private final DataSource dataSource;
    private final DataSource bootstrapDataSource;
    private final JdbcTemplate bootstrapJdbcTemplate;
    private final PlatformTransactionManager bootstrapTransactionManager;
    private final PlatformTransactionManager runtimeTransactionManager;
    private volatile Runnable beforeClaimInsertHook;
    private volatile Runnable beforeTransactionValidationHook;

    public PlatformAdminBootstrapService(
            UserRepository userRepository,
            PlatformAdminBootstrapClaimRepository claimRepository,
            EntityManager entityManager,
            PasswordEncoder passwordEncoder,
            AuditService auditService,
            Environment environment,
            DataSource dataSource,
            @Qualifier("bootstrapDataSource") DataSource bootstrapDataSource,
            @Qualifier("bootstrapJdbcTemplate") JdbcTemplate bootstrapJdbcTemplate,
            @Qualifier("bootstrapTransactionManager")
            PlatformTransactionManager bootstrapTransactionManager,
            @Qualifier("transactionManager")
            PlatformTransactionManager runtimeTransactionManager) {
        this.userRepository = userRepository;
        this.claimRepository = claimRepository;
        this.entityManager = entityManager;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.environment = environment;
        this.dataSource = dataSource;
        this.bootstrapDataSource = bootstrapDataSource;
        this.bootstrapJdbcTemplate = bootstrapJdbcTemplate;
        this.bootstrapTransactionManager = bootstrapTransactionManager;
        this.runtimeTransactionManager = runtimeTransactionManager;
    }

    public record BootstrapResult(
            String userId,
            String email,
            String executionSource,
            Instant claimedAt
    ) {
    }

    public BootstrapResult bootstrapInitialPlatformAdmin(
            String fullName,
            String email,
            char[] rawPassword,
            String executionSource) {
        try {
            validateExecutionEnvironment();
            validateInputs(fullName, email, rawPassword, executionSource);

            requireClaimTable();
            if (claimRepository.existsById(PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY)) {
                throw new IllegalStateException("Initial Platform Admin bootstrap has already been claimed");
            }
            if (userRepository.existsByPlatformRole(PlatformRole.PLATFORM_ADMIN)) {
                throw new IllegalStateException("A Platform Admin account already exists");
            }

            String trimmedEmail = email.trim();
            String normalizedEmail = UserService.normalizeEmail(trimmedEmail);
            if (userRepository.existsByEmailNormalized(normalizedEmail)) {
                throw new DuplicateResourceException("An account with this email already exists");
            }

            Instant claimedAt = Instant.now();
            String source = executionSource.trim();
            String userId = UUID.randomUUID().toString();
            String passwordHash = passwordEncoder.encode(CharBuffer.wrap(rawPassword));
            if (isMySql(bootstrapDataSource)) {
                return bootstrapMySql(
                        userId, trimmedEmail, normalizedEmail, fullName.trim(),
                        passwordHash, source, claimedAt);
            }
            return bootstrapTestDatabase(
                    userId, trimmedEmail, normalizedEmail, fullName.trim(),
                    passwordHash, source, claimedAt);
        } finally {
            clear(rawPassword);
        }
    }

    public void validateExecutionEnvironment() {
        String[] activeProfiles = environment.getActiveProfiles();
        if (activeProfiles.length != 1 || !ALLOWED_PROFILES.contains(activeProfiles[0])) {
            throw new IllegalStateException(
                    "Bootstrap requires exactly one explicitly selected environment profile");
        }
        if (!environment.getProperty("app.platform-admin-bootstrap.enabled", Boolean.class, false)) {
            throw new IllegalStateException("Platform Admin bootstrap explicit opt-in is disabled");
        }
        String expectedType = environment.getProperty(
                "app.platform-admin-bootstrap.expected-environment-type", "").trim();
        String profileType = switch (activeProfiles[0]) {
            case "local" -> "LOCAL";
            case "development" -> "DEVELOPMENT";
            case "staging" -> "STAGING";
            case "production" -> "PRODUCTION";
            default -> "";
        };
        if (!expectedType.equals(profileType)) {
            throw new IllegalStateException(
                    "Expected environment type does not match the explicitly selected profile");
        }
        verifyDatabaseTarget();
    }

    public void checkPreMigrationConditions(String email) {
        if (userRepository.existsByPlatformRole(PlatformRole.PLATFORM_ADMIN)) {
            throw new IllegalStateException("A Platform Admin account already exists");
        }
        String normalizedEmail = UserService.normalizeEmail(email.trim());
        if (userRepository.existsByEmailNormalized(normalizedEmail)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }
        requireClaimTable();
        if (claimRepository.existsById(PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY)) {
            throw new IllegalStateException("Initial Platform Admin bootstrap has already been claimed");
        }
    }

    private void requireClaimTable() {
        if (!claimTableExists()) {
            throw new IllegalStateException(
                    "Platform Admin bootstrap requires the controlled migration job to apply V11 and V12 first");
        }
    }

    private boolean claimTableExists() {
        try (Connection conn = dataSource.getConnection()) {
            try (ResultSet rs = conn.getMetaData().getTables(conn.getCatalog(), null, "platform_admin_bootstrap_claim", null)) {
                if (rs.next()) {
                    return true;
                }
            }
            try (ResultSet rsUpper = conn.getMetaData().getTables(conn.getCatalog(), null, "PLATFORM_ADMIN_BOOTSTRAP_CLAIM", null)) {
                return rsUpper.next();
            }
        } catch (SQLException ex) {
            throw new IllegalStateException("Unable to inspect bootstrap claim table state", ex);
        }
    }

    public DatabaseTarget verifyDatabaseTarget() {
        try (Connection conn = bootstrapDataSource.getConnection()) {
            return verifyDatabaseTarget(conn);
        } catch (SQLException ex) {
            throw new IllegalStateException("Unable to inspect target database metadata", ex);
        }
    }

    private DatabaseTarget verifyDatabaseTarget(Connection conn) throws SQLException {
        String expectedCatalog = environment.getProperty("app.platform-admin-bootstrap.expected-catalog", "").trim();
        if (expectedCatalog.isBlank()) {
            throw new IllegalStateException("Expected database catalog must be explicitly configured");
        }
        String url = conn.getMetaData().getURL();
        String catalog = conn.getCatalog();
        if (url == null || url.isBlank() || catalog == null || catalog.isBlank()) {
            throw new IllegalStateException("Database identity metadata is incomplete; refusing bootstrap");
        }
        if (!expectedCatalog.equalsIgnoreCase(catalog)) {
            throw new IllegalStateException("Connected catalog does not match the explicitly expected catalog");
        }
        if (!isAllowedDatabaseHost(url)) {
            throw new IllegalStateException("Database hostname is outside the bootstrap host allowlist");
        }
        DatabaseEnvironmentIdentity identity = verifyDatabaseEnvironmentIdentity(conn);
        return new DatabaseTarget(url, catalog, displayTarget(url, catalog),
                identity.environmentType(), identity.environmentId(), identity.serverIdentity());
    }

    void setBeforeClaimInsertHookForTest(Runnable hook) {
        this.beforeClaimInsertHook = hook;
    }

    void setBeforeTransactionValidationHookForTest(Runnable hook) {
        this.beforeTransactionValidationHook = hook;
    }

    private DatabaseEnvironmentIdentity verifyDatabaseEnvironmentIdentity(Connection conn) throws SQLException {
        String expectedEnvId = environment.getProperty("app.platform-admin-bootstrap.expected-environment-id", "").trim();
        if (expectedEnvId.isBlank() || expectedEnvId.length() > 128 || !expectedEnvId.matches("[A-Za-z0-9._:-]+")) {
            throw new IllegalStateException("A valid explicit expected-environment-id is required");
        }
        String expectedEnvType = environment.getProperty(
                "app.platform-admin-bootstrap.expected-environment-type", "").trim();
        if (!isValidEnvironmentType(expectedEnvType)) {
            throw new IllegalStateException("A valid explicit expected-environment-type is required");
        }
        String expectedServerId = environment.getProperty(
                "app.platform-admin-bootstrap.expected-server-id", "").trim();
        if (!isValidIdentity(expectedServerId)) {
            throw new IllegalStateException("A valid explicit expected-server-id is required");
        }
        String identitySchema = environment.getProperty(
                "app.platform-admin-bootstrap.identity-schema", "college_control").trim();
        if (!SAFE_SCHEMA_NAME.matcher(identitySchema).matches()) {
            throw new IllegalStateException("Configured database control schema name is invalid");
        }
        String actualServerId = expectedServerId;
        if (isMySql(conn)) {
            try (PreparedStatement metadata = conn.prepareStatement(
                    "SELECT @@server_uuid, CURRENT_USER(), USER()");
                 ResultSet rs = metadata.executeQuery()) {
                if (!rs.next()) {
                    throw new IllegalStateException("Unable to read MySQL server and account identity");
                }
                actualServerId = rs.getString(1);
                String currentUser = rs.getString(2);
                String authenticatedUser = rs.getString(3);
                if (!"college_bootstrap@%".equals(currentUser)
                        || authenticatedUser == null
                        || !authenticatedUser.startsWith("college_bootstrap@")) {
                    throw new IllegalStateException(
                            "Bootstrap connection resolved an unexpected MySQL account host identity");
                }
            } catch (SQLException ex) {
                throw new IllegalStateException("Unable to verify MySQL server identity", ex);
            }
        }
        String sql = "SELECT environment_type, environment_id, server_identity FROM `"
                + identitySchema + "`.`database_environment_identity`";
        try (PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            if (!rs.next()) {
                throw new IllegalStateException("Database environment identity is missing; refusing bootstrap");
            }
            String envType = rs.getString("environment_type");
            String envId = rs.getString("environment_id");
            String serverIdentity = rs.getString("server_identity");
            if (rs.next()) {
                throw new IllegalStateException("Database environment identity is ambiguous (multiple rows); refusing bootstrap");
            }
            if (envType == null || envType.isBlank() || envId == null || envId.isBlank()
                    || serverIdentity == null || serverIdentity.isBlank()) {
                throw new IllegalStateException("Database environment identity is incomplete; refusing bootstrap");
            }
            if (!envType.equals(envType.trim()) || !isValidEnvironmentType(envType)
                    || !isValidIdentity(envId) || !envId.equals(envId.trim())
                    || !isValidIdentity(serverIdentity) || !serverIdentity.equals(serverIdentity.trim())) {
                throw new IllegalStateException("Database environment identity is malformed; refusing bootstrap");
            }
            if (!expectedEnvType.equals(envType)) {
                throw new IllegalStateException("Connected database environment_type does not match expected-environment-type");
            }
            if (!expectedEnvId.equals(envId)) {
                throw new IllegalStateException("Connected database environment_id does not match expected-environment-id");
            }
            if (!expectedServerId.equals(serverIdentity) || !actualServerId.equals(serverIdentity)) {
                throw new IllegalStateException(
                        "Connected database server identity does not match the DBA-provisioned identity");
            }
            return new DatabaseEnvironmentIdentity(envType, envId, serverIdentity);
        } catch (SQLException ex) {
            throw new IllegalStateException("Database environment identity table is missing or unreadable; refusing bootstrap", ex);
        }
    }

    private record DatabaseEnvironmentIdentity(
            String environmentType, String environmentId, String serverIdentity) {}

    public record DatabaseTarget(
            String jdbcUrl,
            String catalog,
            String displayName,
            String environmentType,
            String environmentId,
            String serverIdentity
    ) {}

    private BootstrapResult bootstrapMySql(
            String userId,
            String email,
            String emailNormalized,
            String fullName,
            String passwordHash,
            String source,
            Instant claimedAt) {
        TransactionTemplate transaction = new TransactionTemplate(bootstrapTransactionManager);
        return transaction.execute(status -> {
            String attemptId = UUID.randomUUID().toString();
            return bootstrapJdbcTemplate.execute((ConnectionCallback<BootstrapResult>) connection -> {
                Connection actualConnection = (connection instanceof org.springframework.jdbc.datasource.ConnectionProxy proxy)
                        ? proxy.getTargetConnection()
                        : connection;
                if (!DataSourceUtils.isConnectionTransactional(actualConnection, bootstrapDataSource)) {
                    throw new IllegalStateException(
                            "Bootstrap procedure connection is not bound to the bootstrap transaction");
                }
                Runnable targetSwitchHook = beforeTransactionValidationHook;
                if (targetSwitchHook != null) {
                    targetSwitchHook.run();
                }
                verifyDatabaseTarget(connection);

                Runnable synchronizationHook = beforeClaimInsertHook;
                if (synchronizationHook != null) {
                    synchronizationHook.run();
                }
                try (CallableStatement call = connection.prepareCall(
                        "{call college_enquiry.bootstrap_initial_platform_admin(?,?,?,?,?,?,?,?)}")) {
                    call.setString(1, attemptId);
                    call.setString(2, userId);
                    call.setString(3, email);
                    call.setString(4, emailNormalized);
                    call.setString(5, fullName);
                    call.setString(6, passwordHash);
                    call.setString(7, source);
                    call.setTimestamp(8, Timestamp.from(claimedAt));
                    call.execute();
                }
                return new BootstrapResult(userId, email, source, claimedAt);
            });
        });
    }

    private BootstrapResult bootstrapTestDatabase(
            String userId,
            String email,
            String emailNormalized,
            String fullName,
            String passwordHash,
            String source,
            Instant claimedAt) {
        TransactionTemplate transaction = new TransactionTemplate(runtimeTransactionManager);
        return transaction.execute(status -> {
            User admin = new User(
                    userId, email, emailNormalized, fullName, PlatformRole.PLATFORM_ADMIN, true);
            admin.setEmailVerified(true);
            admin.setPasswordHash(passwordHash);
            User savedAdmin = userRepository.saveAndFlush(admin);

            PlatformAdminBootstrapClaim claim = new PlatformAdminBootstrapClaim(
                    PlatformAdminBootstrapClaim.INITIAL_CLAIM_KEY,
                    savedAdmin,
                    source,
                    claimedAt
            );
            Runnable hook = beforeClaimInsertHook;
            if (hook != null) {
                hook.run();
            }
            entityManager.persist(claim);
            entityManager.flush();
            auditService.recordPlatformEvent(
                    null, "PLATFORM_ADMIN_BOOTSTRAPPED", "USER", savedAdmin.getUserId(),
                    "Initial platform admin provisioned via " + source + " at " + claimedAt);
            return new BootstrapResult(savedAdmin.getUserId(), savedAdmin.getEmail(), source, claimedAt);
        });
    }

    private static boolean isMySql(DataSource dataSource) {
        try (Connection connection = dataSource.getConnection()) {
            return isMySql(connection);
        } catch (SQLException ex) {
            throw new IllegalStateException("Unable to inspect bootstrap datasource", ex);
        }
    }

    private static boolean isMySql(Connection connection) throws SQLException {
        return "MySQL".equalsIgnoreCase(connection.getMetaData().getDatabaseProductName());
    }

    private static boolean isValidEnvironmentType(String value) {
        return "LOCAL".equals(value) || "DEVELOPMENT".equals(value)
                || "STAGING".equals(value) || "PRODUCTION".equals(value);
    }

    private static boolean isValidIdentity(String value) {
        return value != null && !value.isBlank() && value.length() <= 128
                && value.matches("[A-Za-z0-9._:-]+");
    }

    private static String displayTarget(String jdbcUrl, String catalog) {
        String lower = jdbcUrl.toLowerCase(Locale.ROOT);
        if (lower.startsWith("jdbc:mysql://")) {
            try {
                String authority = jdbcUrl.substring("jdbc:mysql://".length()).split("/", 2)[0];
                URI uri = new URI("mysql://" + authority);
                return "mysql://" + uri.getHost() + (uri.getPort() >= 0 ? ":" + uri.getPort() : "") + "/" + catalog;
            } catch (URISyntaxException ex) {
                throw new IllegalStateException("Database endpoint metadata is invalid", ex);
            }
        }
        if (lower.startsWith("jdbc:h2:mem:")) return "h2:mem:" + catalog;
        throw new IllegalStateException("Unsupported database URL for bootstrap");
    }

    static boolean isAllowedDatabaseHost(String jdbcUrl) {
        if (jdbcUrl == null || jdbcUrl.isBlank()) {
            return false;
        }
        String lower = jdbcUrl.trim().toLowerCase(Locale.ROOT);
        if (lower.startsWith("jdbc:h2:mem:")) {
            return true;
        }
        if (lower.startsWith("jdbc:mysql://")) {
            try {
                String authority = lower.substring("jdbc:mysql://".length()).split("/", 2)[0];
                String host = new URI("mysql://" + authority).getHost();
                if (host == null) return false;
                return "localhost".equals(host)
                    || "127.0.0.1".equals(host)
                    || "::1".equals(host)
                    || "host.docker.internal".equals(host)
                    || "mysql".equals(host);
            } catch (URISyntaxException ex) {
                return false;
            }
        }
        return false;
    }

    public void validateInputs(String fullName, String email, char[] rawPassword, String executionSource) {
        if (fullName == null || fullName.isBlank() || fullName.trim().length() > 150) {
            throw new IllegalArgumentException("Full name is required and must not exceed 150 characters");
        }
        if (email == null || email.isBlank() || email.trim().length() > 255
                || !SIMPLE_EMAIL.matcher(email.trim()).matches()) {
            throw new IllegalArgumentException("A valid email address is required");
        }
        if (!hasPasswordComplexity(rawPassword)) {
            throw new IllegalArgumentException(
                    "Password must be 8-100 chars and include uppercase, lowercase, digit, and symbol");
        }
        if (executionSource == null || executionSource.isBlank() || executionSource.trim().length() > 64) {
            throw new IllegalArgumentException("Execution source is required");
        }
    }

    private static boolean hasPasswordComplexity(char[] password) {
        if (password == null || password.length < 8 || password.length > 100) return false;
        boolean lower = false, upper = false, digit = false, symbol = false;
        for (char ch : password) {
            lower |= ch >= 'a' && ch <= 'z';
            upper |= ch >= 'A' && ch <= 'Z';
            digit |= ch >= '0' && ch <= '9';
            symbol |= !(ch >= 'a' && ch <= 'z') && !(ch >= 'A' && ch <= 'Z') && !(ch >= '0' && ch <= '9');
        }
        return lower && upper && digit && symbol;
    }

    private static void clear(char[] value) {
        if (value != null) java.util.Arrays.fill(value, '\0');
    }
}
