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

    @Test
    @DisplayName("Should allow mysqltest profile for college_enquiry_test when destructive opt-in is enabled")
    void shouldAllowCollegeEnquiryTestDatabaseWithOptIn() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_HOST", "localhost")
                .withProperty("DB_NAME", "college_enquiry_test")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass")
                .withProperty("spring.datasource.url", "jdbc:mysql://localhost:3306/college_enquiry_test?useSSL=false");
        env.setActiveProfiles("mysqltest");

        assertThatCode(() -> DatabaseConfigValidator.validate(env)).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Should allow custom MySQL test database ending in _test or _tests")
    void shouldAllowCustomTestDatabaseEndingInTestOrTests() {
        MockEnvironment envTest = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_HOST", "localhost")
                .withProperty("DB_NAME", "custom_f3_test")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass")
                .withProperty("spring.datasource.url", "jdbc:mysql://localhost:3306/custom_f3_test");
        envTest.setActiveProfiles("mysqltest");
        assertThatCode(() -> DatabaseConfigValidator.validate(envTest)).doesNotThrowAnyException();

        MockEnvironment envTests = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_URL", "jdbc:mysql://localhost:3306/integration_tests?serverTimezone=UTC")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass");
        envTests.setActiveProfiles("mysqltest");
        assertThatCode(() -> DatabaseConfigValidator.validate(envTests)).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Should reject college_enquiry and production-like database names in mysqltest profile")
    void shouldRejectCollegeEnquiryAndProductionLikeDatabases() {
        MockEnvironment collegeEnquiryEnv = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_HOST", "localhost")
                .withProperty("DB_NAME", "college_enquiry")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass")
                .withProperty("spring.datasource.url", "jdbc:mysql://localhost:3306/college_enquiry?useSSL=false");
        collegeEnquiryEnv.setActiveProfiles("mysqltest");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(collegeEnquiryEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("college_enquiry")
                .hasMessageNotContaining("test_pass")
                .hasMessageNotContaining("jdbc:mysql://");

        MockEnvironment prodEnv = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_HOST", "prod.db.internal")
                .withProperty("DB_NAME", "college_enquiry_prod")
                .withProperty("DB_USERNAME", "prod_user")
                .withProperty("DB_PASSWORD", "prod_secret")
                .withProperty("spring.datasource.url", "jdbc:mysql://prod.db.internal:3306/college_enquiry_prod");
        prodEnv.setActiveProfiles("mysqltest");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(prodEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("college_enquiry_prod")
                .hasMessageNotContaining("prod_secret")
                .hasMessageNotContaining("jdbc:mysql://");
    }

    @Test
    @DisplayName("Should reject mysqltest profile when explicit destructive opt-in is missing or false")
    void shouldRejectWhenDestructiveOptInMissing() {
        MockEnvironment missingOptIn = new MockEnvironment()
                .withProperty("DB_HOST", "localhost")
                .withProperty("DB_NAME", "college_enquiry_test")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass")
                .withProperty("spring.datasource.url", "jdbc:mysql://localhost:3306/college_enquiry_test");
        missingOptIn.setActiveProfiles("mysqltest");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(missingOptIn))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("MYSQL_TEST_ALLOW_DESTRUCTIVE");

        MockEnvironment falseOptIn = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "false")
                .withProperty("DB_HOST", "localhost")
                .withProperty("DB_NAME", "college_enquiry_test")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass")
                .withProperty("spring.datasource.url", "jdbc:mysql://localhost:3306/college_enquiry_test");
        falseOptIn.setActiveProfiles("mysqltest");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(falseOptIn))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("MYSQL_TEST_ALLOW_DESTRUCTIVE");
    }

    @Test
    @DisplayName("Should reject unparseable or missing database URL in mysqltest profile")
    void shouldRejectUnparseableOrMissingDatabaseUrl() {
        MockEnvironment unparseableUrl = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_URL", "jdbc:mysql://localhost:3306/")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass");
        unparseableUrl.setActiveProfiles("mysqltest");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(unparseableUrl))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("unable to parse")
                .hasMessageNotContaining("test_pass")
                .hasMessageNotContaining("jdbc:mysql://");

        MockEnvironment missingUrl = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_URL", "   ")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass");
        missingUrl.setActiveProfiles("mysqltest");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(missingUrl))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("Should inspect DB_URL override even if DB_NAME points to a test database")
    void shouldInspectDbUrlOverride() {
        MockEnvironment unsafeOverride = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_NAME", "college_enquiry_test")
                .withProperty("DB_URL", "jdbc:mysql://localhost:3306/college_enquiry?useSSL=false")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass");
        unsafeOverride.setActiveProfiles("mysqltest");

        assertThatThrownBy(() -> DatabaseConfigValidator.validate(unsafeOverride))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("college_enquiry")
                .hasMessageNotContaining("jdbc:mysql://");

        MockEnvironment safeOverride = new MockEnvironment()
                .withProperty("MYSQL_TEST_ALLOW_DESTRUCTIVE", "true")
                .withProperty("DB_NAME", "college_enquiry")
                .withProperty("DB_URL", "jdbc:mysql://localhost:3306/override_f3_test?useSSL=false")
                .withProperty("DB_USERNAME", "test_user")
                .withProperty("DB_PASSWORD", "test_pass");
        safeOverride.setActiveProfiles("mysqltest");

        assertThatCode(() -> DatabaseConfigValidator.validate(safeOverride)).doesNotThrowAnyException();
    }
}
