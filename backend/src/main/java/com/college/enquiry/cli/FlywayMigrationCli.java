package com.college.enquiry.cli;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.boot.flyway.autoconfigure.FlywayProperties;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.env.PropertySource;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.List;
import java.util.regex.Pattern;

/** One-shot Flyway runner. It is separate from the normal web application datasource. */
public final class FlywayMigrationCli {
    public static final String COMMAND = "migrate-database";

    private static final Logger log = LoggerFactory.getLogger(FlywayMigrationCli.class);
    private static final Pattern SAFE_CATALOG = Pattern.compile("^[A-Za-z0-9_$-]{1,128}$");
    private static final Pattern SAFE_IDENTITY = Pattern.compile("^[A-Za-z0-9._:-]{1,128}$");
    private static final Pattern SAFE_SCHEMA = Pattern.compile("^[A-Za-z0-9_]{1,64}$");
    private static final List<String> ENVIRONMENT_TYPES =
            List.of("LOCAL", "DEVELOPMENT", "STAGING", "PRODUCTION");

    private FlywayMigrationCli() {}

    public static int execute(String... args) {
        if (args == null || args.length != 1 || !COMMAND.equals(args[0])) {
            log.error("The controlled migration command accepts no command-line properties or credentials");
            return 2;
        }

        try {
            migrate(loadEnvironment());
            log.info("Controlled Flyway migration completed successfully");
            return 0;
        } catch (Exception ex) {
            if (ex instanceof IllegalStateException) {
                log.error("Controlled Flyway migration failed: {}", ex.getMessage());
            } else {
                log.error("Controlled Flyway migration failed ({})", ex.getClass().getSimpleName());
            }
            return 1;
        }
    }

    static void migrate(ConfigurableEnvironment environment) throws Exception {
        FlywayProperties properties = Binder.get(environment)
                .bind("spring.flyway", FlywayProperties.class)
                .orElseThrow(() -> new IllegalStateException("Flyway properties are missing"));
        properties.setUrl(environment.getProperty("MIGRATOR_DB_URL"));
        properties.setUser(environment.getProperty("MIGRATOR_DB_USERNAME"));
        properties.setPassword(environment.getProperty("MIGRATOR_DB_PASSWORD"));
        migrate(
                properties,
                environment.getProperty("MIGRATOR_EXPECTED_CATALOG", ""),
                environment.getProperty("MIGRATOR_EXPECTED_ENVIRONMENT_TYPE", ""),
                environment.getProperty("MIGRATOR_EXPECTED_ENVIRONMENT_ID", ""),
                environment.getProperty("MIGRATOR_EXPECTED_SERVER_ID", ""),
                environment.getProperty("MIGRATOR_CONTROL_SCHEMA", "college_control"));
    }

    static void migrate(
            FlywayProperties properties,
            String expectedCatalog,
            String expectedEnvironmentType,
            String expectedEnvironmentId,
            String expectedServerId,
            String controlSchema) throws Exception {
        String url = properties.getUrl();
        String username = properties.getUser();
        String password = properties.getPassword();
        if (url == null || !url.startsWith("jdbc:mysql://")) {
            throw new IllegalStateException("A MySQL MIGRATOR_DB_URL is required");
        }
        if (!"college_migrator".equals(username)) {
            throw new IllegalStateException("MIGRATOR_DB_USERNAME must be college_migrator");
        }
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("MIGRATOR_DB_PASSWORD is required");
        }
        if (expectedCatalog == null || !SAFE_CATALOG.matcher(expectedCatalog.trim()).matches()) {
            throw new IllegalStateException("MIGRATOR_EXPECTED_CATALOG must be explicitly configured");
        }
        if (expectedEnvironmentType == null
                || !ENVIRONMENT_TYPES.contains(expectedEnvironmentType.trim())) {
            throw new IllegalStateException("MIGRATOR_EXPECTED_ENVIRONMENT_TYPE must be explicitly configured");
        }
        if (expectedEnvironmentId == null
                || !SAFE_IDENTITY.matcher(expectedEnvironmentId.trim()).matches()) {
            throw new IllegalStateException("MIGRATOR_EXPECTED_ENVIRONMENT_ID must be explicitly configured");
        }
        if (expectedServerId == null || !SAFE_IDENTITY.matcher(expectedServerId.trim()).matches()) {
            throw new IllegalStateException("MIGRATOR_EXPECTED_SERVER_ID must be explicitly configured");
        }
        if (controlSchema == null || !SAFE_SCHEMA.matcher(controlSchema.trim()).matches()) {
            throw new IllegalStateException("MIGRATOR_CONTROL_SCHEMA is invalid");
        }
        if (properties.getLocations() == null || properties.getLocations().isEmpty()) {
            throw new IllegalStateException("Flyway migration locations are required");
        }

        try (Connection connection = DriverManager.getConnection(url, username, password)) {
            if (!expectedCatalog.trim().equals(connection.getCatalog())) {
                throw new IllegalStateException("Connected database does not match MIGRATOR_EXPECTED_CATALOG");
            }
            validateTargetIdentity(
                    connection,
                    expectedEnvironmentType.trim(),
                    expectedEnvironmentId.trim(),
                    expectedServerId.trim(),
                    controlSchema.trim());

            // The same physical connection is validated above and then handed to Flyway.
            SingleConnectionDataSource validatedDataSource =
                    new SingleConnectionDataSource(connection, true);
            FluentConfiguration configuration = Flyway.configure()
                    .dataSource(validatedDataSource)
                    .locations(properties.getLocations().toArray(String[]::new))
                    .validateOnMigrate(properties.isValidateOnMigrate())
                    .baselineOnMigrate(properties.isBaselineOnMigrate())
                    .createSchemas(false);
            if (properties.getSchemas() != null && !properties.getSchemas().isEmpty()) {
                configuration.schemas(properties.getSchemas().toArray(String[]::new));
            }
            if (properties.getTable() != null && !properties.getTable().isBlank()) {
                configuration.table(properties.getTable());
            }
            if (properties.getPlaceholders() != null && !properties.getPlaceholders().isEmpty()) {
                configuration.placeholders(properties.getPlaceholders());
            }
            configuration.load().migrate();
        }
    }

    private static void validateTargetIdentity(
            Connection connection,
            String expectedEnvironmentType,
            String expectedEnvironmentId,
            String expectedServerId,
            String controlSchema) throws Exception {
        String actualServerId;
        try (PreparedStatement metadata = connection.prepareStatement(
                "SELECT @@server_uuid, CURRENT_USER(), USER()");
             ResultSet rs = metadata.executeQuery()) {
            if (!rs.next()) {
                throw new IllegalStateException("Unable to read MySQL server and account identity");
            }
            actualServerId = rs.getString(1);
            String currentUser = rs.getString(2);
            String authenticatedUser = rs.getString(3);
            if (!"college_migrator@%".equals(currentUser)
                    || authenticatedUser == null
                    || !authenticatedUser.startsWith("college_migrator@")) {
                throw new IllegalStateException(
                        "Migration connection resolved an unexpected MySQL account host identity");
            }
        }
        if (!expectedServerId.equals(actualServerId)) {
            throw new IllegalStateException("Connected MySQL server does not match MIGRATOR_EXPECTED_SERVER_ID");
        }

        String sql = "SELECT environment_type, environment_id, server_identity FROM `"
                + controlSchema + "`.`database_environment_identity`";
        try (PreparedStatement identity = connection.prepareStatement(sql);
             ResultSet rs = identity.executeQuery()) {
            if (!rs.next()) {
                throw new IllegalStateException("DBA-provisioned database environment identity is missing");
            }
            String environmentType = rs.getString("environment_type");
            String environmentId = rs.getString("environment_id");
            String serverIdentity = rs.getString("server_identity");
            if (rs.next()) {
                throw new IllegalStateException("DBA-provisioned database environment identity is ambiguous");
            }
            if (environmentType == null || !ENVIRONMENT_TYPES.contains(environmentType)
                    || environmentId == null || !SAFE_IDENTITY.matcher(environmentId).matches()
                    || serverIdentity == null || !SAFE_IDENTITY.matcher(serverIdentity).matches()) {
                throw new IllegalStateException("DBA-provisioned database environment identity is malformed");
            }
            if (!expectedEnvironmentType.equals(environmentType)) {
                throw new IllegalStateException(
                        "Connected database does not match MIGRATOR_EXPECTED_ENVIRONMENT_TYPE");
            }
            if (!expectedEnvironmentId.equals(environmentId)) {
                throw new IllegalStateException(
                        "Connected database does not match MIGRATOR_EXPECTED_ENVIRONMENT_ID");
            }
            if (!expectedServerId.equals(serverIdentity) || !actualServerId.equals(serverIdentity)) {
                throw new IllegalStateException(
                        "Connected database server identity does not match the DBA-provisioned identity");
            }
        }
    }

    private static ConfigurableEnvironment loadEnvironment() throws Exception {
        ConfigurableEnvironment environment = new StandardEnvironment();
        List<PropertySource<?>> propertySources = new YamlPropertySourceLoader()
                .load("application", new ClassPathResource("application.yaml"));
        for (PropertySource<?> propertySource : propertySources) {
            environment.getPropertySources().addLast(propertySource);
        }
        return environment;
    }
}
