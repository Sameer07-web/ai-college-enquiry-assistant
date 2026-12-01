package com.college.enquiry.config;

import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.Environment;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Validates that required database environment variables are configured when
 * starting without the {@code local} profile or an embedded H2 test datasource.
 */
public class DatabaseConfigValidator implements ApplicationListener<ApplicationEnvironmentPreparedEvent> {

    @Override
    public void onApplicationEvent(ApplicationEnvironmentPreparedEvent event) {
        ConfigurableEnvironment environment = event.getEnvironment();
        validate(environment);
    }

    /**
     * Fails fast with an explicit error listing missing database configuration
     * properties for non-local, non-H2 environments.
     *
     * @param environment Spring environment to validate
     */
    public static void validate(Environment environment) {
        List<String> activeProfiles = Arrays.asList(environment.getActiveProfiles());
        if (activeProfiles.contains("local") || activeProfiles.contains("test")) {
            return;
        }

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
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
