package com.college.enquiry.controller;

import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.tenant.CollegeTenant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class EnquiryControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private UserRepository userRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private UserPrincipal platformAdminPrincipal;

    @BeforeEach
    void cleanDatabase() {
        enquiryRepository.deleteAllInBatch();
        User admin = userRepository.findByEmailNormalized("admin@platform.test")
                .orElseGet(() -> userRepository.save(new User(
                        UUID.randomUUID().toString(),
                        "admin@platform.test",
                        "admin@platform.test",
                        "Platform Admin",
                        PlatformRole.PLATFORM_ADMIN,
                        true
                )));
        platformAdminPrincipal = new UserPrincipal(admin);
    }

    @Test
    @DisplayName("POST /api/v1/enquiries with valid request should return HTTP 201 and standardized ApiResponse")
    void shouldCreateEnquirySuccessfully() throws Exception {
        String validJson = """
                {
                    "collegeId": "mit-coe",
                    "studentName": "Aditi Sharma",
                    "studentEmail": "aditi.sharma@example.com",
                    "category": "ADMISSIONS",
                    "question": "What are the cutoff ranks for Computer Engineering for the 2026 academic year?"
                }
                """;

        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.message", is("Enquiry submitted successfully")))
                .andExpect(jsonPath("$.data.enquiryId", not(emptyOrNullString())))
                .andExpect(jsonPath("$.data.collegeId", is("mit-coe")))
                .andExpect(jsonPath("$.data.studentName", is("Aditi Sharma")))
                .andExpect(jsonPath("$.data.studentEmail", is("aditi.sharma@example.com")))
                .andExpect(jsonPath("$.data.category", is("ADMISSIONS")))
                .andExpect(jsonPath("$.data.status", is("RECEIVED")))
                .andExpect(jsonPath("$.timestamp", not(emptyOrNullString())));
    }

    @Test
    @DisplayName("GET /api/v1/enquiries/{id} without authentication returns HTTP 401")
    void shouldRejectUnauthenticatedGetEnquiry() throws Exception {
        mockMvc.perform(get("/api/v1/enquiries/00000000-0000-0000-0000-000000000000")
                        .header(CollegeTenant.TENANT_HEADER, "mit-coe")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success", is(false)));
    }

    @Test
    @DisplayName("Authenticated platform admin retrieves enquiry with matching X-College-Id")
    void shouldCreateAndRetrieveEnquiryViaRestEndpointsWhenAuthorized() throws Exception {
        String json = """
                {
                    "collegeId": "stanford-eng",
                    "studentName": "Marcus Vance",
                    "studentEmail": "marcus.v@example.com",
                    "category": "SCHOLARSHIPS",
                    "question": "What merit scholarships are offered for international applicants?"
                }
                """;

        String postResult = mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        JsonNode rootNode = objectMapper.readTree(postResult);
        String createdId = rootNode.path("data").path("enquiryId").asString();

        mockMvc.perform(get("/api/v1/enquiries/" + createdId)
                        .with(user(platformAdminPrincipal))
                        .header(CollegeTenant.TENANT_HEADER, "stanford-eng")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.enquiryId", is(createdId)))
                .andExpect(jsonPath("$.data.collegeId", is("stanford-eng")))
                .andExpect(jsonPath("$.data.studentName", is("Marcus Vance")))
                .andExpect(jsonPath("$.data.studentEmail", is("marcus.v@example.com")))
                .andExpect(jsonPath("$.data.category", is("SCHOLARSHIPS")));
    }

    @Test
    @DisplayName("GET /api/v1/enquiries/{id} with mismatched X-College-Id should return HTTP 404 without exposing data")
    void shouldReturnNotFoundWhenAccessingEnquiryFromDifferentCollege() throws Exception {
        String json = """
                {
                    "collegeId": "college-alpha",
                    "studentName": "Priya Nair",
                    "studentEmail": "priya.nair@example.com",
                    "category": "FEES",
                    "question": "What is the annual tuition fee structure for B.Tech students?"
                }
                """;

        String postResult = mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        String createdId = objectMapper.readTree(postResult).path("data").path("enquiryId").asString();

        mockMvc.perform(get("/api/v1/enquiries/" + createdId)
                        .with(user(platformAdminPrincipal))
                        .header(CollegeTenant.TENANT_HEADER, "college-beta")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("Enquiry not found with ID: " + createdId)))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    @DisplayName("GET /api/v1/enquiries/{id} with missing or invalid X-College-Id for platform admin should return HTTP 400")
    void shouldRejectMissingOrInvalidCollegeHeaderOnGetEnquiry() throws Exception {
        mockMvc.perform(get("/api/v1/enquiries/00000000-0000-0000-0000-000000000000")
                        .with(user(platformAdminPrincipal))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("College identifier is required")));

        mockMvc.perform(get("/api/v1/enquiries/00000000-0000-0000-0000-000000000000")
                        .with(user(platformAdminPrincipal))
                        .header(CollegeTenant.TENANT_HEADER, "INVALID_TENANT!")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("College identifier must be 2-50 lowercase alphanumeric characters or hyphens")));
    }

    @Test
    @DisplayName("POST /api/v1/enquiries with studentEmail > 255 characters should return HTTP 400")
    void shouldRejectStudentEmailLongerThan255Characters() throws Exception {
        String overlongEmail = "a".repeat(50) + "@" + "sub.".repeat(50) + "example.com";

        String json = """
                {
                    "collegeId": "mit-coe",
                    "studentName": "Aditi Sharma",
                    "studentEmail": "%s",
                    "category": "ADMISSIONS",
                    "question": "What are the cutoff ranks for Computer Engineering for the 2026 academic year?"
                }
                """.formatted(overlongEmail);

        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.data[0].field", is("studentEmail")))
                .andExpect(jsonPath("$.data[0].message", is("Student email must not exceed 255 characters")));
    }

    @Test
    @DisplayName("POST /api/v1/enquiries with invalid fields should return HTTP 400 and validation error details")
    void shouldReturnBadRequestWhenValidationFails() throws Exception {
        String invalidJson = """
                {
                    "collegeId": "INVALID_UPPERCASE",
                    "studentName": "",
                    "studentEmail": "not-an-email",
                    "category": "INVALID_CATEGORY",
                    "question": "Too short"
                }
                """;

        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("Validation failed for one or more fields")))
                .andExpect(jsonPath("$.data", hasSize(6)))
                .andExpect(jsonPath("$.timestamp", not(emptyOrNullString())));
    }

    @Test
    @DisplayName("POST /api/v1/enquiries with malformed JSON body should return HTTP 400")
    void shouldReturnBadRequestWhenJsonIsMalformed() throws Exception {
        String malformedJson = "{ \"collegeId\": \"mit-coe\", \"studentName\": ";

        mockMvc.perform(post("/api/v1/enquiries")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(malformedJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("Malformed JSON request or invalid request body format")))
                .andExpect(jsonPath("$.timestamp", not(emptyOrNullString())));
    }

    @Test
    @DisplayName("GET /api/v1/enquiries/{id} with nonexistent ID and valid X-College-Id should return HTTP 404")
    void shouldReturnNotFoundForNonExistentEnquiry() throws Exception {
        mockMvc.perform(get("/api/v1/enquiries/00000000-0000-0000-0000-000000000000")
                        .with(user(platformAdminPrincipal))
                        .header(CollegeTenant.TENANT_HEADER, "mit-coe"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("Enquiry not found with ID: 00000000-0000-0000-0000-000000000000")))
                .andExpect(jsonPath("$.timestamp", not(emptyOrNullString())));
    }

    @Test
    @DisplayName("GET /api/v1/unknown-endpoint when authenticated should return HTTP 404")
    void shouldReturnNotFoundForUnmappedEndpoint() throws Exception {
        mockMvc.perform(get("/api/v1/unknown-endpoint")
                        .with(user(platformAdminPrincipal)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.timestamp", not(emptyOrNullString())));
    }
}
