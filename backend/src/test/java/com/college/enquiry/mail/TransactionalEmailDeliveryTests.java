package com.college.enquiry.mail;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.NotificationPreference;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.CollegeAuditLogRepository;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.EnquiryResponseRepository;
import com.college.enquiry.repository.EnquiryStatusHistoryRepository;
import com.college.enquiry.repository.NotificationPreferenceRepository;
import com.college.enquiry.repository.NotificationRepository;
import com.college.enquiry.repository.TenantSubscriptionRepository;
import com.college.enquiry.repository.UsageMetricRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.repository.VerificationTokenRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.service.CollegeMembershipService;
import com.college.enquiry.service.CollegeService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.mail.enabled=true")
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class TransactionalEmailDeliveryTests {

    private static final Pattern HASH_TOKEN_PATTERN = Pattern.compile("#token=([A-Za-z0-9_-]{43})");
    private static final Pattern TRACKING_TOKEN_PATTERN = Pattern.compile("Private Tracking Token:\\s*([A-Za-z0-9_-]{43})");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JavaMailSender javaMailSender;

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
    private EnquiryResponseRepository enquiryResponseRepository;

    @Autowired
    private EnquiryStatusHistoryRepository statusHistoryRepository;

    @Autowired
    private VerificationTokenRepository verificationTokenRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private NotificationPreferenceRepository preferenceRepository;

    @Autowired
    private CollegeAuditLogRepository collegeAuditLogRepository;

    @Autowired
    private TenantSubscriptionRepository subscriptionRepository;

    @Autowired
    private UsageMetricRepository usageMetricRepository;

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
    private User platformAdmin;
    private User collegeAdminA;
    private User staffA;

    @BeforeEach
    void setupFixtures() {
        Mockito.reset(javaMailSender);
        rateLimitService.clearAll();
        cleanupDatabase();

        collegeA = collegeService.createCollege("college-alpha", "College Alpha");
        platformAdmin = createUser("platform.mail@example.com", "Platform Admin", PlatformRole.PLATFORM_ADMIN, true);
        collegeAdminA = createUser("admin.alpha@collegea.edu", "Admin Alpha", PlatformRole.USER, true);
        staffA = createUser("staff.alpha@collegea.edu", "Staff Alpha", PlatformRole.USER, true);

        membershipService.assignMembership(collegeAdminA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_ADMIN);
        membershipService.assignMembership(staffA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_STAFF);
    }

    @AfterEach
    void cleanupFixtures() {
        Mockito.reset(javaMailSender);
        rateLimitService.clearAll();
        cleanupDatabase();
    }

    @Test
    @DisplayName("Verification, resend-verification, password reset, and anonymous tracking emails deliver usable tokens without logging plaintext secrets")
    void shouldDeliverVerificationResetAndAnonymousTrackingTokensWithoutLoggingSecrets(CapturedOutput logs)
            throws Exception {
        // 1. Register triggers EMAIL_VERIFICATION post-commit email
        mockMvc.perform(post("/api/v1/auth/register")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Priya Nair",
                                  "email": "priya.nair@example.com",
                                  "password": "Password#123"
                                }
                                """))
                .andExpect(status().isCreated());

        ArgumentCaptor<SimpleMailMessage> regCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(javaMailSender, timeout(3000).times(1)).send(regCaptor.capture());
        SimpleMailMessage regMail = regCaptor.getValue();
        assertThat(regMail.getTo()).containsExactly("priya.nair@example.com");
        String firstVerifyToken = extractMatch(HASH_TOKEN_PATTERN, regMail.getText());
        assertThat(logs.getAll()).doesNotContain(firstVerifyToken);

        // 2. Resend invalidates older token and dispatches new token
        Mockito.reset(javaMailSender);
        mockMvc.perform(post("/api/v1/auth/resend-verification")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"priya.nair@example.com\"}"))
                .andExpect(status().isOk());

        ArgumentCaptor<SimpleMailMessage> resendCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(javaMailSender, timeout(3000).times(1)).send(resendCaptor.capture());
        String secondVerifyToken = extractMatch(HASH_TOKEN_PATTERN, resendCaptor.getValue().getText());
        assertThat(secondVerifyToken).isNotEqualTo(firstVerifyToken);
        assertThat(logs.getAll()).doesNotContain(secondVerifyToken);

        // Old token rejected, new token verifies account
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + firstVerifyToken + "\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + secondVerifyToken + "\"}"))
                .andExpect(status().isOk());

        // 3. Forgot password dispatches reset email and allows resetting password
        Mockito.reset(javaMailSender);
        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"priya.nair@example.com\"}"))
                .andExpect(status().isOk());

        ArgumentCaptor<SimpleMailMessage> resetCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(javaMailSender, timeout(3000).times(1)).send(resetCaptor.capture());
        String resetToken = extractMatch(HASH_TOKEN_PATTERN, resetCaptor.getValue().getText());
        assertThat(logs.getAll()).doesNotContain(resetToken);

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + resetToken + "\",\"newPassword\":\"NewPassword#456\"}"))
                .andExpect(status().isOk());

        loginAs("priya.nair@example.com", "NewPassword#456");

        // 4. Anonymous enquiry dispatches tracking token (never in URL query string), accepted by /track
        Mockito.reset(javaMailSender);
        MvcResult anonEnquiry = mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "collegeId": "college-alpha",
                                  "studentName": "Anonymous Applicant",
                                  "studentEmail": "anon.applicant@example.com",
                                  "category": "ADMISSIONS",
                                  "question": "When do B.Tech lateral entry admissions open for 2026?"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        String enquiryId = objectMapper.readTree(anonEnquiry.getResponse().getContentAsString())
                .path("data").path("enquiryId").asString();
        assertThat(anonEnquiry.getResponse().getContentAsString()).doesNotContain("trackingToken");

        ArgumentCaptor<SimpleMailMessage> trackCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(javaMailSender, timeout(3000).times(1)).send(trackCaptor.capture());
        SimpleMailMessage trackMail = trackCaptor.getValue();
        assertThat(trackMail.getTo()).containsExactly("anon.applicant@example.com");
        assertThat(trackMail.getText()).contains("enquiryId=" + enquiryId);
        assertThat(trackMail.getText()).doesNotContain("trackingToken=");
        String trackingToken = extractMatch(TRACKING_TOKEN_PATTERN, trackMail.getText());
        assertThat(logs.getAll()).doesNotContain(trackingToken);

        mockMvc.perform(post("/api/v1/enquiries/track")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "enquiryId": "%s",
                                  "collegeId": "college-alpha",
                                  "trackingToken": "%s"
                                }
                                """.formatted(enquiryId, trackingToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("RECEIVED")));
    }

    @Test
    @DisplayName("Staff invite sends onboarding email only on commit, and enquiry replies honor emailEnquiryUpdates preference")
    void shouldHonorCommitBoundaryOnStaffInviteAndEmailPreferencesOnReplies(CapturedOutput logs)
            throws Exception {
        MockHttpSession superSession = loginAs(platformAdmin.getEmailNormalized(), "Password#123");
        MockHttpSession adminSession = loginAs(collegeAdminA.getEmailNormalized(), "Password#123");

        // 1. Invite new staff when FREE quota (maxStaffMembers=2) is already full (adminA + staffA = 2) -> rolls back -> NO email!
        mockMvc.perform(put("/api/v1/platform/colleges/college-alpha/subscription")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"FREE\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());

        Mockito.reset(javaMailSender);
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/staff/invite")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Blocked Staff\",\"email\":\"blocked.staff@collegea.edu\"}"))
                .andExpect(status().isTooManyRequests());

        Thread.sleep(250);
        verify(javaMailSender, never()).send(any(SimpleMailMessage.class));

        // 2. Upgrade to PRO (maxStaffMembers=15) -> Invite succeeds and sends onboarding token that verifies + activates password
        mockMvc.perform(put("/api/v1/platform/colleges/college-alpha/subscription")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"PRO\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());

        Mockito.reset(javaMailSender);
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/staff/invite")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Counselor Two\",\"email\":\"counselor.two@collegea.edu\"}"))
                .andExpect(status().isCreated());

        ArgumentCaptor<SimpleMailMessage> inviteCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(javaMailSender, timeout(3000).times(1)).send(inviteCaptor.capture());
        String inviteToken = extractMatch(HASH_TOKEN_PATTERN, inviteCaptor.getValue().getText());
        assertThat(logs.getAll()).doesNotContain(inviteToken);

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + inviteToken + "\",\"newPassword\":\"StaffPass#789\"}"))
                .andExpect(status().isOk());
        loginAs("counselor.two@collegea.edu", "StaffPass#789");

        // 3. Notification preference honor on enquiry replies (INTERNAL_NOTE never emailed; PUBLIC respects preference)
        User student = createUser("student.pref@example.com", "Pref Student", PlatformRole.USER, true);
        MockHttpSession studentSession = loginAs(student.getEmailNormalized(), "Password#123");

        MvcResult studentEnquiryRes = mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .session(studentSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "collegeId": "college-alpha",
                                  "studentName": "Pref Student",
                                  "studentEmail": "student.pref@example.com",
                                  "category": "FEES",
                                  "question": "Can tuition fees be paid in semester installments?"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String studentEnquiryId = objectMapper.readTree(studentEnquiryRes.getResponse().getContentAsString())
                .path("data").path("enquiryId").asString();

        Mockito.reset(javaMailSender);
        // INTERNAL_NOTE sends zero emails
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/enquiries/" + studentEnquiryId + "/responses")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"responseType\":\"INTERNAL_NOTE\",\"body\":\"Verify installment eligibility with finance\"}"))
                .andExpect(status().isCreated());
        Thread.sleep(250);
        verify(javaMailSender, never()).send(any(SimpleMailMessage.class));

        // PUBLIC reply with default emailEnquiryUpdates=true sends update email
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/enquiries/" + studentEnquiryId + "/responses")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"responseType\":\"PUBLIC\",\"body\":\"Yes, two installments are supported.\"}"))
                .andExpect(status().isCreated());
        verify(javaMailSender, timeout(3000).atLeastOnce()).send(any(SimpleMailMessage.class));

        // Disable emailEnquiryUpdates -> subsequent PUBLIC reply does not email
        NotificationPreference pref = preferenceRepository.findByUser_Id(student.getId())
                .orElseGet(() -> new NotificationPreference(student));
        pref.setEmailEnquiryUpdates(false);
        preferenceRepository.saveAndFlush(pref);

        Mockito.reset(javaMailSender);
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/enquiries/" + studentEnquiryId + "/responses")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"responseType\":\"PUBLIC\",\"body\":\"Second public clarification.\"}"))
                .andExpect(status().isCreated());
        Thread.sleep(250);
        verify(javaMailSender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    @DisplayName("NoOp fallback and TransactionalEmailService masking redact email addresses and tokens safely")
    void shouldMaskEmailsSanitizeHeadersAndRedactTokensInNoOpService() {
        assertThat(TransactionalEmailService.maskEmail("arjun.kumar@example.com")).isEqualTo("a***@example.com");
        assertThat(TransactionalEmailService.sanitizeHeader("Hello\r\nBcc: evil@attacker.com"))
                .doesNotContain("\r")
                .doesNotContain("\n");

        TransactionalEmailEvent evt = TransactionalEmailEvent.passwordReset(
                "arjun.kumar@example.com", "Arjun Kumar", "SECRET_RAW_RESET_TOKEN_VALUE_1234567890123456");
        assertThat(evt.toString()).doesNotContain("SECRET_RAW_RESET_TOKEN_VALUE");
        assertThat(evt.toString()).contains("a***@example.com");

        Logger logger = (Logger) LoggerFactory.getLogger(NoOpTransactionalEmailService.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        try {
            new NoOpTransactionalEmailService().send(evt);
            List<String> messages = appender.list.stream().map(ILoggingEvent::getFormattedMessage).toList();
            assertThat(messages).anySatisfy(msg -> {
                assertThat(msg).contains("a***@example.com");
                assertThat(msg).doesNotContain("SECRET_RAW_RESET_TOKEN_VALUE");
            });
        } finally {
            logger.detachAppender(appender);
        }
    }

    private static String extractMatch(Pattern pattern, String text) {
        assertThat(text).isNotNull();
        Matcher matcher = pattern.matcher(text);
        assertThat(matcher.find()).as("Expected pattern %s in email body", pattern.pattern()).isTrue();
        return matcher.group(1);
    }

    private User createUser(String email, String fullName, PlatformRole role, boolean verified) {
        User u = new User(
                UUID.randomUUID().toString(),
                email,
                email.toLowerCase(),
                fullName,
                role,
                true
        );
        u.setPasswordHash(passwordEncoder.encode("Password#123"));
        u.setEmailVerified(verified);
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

    private void cleanupDatabase() {
        jdbcTemplate.update("DELETE FROM SPRING_SESSION");
        preferenceRepository.deleteAllInBatch();
        notificationRepository.deleteAllInBatch();
        verificationTokenRepository.deleteAllInBatch();
        statusHistoryRepository.deleteAllInBatch();
        enquiryResponseRepository.deleteAllInBatch();
        enquiryRepository.deleteAllInBatch();
        collegeAuditLogRepository.deleteAllInBatch();
        usageMetricRepository.deleteAllInBatch();
        subscriptionRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
    }
}
