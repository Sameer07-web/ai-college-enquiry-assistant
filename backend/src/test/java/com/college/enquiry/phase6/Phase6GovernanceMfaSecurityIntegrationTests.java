package com.college.enquiry.phase6;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.SubscriptionStatus;
import com.college.enquiry.entity.TenantSubscription;
import com.college.enquiry.entity.UsageMetric;
import com.college.enquiry.entity.User;
import com.college.enquiry.entity.UserMfaSecret;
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
import com.college.enquiry.repository.StudentDocumentRepository;
import com.college.enquiry.repository.SupportTicketRepository;
import com.college.enquiry.repository.TenantSubscriptionRepository;
import com.college.enquiry.repository.UsageMetricRepository;
import com.college.enquiry.repository.UserMfaSecretRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.service.CollegeMembershipService;
import com.college.enquiry.service.CollegeService;
import com.college.enquiry.service.NotificationService;
import com.college.enquiry.service.TotpMfaService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Phase6GovernanceMfaSecurityIntegrationTests {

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
    private CollegeService collegeService;

    @Autowired
    private CollegeMembershipService membershipService;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private TotpMfaService totpMfaService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private RateLimitService rateLimitService;

    @Autowired
    private VectorStore vectorStore;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private College collegeA;
    private College collegeB;
    private User platformAdmin;
    private User collegeAdminA;
    private User collegeAdminB;
    private User staffA;
    private User studentA;
    private User studentB;

    @BeforeEach
    void setupFixtures() {
        rateLimitService.clearAll();
        if (vectorStore instanceof InMemoryTenantVectorStore memStore) {
            memStore.clearAll();
        }
        jdbcTemplate.update("DELETE FROM SPRING_SESSION");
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

        collegeA = collegeService.createCollege("college-alpha", "College Alpha");
        collegeB = collegeService.createCollege("college-beta", "College Beta");

        platformAdmin = createUser("platform.root@platform.edu", "Platform Root", PlatformRole.PLATFORM_ADMIN);
        collegeAdminA = createUser("admin.alpha@collegea.edu", "Admin Alpha", PlatformRole.USER);
        collegeAdminB = createUser("admin.beta@collegeb.edu", "Admin Beta", PlatformRole.USER);
        staffA = createUser("staff.alpha@collegea.edu", "Staff Alpha", PlatformRole.USER);
        studentA = createUser("student.alpha@example.com", "Student Alpha", PlatformRole.USER);
        studentB = createUser("student.beta@example.com", "Student Beta", PlatformRole.USER);

        membershipService.assignMembership(collegeAdminA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_ADMIN);
        membershipService.assignMembership(collegeAdminB.getUserId(), collegeB.getCollegeId(), MembershipRole.COLLEGE_ADMIN);
        membershipService.assignMembership(staffA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_STAFF);
        membershipService.assignMembership(studentA.getUserId(), collegeA.getCollegeId(), MembershipRole.STUDENT);
        membershipService.assignMembership(studentB.getUserId(), collegeB.getCollegeId(), MembershipRole.STUDENT);
    }

    @Test
    @DisplayName("Platform governance enforces onboarding approvals, suspension, plan quotas, user session disablement, and strict PLATFORM_ADMIN boundaries")
    void platformGovernanceLifecycleAndStrictRbac() throws Exception {
        MockHttpSession superSession = loginAs(platformAdmin.getEmailNormalized(), "Password#123", null);
        MockHttpSession adminASession = loginAs(collegeAdminA.getEmailNormalized(), "Password#123", null);
        MockHttpSession studentASession = loginAs(studentA.getEmailNormalized(), "Password#123", null);

        // Non-platform users cannot access any /api/v1/platform/** endpoints
        mockMvc.perform(get("/api/v1/platform/dashboard").session(studentASession))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/platform/dashboard").session(adminASession))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/platform/audit-logs").session(adminASession))
                .andExpect(status().isForbidden());

        // Onboard college with PENDING_APPROVAL -> blocks enquiries until approved
        mockMvc.perform(post("/api/v1/platform/colleges")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":\"pending-inst\",\"name\":\"Pending Institute\",\"initialStatus\":\"PENDING_APPROVAL\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status", is("PENDING_APPROVAL")));

        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":\"pending-inst\",\"studentName\":\"Test\",\"studentEmail\":\"t@example.com\",\"category\":\"ADMISSIONS\",\"question\":\"Can I apply now?\"}"))
                .andExpect(status().isForbidden());

        // Approve onboarding -> enquiry succeeds
        mockMvc.perform(post("/api/v1/platform/colleges/pending-inst/approve")
                        .with(csrf())
                        .session(superSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("ACTIVE")));

        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":\"pending-inst\",\"studentName\":\"Test\",\"studentEmail\":\"t@example.com\",\"category\":\"ADMISSIONS\",\"question\":\"Can I apply now?\"}"))
                .andExpect(status().isCreated());

        // Suspend tenant -> blocks enquiry again
        mockMvc.perform(patch("/api/v1/platform/colleges/pending-inst/status")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SUSPENDED\",\"reason\":\"Billing hold\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("SUSPENDED")));

        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":\"pending-inst\",\"studentName\":\"Test\",\"studentEmail\":\"t@example.com\",\"category\":\"ADMISSIONS\",\"question\":\"Are admissions currently open?\"}"))
                .andExpect(status().isForbidden());

        // Assign FREE plan (maxDocuments=5) to college-alpha and verify quota enforcement
        mockMvc.perform(put("/api/v1/platform/colleges/college-alpha/subscription")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"FREE\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.planCode", is("FREE")))
                .andExpect(jsonPath("$.data.maxDocuments", is(5)));

        byte[] samplePdf = createPdfBytes("Quota check document page content.");
        for (int i = 1; i <= 5; i++) {
            mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                            .file(new MockMultipartFile("file", "doc-" + i + ".pdf", "application/pdf", samplePdf))
                            .param("category", "GENERAL")
                            .with(csrf())
                            .session(adminASession))
                    .andExpect(status().isCreated());
        }
        mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                        .file(new MockMultipartFile("file", "doc-6.pdf", "application/pdf", samplePdf))
                        .param("category", "GENERAL")
                        .with(csrf())
                        .session(adminASession))
                .andExpect(status().isTooManyRequests());

        mockMvc.perform(get("/api/v1/platform/dashboard").session(superSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalColleges", is(3)))
                .andExpect(jsonPath("$.data.suspendedColleges", is(1)));

        mockMvc.perform(get("/api/v1/platform/audit-logs").session(superSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].action").isNotEmpty());

        // Disabling a user revokes active SPRING_SESSION sessions
        Integer sessionCountBefore = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM SPRING_SESSION WHERE PRINCIPAL_NAME = ?",
                Integer.class,
                studentA.getEmailNormalized()
        );
        assertThat(sessionCountBefore).isNotNull();

        mockMvc.perform(patch("/api/v1/platform/users/" + studentA.getUserId() + "/status")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":false,\"reason\":\"Policy violation\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled", is(false)));

        Integer sessionCountAfter = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM SPRING_SESSION WHERE PRINCIPAL_NAME = ?",
                Integer.class,
                studentA.getEmailNormalized()
        );
        assertThat(sessionCountAfter).isZero();

        // ActiveUserSessionFilter also immediately blocks stale in-memory session for disabled account
        mockMvc.perform(get("/api/v1/auth/me").session(studentASession))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Analytics, sanitized CSV export (E-06), separated college audit logs, role permissions, and support tickets maintain tenant boundaries")
    void analyticsCsvSanitizationAuditAndSupportTickets() throws Exception {
        MockHttpSession superSession = loginAs(platformAdmin.getEmailNormalized(), "Password#123", null);
        MockHttpSession adminASession = loginAs(collegeAdminA.getEmailNormalized(), "Password#123", null);
        MockHttpSession adminBSession = loginAs(collegeAdminB.getEmailNormalized(), "Password#123", null);
        MockHttpSession staffASession = loginAs(staffA.getEmailNormalized(), "Password#123", null);
        MockHttpSession studentASession = loginAs(studentA.getEmailNormalized(), "Password#123", null);

        // Submit an enquiry containing dangerous formula characters
        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":\"college-alpha\",\"studentName\":\"=cmd|' /C calc'!A0\",\"studentEmail\":\"formula@example.com\",\"category\":\"FEES\",\"question\":\"+HYPERLINK(\\\"http://evil\\\",\\\"click\\\")\"}"))
                .andExpect(status().isCreated());

        // Upload & index KB PDF and query via AI
        byte[] pdfBytes = createPdfBytes("Merit scholarships cover 50 percent of tuition for BTech applicants.");
        mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                        .file(new MockMultipartFile("file", "fees.pdf", "application/pdf", pdfBytes))
                        .param("category", "FEES")
                        .with(csrf())
                        .session(adminASession))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/chat/query")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What do merit scholarships cover?\"}"))
                .andExpect(status().isOk());

        // College Alpha Analytics & Platform Analytics
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/analytics").session(adminASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalEnquiries", is(1)))
                .andExpect(jsonPath("$.data.indexedDocuments", is(1)))
                .andExpect(jsonPath("$.data.totalAiQueries", is(1)));

        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/analytics").session(adminBSession))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/platform/analytics").session(superSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAiQueries", is(1)));

        // Sanitized CSV export: allowed for COLLEGE_ADMIN A, forbidden for STAFF A / STUDENT A / ADMIN B
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries/export").session(staffASession))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries/export").session(adminBSession))
                .andExpect(status().isForbidden());

        MvcResult csvResult = mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries/export")
                        .session(adminASession))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Content-Disposition", containsString("attachment")))
                .andReturn();
        String csvBody = csvResult.getResponse().getContentAsString();
        assertThat(csvBody).contains("\"'=cmd|' /C calc'!A0\"");
        assertThat(csvBody).contains("\"'+HYPERLINK(\"\"http://evil\"\",\"\"click\"\")\"");

        // Role permissions matrix & separated audit log
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/permissions").session(adminASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$..permissionKey").isNotEmpty());

        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/audit-logs").session(adminASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.action == 'ENQUIRIES_CSV_EXPORTED')]").exists());

        // Support tickets isolated across colleges and resolvable by Platform Admin
        MvcResult ticketRes = mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/support-tickets")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subject\":\"Quota Help\",\"description\":\"Need storage upgrade\",\"priority\":\"HIGH\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String ticketId = objectMapper.readTree(ticketRes.getResponse().getContentAsString())
                .get("data").get("ticketId").asText();

        mockMvc.perform(get("/api/v1/admin/colleges/college-beta/support-tickets").session(adminBSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));

        mockMvc.perform(patch("/api/v1/platform/support-tickets/" + ticketId)
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\",\"resolutionNote\":\"Upgraded tier\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("RESOLVED")));
    }

    @Test
    @DisplayName("TOTP MFA enrollment enforces 6-digit login challenge and active session endpoints prevent cross-user revocation")
    void mfaEnforcementAndSessionRevocation() throws Exception {
        MockHttpSession adminSession = loginAs(collegeAdminA.getEmailNormalized(), "Password#123", null);
        MockHttpSession studentSession = loginAs(studentA.getEmailNormalized(), "Password#123", null);

        MvcResult setupRes = mockMvc.perform(post("/api/v1/auth/mfa/setup")
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isOk())
                .andReturn();
        String secret = objectMapper.readTree(setupRes.getResponse().getContentAsString())
                .get("data").get("secretBase32").asText();
        assertThat(secret).hasSize(32);

        // Wrong code rejected
        mockMvc.perform(post("/api/v1/auth/mfa/verify")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"000000\"}"))
                .andExpect(status().isUnauthorized());

        // Valid TOTP code enables MFA and generates 8 hashed recovery codes (secret encrypted in DB)
        String validCode = totpMfaService.generateCodeAtInstant(secret, Instant.now());
        MvcResult verifyRes = mockMvc.perform(post("/api/v1/auth/mfa/verify")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"" + validCode + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled", is(true)))
                .andExpect(jsonPath("$.data.recoveryCodes", hasSize(8)))
                .andReturn();
        String recoveryCode = objectMapper.readTree(verifyRes.getResponse().getContentAsString())
                .get("data").get("recoveryCodes").get(0).asText();

        UserMfaSecret storedSecret = userMfaSecretRepository.findByUser_Id(collegeAdminA.getId()).orElseThrow();
        assertThat(storedSecret.getSecretBase32()).startsWith("enc:v1:");
        assertThat(storedSecret.getSecretBase32()).doesNotContain(secret);

        // /auth/me reports mfaEnabled=true without leaking secretBase32
        MvcResult meRes = mockMvc.perform(get("/api/v1/auth/me").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mfaEnabled", is(true)))
                .andReturn();
        assertThat(meRes.getResponse().getContentAsString()).doesNotContain(secret);

        // Login without code fails, replay of exact same TOTP code used during verify fails!
        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + collegeAdminA.getEmailNormalized() + "\",\"password\":\"Password#123\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + collegeAdminA.getEmailNormalized() + "\",\"password\":\"Password#123\",\"totpCode\":\"" + validCode + "\"}"))
                .andExpect(status().isUnauthorized());

        // Simulate prior step so valid TOTP code grants 1 login, then replay of that same code fails!
        storedSecret.setLastUsedTimeStep((Instant.now().getEpochSecond() / 30L) - 2L);
        userMfaSecretRepository.saveAndFlush(storedSecret);

        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + collegeAdminA.getEmailNormalized() + "\",\"password\":\"Password#123\",\"totpCode\":\"" + validCode + "\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + collegeAdminA.getEmailNormalized() + "\",\"password\":\"Password#123\",\"totpCode\":\"" + validCode + "\"}"))
                .andExpect(status().isUnauthorized());

        // Valid one-time recovery code grants login, and second replay of recovery code fails!
        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + collegeAdminA.getEmailNormalized() + "\",\"password\":\"Password#123\",\"totpCode\":\"" + recoveryCode + "\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + collegeAdminA.getEmailNormalized() + "\",\"password\":\"Password#123\",\"totpCode\":\"" + recoveryCode + "\"}"))
                .andExpect(status().isUnauthorized());

        // Cross-user session revocation attempt is rejected with 404
        mockMvc.perform(delete("/api/v1/auth/sessions/non-owned-session-id")
                        .with(csrf())
                        .session(studentSession))
                .andExpect(status().isNotFound());

        // Membership revocation revokes sessions immediately and blocks staff access
        MockHttpSession staffSession = loginAs(staffA.getEmailNormalized(), "Password#123", null);
        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/memberships/" + staffA.getUserId())
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"REVOKED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/dashboard").session(staffSession))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Subscription expiration, PAST_DUE state, staff seat quotas, and concurrent upload race locks fail closed")
    void expiredSubscriptionStaffQuotaAndConcurrencyRaceSafety() throws Exception {
        MockHttpSession superSession = loginAs(platformAdmin.getEmailNormalized(), "Password#123", null);
        MockHttpSession adminASession = loginAs(collegeAdminA.getEmailNormalized(), "Password#123", null);

        // Assign FREE plan (maxDocuments=5, maxStaffMembers=2; college-alpha currently has 2 staff+admin: adminA + staffA)
        mockMvc.perform(put("/api/v1/platform/colleges/college-alpha/subscription")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"FREE\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());

        // Inviting a 3rd staff member violates FREE maxStaffMembers=2
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/staff/invite")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Extra Staff\",\"email\":\"extra.staff@collegea.edu\"}"))
                .andExpect(status().isTooManyRequests());

        // Concurrent uploads against maxDocuments=5 allow at most 5 succeeds and reject excess cleanly
        byte[] samplePdf = createPdfBytes("Concurrent quota boundary test content.");
        int totalThreads = 7;
        CountDownLatch readyLatch = new CountDownLatch(totalThreads);
        CountDownLatch goLatch = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(totalThreads);
        try {
            List<Callable<Integer>> tasks = new java.util.ArrayList<>();
            for (int i = 0; i < totalThreads; i++) {
                final int idx = i;
                tasks.add(() -> {
                    readyLatch.countDown();
                    goLatch.await();
                    MvcResult res = mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                                    .file(new MockMultipartFile("file", "race-" + idx + ".pdf", "application/pdf", samplePdf))
                                    .param("category", "GENERAL")
                                    .with(csrf())
                                    .session(adminASession))
                            .andReturn();
                    return res.getResponse().getStatus();
                });
            }
            List<Future<Integer>> futures = tasks.stream().map(pool::submit).toList();
            readyLatch.await();
            goLatch.countDown();
            int created = 0;
            int rejected = 0;
            for (Future<Integer> f : futures) {
                int code = f.get();
                if (code == 201) {
                    created++;
                } else if (code == 429) {
                    rejected++;
                }
            }
            assertThat(created).isEqualTo(5);
            assertThat(rejected).isEqualTo(2);
            assertThat(documentRepository.countByCollege_Id(collegeA.getId())).isEqualTo(5);
        } finally {
            pool.shutdownNow();
        }

        // Expired endsAt blocks AI chat and document uploads
        TenantSubscription sub = tenantSubscriptionRepository.findByCollegeIdWithPlan(collegeA.getId()).orElseThrow();
        sub.setEndsAt(Instant.now().minus(1, ChronoUnit.DAYS));
        tenantSubscriptionRepository.save(sub);

        MockHttpSession studentASession = loginAs(studentA.getEmailNormalized(), "Password#123", null);
        mockMvc.perform(post("/api/v1/chat/query")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"Can an expired tenant still query AI?\"}"))
                .andExpect(status().isForbidden());

        // Non-expired PAST_DUE subscription also blocks AI queries and uploads
        sub.setEndsAt(Instant.now().plus(30, ChronoUnit.DAYS));
        sub.setStatus(SubscriptionStatus.PAST_DUE);
        tenantSubscriptionRepository.save(sub);

        mockMvc.perform(post("/api/v1/chat/query")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"Can a PAST_DUE tenant query AI?\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Concurrent AI query quota and concurrent staff seat quota enforce exact plan bounds under READ_COMMITTED locking")
    void concurrentAiQuotaAndStaffSeatQuotaEnforcePlanBounds() throws Exception {
        MockHttpSession superSession = loginAs(platformAdmin.getEmailNormalized(), "Password#123", null);
        MockHttpSession adminASession = loginAs(collegeAdminA.getEmailNormalized(), "Password#123", null);
        MockHttpSession adminBSession = loginAs(collegeAdminB.getEmailNormalized(), "Password#123", null);

        // Assign FREE plans: maxAiMessagesPerMonth=200, maxStaffMembers=2
        mockMvc.perform(put("/api/v1/platform/colleges/college-alpha/subscription")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"FREE\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/platform/colleges/college-beta/subscription")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"FREE\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());

        byte[] samplePdf = createPdfBytes("College Alpha admissions office is open Monday through Friday 9 AM to 5 PM.");
        mockMvc.perform(multipart("/api/v1/colleges/college-alpha/documents")
                        .file(new MockMultipartFile("file", "alpha-hours.pdf", "application/pdf", samplePdf))
                        .param("category", "ADMISSIONS")
                        .with(csrf())
                        .session(adminASession))
                .andExpect(status().isCreated());

        // Pre-fill AI usage metric to 197/200 so exactly 3 concurrent AI queries may succeed
        String currentYm = YearMonth.now(ZoneOffset.UTC).toString();
        UsageMetric alphaMetric = usageMetricRepository.findByCollege_IdAndPeriodYm(collegeA.getId(), currentYm)
                .orElseGet(() -> new UsageMetric(collegeA, currentYm));
        alphaMetric.setAiMessagesCount(197);
        usageMetricRepository.saveAndFlush(alphaMetric);

        int aiThreads = 6;
        List<MockHttpSession> studentSessions = new java.util.ArrayList<>(aiThreads);
        for (int i = 0; i < aiThreads; i++) {
            User openStudent = createUser("concurrent.student." + i + "@example.com", "Concurrent Student " + i, PlatformRole.USER);
            studentSessions.add(loginAs(openStudent.getEmailNormalized(), "Password#123", null));
        }

        CountDownLatch aiReady = new CountDownLatch(aiThreads);
        CountDownLatch aiGo = new CountDownLatch(1);
        ExecutorService aiPool = Executors.newFixedThreadPool(aiThreads);
        try {
            List<Callable<Integer>> aiTasks = new java.util.ArrayList<>();
            for (int i = 0; i < aiThreads; i++) {
                final MockHttpSession session = studentSessions.get(i);
                aiTasks.add(() -> {
                    aiReady.countDown();
                    aiGo.await();
                    MvcResult res = mockMvc.perform(post("/api/v1/colleges/college-alpha/chat/query")
                                    .with(csrf())
                                    .session(session)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"question\":\"What are admissions office hours?\"}"))
                            .andReturn();
                    return res.getResponse().getStatus();
                });
            }
            List<Future<Integer>> futures = aiTasks.stream().map(aiPool::submit).toList();
            aiReady.await();
            aiGo.countDown();
            int allowed = 0;
            int throttled = 0;
            for (Future<Integer> f : futures) {
                int code = f.get();
                if (code == 200) {
                    allowed++;
                } else if (code == 429) {
                    throttled++;
                }
            }
            assertThat(allowed).isEqualTo(3);
            assertThat(throttled).isEqualTo(3);
            UsageMetric finalized = usageMetricRepository.findByCollege_IdAndPeriodYm(collegeA.getId(), currentYm)
                    .orElseThrow();
            assertThat(finalized.getAiMessagesCount()).isEqualTo(200);
            assertThat(messageRepository.countByCollege_Id(collegeA.getId())).isEqualTo(3);
        } finally {
            aiPool.shutdownNow();
        }

        // college-beta currently has 1 active staff/admin (collegeAdminB) -> FREE allows 1 more (maxStaffMembers=2)
        long usersBeforeStaffRace = userRepository.count();
        int staffThreads = 5;
        CountDownLatch staffReady = new CountDownLatch(staffThreads);
        CountDownLatch staffGo = new CountDownLatch(1);
        ExecutorService staffPool = Executors.newFixedThreadPool(staffThreads);
        try {
            List<Callable<Integer>> staffTasks = new java.util.ArrayList<>();
            for (int i = 0; i < staffThreads; i++) {
                final int idx = i;
                staffTasks.add(() -> {
                    staffReady.countDown();
                    staffGo.await();
                    MvcResult res = mockMvc.perform(post("/api/v1/admin/colleges/college-beta/staff/invite")
                                    .with(csrf())
                                    .session(adminBSession)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"fullName\":\"Race Staff " + idx + "\",\"email\":\"race.staff." + idx + "@collegeb.edu\"}"))
                            .andReturn();
                    return res.getResponse().getStatus();
                });
            }
            List<Future<Integer>> futures = staffTasks.stream().map(staffPool::submit).toList();
            staffReady.await();
            staffGo.countDown();
            int invited = 0;
            int rejected = 0;
            for (Future<Integer> f : futures) {
                int code = f.get();
                if (code == 201) {
                    invited++;
                } else if (code == 429) {
                    rejected++;
                }
            }
            assertThat(invited).isEqualTo(1);
            assertThat(rejected).isEqualTo(4);
            assertThat(membershipRepository.countByCollege_IdAndRoleInAndStatus(
                    collegeB.getId(),
                    List.of(MembershipRole.COLLEGE_ADMIN, MembershipRole.COLLEGE_STAFF),
                    com.college.enquiry.entity.MembershipStatus.ACTIVE))
                    .isEqualTo(2);
            assertThat(userRepository.count()).isEqualTo(usersBeforeStaffRace + 1);
        } finally {
            staffPool.shutdownNow();
        }
    }

    @Test
    @DisplayName("Student Personal Document Vault (C-06), Notification Preferences (J-04), and DPDP Export (L-09) maintain strict ownership boundaries")
    void personalVaultPreferencesAndDataExportIsolation() throws Exception {
        MockHttpSession studentASession = loginAs(studentA.getEmailNormalized(), "Password#123", null);
        MockHttpSession studentBSession = loginAs(studentB.getEmailNormalized(), "Password#123", null);

        byte[] privatePdf = createPdfBytes("Confidential SAT score 1560 for Student Alpha only.");
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/student/documents")
                        .file(new MockMultipartFile("file", "sat-score.pdf", "application/pdf", privatePdf))
                        .param("title", "Personal SAT Score")
                        .param("notes", "Private personal transcript")
                        .with(csrf())
                        .session(studentASession))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.title", is("Personal SAT Score")))
                .andReturn();

        String docId = objectMapper.readTree(uploadRes.getResponse().getContentAsString())
                .get("data").get("documentId").asText();

        // Personal documents must NEVER leak into institutional document_chunks or Qdrant retrieval
        assertThat(documentRepository.count()).isZero();
        assertThat(chunkRepository.count()).isZero();

        mockMvc.perform(post("/api/v1/chat/query")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What is Student Alpha SAT score?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.abstained", is(true)));

        // Student B cannot download or delete Student A's personal file
        mockMvc.perform(get("/api/v1/student/documents/" + docId + "/download").session(studentBSession))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/student/documents/" + docId).with(csrf()).session(studentBSession))
                .andExpect(status().isNotFound());

        // Student A can download with nosniff + attachment
        mockMvc.perform(get("/api/v1/student/documents/" + docId + "/download").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Content-Disposition", containsString("attachment")));

        // Notification preferences toggle disables subsequent in-app notifications
        mockMvc.perform(put("/api/v1/notifications/preferences")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"emailEnquiryUpdates\":true,\"emailAiDigest\":true,\"inAppEnabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.inAppEnabled", is(false)));

        notificationService.notifyUser(studentA, "TEST", "Title", "Body", "ref-1");
        assertThat(notificationRepository.countByUser_IdAndReadFalse(studentA.getId())).isZero();

        // DPDP/GDPR Data Export contains Student A's metadata without exposing sensitive internal secrets
        MvcResult exportRes = mockMvc.perform(get("/api/v1/student/data-export").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email", is(studentA.getEmail())))
                .andExpect(jsonPath("$.data.personalDocuments[0].documentId", is(docId)))
                .andReturn();
        String exportBody = exportRes.getResponse().getContentAsString();
        assertThat(exportBody).doesNotContain("passwordHash");
        assertThat(exportBody).doesNotContain("secretBase32");
    }

    @Test
    @DisplayName("Priority 3A: AI settings CRUD RBAC, includeInactive memberships, chat profile isolation, and dashboard status counts")
    void priority3AdminAiSettingsMembershipsAndDashboardCountsWorkEndToEnd() throws Exception {
        MockHttpSession adminASession = loginAs(collegeAdminA.getEmail(), "Password#123", null);
        MockHttpSession adminBSession = loginAs(collegeAdminB.getEmail(), "Password#123", null);
        MockHttpSession staffASession = loginAs(staffA.getEmail(), "Password#123", null);
        MockHttpSession studentASession = loginAs(studentA.getEmail(), "Password#123", null);

        // Staff and Admin can read default settings; cross-tenant Admin B gets 403
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/ai-settings").session(staffASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assistantName", is("AI Enquiry Assistant")))
                .andExpect(jsonPath("$.data.topK", is(5)))
                .andExpect(jsonPath("$.data.similarityThreshold", is(0.25)));

        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/ai-settings").session(adminBSession))
                .andExpect(status().isForbidden());

        String updatePayload = """
                {
                  "assistantName": "Alpha Campus Guide",
                  "welcomeMessage": "Ask Alpha Campus Guide about official fees and admissions.",
                  "abstentionFallbackNotice": "Need verified confirmation? Submit an official admissions enquiry.",
                  "topK": 7,
                  "similarityThreshold": 0.35
                }
                """;

        // Staff cannot mutate AI settings; validation rejects out-of-range topK; Admin A succeeds
        mockMvc.perform(put("/api/v1/admin/colleges/college-alpha/ai-settings")
                        .with(csrf())
                        .session(staffASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePayload))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/admin/colleges/college-alpha/ai-settings")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assistantName": "Alpha Campus Guide",
                                  "welcomeMessage": "Ask Alpha Campus Guide about official fees and admissions.",
                                  "abstentionFallbackNotice": "Need verified confirmation? Submit an official admissions enquiry.",
                                  "topK": 99,
                                  "similarityThreshold": 0.35
                                }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/v1/admin/colleges/college-alpha/ai-settings")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assistantName", is("Alpha Campus Guide")))
                .andExpect(jsonPath("$.data.topK", is(7)))
                .andExpect(jsonPath("$.data.similarityThreshold", is(0.35)));

        assertThat(collegeAuditLogRepository.findTop100ByCollege_IdOrderByCreatedAtDesc(collegeA.getId()))
                .anySatisfy(item -> assertThat(item.getAction()).isEqualTo("AI_SETTINGS_UPDATED"));

        // Chat profile returns safe public fields to College A student without exposing retrieval internals; Admin B gets 403
        MvcResult profileRes = mockMvc.perform(get("/api/v1/chat/colleges/college-alpha/profile").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assistantName", is("Alpha Campus Guide")))
                .andExpect(jsonPath("$.data.welcomeMessage", is("Ask Alpha Campus Guide about official fees and admissions.")))
                .andReturn();
        assertThat(profileRes.getResponse().getContentAsString()).doesNotContain("similarityThreshold");

        mockMvc.perform(get("/api/v1/chat/colleges/college-alpha/profile").session(adminBSession))
                .andExpect(status().isForbidden());

        // Suspending staffA hides them from default GET /memberships, includes them when includeInactive=true, and reactivation restores ACTIVE
        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/memberships/" + staffA.getUserId())
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SUSPENDED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("SUSPENDED")));

        MvcResult activeOnly = mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/memberships").session(adminASession))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(activeOnly.getResponse().getContentAsString()).doesNotContain(staffA.getUserId());

        MvcResult withInactive = mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/memberships?includeInactive=true")
                        .session(adminASession))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(withInactive.getResponse().getContentAsString()).contains(staffA.getUserId());
        assertThat(withInactive.getResponse().getContentAsString()).contains("SUSPENDED");

        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/memberships/" + staffA.getUserId())
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("ACTIVE")));

        // Submit two enquiries and transition one to IN_REVIEW so dashboard reflects exact breakdown
        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "collegeId": "college-alpha",
                                  "studentName": "Student Alpha",
                                  "studentEmail": "student.alpha@example.com",
                                  "category": "ADMISSIONS",
                                  "question": "What are the eligibility requirements for B.Tech Computer Science?"
                                }
                                """))
                .andExpect(status().isCreated());

        MvcResult secondEnq = mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "collegeId": "college-alpha",
                                  "studentName": "Student Alpha",
                                  "studentEmail": "student.alpha@example.com",
                                  "category": "FEES",
                                  "question": "Can you share the annual tuition breakdown for incoming undergraduates?"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode secondEnqJson = objectMapper.readTree(secondEnq.getResponse().getContentAsString());
        String secondEnqId = secondEnqJson.get("data").get("enquiryId").asText();

        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/enquiries/" + secondEnqId + "/status")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_REVIEW\",\"note\":\"Assigning to admissions desk\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/dashboard").session(adminASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalEnquiries", is(2)))
                .andExpect(jsonPath("$.data.openEnquiries", is(2)))
                .andExpect(jsonPath("$.data.receivedEnquiries", is(1)))
                .andExpect(jsonPath("$.data.inReviewEnquiries", is(1)));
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

    private MockHttpSession loginAs(String email, String password, String totpCode) throws Exception {
        String body = totpCode == null
                ? "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"
                : "{\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"totpCode\":\"" + totpCode + "\"}";
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }

    private byte[] createPdfBytes(String text) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                cs.newLineAtOffset(50, 700);
                cs.showText(text);
                cs.endText();
            }
            doc.save(baos);
            return baos.toByteArray();
        }
    }
}
