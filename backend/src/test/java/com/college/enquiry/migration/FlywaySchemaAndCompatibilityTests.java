package com.college.enquiry.migration;

import com.college.enquiry.dto.EnquiryRequest;
import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.EnquiryEntity;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.service.EnquiryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class FlywaySchemaAndCompatibilityTests {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DataSource dataSource;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private CollegeMembershipRepository membershipRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EnquiryService enquiryService;

    @BeforeEach
    void cleanDatabase() {
        enquiryRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
    }

    @Test
    @DisplayName("Flyway should have applied V1, V2, and V3 successfully with all constraints and microsecond timestamp precision")
    void flywayMigrationsAndSchemaConstraintsShouldBePresent() throws SQLException {
        List<String> appliedVersions = jdbcTemplate.queryForList(
                "SELECT version FROM flyway_schema_history WHERE version IS NOT NULL AND success = TRUE ORDER BY installed_rank",
                String.class
        );
        assertThat(appliedVersions).containsExactly("1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16");

        Integer bootstrapCheckCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.table_constraints WHERE LOWER(table_schema) = LOWER(DATABASE()) AND LOWER(table_name) = 'platform_admin_bootstrap_claim' AND LOWER(constraint_name) = 'chk_bootstrap_claim_key' AND constraint_type = 'CHECK'",
                Integer.class);
        assertThat(bootstrapCheckCount).isEqualTo(1);

        User claimOwner = userRepository.saveAndFlush(new User(
                UUID.randomUUID().toString(), "claim-owner@example.test", "claim-owner@example.test",
                "Claim Constraint Fixture", PlatformRole.USER, true));
        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO platform_admin_bootstrap_claim (claim_key, admin_user_fk_id, execution_source) VALUES (?, ?, ?)",
                "ANOTHER_CLAIM", claimOwner.getId(), "migration-test"))
                .isInstanceOf(org.springframework.dao.DataAccessException.class)
                .hasMessageContaining("chk_bootstrap_claim_key");

        Integer ragEvalTablesCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE LOWER(TABLE_SCHEMA) = LOWER(DATABASE()) AND UPPER(TABLE_NAME) IN ('RAG_EVALUATION_DATASETS', 'RAG_EVALUATION_QUESTIONS', 'RAG_EVALUATION_RUNS', 'RAG_EVALUATION_RESULTS')",
                Integer.class
        );
        assertThat(ragEvalTablesCount).isEqualTo(4);

        Integer aiSettingsTableExists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE LOWER(TABLE_SCHEMA) = LOWER(DATABASE()) AND TABLE_NAME IN ('college_ai_settings', 'COLLEGE_AI_SETTINGS')",
                Integer.class
        );
        assertThat(aiSettingsTableExists).isGreaterThanOrEqualTo(1);

        Integer plansCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM subscription_plans WHERE plan_code IN ('FREE', 'PRO', 'ENTERPRISE')",
                Integer.class
        );
        assertThat(plansCount).isEqualTo(3);

        Integer docPermissionsCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM role_permissions WHERE role_name = 'COLLEGE_ADMIN' AND permission_key = 'ENQUIRY_EXPORT'",
                Integer.class
        );
        assertThat(docPermissionsCount).isEqualTo(1);

        Integer staffPermissionsCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM role_permissions WHERE role_name = 'COLLEGE_STAFF'",
                Integer.class
        );
        assertThat(staffPermissionsCount).isGreaterThanOrEqualTo(4);

        String activeSchema;
        try (Connection connection = dataSource.getConnection()) {
            activeSchema = connection.getSchema() != null && !connection.getSchema().isBlank()
                    ? connection.getSchema()
                    : connection.getCatalog();
        }

        List<String> constraints = jdbcTemplate.queryForList(
                """
                SELECT LOWER(constraint_name)
                FROM information_schema.table_constraints
                WHERE LOWER(table_schema) = LOWER(?)
                  AND LOWER(table_name) IN ('users', 'colleges', 'college_memberships', 'enquiries')
                  AND constraint_type IN ('UNIQUE', 'FOREIGN KEY')
                """,
                String.class,
                activeSchema
        );

        assertThat(constraints).contains(
                "uk_users_user_id",
                "uk_users_email_normalized",
                "uk_colleges_college_id",
                "uk_college_memberships_user_college",
                "fk_college_memberships_user",
                "fk_college_memberships_college",
                "fk_enquiries_college",
                "uk_enquiries_enquiry_id"
        );

        List<Map<String, Object>> timestampColumns = jdbcTemplate.queryForList(
                """
                SELECT LOWER(table_name) AS table_name,
                       LOWER(column_name) AS column_name,
                       datetime_precision
                FROM information_schema.columns
                WHERE LOWER(table_schema) = LOWER(?)
                  AND LOWER(table_name) IN ('enquiries', 'users', 'colleges', 'college_memberships')
                  AND LOWER(column_name) IN ('received_at', 'created_at', 'updated_at')
                """,
                activeSchema
        );

        assertThat(timestampColumns).hasSize(9);
        assertThat(timestampColumns).allSatisfy(col ->
                assertThat(((Number) col.get("datetime_precision")).intValue())
                        .as("Microsecond precision for %s.%s", col.get("table_name"), col.get("column_name"))
                        .isEqualTo(6)
        );
    }

    @Test
    @DisplayName("Historical unmapped enquiries remain readable and preserve legacy college_id with null college_fk_id")
    void historicalUnmappedEnquiriesRemainReadableAndCompatible() {
        String legacyUuid = UUID.randomUUID().toString();
        Instant receivedAt = Instant.parse("2026-10-19T10:40:29.123456Z");

        // Simulate a pre-F3.1 legacy row inserted without any matching college in 'colleges'
        jdbcTemplate.update(
                """
                INSERT INTO enquiries (
                    enquiry_id, college_id, student_name, student_email, category, question, status, received_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                legacyUuid,
                "legacy-unmapped-college",
                "Legacy Student",
                "legacy.student@example.com",
                "ADMISSIONS",
                "Is legacy enquiry data preserved after V2/V3 migrations?",
                "RECEIVED",
                java.sql.Timestamp.from(receivedAt)
        );

        EnquiryResponse fetched = enquiryService.getEnquiryById(legacyUuid, "legacy-unmapped-college");
        assertThat(fetched.getEnquiryId()).isEqualTo(legacyUuid);
        assertThat(fetched.getCollegeId()).isEqualTo("legacy-unmapped-college");
        assertThat(fetched.getStudentName()).isEqualTo("Legacy Student");

        EnquiryEntity entity = enquiryRepository
                .findByEnquiryIdAndCollegeId(legacyUuid, "legacy-unmapped-college")
                .orElseThrow();
        assertThat(entity.getCollege()).isNull();
        assertThat(entity.getReceivedAt()).isEqualTo(receivedAt);

        // Confirm colleges table was NOT polluted by legacy enquiry slugs
        assertThat(collegeRepository.findByCollegeId("legacy-unmapped-college")).isEmpty();

        // Confirm existing enquiry submission path continues functioning without breaking
        EnquiryResponse created = enquiryService.submitEnquiry(new EnquiryRequest(
                "unregistered-demo",
                "New Student",
                "new.student@example.com",
                "FEES",
                "What are the tuition fees for undergraduate engineering?"
        ));
        assertThat(created.getCollegeId()).isEqualTo("unregistered-demo");
    }

    @Test
    @DisplayName("Enquiries college_fk_id enforces foreign key to colleges.id when populated")
    void enquiryForeignKeyShouldRejectNonExistentCollegeFkId() {
        College validCollege = collegeRepository.saveAndFlush(
                new College("mit-coe", "MIT College of Engineering", CollegeStatus.ACTIVE));

        String mappedUuid = UUID.randomUUID().toString();
        EnquiryEntity mapped = new EnquiryEntity(
                mappedUuid,
                "mit-coe",
                "Mapped Student",
                "mapped@example.com",
                "COURSES",
                "What specializations exist?",
                "RECEIVED",
                Instant.now()
        );
        mapped.setCollege(validCollege);
        enquiryRepository.saveAndFlush(mapped);

        assertThatThrownBy(() -> jdbcTemplate.update(
                """
                INSERT INTO enquiries (
                    enquiry_id, college_id, college_fk_id, student_name, student_email, category, question, status, received_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                UUID.randomUUID().toString(),
                "mit-coe",
                999999L,
                "Invalid FK Student",
                "badfk@example.com",
                "GENERAL",
                "Should fail FK check against colleges.id",
                "RECEIVED",
                java.sql.Timestamp.from(Instant.now())
        )).isInstanceOf(DataIntegrityViolationException.class);
    }
}
