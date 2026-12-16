package com.college.enquiry.ingestion;

import com.college.enquiry.entity.FeeCategory;
import com.college.enquiry.entity.PublicCollege;
import com.college.enquiry.entity.PublicCollegeCourse;
import com.college.enquiry.entity.PublicCollegeFee;
import com.college.enquiry.entity.PublicCollegeProfile;
import com.college.enquiry.entity.PublicCollegeSource;
import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.entity.VerificationStatus;
import com.college.enquiry.repository.PublicCollegeCourseRepository;
import com.college.enquiry.repository.PublicCollegeFeeRepository;
import com.college.enquiry.repository.PublicCollegeProfileRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
import com.college.enquiry.repository.PublicCollegeSourceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PublicCollegeIngestionServiceTests {

    @Mock
    private PublicCollegeRepository publicCollegeRepository;

    @Mock
    private PublicCollegeProfileRepository profileRepository;

    @Mock
    private PublicCollegeCourseRepository courseRepository;

    @Mock
    private PublicCollegeFeeRepository feeRepository;

    @Mock
    private PublicCollegeSourceRepository sourceRepository;

    private PublicCollegeIngestionService service;

    @BeforeEach
    void setUp() {
        service = new PublicCollegeIngestionService(
                publicCollegeRepository,
                profileRepository,
                courseRepository,
                feeRepository,
                sourceRepository
        );
    }

    @Test
    void newInstitutionDefaultsToPendingReviewAndNormalizesSourceUrl() {
        when(publicCollegeRepository.findBySlug("iit-test")).thenReturn(Optional.empty());
        when(publicCollegeRepository.save(any(PublicCollege.class))).thenAnswer(inv -> inv.getArgument(0));
        when(profileRepository.findByPublicCollegeId(any())).thenReturn(Optional.empty());
        when(profileRepository.save(any(PublicCollegeProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(sourceRepository.findByPublicCollegeIdAndSourceUrlHash(any(), anyString())).thenReturn(Optional.empty());
        when(sourceRepository.save(any(PublicCollegeSource.class))).thenAnswer(inv -> inv.getArgument(0));

        CollegeIngestionRecord record = new CollegeIngestionRecord(
                "iit-test",
                "IIT Test",
                "https://www.iittest.ac.in",
                "Telangana",
                "Hyderabad",
                "Hyderabad",
                null,
                "Institute of National Importance",
                null,
                "NIRF Ranked",
                "HTTPS://WWW.IITTEST.AC.IN:443/admissions/#fees",
                "OFFICIAL_WEBSITE",
                LocalDate.of(2026, 12, 9),
                Instant.now(),
                VerificationStatus.VERIFIED,
                List.of()
        );

        IngestionReport report = service.ingestBatch(List.of(record));

        assertThat(report.createdColleges()).isEqualTo(1);
        assertThat(report.updatedProfiles()).isEqualTo(1);
        assertThat(report.rejectedRecords()).isZero();

        ArgumentCaptor<PublicCollege> collegeCaptor = ArgumentCaptor.forClass(PublicCollege.class);
        verify(publicCollegeRepository).save(collegeCaptor.capture());
        assertThat(collegeCaptor.getValue().getStatus()).isEqualTo(PublicCollegeStatus.PENDING_REVIEW);

        ArgumentCaptor<PublicCollegeSource> sourceCaptor = ArgumentCaptor.forClass(PublicCollegeSource.class);
        verify(sourceRepository).save(sourceCaptor.capture());
        assertThat(sourceCaptor.getValue().getSourceUrl()).isEqualTo("https://www.iittest.ac.in/admissions");
        assertThat(sourceCaptor.getValue().getSourceUrlHash()).hasSize(64);
    }

    @Test
    void reimportPreservesActiveStatusAndUpsertsCoursesAndFeesWithoutDuplicates() {
        PublicCollege existing = new PublicCollege();
        existing.setSlug("iit-active");
        existing.setName("IIT Active");
        existing.setStatus(PublicCollegeStatus.ACTIVE);

        when(publicCollegeRepository.findBySlug("iit-active")).thenReturn(Optional.of(existing));
        when(profileRepository.findByPublicCollegeId(any())).thenReturn(Optional.empty());
        when(profileRepository.save(any(PublicCollegeProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(courseRepository.findByPublicCollegeIdAndDegreeIgnoreCaseAndCourseNameIgnoreCase(any(), eq("B.Tech"), eq("CSE")))
                .thenReturn(Optional.empty());
        when(courseRepository.save(any(PublicCollegeCourse.class))).thenAnswer(inv -> inv.getArgument(0));
        when(feeRepository.findByPublicCollegeIdAndCourseIdAndAcademicYearAndFeeCategory(any(), any(), eq("2025-26"), eq(FeeCategory.GENERAL)))
                .thenReturn(Optional.empty());
        when(feeRepository.save(any(PublicCollegeFee.class))).thenAnswer(inv -> inv.getArgument(0));
        when(sourceRepository.findByPublicCollegeIdAndSourceUrlHash(any(), anyString())).thenReturn(Optional.empty());
        when(sourceRepository.save(any(PublicCollegeSource.class))).thenAnswer(inv -> inv.getArgument(0));

        LocalDate collected = LocalDate.of(2026, 12, 9);
        CollegeIngestionRecord record = new CollegeIngestionRecord(
                "iit-active",
                "IIT Active",
                "https://www.iitactive.ac.in",
                "Karnataka",
                "Bengaluru",
                "Bengaluru",
                null,
                "Institute of National Importance",
                null,
                null,
                "https://www.iitactive.ac.in/",
                "OFFICIAL_WEBSITE",
                collected,
                null,
                VerificationStatus.VERIFIED,
                List.of(
                        new CollegeIngestionRecord.CourseRecord(
                                "CSE",
                                "B.Tech",
                                "CSE",
                                "4 Years",
                                "JEE Advanced",
                                null,
                                "https://www.iitactive.ac.in/cse",
                                "OFFICIAL_WEBSITE",
                                collected,
                                null,
                                VerificationStatus.VERIFIED,
                                List.of(
                                        new CollegeIngestionRecord.FeeRecord(
                                                new BigDecimal("200000.00"),
                                                null,
                                                "INR",
                                                "2025-26",
                                                "https://www.iitactive.ac.in/fees",
                                                "OFFICIAL_FEE_STRUCTURE",
                                                collected,
                                                null,
                                                VerificationStatus.VERIFIED
                                        )
                                )
                        )
                )
        );

        IngestionReport report = service.ingestBatch(List.of(record));

        assertThat(report.createdColleges()).isZero();
        assertThat(report.upsertedCourses()).isEqualTo(1);
        assertThat(report.upsertedFees()).isEqualTo(1);
        assertThat(existing.getStatus()).isEqualTo(PublicCollegeStatus.ACTIVE);
        verify(sourceRepository, atLeastOnce()).save(any(PublicCollegeSource.class));
    }
}
