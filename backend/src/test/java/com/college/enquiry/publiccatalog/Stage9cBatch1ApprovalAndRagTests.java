package com.college.enquiry.publiccatalog;

import com.college.enquiry.controller.PlatformPublicCollegeController;
import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.rag.PublicCatalogRagService;
import com.college.enquiry.repository.PublicCollegeAuditLogRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
class Stage9cBatch1ApprovalAndRagTests {

    @Autowired
    private PlatformPublicCollegeController platformController;

    @Autowired
    private PublicCollegeRepository publicCollegeRepository;

    @Autowired
    private PublicCollegeAuditLogRepository auditLogRepository;

    @Autowired
    private PublicCatalogRagService publicCatalogRagService;

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    @Autowired
    private com.college.enquiry.ingestion.PublicCollegeIngestionService ingestionService;

    @BeforeEach
    void seedAllPendingCollegesBaseline() throws Exception {
        jdbcTemplate.update("DELETE FROM public_college_audit_logs");
        jdbcTemplate.update("DELETE FROM public_college_sources");
        jdbcTemplate.update("DELETE FROM public_college_fees");
        jdbcTemplate.update("DELETE FROM public_college_courses");
        jdbcTemplate.update("DELETE FROM public_college_profiles");
        jdbcTemplate.update("DELETE FROM public_colleges");
        var mapper = new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules();
        ingestionService.ingestBatch(mapper.readValue(
                java.nio.file.Files.readString(java.nio.file.Path.of("../data/colleges-batch-01/colleges-batch-01.json")),
                new com.fasterxml.jackson.core.type.TypeReference<>() {}));
        ingestionService.ingestBatch(mapper.readValue(
                java.nio.file.Files.readString(java.nio.file.Path.of("../data/colleges-batch-02/colleges-batch-02.json")),
                new com.fasterxml.jackson.core.type.TypeReference<>() {}));
        ingestionService.ingestBatch(mapper.readValue(
                java.nio.file.Files.readString(java.nio.file.Path.of("../data/colleges-batch-03-telangana/colleges-batch-03.json")),
                new com.fasterxml.jackson.core.type.TypeReference<>() {}));
        ingestionService.ingestBatch(mapper.readValue(
                java.nio.file.Files.readString(java.nio.file.Path.of("../data/colleges-batch-04-enrichment/enrichment-data.json")),
                new com.fasterxml.jackson.core.type.TypeReference<>() {}));
    }

    @Test
    void approveFiveAuthorizedInstitutionsAndIndexInQdrant() {
        List<String> authorizedSlugs = List.of(
                "iiit-hyderabad",
                "cbit-hyderabad",
                "vasavi-college-of-engineering",
                "nalsar-hyderabad",
                "university-of-hyderabad"
        );
        var adminAuth = new UsernamePasswordAuthenticationToken(
                "platform.admin@college-enquiry.local",
                "n/a",
                List.of(new SimpleGrantedAuthority("ROLE_PLATFORM_ADMIN"))
        );
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(adminAuth);
        try {
            for (String slug : authorizedSlugs) {
                platformController.approve(slug, adminAuth);
                var college = publicCollegeRepository.findBySlug(slug).orElseThrow();
                assertEquals(PublicCollegeStatus.ACTIVE, college.getStatus());
                assertEquals(1, auditLogRepository.findByCollegeSlugOrderByCreatedAtDesc(slug).size());
                publicCatalogRagService.indexPublicCollege(slug);
            }
        } finally {
            org.springframework.security.core.context.SecurityContextHolder.clearContext();
        }

        assertEquals(5, publicCollegeRepository.findByStatusOrderByNameAsc(PublicCollegeStatus.ACTIVE).size());
        assertEquals(128, publicCollegeRepository.findByStatusOrderByNameAsc(PublicCollegeStatus.PENDING_REVIEW).size());
    }
}
