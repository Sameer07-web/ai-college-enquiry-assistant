package com.college.enquiry.controller;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeAiSettings;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.DocumentCategory;
import com.college.enquiry.entity.DocumentChunkEntity;
import com.college.enquiry.entity.DocumentEntity;
import com.college.enquiry.entity.DocumentStatus;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.CollegeAiSettingsRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.DocumentChunkRepository;
import com.college.enquiry.repository.DocumentRepository;
import com.college.enquiry.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PublicCollegeControllerTests {

    private static final String MIT_SLUG = "pub-mit-coe";
    private static final String STANFORD_SLUG = "pub-stanford-eng";
    private static final String SUSPENDED_SLUG = "pub-suspended-inst";
    private static final String UPLOADER_EMAIL = "uploader.public@example.com";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private CollegeAiSettingsRepository aiSettingsRepository;

    @Autowired
    private DocumentRepository documentRepository;

    @Autowired
    private DocumentChunkRepository chunkRepository;

    @Autowired
    private UserRepository userRepository;

    private College suspendedCollege;

    @BeforeEach
    void setUp() {
        cleanup();
        User uploader = userRepository.save(new User(
                UUID.randomUUID().toString(),
                UPLOADER_EMAIL,
                UPLOADER_EMAIL,
                "Uploader User",
                PlatformRole.USER,
                true
        ));
        College mit = collegeRepository.save(new College(MIT_SLUG, "MIT College of Engineering", CollegeStatus.ACTIVE));
        collegeRepository.save(new College(STANFORD_SLUG, "Stanford Engineering", CollegeStatus.ACTIVE));
        suspendedCollege = collegeRepository.save(new College(SUSPENDED_SLUG, "Suspended Inst", CollegeStatus.SUSPENDED));

        CollegeAiSettings mitSettings = new CollegeAiSettings(mit);
        mitSettings.setAssistantName("MIT Admissions Guide");
        mitSettings.setWelcomeMessage("Welcome to MIT College of Engineering official admissions portal.");
        aiSettingsRepository.save(mitSettings);

        DocumentEntity coursesDoc = new DocumentEntity(
                UUID.randomUUID().toString(),
                mit,
                uploader,
                "mit-btech-courses-2026.pdf",
                "colleges/" + mit.getId() + "/courses.pdf",
                "application/pdf",
                4096L,
                "hash-courses",
                DocumentCategory.COURSES
        );
        coursesDoc.setStatus(DocumentStatus.INDEXED);
        coursesDoc.setPageCount(4);
        coursesDoc.setChunkCount(1);
        coursesDoc = documentRepository.save(coursesDoc);
        chunkRepository.save(new DocumentChunkEntity(
                UUID.randomUUID().toString(),
                coursesDoc,
                mit,
                0,
                1,
                "B.Tech Computer Science, Mechanical Engineering, and Artificial Intelligence degree programs."
        ));

        DocumentEntity feesDoc = new DocumentEntity(
                UUID.randomUUID().toString(),
                mit,
                uploader,
                "mit-fee-structure-2026.pdf",
                "colleges/" + mit.getId() + "/fees.pdf",
                "application/pdf",
                2048L,
                "hash-fees",
                DocumentCategory.FEES
        );
        feesDoc.setStatus(DocumentStatus.INDEXED);
        feesDoc.setPageCount(2);
        feesDoc.setChunkCount(1);
        feesDoc = documentRepository.save(feesDoc);
        chunkRepository.save(new DocumentChunkEntity(
                UUID.randomUUID().toString(),
                feesDoc,
                mit,
                0,
                1,
                "Annual B.Tech tuition fee is INR 1,85,000 with merit scholarships available."
        ));

        DocumentEntity failedDoc = new DocumentEntity(
                UUID.randomUUID().toString(),
                mit,
                uploader,
                "draft-failed-fees.pdf",
                "colleges/" + mit.getId() + "/failed.pdf",
                "application/pdf",
                512L,
                "hash-failed",
                DocumentCategory.FEES
        );
        failedDoc.setStatus(DocumentStatus.FAILED);
        documentRepository.save(failedDoc);
    }

    @AfterEach
    void cleanup() {
        for (String slug : List.of(MIT_SLUG, STANFORD_SLUG, SUSPENDED_SLUG)) {
            collegeRepository.findByCollegeId(slug).ifPresent(college -> {
                List<DocumentEntity> docs = documentRepository.findByCollege_IdOrderByCreatedAtDesc(college.getId());
                for (DocumentEntity doc : docs) {
                    chunkRepository.deleteAllInBatch(chunkRepository.findByDocument_IdOrderByChunkIndexAsc(doc.getId()));
                }
                documentRepository.deleteAllInBatch(docs);
                aiSettingsRepository.findByCollege_Id(college.getId()).ifPresent(aiSettingsRepository::delete);
                collegeRepository.delete(college);
            });
        }
        userRepository.findByEmailNormalized(UPLOADER_EMAIL).ifPresent(userRepository::delete);
    }

    @Test
    @DisplayName("GET /api/v1/colleges/{slug} returns active college profile with indexed Courses & Fees sections")
    void shouldReturnPublicCollegeDetailWithIndexedCoursesAndFees() throws Exception {
        mockMvc.perform(get("/api/v1/colleges/" + MIT_SLUG).accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.collegeId", is(MIT_SLUG)))
                .andExpect(jsonPath("$.data.name", is("MIT College of Engineering")))
                .andExpect(jsonPath("$.data.assistantName", is("MIT Admissions Guide")))
                .andExpect(jsonPath("$.data.totalIndexedDocuments", is(2)))
                .andExpect(jsonPath("$.data.coursesDocuments", hasSize(1)))
                .andExpect(jsonPath("$.data.coursesDocuments[0].filename", is("mit-btech-courses-2026.pdf")))
                .andExpect(jsonPath("$.data.coursesDocuments[0].excerpt").value(org.hamcrest.Matchers.containsString("B.Tech Computer Science")))
                .andExpect(jsonPath("$.data.feesDocuments", hasSize(1)))
                .andExpect(jsonPath("$.data.feesDocuments[0].filename", is("mit-fee-structure-2026.pdf")))
                .andExpect(jsonPath("$.data.feesDocuments[0].storageKey").doesNotExist());
    }

    @Test
    @DisplayName("GET /api/v1/colleges/{slug} blocks suspended or nonexistent colleges")
    void shouldRejectInactiveOrMissingCollegeDetail() throws Exception {
        mockMvc.perform(get("/api/v1/colleges/" + suspendedCollege.getCollegeId()).accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success", is(false)));

        mockMvc.perform(get("/api/v1/colleges/unknown-college").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success", is(false)));
    }

    @Test
    @DisplayName("GET /api/v1/colleges/compare returns structured side-by-side comparison for active colleges")
    void shouldCompareActiveCollegesSideBySide() throws Exception {
        mockMvc.perform(get("/api/v1/colleges/compare")
                        .param("collegeIds", MIT_SLUG, STANFORD_SLUG)
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].collegeId", is(MIT_SLUG)))
                .andExpect(jsonPath("$.data[0].coursesDocumentsCount", is(1)))
                .andExpect(jsonPath("$.data[0].feesDocumentsCount", is(1)))
                .andExpect(jsonPath("$.data[1].collegeId", is(STANFORD_SLUG)))
                .andExpect(jsonPath("$.data[1].totalIndexedDocuments", is(0)));
    }

    @Test
    @DisplayName("GET /api/v1/colleges/compare rejects more than 4 colleges")
    void shouldRejectComparingMoreThanFourColleges() throws Exception {
        mockMvc.perform(get("/api/v1/colleges/compare")
                        .param("collegeIds", MIT_SLUG, STANFORD_SLUG, "c3", "c4", "c5")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success", is(false)));
    }
}
