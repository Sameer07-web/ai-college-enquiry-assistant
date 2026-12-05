package com.college.enquiry.phase4;

import com.college.enquiry.dto.EnquiryRequest;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.EnquiryResponseRepository;
import com.college.enquiry.repository.EnquiryStatusHistoryRepository;
import com.college.enquiry.repository.NotificationRepository;
import com.college.enquiry.repository.SavedCollegeRepository;
import com.college.enquiry.repository.StudentProfileRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.repository.VerificationTokenRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.CollegeMembershipService;
import com.college.enquiry.service.CollegeService;
import com.college.enquiry.service.EnquiryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Phase4WorkflowAndPortalIntegrationTests {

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
    private EnquiryResponseRepository enquiryResponseRepository;

    @Autowired
    private EnquiryStatusHistoryRepository statusHistoryRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private SavedCollegeRepository savedCollegeRepository;

    @Autowired
    private StudentProfileRepository studentProfileRepository;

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
    private RateLimitService rateLimitService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private College collegeA;
    private College collegeB;
    private User studentA;
    private User studentB;
    private User staffA;
    private User staffB;
    private User adminA;

    @BeforeEach
    void setupFixtures() {
        rateLimitService.clearAll();
        notificationRepository.deleteAllInBatch();
        savedCollegeRepository.deleteAllInBatch();
        studentProfileRepository.deleteAllInBatch();
        enquiryResponseRepository.deleteAllInBatch();
        statusHistoryRepository.deleteAllInBatch();
        verificationTokenRepository.deleteAllInBatch();
        enquiryRepository.deleteAllInBatch();
        membershipRepository.deleteAllInBatch();
        collegeRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();

        collegeA = collegeService.createCollege("college-alpha", "College Alpha");
        collegeB = collegeService.createCollege("college-beta", "College Beta");

        studentA = createUser("student.a@example.com", "Student Alpha", PlatformRole.USER);
        studentB = createUser("student.b@example.com", "Student Beta", PlatformRole.USER);
        staffA = createUser("staff.a@college-alpha.edu", "Staff Alpha", PlatformRole.USER);
        staffB = createUser("staff.b@college-beta.edu", "Staff Beta", PlatformRole.USER);
        adminA = createUser("admin.a@college-alpha.edu", "Admin Alpha", PlatformRole.USER);

        membershipService.assignMembership(staffA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_STAFF);
        membershipService.assignMembership(staffB.getUserId(), collegeB.getCollegeId(), MembershipRole.COLLEGE_STAFF);
        membershipService.assignMembership(adminA.getUserId(), collegeA.getCollegeId(), MembershipRole.COLLEGE_ADMIN);
    }

    @Test
    @DisplayName("E-01..E-05 & J-03: Staff triage, assignment, internal notes isolation, public reply, and notifications")
    void shouldExecuteFullEnquiryTriageLifecycleWithInternalNoteIsolation() throws Exception {
        var enquiry = enquiryService.submitEnquiry(
                new EnquiryRequest(
                        collegeA.getCollegeId(),
                        "Student Alpha",
                        studentA.getEmail(),
                        "ADMISSIONS",
                        "What are the scholarship deadlines for BTech?"
                ),
                new UserPrincipal(studentA)
        );
        enquiryService.submitEnquiry(
                new EnquiryRequest(collegeA.getCollegeId(), "Other", "other@example.com", "FEES", "Fee structure?"),
                new UserPrincipal(studentB)
        );

        MockHttpSession adminASession = loginAs(adminA.getEmailNormalized(), "Password#123");
        MockHttpSession staffASession = loginAs(staffA.getEmailNormalized(), "Password#123");
        MockHttpSession staffBSession = loginAs(staffB.getEmailNormalized(), "Password#123");
        MockHttpSession studentASession = loginAs(studentA.getEmailNormalized(), "Password#123");

        // E-01: Filtered search
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries/search")
                        .param("category", "ADMISSIONS")
                        .param("q", "scholarship")
                        .session(staffASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements", is(1)))
                .andExpect(jsonPath("$.data.items[0].enquiryId", is(enquiry.getEnquiryId())));

        // E-03: Staff cannot assign (admin-only), admin cannot assign College B staff to College A enquiry
        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/assign")
                        .with(csrf())
                        .session(staffASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assignedToUserId\":\"" + staffA.getUserId() + "\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/assign")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assignedToUserId\":\"" + staffB.getUserId() + "\"}"))
                .andExpect(status().isForbidden());

        // E-03: Admin assigns Staff A
        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/assign")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assignedToUserId\":\"" + staffA.getUserId() + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignedToUserId", is(staffA.getUserId())));

        // E-02: Staff transitions status to IN_REVIEW
        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/status")
                        .with(csrf())
                        .session(staffASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_REVIEW\",\"note\":\"Reviewing scholarship criteria\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("IN_REVIEW")));

        // E-05: Staff adds INTERNAL_NOTE (must NEVER appear in student detail)
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/responses")
                        .with(csrf())
                        .session(staffASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"responseType\":\"INTERNAL_NOTE\",\"body\":\"SECRET INTERNAL STAFF NOTE\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.responseType", is("INTERNAL_NOTE")));

        // E-04: Staff posts PUBLIC reply (auto-transitions to RESPONDED and notifies student)
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/responses")
                        .with(csrf())
                        .session(staffASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"responseType\":\"PUBLIC\",\"body\":\"Scholarship applications close on May 31.\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.responseType", is("PUBLIC")));

        // Admin detail shows BOTH internal note and public reply
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/detail")
                        .session(staffASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("RESPONDED")))
                .andExpect(jsonPath("$.data.responses", hasSize(2)));

        // Cross-tenant Staff B is blocked from College A detail
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/detail")
                        .session(staffBSession))
                .andExpect(status().isForbidden());

        // C-03: Student detail shows ONLY PUBLIC reply and zero INTERNAL_NOTE content
        MvcResult studentDetailResult = mockMvc.perform(
                        get("/api/v1/student/enquiries/" + enquiry.getEnquiryId() + "/detail")
                                .session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("RESPONDED")))
                .andExpect(jsonPath("$.data.publicResponses", hasSize(1)))
                .andExpect(jsonPath("$.data.publicResponses[0].body", is("Scholarship applications close on May 31.")))
                .andReturn();
        assertThat(studentDetailResult.getResponse().getContentAsString())
                .doesNotContain("SECRET INTERNAL STAFF NOTE");

        // C-01: Student dashboard tracks responded enquiry count
        mockMvc.perform(get("/api/v1/student/dashboard").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.respondedEnquiriesCount", is(1)));

        // J-01 & J-03: Student A received notifications and can mark them read; Student B cannot read/mark Student A's
        MvcResult notifListResult = mockMvc.perform(get("/api/v1/notifications").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andReturn();

        JsonNode notifJson = objectMapper.readTree(notifListResult.getResponse().getContentAsString());
        String firstNotifId = notifJson.path("data").get(0).path("notificationId").asString();

        MockHttpSession studentBSession = loginAs(studentB.getEmailNormalized(), "Password#123");
        mockMvc.perform(patch("/api/v1/notifications/" + firstNotifId + "/read")
                        .with(csrf())
                        .session(studentBSession))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/v1/notifications/" + firstNotifId + "/read")
                        .with(csrf())
                        .session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.read", is(true)));

        mockMvc.perform(get("/api/v1/notifications/unread-count").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount", is(1)));

        mockMvc.perform(post("/api/v1/notifications/read-all").with(csrf()).session(studentASession))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/notifications/unread-count").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount", is(0)));
    }

    @Test
    @DisplayName("F-01 & F-05: College dashboard KPIs and staff invitation workflow")
    void shouldReturnDashboardKpisAndInviteStaff() throws Exception {
        enquiryService.submitEnquiry(
                new EnquiryRequest(collegeA.getCollegeId(), "S1", "s1@example.com", "COURSES", "Course details?"),
                new UserPrincipal(studentA)
        );

        MockHttpSession adminASession = loginAs(adminA.getEmailNormalized(), "Password#123");
        MockHttpSession studentASession = loginAs(studentA.getEmailNormalized(), "Password#123");

        // Student cannot access admin dashboard or invite staff
        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/dashboard").session(studentASession))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/admin/colleges/college-alpha/dashboard").session(adminASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.collegeId", is("college-alpha")))
                .andExpect(jsonPath("$.data.totalEnquiries", is(1)))
                .andExpect(jsonPath("$.data.openEnquiries", is(1)))
                .andExpect(jsonPath("$.data.unassignedEnquiries", is(1)))
                .andExpect(jsonPath("$.data.activeStaffCount", is(2)));

        // Invite new staff member by email
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/staff/invite")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"New Counselor\",\"email\":\"counselor@college-alpha.edu\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.role", is("COLLEGE_STAFF")))
                .andExpect(jsonPath("$.data.status", is("ACTIVE")));

        // Inviting existing COLLEGE_ADMIN must not downgrade their role (409 Conflict)
        mockMvc.perform(post("/api/v1/admin/colleges/college-alpha/staff/invite")
                        .with(csrf())
                        .session(adminASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Admin Alpha\",\"email\":\"" + adminA.getEmail() + "\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("E-02: Invalid enquiry status transitions (same-status or reopening CLOSED) are rejected")
    void shouldRejectInvalidEnquiryStatusTransitions() throws Exception {
        var enquiry = enquiryService.submitEnquiry(
                new EnquiryRequest(collegeA.getCollegeId(), "Student A", studentA.getEmail(), "GENERAL", "Lifecycle transition check?"),
                new UserPrincipal(studentA)
        );
        MockHttpSession staffASession = loginAs(staffA.getEmailNormalized(), "Password#123");

        // Same-status RECEIVED -> RECEIVED rejected
        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/status")
                        .with(csrf())
                        .session(staffASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RECEIVED\"}"))
                .andExpect(status().isBadRequest());

        // Close enquiry: RECEIVED -> CLOSED allowed
        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/status")
                        .with(csrf())
                        .session(staffASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CLOSED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("CLOSED")));

        // Reopening CLOSED -> IN_REVIEW rejected
        mockMvc.perform(patch("/api/v1/admin/colleges/college-alpha/enquiries/" + enquiry.getEnquiryId() + "/status")
                        .with(csrf())
                        .session(staffASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_REVIEW\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("C-01, C-02, C-04, C-07: Student dashboard, profile, saved colleges, and password change")
    void shouldSupportStudentPortalProfileSavedCollegesAndPasswordChange() throws Exception {
        MockHttpSession studentASession = loginAs(studentA.getEmailNormalized(), "Password#123");

        // Unauthenticated blocked
        mockMvc.perform(get("/api/v1/student/dashboard")).andExpect(status().isUnauthorized());

        // C-02: Update profile
        mockMvc.perform(put("/api/v1/student/profile")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "phone": "+91-9876543210",
                                    "city": "Pune",
                                    "state": "Maharashtra",
                                    "academicStream": "Science (PCM)",
                                    "targetDegree": "B.Tech Computer Science",
                                    "gpaOrPercentage": "92.5%",
                                    "graduationYear": 2027
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.city", is("Pune")))
                .andExpect(jsonPath("$.data.targetDegree", is("B.Tech Computer Science")));

        // C-04: Save active college, reject inactive college
        collegeService.updateStatus("college-beta", CollegeStatus.INACTIVE);
        mockMvc.perform(post("/api/v1/student/saved-colleges/college-beta")
                        .with(csrf())
                        .session(studentASession))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/student/saved-colleges/college-alpha")
                        .with(csrf())
                        .session(studentASession))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.collegeId", is("college-alpha")));

        // C-01: Dashboard reflects saved college count
        mockMvc.perform(get("/api/v1/student/dashboard").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.savedCollegesCount", is(1)));

        mockMvc.perform(delete("/api/v1/student/saved-colleges/college-alpha")
                        .with(csrf())
                        .session(studentASession))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/student/saved-colleges").session(studentASession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));

        // C-07: Change password
        mockMvc.perform(post("/api/v1/auth/change-password")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Wrong#123\",\"newPassword\":\"NewStrong#456\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/change-password")
                        .with(csrf())
                        .session(studentASession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Password#123\",\"newPassword\":\"NewStrong#456\"}"))
                .andExpect(status().isOk());

        // Login succeeds with new password
        loginAs(studentA.getEmailNormalized(), "NewStrong#456");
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
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }
}
