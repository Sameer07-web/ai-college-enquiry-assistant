package com.college.enquiry.config;

import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.Environment;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Validates that required database environment variables are configured when
 * starting without the {@code local} profile or an embedded H2 test datasource.
 *
 * <p>When the {@code mysqltest} profile is active, this listener also enforces a
 * fail-fast destructive-test safety guard before Flyway or DataSource initialization
 * can occur.
 */
public class DatabaseConfigValidator implements ApplicationListener<ApplicationEnvironmentPreparedEvent> {

    public static final String MYSQL_TEST_PROFILE = "mysqltest";
    public static final String MYSQL_TEST_ALLOW_DESTRUCTIVE_ENV = "MYSQL_TEST_ALLOW_DESTRUCTIVE";

    private static final Pattern MYSQL_JDBC_URL_PATTERN = Pattern.compile(
            "^jdbc:mysql://[^/?#]+/([^/?#\\s]+)(?:[?#].*)?$",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern SAFE_TEST_SCHEMA_PATTERN = Pattern.compile(
            "^[A-Za-z0-9][A-Za-z0-9_$-]*_tests?$"
    );

    @Override
    public void onApplicationEvent(ApplicationEnvironmentPreparedEvent event) {
        ConfigurableEnvironment environment = event.getEnvironment();
        validate(environment);
    }

    /**
     * Fails fast with an explicit error listing missing database configuration
     * properties for non-local, non-H2 environments, and enforces MySQL test
     * database safety when {@code mysqltest} is active.
     *
     * @param environment Spring environment to validate
     */
    public static void validate(Environment environment) {
        List<String> activeProfiles = Arrays.asList(environment.getActiveProfiles());
        if (activeProfiles.contains("local") || activeProfiles.contains("test")) {
            return;
        }

        boolean mysqlTestActive = activeProfiles.contains(MYSQL_TEST_PROFILE);

        if (!mysqlTestActive) {
            String driver = environment.getProperty("spring.datasource.driver-class-name", "");
            if (driver.contains("h2")) {
                return;
            }

            try {
                String resolvedUrl = environment.getProperty("spring.datasource.url", "");
                if (resolvedUrl.startsWith("jdbc:h2:")) {
                    return;
                }
            } catch (IllegalArgumentException ignored) {
                // Unresolved placeholders in spring.datasource.url are reported cleanly below.
            }
        }

        List<String> missing = new ArrayList<>();
        String dbUrl = environment.getProperty("DB_URL");
        if (isBlank(dbUrl)) {
            if (isBlank(environment.getProperty("DB_HOST"))) {
                missing.add("DB_HOST");
            }
            if (isBlank(environment.getProperty("DB_NAME"))) {
                missing.add("DB_NAME");
            }
        }
        if (isBlank(environment.getProperty("DB_USERNAME"))) {
            missing.add("DB_USERNAME");
        }
        if (isBlank(environment.getProperty("DB_PASSWORD"))) {
            missing.add("DB_PASSWORD");
        }

        if (!missing.isEmpty()) {
            throw new IllegalStateException(
                    "Missing required database environment variable(s): " + String.join(", ", missing)
                            + ". Provide DB_HOST, DB_PORT (default 3306), DB_NAME, DB_USERNAME, and DB_PASSWORD "
                            + "(or DB_URL), or activate the 'local' profile (--spring.profiles.active=local) for local development.");
        }

        if (mysqlTestActive) {
            validateMySqlTestSafety(environment, dbUrl);
        }
    }

    /**
     * Enforces explicit opt-in and test-only schema naming before Flyway or
     * destructive cleanup can execute under the {@code mysqltest} profile.
     *
     * <p>Never includes full JDBC URLs or credentials in exception messages.
     *
     * @param environment Spring environment to inspect
     * @param dbUrl       optional {@code DB_URL} override
     */
    public static void validateMySqlTestSafety(Environment environment, String dbUrl) {
        String allowDestructive = environment.getProperty(MYSQL_TEST_ALLOW_DESTRUCTIVE_ENV);
        if (isBlank(allowDestructive) || !"true".equalsIgnoreCase(allowDestructive.trim())) {
            throw new IllegalStateException(
                    "Refusing to run mysqltest profile without explicit destructive-test opt-in. "
                            + "Set " + MYSQL_TEST_ALLOW_DESTRUCTIVE_ENV + "=true to confirm execution "
                            + "against an isolated test database.");
        }

        String effectiveUrl = resolveEffectiveJdbcUrl(environment, dbUrl);
        String schemaName = extractMySqlSchemaName(effectiveUrl);
        if (!SAFE_TEST_SCHEMA_PATTERN.matcher(schemaName).matches()) {
            throw new IllegalStateException(
                    "Refusing to run mysqltest profile against non-test MySQL database '" + schemaName
                            + "'. Only dedicated test database names ending in '_test' or '_tests' are permitted.");
        }
    }

    private static String resolveEffectiveJdbcUrl(Environment environment, String dbUrl) {
        if (!isBlank(dbUrl)) {
            return dbUrl.trim();
        }
        try {
            String datasourceUrl = environment.getProperty("spring.datasource.url");
            if (!isBlank(datasourceUrl)) {
                return datasourceUrl.trim();
            }
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException(
                    "Refusing to run mysqltest profile: spring.datasource.url contains unresolved placeholders.",
                    ex);
        }

        String dbHost = environment.getProperty("DB_HOST");
        String dbName = environment.getProperty("DB_NAME");
        if (!isBlank(dbHost) && !isBlank(dbName)) {
            String dbPort = environment.getProperty("DB_PORT", "3306");
            return "jdbc:mysql://" + dbHost.trim() + ":" + dbPort.trim() + "/" + dbName.trim();
        }

        throw new IllegalStateException(
                "Refusing to run mysqltest profile: missing effective MySQL JDBC URL.");
    }

    static String extractMySqlSchemaName(String jdbcUrl) {
        if (isBlank(jdbcUrl)) {
            throw new IllegalStateException(
                    "Refusing to run mysqltest profile: effective MySQL JDBC URL is missing or blank.");
        }
        Matcher matcher = MYSQL_JDBC_URL_PATTERN.matcher(jdbcUrl.trim());
        if (!matcher.matches()) {
            throw new IllegalStateException(
                    "Refusing to run mysqltest profile: unable to parse MySQL database/schema name from JDBC URL.");
        }
        return matcher.group(1);
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
