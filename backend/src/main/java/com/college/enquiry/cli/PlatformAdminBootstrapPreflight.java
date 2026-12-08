package com.college.enquiry.cli;

import org.springframework.boot.WebApplicationType;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.ConfigurableEnvironment;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/** Performs bootstrap-only checks before Spring creates a context or initializes persistence. */
public final class PlatformAdminBootstrapPreflight {
    private static final Set<String> ALLOWED_PROFILES =
            Set.of("local", "development", "staging", "production");
    private static final String ENABLED = "app.platform-admin-bootstrap.enabled";
    private static final String EXPECTED_CATALOG = "app.platform-admin-bootstrap.expected-catalog";
    private static final String EXPECTED_ENVIRONMENT_TYPE =
            "app.platform-admin-bootstrap.expected-environment-type";
    private static final String EXPECTED_ENVIRONMENT_ID = "app.platform-admin-bootstrap.expected-environment-id";
    private static final String EXPECTED_SERVER_ID = "app.platform-admin-bootstrap.expected-server-id";
    private static final Set<String> ALLOWED_ARGUMENTS = Set.of(
            "spring.profiles.active", ENABLED, EXPECTED_CATALOG, EXPECTED_ENVIRONMENT_TYPE,
            EXPECTED_ENVIRONMENT_ID, EXPECTED_SERVER_ID);

    private PlatformAdminBootstrapPreflight() {}

    public record Options(
            String profile,
            String expectedCatalog,
            String expectedEnvironmentType,
            String expectedEnvironmentId,
            String expectedServerId) {}

    public static Options validate(String... args) {
        if (args == null || args.length == 0 || !PlatformAdminBootstrapCliRunner.COMMAND.equals(args[0])) {
            throw new IllegalArgumentException("Expected bootstrap-platform-admin command");
        }
        Map<String, String> properties = new HashMap<>();
        for (int i = 1; i < args.length; i++) {
            String arg = args[i];
            if (arg == null || !arg.startsWith("--") || !arg.contains("=")) {
                throw new IllegalArgumentException("Unexpected bootstrap argument; only explicit safety options are accepted");
            }
            int equals = arg.indexOf('=');
            String key = arg.substring(2, equals);
            String value = arg.substring(equals + 1);
            if (!ALLOWED_ARGUMENTS.contains(key) || properties.putIfAbsent(key, value) != null) {
                throw new IllegalArgumentException("Unexpected or repeated bootstrap argument: " + key);
            }
        }
        String profile = properties.get("spring.profiles.active");
        if (profile == null || !ALLOWED_PROFILES.contains(profile.trim())) {
            throw new IllegalStateException("Bootstrap requires exactly one explicitly allowed profile: local or development");
        }
        if (!"true".equalsIgnoreCase(properties.get(ENABLED))) {
            throw new IllegalStateException("Bootstrap requires explicit opt-in: --" + ENABLED + "=true");
        }
        String catalog = properties.get(EXPECTED_CATALOG);
        if (catalog == null || catalog.isBlank() || catalog.length() > 128
                || !catalog.matches("[A-Za-z0-9_$-]+")) {
            throw new IllegalStateException("A valid explicit expected database catalog is required");
        }
        String envType = properties.get(EXPECTED_ENVIRONMENT_TYPE);
        if (envType == null || !Set.of("LOCAL", "DEVELOPMENT", "STAGING", "PRODUCTION")
                .contains(envType.trim())) {
            throw new IllegalStateException("A valid explicit expected database environment type is required");
        }
        String envId = properties.get(EXPECTED_ENVIRONMENT_ID);
        if (envId == null || envId.isBlank() || envId.length() > 128
                || !envId.matches("[A-Za-z0-9._:-]+")) {
            throw new IllegalStateException("A valid explicit expected database environment ID is required");
        }
        String serverId = properties.get(EXPECTED_SERVER_ID);
        if (serverId == null || serverId.isBlank() || serverId.length() > 128
                || !serverId.matches("[A-Za-z0-9._:-]+")) {
            throw new IllegalStateException("A valid explicit expected database server ID is required");
        }
        return new Options(profile.trim(), catalog.trim(), envType.trim(), envId.trim(), serverId.trim());
    }

    public static void validateBootstrapDatasourceConfiguration() {
        String url = bootstrapSetting("BOOTSTRAP_DB_URL");
        String username = bootstrapSetting("BOOTSTRAP_DB_USERNAME");
        String password = bootstrapSetting("BOOTSTRAP_DB_PASSWORD");
        if (url == null || !url.startsWith("jdbc:mysql://")) {
            throw new IllegalStateException("A separate MySQL BOOTSTRAP_DB_URL is required");
        }
        if (!"college_bootstrap".equals(username)) {
            throw new IllegalStateException("BOOTSTRAP_DB_USERNAME must be college_bootstrap");
        }
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("BOOTSTRAP_DB_PASSWORD is required");
        }
    }

    private static String bootstrapSetting(String name) {
        String property = System.getProperty(name);
        return property != null ? property : System.getenv(name);
    }

    public static SpringApplication createApplication(Class<?> source, String... args) {
        validate(args);
        SpringApplication app = new SpringApplication(source);
        app.setWebApplicationType(WebApplicationType.NONE);
        // Applied at highest precedence before bean creation: a caller cannot re-enable either
        // migration execution or Hibernate schema validation through another property source.
        app.addInitializers(context -> enforcePersistenceSafety(context.getEnvironment()));
        return app;
    }

    public static void enforcePersistenceSafety(ConfigurableEnvironment environment) {
        Map<String, Object> enforced = Map.of(
                "spring.flyway.enabled", "false",
                "spring.jpa.hibernate.ddl-auto", "none");
        environment.getPropertySources().addFirst(new MapPropertySource("platformAdminBootstrapSafety", enforced));
    }
}
