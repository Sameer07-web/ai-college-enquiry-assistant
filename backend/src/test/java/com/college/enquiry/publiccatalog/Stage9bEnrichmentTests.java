package com.college.enquiry.publiccatalog;

import com.college.enquiry.ingestion.CollegeIngestionRecord;
import com.college.enquiry.ingestion.IngestionReport;
import com.college.enquiry.ingestion.PublicCollegeIngestionService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
class Stage9bEnrichmentTests {

    @Autowired
    private PublicCollegeIngestionService ingestionService;

    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void seedBatches01To03Baseline() throws Exception {
        jdbcTemplate.update("DELETE FROM public_college_audit_logs");
        jdbcTemplate.update("DELETE FROM public_college_sources");
        jdbcTemplate.update("DELETE FROM public_college_fees");
        jdbcTemplate.update("DELETE FROM public_college_courses");
        jdbcTemplate.update("DELETE FROM public_college_profiles");
        jdbcTemplate.update("DELETE FROM public_colleges");
        ingestionService.ingestBatch(objectMapper.readValue(
                Files.readString(Path.of("../data/colleges-batch-01/colleges-batch-01.json")),
                new TypeReference<>() {}));
        ingestionService.ingestBatch(objectMapper.readValue(
                Files.readString(Path.of("../data/colleges-batch-02/colleges-batch-02.json")),
                new TypeReference<>() {}));
        ingestionService.ingestBatch(objectMapper.readValue(
                Files.readString(Path.of("../data/colleges-batch-03-telangana/colleges-batch-03.json")),
                new TypeReference<>() {}));
    }

    @Test
    void enrichTwelveTelanganaInstitutionsIdempotently() throws Exception {
        Path jsonPath = Path.of("../data/colleges-batch-04-enrichment/enrichment-data.json");
        List<CollegeIngestionRecord> records = objectMapper.readValue(
                Files.readString(jsonPath),
                new TypeReference<>() {}
        );
        assertEquals(12, records.size());

        Integer tenantBefore = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM colleges", Integer.class);
        IngestionReport first = ingestionService.ingestBatch(records);
        IngestionReport second = ingestionService.ingestBatch(records);
        Integer tenantAfter = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM colleges", Integer.class);

        Integer totalPublic = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM public_colleges", Integer.class);
        Integer pendingPublic = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM public_colleges WHERE status = 'PENDING_REVIEW'", Integer.class);
        Integer totalCourses = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM public_college_courses", Integer.class);
        Integer totalFees = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM public_college_fees", Integer.class);

        assertEquals(tenantBefore, tenantAfter);
        assertEquals(133, totalPublic);
        assertEquals(133, pendingPublic);
        assertEquals(155, totalCourses);
        assertEquals(69, totalFees);
        assertEquals(0, first.rejectedRecords());
        assertEquals(0, first.createdColleges());
        assertEquals(0, second.createdColleges());
    }
}
