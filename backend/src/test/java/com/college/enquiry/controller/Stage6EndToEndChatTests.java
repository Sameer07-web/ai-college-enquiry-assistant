package com.college.enquiry.controller;

import com.college.enquiry.entity.FeeCategory;
import com.college.enquiry.entity.PublicCollege;
import com.college.enquiry.entity.PublicCollegeCourse;
import com.college.enquiry.entity.PublicCollegeFee;
import com.college.enquiry.entity.PublicCollegeProfile;
import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.entity.VerificationStatus;
import com.college.enquiry.repository.PublicCollegeCourseRepository;
import com.college.enquiry.repository.PublicCollegeFeeRepository;
import com.college.enquiry.repository.PublicCollegeProfileRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
import com.college.enquiry.repository.PublicCollegeSourceRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Stage6EndToEndChatTests {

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

    @Test
    void askPublicCollegeReturnsGroundedAnswerAndBackendCitationsForActiveInstitution() throws Exception {
        PublicCollege active = new PublicCollege();
        active.setSlug("synthetic-eng-college");
        active.setName("Synthetic Engineering College");
        active.setStatus(PublicCollegeStatus.ACTIVE);

        PublicCollegeProfile profile = new PublicCollegeProfile();
        profile.setPublicCollege(active);
        profile.setCity("Hyderabad");
        profile.setState("Telangana");
        profile.setOfficialWebsite("https://synthetic.edu.in");
        profile.setSourceUrl("https://synthetic.edu.in/about");
        profile.setSourceType("OFFICIAL_WEBSITE");
        profile.setVerificationStatus(VerificationStatus.VERIFIED);

        PublicCollegeCourse cse = new PublicCollegeCourse();
        cse.setPublicCollege(active);
        cse.setDegree("B.Tech");
        cse.setCourseName("CSE");
        cse.setEligibility("10+2 PCM");
        cse.setSourceUrl("https://synthetic.edu.in/cse");
        cse.setSourceType("OFFICIAL_WEBSITE");
        cse.setVerificationStatus(VerificationStatus.VERIFIED);

        PublicCollegeFee fee = new PublicCollegeFee();
        fee.setPublicCollege(active);
        fee.setCourse(cse);
        fee.setFeeCategory(FeeCategory.GENERAL);
        fee.setTuitionFee(new BigDecimal("150000.00"));
        fee.setCurrency("INR");
        fee.setAcademicYear("2025-26");
        fee.setSourceUrl("https://synthetic.edu.in/fees");
        fee.setSourceType("OFFICIAL_FEE_STRUCTURE");
        fee.setVerificationStatus(VerificationStatus.VERIFIED);

        when(publicCollegeRepository.findBySlug("synthetic-eng-college")).thenReturn(Optional.of(active));
        when(profileRepository.findByPublicCollegeId(any())).thenReturn(Optional.of(profile));
        when(courseRepository.findByPublicCollegeId(any())).thenReturn(List.of(cse));
        when(feeRepository.findByPublicCollegeId(any())).thenReturn(List.of(fee));

        mockMvc.perform(post("/api/v1/public/colleges/synthetic-eng-college/ask")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What is the B.Tech CSE fee for 2025-26?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.found").value(true))
                .andExpect(jsonPath("$.data.citations[0].sourceUrl").value("https://synthetic.edu.in/about"))
                .andExpect(jsonPath("$.data.citations[1].sourceUrl").value("https://synthetic.edu.in/fees"))
                .andExpect(jsonPath("$.data.citations[1].academicYear").value("2025-26"));

        mockMvc.perform(post("/api/v1/public/colleges/synthetic-eng-college/ask")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"   \"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void askPublicCollegeExcludesPendingReviewInstitution() throws Exception {
        PublicCollege pending = new PublicCollege();
        pending.setSlug("iit-hyderabad");
        pending.setName("IIT Hyderabad");
        pending.setStatus(PublicCollegeStatus.PENDING_REVIEW);

        when(publicCollegeRepository.findBySlug("iit-hyderabad")).thenReturn(Optional.of(pending));

        mockMvc.perform(post("/api/v1/public/colleges/iit-hyderabad/ask")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What is the fee?\"}"))
                .andExpect(status().isNotFound());
    }
}
