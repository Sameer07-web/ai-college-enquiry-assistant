package com.college.enquiry.ingestion;

import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeCourse;
import com.college.enquiry.entity.CollegeFee;
import com.college.enquiry.entity.CollegeProfile;
import com.college.enquiry.entity.VerificationStatus;
import com.college.enquiry.repository.CollegeCourseRepository;
import com.college.enquiry.repository.CollegeFeeRepository;
import com.college.enquiry.repository.CollegeProfileRepository;
import com.college.enquiry.repository.CollegeRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("mysqltest")
@Transactional
class CollegeIngestionTests {

    @Autowired
    private CollegeIngestionService ingestionService;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private CollegeProfileRepository profileRepository;

    @Autowired
    private CollegeCourseRepository courseRepository;

    @Autowired
    private CollegeFeeRepository feeRepository;

    @Test
    void ingestBatchRejectsNonHttpsSourceUrlAndMissingRequiredFields() {
        CollegeIngestionRecord badUrl = new CollegeIngestionRecord(
                "test-invalid-college",
                "Invalid URL College",
                "https://example.edu.in",
                "Maharashtra",
                "Pune",
                "Pune",
                null,
                "Private",
                null,
                null,
                "http://insecure.example.edu.in",
                "OFFICIAL_WEBSITE",
                LocalDate.of(2026, 12, 8),
                null,
                VerificationStatus.NEEDS_REVIEW,
                List.of()
        );

        CollegeIngestionRecord missingCity = new CollegeIngestionRecord(
                "test-missing-city",
                "Missing City College",
                null,
                "Karnataka",
                null,
                "   ",
                null,
                null,
                null,
                null,
                "https://example.edu.in/about",
                "OFFICIAL_WEBSITE",
                LocalDate.of(2026, 12, 8),
                null,
                VerificationStatus.NEEDS_REVIEW,
                List.of()
        );

        IngestionReport report = ingestionService.ingestBatch(List.of(badUrl, missingCity));

        assertThat(report.totalRecords()).isEqualTo(2);
        assertThat(report.rejectedRecords()).isEqualTo(2);
        assertThat(report.createdColleges()).isZero();
        assertThat(report.errors()).hasSize(2);
        assertThat(collegeRepository.findByCollegeId("test-invalid-college")).isEmpty();
        assertThat(collegeRepository.findByCollegeId("test-missing-city")).isEmpty();
    }

    @Test
    void ingestBatchIsIdempotentAndPersistsProvenance() {
        LocalDate collected = LocalDate.of(2026, 12, 8);
        Instant verifiedAt = Instant.parse("2026-12-08T10:00:00Z");

        CollegeIngestionRecord record = new CollegeIngestionRecord(
                "test-phase-c-college",
                "Phase C Test Institute",
                "https://phasec.edu.in",
                "Tamil Nadu",
                "Chennai",
                "Chennai",
                "Guindy, Chennai",
                "Autonomous",
                "Anna University",
                "NAAC A+",
                "https://phasec.edu.in/profile",
                "OFFICIAL_WEBSITE",
                collected,
                verifiedAt,
                VerificationStatus.VERIFIED,
                List.of(
                        new CollegeIngestionRecord.CourseRecord(
                                "Computer Science and Engineering",
                                "B.E.",
                                "CSE",
                                "4 Years",
                                "10+2 PCM",
                                120,
                                "https://phasec.edu.in/courses/cse",
                                "OFFICIAL_WEBSITE",
                                collected,
                                verifiedAt,
                                VerificationStatus.VERIFIED,
                                List.of(
                                        new CollegeIngestionRecord.FeeRecord(
                                                new BigDecimal("125000.00"),
                                                new BigDecimal("60000.00"),
                                                "INR",
                                                "2026-27",
                                                "https://phasec.edu.in/fees/2026-27",
                                                "OFFICIAL_WEBSITE",
                                                collected,
                                                verifiedAt,
                                                VerificationStatus.VERIFIED
                                        )
                                )
                        )
                )
        );

        IngestionReport first = ingestionService.ingestBatch(List.of(record));
        assertThat(first.createdColleges()).isEqualTo(1);
        assertThat(first.updatedProfiles()).isEqualTo(1);
        assertThat(first.upsertedCourses()).isEqualTo(1);
        assertThat(first.upsertedFees()).isEqualTo(1);
        assertThat(first.rejectedRecords()).isZero();

        // Second run must update in place without creating duplicates
        IngestionReport second = ingestionService.ingestBatch(List.of(record));
        assertThat(second.createdColleges()).isZero();
        assertThat(second.updatedProfiles()).isEqualTo(1);
        assertThat(second.upsertedCourses()).isEqualTo(1);
        assertThat(second.upsertedFees()).isEqualTo(1);

        College college = collegeRepository.findByCollegeId("test-phase-c-college").orElseThrow();
        CollegeProfile profile = profileRepository.findByCollegeId(college.getId()).orElseThrow();
        List<CollegeCourse> courses = courseRepository.findByCollegeId(college.getId());
        List<CollegeFee> fees = feeRepository.findByCollegeId(college.getId());

        assertThat(profile.getVerificationStatus()).isEqualTo(VerificationStatus.VERIFIED);
        assertThat(profile.getSourceUrl()).isEqualTo("https://phasec.edu.in/profile");
        assertThat(courses).hasSize(1);
        assertThat(fees).hasSize(1);
        assertThat(fees.get(0).getTuitionFee()).isEqualByComparingTo("125000.00");
        assertThat(fees.get(0).getCourse().getId()).isEqualTo(courses.get(0).getId());
    }
}
