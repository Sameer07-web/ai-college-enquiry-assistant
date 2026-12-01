package com.college.enquiry.service;

import com.college.enquiry.dto.EnquiryRequest;
import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.entity.EnquiryEntity;
import com.college.enquiry.exception.InvalidTenantException;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.repository.EnquiryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class EnquiryPersistenceIntegrationTests {

    @Autowired
    private EnquiryService enquiryService;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @BeforeEach
    void cleanDatabase() {
        enquiryRepository.deleteAllInBatch();
    }

    @Test
    @DisplayName("Should durably persist enquiry across transaction boundaries with auto-generated ID and audit timestamps")
    void shouldPersistEnquiryWithAuditFields() {
        EnquiryRequest request = new EnquiryRequest(
                "mit-coe",
                "Kavita Deshmukh",
                "kavita.d@example.com",
                "COURSES",
                "Are there dual-degree options available in AI & Data Science?"
        );

        EnquiryResponse response = enquiryService.submitEnquiry(request);

        assertThat(response).isNotNull();
        assertThat(response.getEnquiryId()).isNotBlank();
        assertThat(response.getCollegeId()).isEqualTo("mit-coe");
        assertThat(response.getStatus()).isEqualTo("RECEIVED");

        Optional<EnquiryEntity> entityOpt = enquiryRepository.findByEnquiryIdAndCollegeId(
                response.getEnquiryId(), "mit-coe");
        assertThat(entityOpt).isPresent();

        EnquiryEntity entity = entityOpt.get();
        assertThat(entity.getId()).isNotNull();
        assertThat(entity.getCreatedAt()).isNotNull();
        assertThat(entity.getUpdatedAt()).isNotNull();
        assertThat(entity.getStudentName()).isEqualTo("Kavita Deshmukh");
        assertThat(entity.getStudentEmail()).isEqualTo("kavita.d@example.com");
    }

    @Test
    @DisplayName("Should throw ResourceNotFoundException when querying non-existent enquiry ID")
    void shouldThrowWhenEnquiryNotFound() {
        assertThatThrownBy(() -> enquiryService.getEnquiryById("non-existent-uuid-12345", "mit-coe"))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Enquiry not found with ID: non-existent-uuid-12345");
    }

    @Test
    @DisplayName("Should enforce tenant isolation across both single-enquiry lookup and college-wide queries")
    void shouldEnforceTenantIsolationOnLookupAndCollegeQueries() {
        EnquiryResponse alphaOne = enquiryService.submitEnquiry(new EnquiryRequest(
                "college-alpha", "Alice", "alice@example.com", "ADMISSIONS", "Question for College Alpha"
        ));
        enquiryService.submitEnquiry(new EnquiryRequest(
                "college-alpha", "Bob", "bob@example.com", "FEES", "Another question for Alpha"
        ));
        EnquiryResponse betaOne = enquiryService.submitEnquiry(new EnquiryRequest(
                "college-beta", "Charlie", "charlie@example.com", "HOSTEL", "Question for College Beta"
        ));

        EnquiryResponse fetchedAlpha = enquiryService.getEnquiryById(alphaOne.getEnquiryId(), "college-alpha");
        assertThat(fetchedAlpha.getEnquiryId()).isEqualTo(alphaOne.getEnquiryId());
        assertThat(fetchedAlpha.getCollegeId()).isEqualTo("college-alpha");

        assertThatThrownBy(() -> enquiryService.getEnquiryById(alphaOne.getEnquiryId(), "college-beta"))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Enquiry not found with ID: " + alphaOne.getEnquiryId());

        assertThatThrownBy(() -> enquiryService.getEnquiryById(betaOne.getEnquiryId(), " "))
                .isInstanceOf(InvalidTenantException.class);

        assertThatThrownBy(() -> enquiryService.getEnquiryById(betaOne.getEnquiryId(), "INVALID_TENANT"))
                .isInstanceOf(InvalidTenantException.class);

        List<EnquiryResponse> alphaEnquiries = enquiryService.getEnquiriesByCollege("  COLLEGE-ALPHA  ");
        assertThat(alphaEnquiries).hasSize(2);
        assertThat(alphaEnquiries).allMatch(e -> "college-alpha".equals(e.getCollegeId()));

        List<EnquiryResponse> betaEnquiries = enquiryService.getEnquiriesByCollege("college-beta");
        assertThat(betaEnquiries).hasSize(1);
        assertThat(betaEnquiries).allMatch(e -> "college-beta".equals(e.getCollegeId()));

        List<EnquiryResponse> emptyEnquiries = enquiryService.getEnquiriesByCollege("non-existent-college");
        assertThat(emptyEnquiries).isEmpty();
    }
}
