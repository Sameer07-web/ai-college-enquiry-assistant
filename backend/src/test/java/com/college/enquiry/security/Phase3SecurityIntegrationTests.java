package com.college.enquiry.security;

import com.college.enquiry.dto.EnquiryRequest;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.EnquiryEntity;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.repository.VerificationTokenRepository;
import com.college.enquiry.service.CollegeMembershipService;
import com.college.enquiry.service.CollegeService;
import com.college.enquiry.service.EnquiryService;
import com.college.enquiry.tenant.CollegeTenant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Phase3SecurityIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private CollegeMembershipRepository membershipRepository;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private VerificationTokenRepository verificationTokenRepository;

    @Autowired
    private CollegeService collegeService;

    @Autowired
    private CollegeMembershipService membershipService;

    @Autowired
    private EnquiryService enquiryService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private TrackingTokenService trackingTokenService;

    @Autowired
    private RateLimitService rateLimitService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User studentA;
    private User studentB;
    private User staffA;
    private User adminA;
    private User superAdmin;
    private College collegeA;
    private College collegeB;

    @BeforeEach
    void setupFixtures() {
        rateLimitService.clearAll();
        verificationTokenRepository.deleteAllInBatch();
        enquiryRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();

        collegeA = collegeService.createCollege("college-alpha", "College Alpha");
        collegeB = collegeService.createCollege("college-beta", "College Beta");

        studentA = createUser("student.a@example.com", "Student A", PlatformRole.USER, true);
        studentB = createUser("student.b@example.com", "Student B", PlatformRole.USER, true);
        staffA = createUser("staff.a@college-alpha.edu", "Staff Alpha", PlatformRole.USER, true);
        adminA = createUser("admin.a@college-alpha.edu", "Admin Alpha", PlatformRole.USER, true);
        superAdmin = createUser("super@platform.test", "Super Admin", PlatformRole.PLATFORM_ADMIN, true);

        membershipService.assignMembership(staffA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_STAFF);
        membershipService.assignMembership(adminA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_ADMIN);
    }

    @Test
    @DisplayName("Registration hashes password with BCrypt, ignores privileged role injection, and prevents duplicate email")
    void shouldRegisterStudentSecurelyAndRejectDuplicates() throws Exception {
        String registerPayload = """
                {
                    "fullName": "New Student",
                    "email": "New.Student@Example.com",
                    "password": "StrongPassword#2026",
                    "platformRole": "PLATFORM_ADMIN"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/register")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.email", is("new.student@example.com")))
                .andExpect(jsonPath("$.data.platformRole", is("USER")))
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist());

        User saved = userRepository.findByEmailNormalized("new.student@example.com").orElseThrow();
        assertThat(saved.getPlatformRole()).isEqualTo(PlatformRole.USER);
        assertThat(saved.getPasswordHash()).isNotEqualTo("StrongPassword#2026");
        assertThat(passwordEncoder.matches("StrongPassword#2026", saved.getPasswordHash())).isTrue();

        // Duplicate email rejected with 409
        mockMvc.perform(post("/api/v1/auth/register")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("Login creates session, /auth/me returns safe user info, and logout invalidates session (Mandatory #10)")
    void shouldLoginFetchMeAndInvalidateSessionOnLogout() throws Exception {
        MockHttpSession session = loginAs(studentA.getEmailNormalized(), "Password#123");

        mockMvc.perform(get("/api/v1/auth/me").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.userId", is(studentA.getUserId())))
                .andExpect(jsonPath("$.data.email", is(studentA.getEmailNormalized())))
                .andExpect(jsonPath("$.data.platformRole", is("USER")))
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist());

        // Logout invalidates session
        mockMvc.perform(post("/api/v1/auth/logout").with(csrf()).session(session))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/auth/me").session(session))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Login prevents account enumeration, handles disabled accounts, and throttles repeated failures")
    void shouldPreventEnumerationAndThrottleLoginFailures() throws Exception {
        // Non-existent email vs wrong password return identical generic message
        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@example.com\",\"password\":\"Wrong#123\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message", is("Invalid email or password")));

        User disabledUser = createUser("disabled@example.com", "Disabled", PlatformRole.USER, false);
        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + disabledUser.getEmail() + "\",\"password\":\"Password#123\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message", is("Invalid email or password")));

        // 5 failed attempts allowed, 6th throttled with 429
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"" + studentA.getEmail() + "\",\"password\":\"Wrong#123\"}"))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + studentA.getEmail() + "\",\"password\":\"Password#123\"}"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("Mandatory #1 & #6: Student A cannot access Student B's enquiry; unauthenticated user cannot access details")
    void shouldEnforceStudentOwnershipAndBlockUnauthenticatedGet() throws Exception {
        var studentBEnquiry = enquiryService.submitEnquiry(
                new EnquiryRequest(
                        collegeA.getCollegeId(),
                        "Student B",
                        studentB.getEmail(),
                        "ADMISSIONS",
                        "Question owned strictly by Student B"
                ),
                new UserPrincipal(studentB)
        );

        // Mandatory #6: Unauthenticated user cannot access GET /api/v1/enquiries/{id}
        mockMvc.perform(get("/api/v1/enquiries/" + studentBEnquiry.getEnquiryId())
                        .header(CollegeTenant.TENANT_HEADER, collegeA.getCollegeId()))
                .andExpect(status().isUnauthorized());

        MockHttpSession sessionA = loginAs(studentA.getEmailNormalized(), "Password#123");

        // Mandatory #1: Student A cannot access Student B's enquiry via /student/enquiries or /enquiries/{id}
        mockMvc.perform(get("/api/v1/student/enquiries/" + studentBEnquiry.getEnquiryId())
                        .session(sessionA))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/enquiries/" + studentBEnquiry.getEnquiryId())
                        .header(CollegeTenant.TENANT_HEADER, collegeA.getCollegeId())
                        .session(sessionA))
                .andExpect(status().isNotFound());

        // Student B can access their own enquiry
        MockHttpSession sessionB = loginAs(studentB.getEmailNormalized(), "Password#123");
        mockMvc.perform(get("/api/v1/student/enquiries")
                        .session(sessionB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].enquiryId", is(studentBEnquiry.getEnquiryId())));
    }

    @Test
    @DisplayName("Mandatory #2, #3, #5, #7, #8: Cross-tenant staff/admin access, header spoofing, and inactive memberships are rejected")
    void shouldEnforceTenantIsolationAcrossStaffAdminAndMembershipStatus() throws Exception {
        var alphaEnquiry = enquiryService.submitEnquiry(
                new EnquiryRequest(collegeA.getCollegeId(), "S1", "s1@example.com", "FEES", "Alpha fee question?"),
                new UserPrincipal(studentA)
        );
        var betaEnquiry = enquiryService.submitEnquiry(
                new EnquiryRequest(collegeB.getCollegeId(), "S2", "s2@example.com", "FEES", "Beta fee question?"),
                new UserPrincipal(studentB)
        );

        MockHttpSession staffASession = loginAs(staffA.getEmailNormalized(), "Password#123");
        MockHttpSession adminASession = loginAs(adminA.getEmailNormalized(), "Password#123");

        // Staff A can access College Alpha
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries").session(staffASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)));

        // Mandatory #2 & #8: Staff A cannot access College Beta enquiries or Beta enquiry ID
        mockMvc.perform(get("/api/v1/admin/colleges/college-beta/enquiries").session(staffASession))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries/" + betaEnquiry.getEnquiryId())
                        .session(staffASession))
                .andExpect(status().isNotFound());

        // Mandatory #5: Spoofing X-College-Id header to college-beta cannot leak Beta's enquiry
        mockMvc.perform(get("/api/v1/enquiries/" + betaEnquiry.getEnquiryId())
                        .header(CollegeTenant.TENANT_HEADER, "college-beta")
                        .session(staffASession))
                .andExpect(status().isNotFound());

        // Mandatory #3: Admin A cannot manage College Beta
        mockMvc.perform(get("/api/v1/admin/colleges/college-beta/memberships").session(adminASession))
                .andExpect(status().isForbidden());

        // College Admin cannot assign COLLEGE_ADMIN role
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/memberships")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":\"" + studentA.getUserId() + "\",\"role\":\"COLLEGE_ADMIN\"}"))
                .andExpect(status().isForbidden());

        // College Admin CAN assign COLLEGE_STAFF in their own college
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/memberships")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":\"" + studentA.getUserId() + "\",\"role\":\"COLLEGE_STAFF\"}"))
                .andExpect(status().isCreated());

        // Mandatory #7: Suspended/revoked membership immediately blocks access
        membershipService.updateMembershipStatus(
                staffA.getUserId(), collegeA.getCollegeId(), MembershipStatus.SUSPENDED);
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries/" + alphaEnquiry.getEnquiryId())
                        .session(staffASession))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Mandatory #4: Ordinary users and college admins cannot access SUPER_ADMIN endpoints or self-promote")
    void shouldIsolatePlatformSuperAdminPrivileges() throws Exception {
        MockHttpSession studentSession = loginAs(studentA.getEmailNormalized(), "Password#123");
        MockHttpSession adminSession = loginAs(adminA.getEmailNormalized(), "Password#123");
        MockHttpSession superSession = loginAs(superAdmin.getEmailNormalized(), "Password#123");

        mockMvc.perform(post("/api/v1/platform/colleges")
                        .with(csrf())
                        .session(studentSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":\"college-gamma\",\"name\":\"College Gamma\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/platform/colleges")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":\"college-gamma\",\"name\":\"College Gamma\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/platform/colleges")
                        .with(csrf())
                        .session(superSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":\"college-gamma\",\"name\":\"College Gamma\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.collegeId", is("college-gamma")));

        // Verify college_fk_id is populated when submitting to an existing active college
        var savedGammaEnquiry = enquiryService.submitEnquiry(
                new EnquiryRequest("college-gamma", "Tester", "tester@example.com", "GENERAL", "Does college_fk_id populate?"),
                new UserPrincipal(studentA)
        );
        EnquiryEntity entity = enquiryRepository.findByEnquiryIdAndCollegeId(
                savedGammaEnquiry.getEnquiryId(), "college-gamma").orElseThrow();
        assertThat(entity.getCollege()).isNotNull();
        Long expectedCollegeFkId = collegeRepository.findByCollegeId("college-gamma").orElseThrow().getId();
        Long actualCollegeFkId = jdbcTemplate.queryForObject(
                "SELECT college_fk_id FROM enquiries WHERE enquiry_id = ?",
                Long.class,
                savedGammaEnquiry.getEnquiryId()
        );
        assertThat(actualCollegeFkId).isEqualTo(expectedCollegeFkId);

        // Inactive college rejects new enquiry submission
        collegeService.updateStatus("college-gamma", CollegeStatus.INACTIVE);
        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "collegeId": "college-gamma",
                                    "studentName": "Tester",
                                    "studentEmail": "tester@example.com",
                                    "category": "GENERAL",
                                    "question": "Can I submit to an inactive college?"
                                }
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Mandatory #9: Tracking endpoint verifies 256-bit token hash, hides PII, and prevents enumeration")
    void shouldVerifyTrackingTokenPrivatelyAndPreventEnumeration() throws Exception {
        String rawToken = trackingTokenService.generateToken();
        EnquiryEntity entity = new EnquiryEntity(
                UUID.randomUUID().toString(),
                collegeA.getCollegeId(),
                "Hidden Student Name",
                "hidden.email@example.com",
                "ADMISSIONS",
                "Hidden private question text",
                "RECEIVED",
                Instant.now()
        );
        entity.setCollege(collegeA);
        entity.setTrackingTokenHash(trackingTokenService.hashToken(rawToken));
        entity.setTrackingTokenExpiresAt(Instant.now().plus(30, ChronoUnit.DAYS));
        enquiryRepository.save(entity);

        // Valid token returns privacy-minimized response (zero PII)
        mockMvc.perform(post("/api/v1/enquiries/track")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "enquiryId": "%s",
                                    "collegeId": "college-alpha",
                                    "trackingToken": "%s"
                                }
                                """.formatted(entity.getEnquiryId(), rawToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enquiryId", is(entity.getEnquiryId())))
                .andExpect(jsonPath("$.data.status", is("RECEIVED")))
                .andExpect(jsonPath("$.data.studentEmail").doesNotExist())
                .andExpect(jsonPath("$.data.studentName").doesNotExist())
                .andExpect(jsonPath("$.data.question").doesNotExist());

        // Wrong token vs non-existent enquiryId return identical 404 non-enumerating response
        String wrongToken = trackingTokenService.generateToken();
        MvcResult wrongTokenRes = mockMvc.perform(post("/api/v1/enquiries/track")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "enquiryId": "%s",
                                    "collegeId": "college-alpha",
                                    "trackingToken": "%s"
                                }
                                """.formatted(entity.getEnquiryId(), wrongToken)))
                .andExpect(status().isNotFound())
                .andReturn();

        MvcResult missingIdRes = mockMvc.perform(post("/api/v1/enquiries/track")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "enquiryId": "%s",
                                    "collegeId": "college-alpha",
                                    "trackingToken": "%s"
                                }
                                """.formatted(UUID.randomUUID(), wrongToken)))
                .andExpect(status().isNotFound())
                .andReturn();

        assertThat(objectMapper.readTree(wrongTokenRes.getResponse().getContentAsString()).path("message").asString())
                .isEqualTo(objectMapper.readTree(missingIdRes.getResponse().getContentAsString()).path("message").asString());
    }

    @Test
    @DisplayName("CSRF protection rejects state-changing POST without CSRF token")
    void shouldRejectPostWithoutCsrfToken() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"student.a@example.com\",\"password\":\"Password#123\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Login rotates pre-existing session ID to prevent session fixation")
    void shouldRotateSessionIdOnLoginToPreventSessionFixation() throws Exception {
        MockHttpSession preLoginSession = new MockHttpSession();
        String originalSessionId = preLoginSession.getId();

        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .session(preLoginSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + studentA.getEmailNormalized() + "\",\"password\":\"Password#123\"}"))
                .andExpect(status().isOk())
                .andReturn();

        String postLoginSessionId = result.getRequest().getSession(false).getId();
        assertThat(postLoginSessionId).isNotEqualTo(originalSessionId);
    }

    @Test
    @DisplayName("Tracking rate-limits repeated attempts, ignores spoofed X-Forwarded-For, and rejects expired/revoked tokens")
    void shouldRateLimitTrackingAndRejectExpiredOrRevokedTokens() throws Exception {
        String expiredToken = trackingTokenService.generateToken();
        EnquiryEntity expiredEntity = new EnquiryEntity(
                UUID.randomUUID().toString(),
                collegeA.getCollegeId(),
                "Expired Student",
                "expired@example.com",
                "ADMISSIONS",
                "Expired token question",
                "RECEIVED",
                Instant.now()
        );
        expiredEntity.setCollege(collegeA);
        expiredEntity.setTrackingTokenHash(trackingTokenService.hashToken(expiredToken));
        expiredEntity.setTrackingTokenExpiresAt(Instant.now().minus(1, ChronoUnit.HOURS));
        enquiryRepository.save(expiredEntity);

        mockMvc.perform(post("/api/v1/enquiries/track")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "enquiryId": "%s",
                                    "collegeId": "college-alpha",
                                    "trackingToken": "%s"
                                }
                                """.formatted(expiredEntity.getEnquiryId(), expiredToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", is("Enquiry not found")));

        // 9 more attempts (total 10) allowed, 11th throttled even with spoofed X-Forwarded-For
        for (int i = 0; i < 9; i++) {
            mockMvc.perform(post("/api/v1/enquiries/track")
                            .with(csrf())
                            .header("X-Forwarded-For", "203.0.113." + (i + 1))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                        "enquiryId": "%s",
                                        "collegeId": "college-alpha",
                                        "trackingToken": "%s"
                                    }
                                    """.formatted(expiredEntity.getEnquiryId(), expiredToken)))
                    .andExpect(status().isNotFound());
        }

        mockMvc.perform(post("/api/v1/enquiries/track")
                        .with(csrf())
                        .header("X-Forwarded-For", "203.0.113.250")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "enquiryId": "%s",
                                    "collegeId": "college-alpha",
                                    "trackingToken": "%s"
                                }
                                """.formatted(expiredEntity.getEnquiryId(), expiredToken)))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("Concurrent requests across different tenant sessions never leak tenant data")
    void shouldIsolateConcurrentTenantRequestsWithoutCrossTalk() throws Exception {
        User staffB = createUser("staff.b@college-beta.edu", "Staff Beta", PlatformRole.USER, true);
        membershipService.assignMembership(staffB.getUserId(), collegeB.getCollegeId(), MembershipRole.COLLEGE_STAFF);

        var alphaEnquiry = enquiryService.submitEnquiry(
                new EnquiryRequest(collegeA.getCollegeId(), "Alpha Student", "alpha@example.com", "FEES", "Alpha concurrent test"),
                new UserPrincipal(studentA)
        );
        var betaEnquiry = enquiryService.submitEnquiry(
                new EnquiryRequest(collegeB.getCollegeId(), "Beta Student", "beta@example.com", "HOSTEL", "Beta concurrent test"),
                new UserPrincipal(studentB)
        );

        MockHttpSession staffASession = loginAs(staffA.getEmailNormalized(), "Password#123");
        MockHttpSession staffBSession = loginAs(staffB.getEmailNormalized(), "Password#123");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Callable<String> callAlpha = () -> mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries")
                            .session(staffASession))
                    .andExpect(status().isOk())
                    .andReturn()
                    .getResponse()
                    .getContentAsString();
            Callable<String> callBeta = () -> mockMvc.perform(get("/api/v1/admin/colleges/college-beta/enquiries")
                            .session(staffBSession))
                    .andExpect(status().isOk())
                    .andReturn()
                    .getResponse()
                    .getContentAsString();

            Future<String> alphaFuture = pool.submit(callAlpha);
            Future<String> betaFuture = pool.submit(callBeta);

            String alphaBody = alphaFuture.get();
            String betaBody = betaFuture.get();

            assertThat(alphaBody).contains(alphaEnquiry.getEnquiryId()).doesNotContain(betaEnquiry.getEnquiryId());
            assertThat(betaBody).contains(betaEnquiry.getEnquiryId()).doesNotContain(alphaEnquiry.getEnquiryId());
        } finally {
            pool.shutdownNow();
        }
    }

    private User createUser(String email, String fullName, PlatformRole role, boolean enabled) {
        User u = new User(
                UUID.randomUUID().toString(),
                email,
                email.toLowerCase(),
                fullName,
                role,
                enabled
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
