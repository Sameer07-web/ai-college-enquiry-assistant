package com.college.enquiry.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DatabaseConfigValidatorTests {

    @Test
    @DisplayName("Should fail fast when required MySQL environment variables are missing in default profile")
    void shouldFailWhenRequiredDatabaseVariablesMissing() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("spring.datasource.driver-class-name", "com.mysql.cj.jdbc.Driver");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(env))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("DB_HOST")
                .hasMessageContaining("DB_NAME")
                .hasMessageContaining("DB_USERNAME")
                .hasMessageContaining("DB_PASSWORD");
    }

    @Test
    @DisplayName("Should still require DB_USERNAME and DB_PASSWORD when DB_URL is explicitly provided")
    void shouldRequireCredentialsEvenWhenDbUrlProvided() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("spring.datasource.driver-class-name", "com.mysql.cj.jdbc.Driver")
                .withProperty("DB_URL", "jdbc:mysql://db.internal:3306/college_enquiry");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(env))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageStartingWith("Missing required database environment variable(s): DB_USERNAME, DB_PASSWORD.");
    }

    @Test
    @DisplayName("Should pass validation when all required database environment variables are provided")
    void shouldPassWhenRequiredDatabaseVariablesConfigured() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("spring.datasource.driver-class-name", "com.mysql.cj.jdbc.Driver")
                .withProperty("DB_HOST", "mysql.prod.internal")
                .withProperty("DB_PORT", "3306")
                .withProperty("DB_NAME", "college_enquiry")
                .withProperty("DB_USERNAME", "app_user")
                .withProperty("DB_PASSWORD", "super-secret");

        assertThatCode(() -> DatabaseConfigValidator.validate(env))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Should skip MySQL env check when local profile or H2 test datasource is active")
    void shouldAllowLocalProfileAndH2Datasource() {
        MockEnvironment localEnv = new MockEnvironment();
        localEnv.setActiveProfiles("local");
        assertThatCode(() -> DatabaseConfigValidator.validate(localEnv)).doesNotThrowAnyException();

        MockEnvironment h2Env = new MockEnvironment()
                .withProperty("spring.datasource.driver-class-name", "org.h2.Driver")
                .withProperty("spring.datasource.url", "jdbc:h2:mem:college_enquiry_test");
        assertThatCode(() -> DatabaseConfigValidator.validate(h2Env)).doesNotThrowAnyException();
    }
}
