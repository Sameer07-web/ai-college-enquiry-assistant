package com.college.enquiry.controller;

import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.PublicCollege;
import com.college.enquiry.entity.PublicCollegeProfile;
import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.entity.User;
import com.college.enquiry.entity.VerificationStatus;
import com.college.enquiry.repository.PublicCollegeAuditLogRepository;
import com.college.enquiry.repository.PublicCollegeCourseRepository;
import com.college.enquiry.repository.PublicCollegeFeeRepository;
import com.college.enquiry.repository.PublicCollegeProfileRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
import com.college.enquiry.repository.PublicCollegeSourceRepository;
import com.college.enquiry.security.UserPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PublicCatalogControllerAndAdminTests {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PublicCollegeRepository publicCollegeRepository;

    @MockitoBean
    private PublicCollegeProfileRepository profileRepository;

    @MockitoBean
    private PublicCollegeCourseRepository courseRepository;

    @MockitoBean
    private PublicCollegeFeeRepository feeRepository;

    @MockitoBean
    private PublicCollegeSourceRepository sourceRepository;

    @MockitoBean
    private PublicCollegeAuditLogRepository auditLogRepository;

    private static UserPrincipal principal(String email, PlatformRole role) {
        User u = new User();
        u.setUserId("usr-" + role.name().toLowerCase());
        u.setEmailNormalized(email);
        u.setFullName("Test " + role.name());
        u.setPasswordHash("hash");
        u.setPlatformRole(role);
        u.setEmailVerified(true);
        return new UserPrincipal(u);
    }

    @Test
    void publicEndpointsReturnOnlyActiveInstitutionsAndHidePendingOrUnknown() throws Exception {
        PublicCollege active = new PublicCollege();
        active.setSlug("iit-madras");
        active.setName("Indian Institute of Technology Madras");
        active.setStatus(PublicCollegeStatus.ACTIVE);

        PublicCollege pending = new PublicCollege();
        pending.setSlug("iit-hyderabad");
        pending.setName("Indian Institute of Technology Hyderabad");
        pending.setStatus(PublicCollegeStatus.PENDING_REVIEW);

        PublicCollegeProfile profile = new PublicCollegeProfile();
        profile.setPublicCollege(active);
        profile.setState("Tamil Nadu");
        profile.setCity("Chennai");
        profile.setVerificationStatus(VerificationStatus.VERIFIED);

        when(publicCollegeRepository.findByStatusOrderByNameAsc(PublicCollegeStatus.ACTIVE))
                .thenReturn(List.of(active));
        when(publicCollegeRepository.findBySlug("iit-madras")).thenReturn(Optional.of(active));
        when(publicCollegeRepository.findBySlug("iit-hyderabad")).thenReturn(Optional.of(pending));
        when(publicCollegeRepository.findBySlug("unknown-slug")).thenReturn(Optional.empty());
        when(profileRepository.findByPublicCollegeId(any())).thenReturn(Optional.of(profile));
        when(courseRepository.findByPublicCollegeId(any())).thenReturn(List.of());
        when(feeRepository.findByPublicCollegeId(any())).thenReturn(List.of());
        when(sourceRepository.findByPublicCollegeId(any())).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/public/colleges"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].slug").value("iit-madras"))
                .andExpect(jsonPath("$.data.length()").value(1));

        mockMvc.perform(get("/api/v1/public/colleges/iit-madras"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.slug").value("iit-madras"));

        mockMvc.perform(get("/api/v1/public/colleges/iit-hyderabad"))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/public/colleges/unknown-slug"))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/public/colleges/compare").param("slugs", "iit-madras"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].slug").value("iit-madras"));

        mockMvc.perform(get("/api/v1/public/colleges/compare").param("slugs", "iit-hyderabad"))
                .andExpect(status().isNotFound());
    }

    @Test
    void anonymousPlatformAdminRequestIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/v1/platform/public-colleges/pending"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void ordinaryUserCannotAccessPlatformAdminEndpoints() throws Exception {
        UserPrincipal ordinaryUser = principal("user@example.com", PlatformRole.USER);

        mockMvc.perform(get("/api/v1/platform/public-colleges/pending").with(user(ordinaryUser)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/platform/public-colleges/iit-madras/approve")
                        .with(user(ordinaryUser))
                        .with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void platformAdminCanApproveAndDeactivatePublicInstitutions() throws Exception {
        UserPrincipal admin = principal("admin@platform.local", PlatformRole.PLATFORM_ADMIN);

        PublicCollege college = new PublicCollege();
        college.setSlug("iit-madras");
        college.setName("Indian Institute of Technology Madras");
        college.setStatus(PublicCollegeStatus.PENDING_REVIEW);

        when(publicCollegeRepository.findBySlug("iit-madras")).thenReturn(Optional.of(college));
        when(publicCollegeRepository.save(any(PublicCollege.class))).thenAnswer(inv -> inv.getArgument(0));

        mockMvc.perform(post("/api/v1/platform/public-colleges/iit-madras/approve")
                        .with(user(admin))
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        mockMvc.perform(post("/api/v1/platform/public-colleges/iit-madras/deactivate")
                        .with(user(admin))
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("INACTIVE"));
    }
}
