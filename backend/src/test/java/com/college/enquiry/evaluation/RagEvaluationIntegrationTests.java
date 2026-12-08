package com.college.enquiry.evaluation;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.rag.InMemoryTenantVectorStore;
import com.college.enquiry.repository.CollegeAuditLogRepository;
import com.college.enquiry.repository.CollegeAiSettingsRepository;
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
import com.college.enquiry.repository.NotificationPreferenceRepository;
import com.college.enquiry.repository.NotificationRepository;
import com.college.enquiry.repository.PlatformAuditLogRepository;
import com.college.enquiry.repository.RagEvaluationDatasetRepository;
import com.college.enquiry.repository.RagEvaluationQuestionRepository;
import com.college.enquiry.repository.RagEvaluationResultRepository;
import com.college.enquiry.repository.RagEvaluationRunRepository;
import com.college.enquiry.repository.StudentDocumentRepository;
import com.college.enquiry.repository.SupportTicketRepository;
import com.college.enquiry.repository.TenantSubscriptionRepository;
import com.college.enquiry.repository.UsageMetricRepository;
import com.college.enquiry.repository.UserMfaSecretRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.service.CollegeMembershipService;
import com.college.enquiry.service.CollegeService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class RagEvaluationIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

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

    @Autowired
    private DocumentProcessingJobRepository jobRepository;

    @Autowired
    private ConversationRepository conversationRepository;

    @Autowired
    private MessageRepository messageRepository;

    @Autowired
    private MessageCitationRepository citationRepository;

    @Autowired
    private MessageFeedbackRepository feedbackRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private NotificationPreferenceRepository notificationPreferenceRepository;

    @Autowired
    private StudentDocumentRepository studentDocumentRepository;

    @Autowired
    private UserMfaSecretRepository userMfaSecretRepository;

    @Autowired
    private SupportTicketRepository supportTicketRepository;

    @Autowired
    private CollegeAuditLogRepository collegeAuditLogRepository;

    @Autowired
    private CollegeAiSettingsRepository collegeAiSettingsRepository;

    @Autowired
    private PlatformAuditLogRepository platformAuditLogRepository;

    @Autowired
    private UsageMetricRepository usageMetricRepository;

    @Autowired
    private TenantSubscriptionRepository tenantSubscriptionRepository;

    @Autowired
    private RagEvaluationResultRepository ragResultRepository;

    @Autowired
    private RagEvaluationRunRepository ragRunRepository;

    @Autowired
    private RagEvaluationQuestionRepository ragQuestionRepository;

    @Autowired
    private RagEvaluationDatasetRepository ragDatasetRepository;

    @Autowired
    private CollegeService collegeService;

    @Autowired
    private CollegeMembershipService membershipService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private RateLimitService rateLimitService;

    @Autowired
    private VectorStore vectorStore;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User platformAdmin;
    private User collegeAdmin;
    private User studentUser;

    @BeforeEach
    void setupFixtures() {
        rateLimitService.clearAll();
        if (vectorStore instanceof InMemoryTenantVectorStore memStore) {
            memStore.clearAll();
        }
        jdbcTemplate.update("DELETE FROM SPRING_SESSION");
        ragResultRepository.deleteAllInBatch();
        ragRunRepository.deleteAllInBatch();
        ragQuestionRepository.deleteAllInBatch();
        ragDatasetRepository.deleteAllInBatch();
        notificationPreferenceRepository.deleteAllInBatch();
        notificationRepository.deleteAllInBatch();
        studentDocumentRepository.deleteAllInBatch();
        userMfaSecretRepository.deleteAllInBatch();
        supportTicketRepository.deleteAllInBatch();
        collegeAuditLogRepository.deleteAllInBatch();
        platformAuditLogRepository.deleteAllInBatch();
        usageMetricRepository.deleteAllInBatch();
        tenantSubscriptionRepository.deleteAllInBatch();
        feedbackRepository.deleteAllInBatch();
        citationRepository.deleteAllInBatch();
        messageRepository.deleteAllInBatch();
        conversationRepository.deleteAllInBatch();
        jobRepository.deleteAllInBatch();
        chunkRepository.deleteAllInBatch();
        documentRepository.deleteAllInBatch();
        collegeAiSettingsRepository.deleteAllInBatch();
        enquiryRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();

        College activeDemo = collegeService.createCollege("public-demo-college", "Public Demo College");
        platformAdmin = createUser("platform.eval@platform.edu", "Platform Eval Admin", PlatformRole.PLATFORM_ADMIN);
        collegeAdmin = createUser("admin.eval@demo.edu", "Demo College Admin", PlatformRole.USER);
        studentUser = createUser("student.eval@example.com", "Demo Student", PlatformRole.USER);

        membershipService.assignMembership(collegeAdmin.getUserId(), activeDemo.getCollegeId(), MembershipRole.COLLEGE_ADMIN);
        membershipService.assignMembership(studentUser.getUserId(), activeDemo.getCollegeId(), MembershipRole.STUDENT);
    }

    @Test
    @DisplayName("RAG evaluation endpoints enforce strict PLATFORM_ADMIN RBAC and reject unauthenticated, STUDENT, and COLLEGE_ADMIN callers")
    void enforcesStrictPlatformAdminAccess() throws Exception {
        MockHttpSession adminSession = loginAs(collegeAdmin.getEmailNormalized(), "Password#123");
        MockHttpSession studentSession = loginAs(studentUser.getEmailNormalized(), "Password#123");

        mockMvc.perform(get("/api/v1/platform/rag-evaluation/overview"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/platform/rag-evaluation/runs").with(csrf()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/platform/rag-evaluation/overview").session(studentSession))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/platform/rag-evaluation/datasets/bootstrap")
                        .with(csrf())
                        .session(studentSession))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/platform/rag-evaluation/overview").session(adminSession))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/platform/rag-evaluation/runs")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"topK\":5}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Full 120-question benchmark bootstrap, baseline run, comparison experiments, tenant isolation, and exports work end-to-end")
    void fullBenchmarkEvaluationAndComparisonExperiments() throws Exception {
        MockHttpSession superSession = loginAs(platformAdmin.getEmailNormalized(), "Password#123");

        // 1. Bootstrap benchmark dataset and verify evaluation colleges remain INACTIVE (never leaked to public listing)
        mockMvc.perform(post("/api/v1/platform/rag-evaluation/datasets/bootstrap")
                        .with(csrf())
                        .session(superSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.datasetCode", is("RAG_BENCHMARK_V1")))
                .andExpect(jsonPath("$.data.questionCount", is(120)));

        for (String evalSlug : new String[]{"eval-aurora-tech", "eval-veritas-univ", "eval-meridian-arts"}) {
            College c = collegeRepository.findByCollegeId(evalSlug).orElseThrow();
            assertThat(c.getStatus()).isEqualTo(CollegeStatus.INACTIVE);
        }

        // Public college list should contain only public-demo-college, never INACTIVE eval fixtures
        mockMvc.perform(get("/api/v1/colleges/active"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].collegeId", is("public-demo-college")));

        // 2. Execute Baseline evaluation (topK=5, threshold=0.25, categoryFilter=false)
        MvcResult baselineResult = mockMvc.perform(post("/api/v1/platform/rag-evaluation/runs")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"experimentLabel\":\"Baseline k=5 thr=0.25\",\"topK\":5,\"similarityThreshold\":0.25,\"categoryFilterEnabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.run.status", is("COMPLETED")))
                .andExpect(jsonPath("$.data.run.totalQuestions", is(120)))
                .andExpect(jsonPath("$.data.run.answerableQuestions", is(110)))
                .andExpect(jsonPath("$.data.run.unanswerableQuestions", is(10)))
                .andExpect(jsonPath("$.data.run.tenantIsolationAccuracy", is(1.0)))
                .andExpect(jsonPath("$.data.run.llmJudgeStatus", is("BLOCKED_NO_API_KEY")))
                .andExpect(jsonPath("$.data.categoryBreakdowns", hasSize(12)))
                .andReturn();

        JsonNode baselineJson = objectMapper.readTree(baselineResult.getResponse().getContentAsString()).get("data");
        String baselineRunId = baselineJson.get("run").get("runId").asText();
        System.out.println("[EVAL_BASELINE] " + baselineJson.get("run").toPrettyString());
        System.out.println("[EVAL_CATEGORIES] " + baselineJson.get("categoryBreakdowns").toPrettyString());
        assertThat(baselineJson.get("run").get("recallAtK").asDouble()).isGreaterThan(0.5);
        assertThat(baselineJson.get("run").get("abstentionAccuracy").asDouble()).isGreaterThan(0.5);

        // 3. Execute Comparison Experiment (topK=8, threshold=0.20, categoryFilter=false)
        MvcResult wideResult = mockMvc.perform(post("/api/v1/platform/rag-evaluation/runs")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"experimentLabel\":\"Wide Recall k=8 thr=0.20\",\"topK\":8,\"similarityThreshold\":0.20,\"categoryFilterEnabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.run.topK", is(8)))
                .andExpect(jsonPath("$.data.run.status", is("COMPLETED")))
                .andReturn();
        System.out.println("[EVAL_WIDE_K8] " + objectMapper.readTree(wideResult.getResponse().getContentAsString()).get("data").get("run").toPrettyString());

        // 4. Execute Metadata Filtering Experiment (topK=5, threshold=0.25, categoryFilter=true)
        MvcResult catResult = mockMvc.perform(post("/api/v1/platform/rag-evaluation/runs")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"experimentLabel\":\"Category Filter ON k=5\",\"topK\":5,\"similarityThreshold\":0.25,\"categoryFilterEnabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.run.categoryFilterEnabled", is(true)))
                .andExpect(jsonPath("$.data.run.status", is("COMPLETED")))
                .andReturn();
        System.out.println("[EVAL_CAT_FILTER] " + objectMapper.readTree(catResult.getResponse().getContentAsString()).get("data").get("run").toPrettyString());

        // 5. Verify overview, history, detail, and JSON/CSV exports
        mockMvc.perform(get("/api/v1/platform/rag-evaluation/overview").session(superSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.runHistory", hasSize(3)))
                .andExpect(jsonPath("$.data.externalLlmConfigured", is(false)));

        mockMvc.perform(get("/api/v1/platform/rag-evaluation/runs/" + baselineRunId).session(superSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.run.runId", is(baselineRunId)))
                .andExpect(jsonPath("$.data.results", hasSize(120)));

        mockMvc.perform(get("/api/v1/platform/rag-evaluation/runs/" + baselineRunId + "/export?format=csv")
                        .session(superSession))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("rag-eval-" + baselineRunId + ".csv")))
                .andExpect(content().string(containsString("questionCode,collegeSlug,category")));

        mockMvc.perform(get("/api/v1/platform/rag-evaluation/runs/" + baselineRunId + "/export?format=json")
                        .session(superSession))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("rag-eval-" + baselineRunId + ".json")))
                .andExpect(content().string(containsString("RAG_BENCHMARK_V1")));
    }

    private User createUser(String email, String fullName, PlatformRole role) {
        User u = new User(
                UUID.randomUUID().toString(),
                email,
                email.toLowerCase(),
                fullName,
                role,
                true
        );
        u.setPasswordHash(passwordEncoder.encode("Password#123"));
        u.setEmailVerified(true);
        return userRepository.save(u);
    }

    private MockHttpSession loginAs(String email, String password) throws Exception {
        String body = "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }
}
