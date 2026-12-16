package com.college.enquiry.ingestion;

import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.PublicCollegeCourseRepository;
import com.college.enquiry.repository.PublicCollegeFeeRepository;
import com.college.enquiry.repository.PublicCollegeProfileRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
import com.college.enquiry.repository.PublicCollegeSourceRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class Stage4Batch01ImportTests {

    @Autowired
    private PublicCollegeIngestionService ingestionService;

    @Autowired
    private PublicCollegeRepository publicCollegeRepository;

    @Autowired
    private PublicCollegeProfileRepository profileRepository;

    @Autowired
    private PublicCollegeCourseRepository courseRepository;

    @Autowired
    private PublicCollegeFeeRepository feeRepository;

    @Autowired
    private PublicCollegeSourceRepository sourceRepository;

    @Autowired
    private CollegeRepository tenantCollegeRepository;

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    @BeforeEach
    void resetPublicCatalog() {
        jdbcTemplate.update("DELETE FROM public_college_audit_logs");
        jdbcTemplate.update("DELETE FROM public_college_sources");
        jdbcTemplate.update("DELETE FROM public_college_fees");
        jdbcTemplate.update("DELETE FROM public_college_courses");
        jdbcTemplate.update("DELETE FROM public_college_profiles");
        jdbcTemplate.update("DELETE FROM public_colleges");
    }

    @Test
    void importBatch01IdempotentlyIntoPublicCatalogWithoutTouchingTenantColleges() throws Exception {
        Path jsonPath = Path.of("..", "data", "colleges-batch-01", "colleges-batch-01.json");
        ObjectMapper mapper = new ObjectMapper().registerModule(new JavaTimeModule());
        List<CollegeIngestionRecord> records = mapper.readValue(
                Files.readString(jsonPath),
                new TypeReference<>() {}
        );

        assertThat(records).hasSize(10);

        long tenantBefore = tenantCollegeRepository.count();
        IngestionReport first = ingestionService.ingestBatch(records);
        assertThat(first.rejectedRecords()).isZero();
        assertThat(first.totalRecords()).isEqualTo(10);

        // Idempotent re-import must not create duplicates
        IngestionReport second = ingestionService.ingestBatch(records);
        assertThat(second.rejectedRecords()).isZero();
        assertThat(second.createdColleges()).isZero();

        assertThat(publicCollegeRepository.count()).isEqualTo(10);
        assertThat(profileRepository.count()).isEqualTo(10);
        assertThat(courseRepository.count()).isEqualTo(20);
        assertThat(feeRepository.count()).isEqualTo(20);
        assertThat(sourceRepository.count()).isGreaterThanOrEqualTo(10);
        assertThat(publicCollegeRepository.findByStatusOrderByNameAsc(PublicCollegeStatus.PENDING_REVIEW)).hasSize(10);
        assertThat(tenantCollegeRepository.count()).isEqualTo(tenantBefore);
    }
}
