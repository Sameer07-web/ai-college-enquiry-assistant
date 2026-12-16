package com.college.enquiry.ingestion;

import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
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
class Stage7Batch02ImportTests {

    @Autowired
    private PublicCollegeIngestionService ingestionService;

    @Autowired
    private PublicCollegeRepository publicCollegeRepository;

    @Autowired
    private CollegeRepository tenantCollegeRepository;

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    @BeforeEach
    void seedBatch01Baseline() throws Exception {
        jdbcTemplate.update("DELETE FROM public_college_audit_logs");
        jdbcTemplate.update("DELETE FROM public_college_sources");
        jdbcTemplate.update("DELETE FROM public_college_fees");
        jdbcTemplate.update("DELETE FROM public_college_courses");
        jdbcTemplate.update("DELETE FROM public_college_profiles");
        jdbcTemplate.update("DELETE FROM public_colleges");
        ObjectMapper mapper = new ObjectMapper().registerModule(new JavaTimeModule());
        List<CollegeIngestionRecord> batch01 = mapper.readValue(
                Files.readString(Path.of("..", "data", "colleges-batch-01", "colleges-batch-01.json")),
                new TypeReference<>() {});
        ingestionService.ingestBatch(batch01);
    }

    @Test
    void importBatch02IdempotentlyExpandsPublicCatalogTo50PendingInstitutions() throws Exception {
        Path jsonPath = Path.of("..", "data", "colleges-batch-02", "colleges-batch-02.json");
        ObjectMapper mapper = new ObjectMapper().registerModule(new JavaTimeModule());
        List<CollegeIngestionRecord> records = mapper.readValue(
                Files.readString(jsonPath),
                new TypeReference<>() {}
        );

        assertThat(records).hasSize(40);

        long tenantBefore = tenantCollegeRepository.count();
        IngestionReport first = ingestionService.ingestBatch(records);
        assertThat(first.rejectedRecords()).isZero();
        assertThat(first.totalRecords()).isEqualTo(40);

        IngestionReport second = ingestionService.ingestBatch(records);
        assertThat(second.rejectedRecords()).isZero();
        assertThat(second.createdColleges()).isZero();

        assertThat(publicCollegeRepository.count()).isEqualTo(50);
        assertThat(publicCollegeRepository.findByStatusOrderByNameAsc(PublicCollegeStatus.PENDING_REVIEW)).hasSize(50);
        assertThat(tenantCollegeRepository.count()).isEqualTo(tenantBefore);
    }
}
