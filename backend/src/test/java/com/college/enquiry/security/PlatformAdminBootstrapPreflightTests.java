package com.college.enquiry.security;

import com.college.enquiry.CollegeEnquiryAssistantApplication;
import com.college.enquiry.cli.PlatformAdminBootstrapPreflight;
import org.junit.jupiter.api.Test;
import org.springframework.boot.WebApplicationType;
import org.springframework.context.support.GenericApplicationContext;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PlatformAdminBootstrapPreflightTests {
    private static final String[] SAFE_ARGS = {
            "bootstrap-platform-admin",
            "--spring.profiles.active=local",
            "--app.platform-admin-bootstrap.enabled=true",
            "--app.platform-admin-bootstrap.expected-catalog=college_enquiry",
            "--app.platform-admin-bootstrap.expected-environment-type=LOCAL",
            "--app.platform-admin-bootstrap.expected-environment-id=dev-local-1",
            "--app.platform-admin-bootstrap.expected-server-id=mysql-server-1"
    };

    @Test
    void explicitAllowedProfileOptInAndCatalogAreRequiredBeforeApplicationCreation() {
        assertThatThrownBy(() -> PlatformAdminBootstrapPreflight.validate(
                "bootstrap-platform-admin", "--spring.profiles.active=qa",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=college_enquiry"))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> PlatformAdminBootstrapPreflight.validate(
                "bootstrap-platform-admin", "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.expected-catalog=college_enquiry"))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> PlatformAdminBootstrapPreflight.validate(
                "bootstrap-platform-admin", "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=college_enquiry",
                "--app.platform-admin-bootstrap.expected-environment-type=LOCAL",
                "--app.platform-admin-bootstrap.expected-environment-id=dev-local-1",
                "--unexpected=value"))
                .isInstanceOf(IllegalArgumentException.class);

        // Missing, blank, and malformed expected-environment-id must fail closed
        assertThatThrownBy(() -> PlatformAdminBootstrapPreflight.validate(
                "bootstrap-platform-admin", "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=college_enquiry",
                "--app.platform-admin-bootstrap.expected-environment-type=LOCAL"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("expected database environment ID");
        assertThatThrownBy(() -> PlatformAdminBootstrapPreflight.validate(
                "bootstrap-platform-admin", "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=college_enquiry",
                "--app.platform-admin-bootstrap.expected-environment-type=LOCAL",
                "--app.platform-admin-bootstrap.expected-environment-id=   "))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("expected database environment ID");
        assertThatThrownBy(() -> PlatformAdminBootstrapPreflight.validate(
                "bootstrap-platform-admin", "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=college_enquiry",
                "--app.platform-admin-bootstrap.expected-environment-type=LOCAL",
                "--app.platform-admin-bootstrap.expected-environment-id=bad id!"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("expected database environment ID");

        assertThatThrownBy(() -> PlatformAdminBootstrapPreflight.validate(
                "bootstrap-platform-admin", "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=college_enquiry",
                "--app.platform-admin-bootstrap.expected-environment-type=LOCAL",
                "--app.platform-admin-bootstrap.expected-environment-id=dev-local-1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("expected database server ID");
    }

    @Test
    void cliApplicationUsesNoneAndDisablesFlywayAndHibernateValidationBeforeRefresh() {
        var app = PlatformAdminBootstrapPreflight.createApplication(CollegeEnquiryAssistantApplication.class, SAFE_ARGS);
        assertThat(app.getWebApplicationType()).isEqualTo(WebApplicationType.NONE);
        try (var context = new GenericApplicationContext()) {
            context.getEnvironment().getPropertySources().addFirst(
                    new org.springframework.core.env.MapPropertySource("hostile", Map.of(
                            "spring.flyway.enabled", "true",
                            "spring.jpa.hibernate.ddl-auto", "validate")));
            PlatformAdminBootstrapPreflight.enforcePersistenceSafety(context.getEnvironment());
            assertThat(context.getEnvironment().getProperty("spring.flyway.enabled", Boolean.class)).isFalse();
            assertThat(context.getEnvironment().getProperty("spring.jpa.hibernate.ddl-auto")).isEqualTo("none");
        }
    }

    @Test
    void passwordArgumentsAreAlwaysRejectedAsUnexpected() {
        assertThatThrownBy(() -> PlatformAdminBootstrapPreflight.validate(
                "bootstrap-platform-admin", "--spring.profiles.active=local",
                "--app.platform-admin-bootstrap.enabled=true",
                "--app.platform-admin-bootstrap.expected-catalog=college_enquiry",
                "--app.platform-admin-bootstrap.expected-environment-type=LOCAL",
                "--app.platform-admin-bootstrap.expected-environment-id=dev-local-1",
                "--password=Secret123!"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
