package com.college.enquiry.rag;

import com.college.enquiry.config.AppProperties;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.DocumentEntity;
import com.college.enquiry.entity.DocumentProcessingJob;
import com.college.enquiry.entity.DocumentStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.CollegeAuditLogRepository;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.ConversationRepository;
import com.college.enquiry.repository.DocumentChunkRepository;
import com.college.enquiry.repository.DocumentProcessingJobRepository;
import com.college.enquiry.repository.DocumentRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.MessageCitationRepository;
import com.college.enquiry.repository.MessageFeedbackRepository;
import com.college.enquiry.repository.MessageRepository;
import com.college.enquiry.repository.UsageMetricRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.service.AuditService;
import com.college.enquiry.service.CollegeMembershipService;
import com.college.enquiry.service.CollegeService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.AopTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class DocumentFailurePersistenceIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AppProperties appProperties;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private CollegeMembershipRepository membershipRepository;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private DocumentRepository documentRepository;

    @Autowired
    private DocumentChunkRepository chunkRepository;

    @MockitoSpyBean
    private DocumentProcessingJobRepository jobRepository;

    @MockitoSpyBean
    private AuditService auditService;

    @MockitoSpyBean
    private VectorStore vectorStore;

    @Autowired
    private TenantVectorStoreService vectorStoreService;

    @Autowired
    private DocumentStorageService documentStorageService;

    @Autowired
    private ConversationRepository conversationRepository;

    @Autowired
    private MessageRepository messageRepository;

    @Autowired
    private MessageCitationRepository citationRepository;

    @Autowired
    private MessageFeedbackRepository feedbackRepository;

    @Autowired
    private UsageMetricRepository usageMetricRepository;

    @Autowired
    private CollegeAuditLogRepository collegeAuditLogRepository;

    @Autowired
    private CollegeService collegeService;

    @Autowired
    private CollegeMembershipService membershipService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private RateLimitService rateLimitService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private College collegeA;
    private User adminA;

    @BeforeEach
    void setupFixtures() throws Exception {
        Mockito.reset(vectorStore, auditService, jobRepository);
        rateLimitService.clearAll();
        clearVectorStore();
        cleanupDatabase();
        cleanupCollegeStorageDir();

        collegeA = collegeService.createCollege("college-alpha", "College Alpha");
        adminA = createUser("admin.alpha@collegea.edu", "Admin Alpha");
        membershipService.assignMembership(adminA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_ADMIN);
    }

    @AfterEach
    void cleanupFixtures() throws Exception {
        Mockito.reset(vectorStore, auditService, jobRepository);
        rateLimitService.clearAll();
        clearVectorStore();
        cleanupDatabase();
        cleanupCollegeStorageDir();
    }

    @Test
    @DisplayName("Vector store failure during upload persists FAILED status, job error, zero chunks, zero vectors, and supports delete cleanup")
    void vectorStoreFailureDuringUploadPersistsFailedStateWithoutOrphanVectors() throws Exception {
        MockHttpSession adminSession = loginAs(adminA.getEmailNormalized(), "Password#123");
        byte[] pdf = PdfDocumentProcessorAndVectorStoreUnitTests.createSamplePdf(List.of(
                "College Alpha placement cell achieves 96 percent placement across core branches."
        ));

        doThrow(new IllegalStateException("Simulated Qdrant unavailability"))
                .when(vectorStore).add(anyList());

        mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                        .file(new MockMultipartFile("file", "placements.pdf", "application/pdf", pdf))
                        .param("category", "COURSES")
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isInternalServerError());

        Mockito.reset(vectorStore);

        List<DocumentEntity> docs = documentRepository.findByCollege_IdOrderByCreatedAtDesc(collegeA.getId());
        assertThat(docs).hasSize(1);
        DocumentEntity failedDoc = docs.get(0);
        assertThat(failedDoc.getStatus()).isEqualTo(DocumentStatus.FAILED);
        assertThat(failedDoc.getChunkCount()).isZero();
        assertThat(failedDoc.getErrorMessage()).contains("Simulated Qdrant unavailability");

        List<DocumentProcessingJob> jobs = jobRepository.findAll();
        assertThat(jobs).hasSize(1);
        assertThat(jobs.get(0).getJobType()).isEqualTo("INGEST");
        assertThat(jobs.get(0).getStatus()).isEqualTo("FAILED");
        assertThat(jobs.get(0).getAttemptCount()).isEqualTo(1);
        assertThat(jobs.get(0).getLastError()).contains("Simulated Qdrant unavailability");

        assertThat(chunkRepository.findByDocument_IdOrderByChunkIndexAsc(failedDoc.getId())).isEmpty();
        assertThat(vectorStoreCount()).isZero();
        assertThat(countCollegeDiskFiles()).isEqualTo(1);

        // API listing surfaces the persisted FAILED status and error message, and Delete cleans up binary + DB
        mockMvc.perform(get("/api/v1/colleges/college-alpha/documents").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status", is("FAILED")))
                .andExpect(jsonPath("$.data[0].errorMessage", is("Simulated Qdrant unavailability")));

        mockMvc.perform(delete("/api/v1/colleges/college-alpha/documents/" + failedDoc.getDocumentId())
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isOk());

        assertThat(documentRepository.count()).isZero();
        assertThat(countCollegeDiskFiles()).isZero();
    }

    @Test
    @DisplayName("Commit-phase TX2 failure after vector upsert compensates written vectors and persists FAILED status without orphans")
    void postVectorWriteTxFailureCompensatesVectorsAndPersistsFailedState() throws Exception {
        MockHttpSession adminSession = loginAs(adminA.getEmailNormalized(), "Password#123");
        byte[] pdf = PdfDocumentProcessorAndVectorStoreUnitTests.createSamplePdf(List.of(
                "College Alpha robotics lab hosts autonomous drone competitions."
        ));

        // Let vectorStore.add succeed, then fail inside TX2 commit phase
        doThrow(new RuntimeException("Simulated TX2 audit commit failure"))
                .when(auditService)
                .recordCollegeEvent(any(), any(), eq("DOCUMENT_UPLOADED"), any(), any(), any());

        mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                        .file(new MockMultipartFile("file", "robotics.pdf", "application/pdf", pdf))
                        .param("category", "GENERAL")
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isInternalServerError());

        Mockito.reset(auditService);

        List<DocumentEntity> docs = documentRepository.findByCollege_IdOrderByCreatedAtDesc(collegeA.getId());
        assertThat(docs).hasSize(1);
        DocumentEntity failedDoc = docs.get(0);
        assertThat(failedDoc.getStatus()).isEqualTo(DocumentStatus.FAILED);
        assertThat(failedDoc.getChunkCount()).isZero();
        assertThat(failedDoc.getErrorMessage()).contains("Simulated TX2 audit commit failure");

        List<DocumentProcessingJob> jobs = jobRepository.findAll();
        assertThat(jobs).hasSize(1);
        assertThat(jobs.get(0).getStatus()).isEqualTo("FAILED");
        assertThat(jobs.get(0).getLastError()).contains("Simulated TX2 audit commit failure");

        // Chunks in DB rolled back AND previously written vectors in VectorStore were compensated cleanly
        assertThat(chunkRepository.findAll()).isEmpty();
        assertThat(vectorStoreCount()).isZero();
        assertThat(vectorStoreService.search(collegeA.getId(), "autonomous drone competitions", 5, 0.1)).isEmpty();
    }

    @Test
    @DisplayName("Phase 1 persistence failure after binary save deletes temporary disk file so zero orphan files remain")
    void phase1DbFailureAfterDiskWriteDeletesOrphanFile() throws Exception {
        MockHttpSession adminSession = loginAs(adminA.getEmailNormalized(), "Password#123");
        byte[] pdf = PdfDocumentProcessorAndVectorStoreUnitTests.createSamplePdf(List.of(
                "College Alpha library operates 24 hours during exams."
        ));

        // storageService.save runs inside TX1 before jobRepository.saveAndFlush
        doThrow(new RuntimeException("Simulated TX1 job persistence failure"))
                .when(jobRepository).saveAndFlush(any());

        mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                        .file(new MockMultipartFile("file", "library.pdf", "application/pdf", pdf))
                        .param("category", "GENERAL")
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isInternalServerError());

        Mockito.reset(jobRepository);

        assertThat(documentRepository.count()).isZero();
        assertThat(jobRepository.count()).isZero();
        assertThat(chunkRepository.count()).isZero();
        assertThat(vectorStoreCount()).isZero();
        assertThat(countCollegeDiskFiles()).isZero();
    }

    @Test
    @DisplayName("Reprocess failure purges stale chunks and vectors, persists FAILED status, and recovers on retry")
    void reprocessFailurePersistsFailedStateWithoutSplitBrainAndRecoversOnRetry() throws Exception {
        MockHttpSession adminSession = loginAs(adminA.getEmailNormalized(), "Password#123");
        byte[] pdf = PdfDocumentProcessorAndVectorStoreUnitTests.createSamplePdf(List.of(
                "College Alpha sports complex provides Olympic swimming pool and indoor court."
        ));

        MvcResult initialUpload = mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                        .file(new MockMultipartFile("file", "sports.pdf", "application/pdf", pdf))
                        .param("category", "GENERAL")
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status", is("INDEXED")))
                .andReturn();

        String docId = objectMapper.readTree(initialUpload.getResponse().getContentAsString())
                .path("data").path("documentId").asString();
        assertThat(vectorStoreCount()).isGreaterThan(0);

        // Fail vectorStore during reprocess
        doThrow(new IllegalStateException("Qdrant timeout during reprocess"))
                .when(vectorStore).add(anyList());

        mockMvc.perform(post("/api/v1/colleges/college-alpha/documents/" + docId + "/reprocess")
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isInternalServerError());

        Mockito.reset(vectorStore);

        DocumentEntity afterFailedReprocess = documentRepository.findByDocumentIdAndCollege_Id(docId, collegeA.getId())
                .orElseThrow();
        assertThat(afterFailedReprocess.getStatus()).isEqualTo(DocumentStatus.FAILED);
        assertThat(afterFailedReprocess.getChunkCount()).isZero();
        assertThat(afterFailedReprocess.getErrorMessage()).contains("Qdrant timeout during reprocess");

        assertThat(chunkRepository.findByDocument_IdOrderByChunkIndexAsc(afterFailedReprocess.getId())).isEmpty();
        assertThat(vectorStoreCount()).isZero();

        List<DocumentProcessingJob> jobs = jobRepository.findAll().stream()
                .sorted(Comparator.comparing(DocumentProcessingJob::getCreatedAt))
                .toList();
        assertThat(jobs).hasSize(2);
        assertThat(jobs.get(1).getJobType()).isEqualTo("REPROCESS");
        assertThat(jobs.get(1).getStatus()).isEqualTo("FAILED");
        assertThat(jobs.get(1).getLastError()).contains("Qdrant timeout during reprocess");

        // Once vector store recovers, reprocessing restores INDEXED status and vectors cleanly
        mockMvc.perform(post("/api/v1/colleges/college-alpha/documents/" + docId + "/reprocess")
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("INDEXED")));

        DocumentEntity recovered = documentRepository.findByDocumentIdAndCollege_Id(docId, collegeA.getId())
                .orElseThrow();
        assertThat(recovered.getErrorMessage()).isNull();
        assertThat(recovered.getChunkCount()).isGreaterThan(0);
        assertThat(vectorStoreCount()).isEqualTo(recovered.getChunkCount());
    }

    private void clearVectorStore() {
        Object target = AopTestUtils.getTargetObject(vectorStore);
        if (target instanceof InMemoryTenantVectorStore memStore) {
            memStore.clearAll();
        }
    }

    private int vectorStoreCount() {
        Object target = AopTestUtils.getTargetObject(vectorStore);
        if (target instanceof InMemoryTenantVectorStore memStore) {
            return memStore.countEntries();
        }
        return -1;
    }

    private long countCollegeDiskFiles() throws Exception {
        if (collegeA == null) {
            return 0;
        }
        Path collegeDir = Paths.get(appProperties.getRag().getStorageRoot(), "colleges", String.valueOf(collegeA.getId()));
        if (!Files.exists(collegeDir)) {
            return 0;
        }
        try (Stream<Path> files = Files.list(collegeDir)) {
            return files.filter(Files::isRegularFile).count();
        }
    }

    private void cleanupCollegeStorageDir() throws Exception {
        Path collegesDir = Paths.get(appProperties.getRag().getStorageRoot(), "colleges");
        if (!Files.exists(collegesDir)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(collegesDir)) {
            for (Path p : walk.sorted(Comparator.reverseOrder()).toList()) {
                if (!p.equals(collegesDir)) {
                    Files.deleteIfExists(p);
                }
            }
        }
    }

    private void cleanupDatabase() {
        collegeAuditLogRepository.deleteAllInBatch();
        usageMetricRepository.deleteAllInBatch();
        feedbackRepository.deleteAllInBatch();
        citationRepository.deleteAllInBatch();
        messageRepository.deleteAllInBatch();
        conversationRepository.deleteAllInBatch();
        jobRepository.deleteAllInBatch();
        chunkRepository.deleteAllInBatch();
        documentRepository.deleteAllInBatch();
        enquiryRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
    }

    private User createUser(String email, String fullName) {
        User u = new User(
                UUID.randomUUID().toString(),
                email,
                email.toLowerCase(),
                fullName,
                PlatformRole.USER,
                true
        );
        u.setPasswordHash(passwordEncoder.encode("Password#123"));
        u.setEmailVerified(true);
        return userRepository.save(u);
    }

    private MockHttpSession loginAs(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }
}
