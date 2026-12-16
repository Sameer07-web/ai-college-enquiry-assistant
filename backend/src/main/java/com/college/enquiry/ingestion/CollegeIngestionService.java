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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Validated, idempotent ingestion service for college profiles, courses, and fees.
 */
@Service
public class CollegeIngestionService {

    private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9-]{2,50}$");

    private final CollegeRepository collegeRepository;
    private final CollegeProfileRepository profileRepository;
    private final CollegeCourseRepository courseRepository;
    private final CollegeFeeRepository feeRepository;

    public CollegeIngestionService(
            CollegeRepository collegeRepository,
            CollegeProfileRepository profileRepository,
            CollegeCourseRepository courseRepository,
            CollegeFeeRepository feeRepository
    ) {
        this.collegeRepository = collegeRepository;
        this.profileRepository = profileRepository;
        this.courseRepository = courseRepository;
        this.feeRepository = feeRepository;
    }

    @Transactional
    public IngestionReport ingestBatch(List<CollegeIngestionRecord> records) {
        if (records == null || records.isEmpty()) {
            return new IngestionReport(0, 0, 0, 0, 0, 0, List.of());
        }

        int createdColleges = 0;
        int updatedProfiles = 0;
        int upsertedCourses = 0;
        int upsertedFees = 0;
        int rejectedRecords = 0;
        List<String> errors = new ArrayList<>();

        for (int i = 0; i < records.size(); i++) {
            CollegeIngestionRecord record = records.get(i);
            String validationError = validateRecord(record, i);
            if (validationError != null) {
                rejectedRecords++;
                errors.add(validationError);
                continue;
            }

            String slug = record.collegeSlug().trim().toLowerCase(Locale.ROOT);
            College college = collegeRepository.findByCollegeId(slug).orElse(null);
            if (college == null) {
                college = new College();
                college.setCollegeId(slug);
                college.setName(record.collegeName().trim());
                college = collegeRepository.save(college);
                createdColleges++;
            } else if (!college.getName().equals(record.collegeName().trim())) {
                college.setName(record.collegeName().trim());
                college = collegeRepository.save(college);
            }

            CollegeProfile profile = profileRepository.findByCollegeId(college.getId())
                    .orElseGet(CollegeProfile::new);
            profile.setCollege(college);
            profile.setOfficialWebsite(trimToNull(record.officialWebsite()));
            profile.setState(record.state().trim());
            profile.setDistrict(trimToNull(record.district()));
            profile.setCity(record.city().trim());
            profile.setAddress(trimToNull(record.address()));
            profile.setInstitutionType(trimToNull(record.institutionType()));
            profile.setAffiliatedUniversity(trimToNull(record.affiliatedUniversity()));
            profile.setAccreditation(trimToNull(record.accreditation()));
            profile.setSourceUrl(record.sourceUrl().trim());
            profile.setSourceType(record.sourceType().trim());
            profile.setDateCollected(record.dateCollected());
            profile.setLastVerifiedAt(record.lastVerifiedAt());
            profile.setVerificationStatus(
                    record.verificationStatus() != null ? record.verificationStatus() : VerificationStatus.NEEDS_REVIEW
            );
            profileRepository.save(profile);
            updatedProfiles++;

            if (record.courses() != null) {
                for (CollegeIngestionRecord.CourseRecord courseRec : record.courses()) {
                    CollegeCourse course = courseRepository
                            .findByCollegeIdAndDegreeIgnoreCaseAndCourseNameIgnoreCase(
                                    college.getId(),
                                    courseRec.degree().trim(),
                                    courseRec.courseName().trim()
                            )
                            .orElseGet(CollegeCourse::new);
                    course.setCollege(college);
                    course.setCourseName(courseRec.courseName().trim());
                    course.setDegree(courseRec.degree().trim());
                    course.setBranch(trimToNull(courseRec.branch()));
                    course.setDuration(trimToNull(courseRec.duration()));
                    course.setEligibility(trimToNull(courseRec.eligibility()));
                    course.setIntake(courseRec.intake());
                    course.setSourceUrl(courseRec.sourceUrl().trim());
                    course.setSourceType(courseRec.sourceType().trim());
                    course.setDateCollected(courseRec.dateCollected());
                    course.setLastVerifiedAt(courseRec.lastVerifiedAt());
                    course.setVerificationStatus(
                            courseRec.verificationStatus() != null
                                    ? courseRec.verificationStatus()
                                    : VerificationStatus.NEEDS_REVIEW
                    );
                    course = courseRepository.save(course);
                    upsertedCourses++;

                    if (courseRec.fees() != null) {
                        for (CollegeIngestionRecord.FeeRecord feeRec : courseRec.fees()) {
                            CollegeFee fee = feeRepository
                                    .findByCollegeIdAndCourseIdAndAcademicYear(
                                            college.getId(),
                                            course.getId(),
                                            feeRec.academicYear().trim()
                                    )
                                    .orElseGet(CollegeFee::new);
                            fee.setCollege(college);
                            fee.setCourse(course);
                            fee.setTuitionFee(feeRec.tuitionFee());
                            fee.setHostelFee(feeRec.hostelFee());
                            fee.setCurrency(isBlank(feeRec.currency()) ? "INR" : feeRec.currency().trim().toUpperCase(Locale.ROOT));
                            fee.setAcademicYear(feeRec.academicYear().trim());
                            fee.setSourceUrl(feeRec.sourceUrl().trim());
                            fee.setSourceType(feeRec.sourceType().trim());
                            fee.setDateCollected(feeRec.dateCollected());
                            fee.setLastVerifiedAt(feeRec.lastVerifiedAt());
                            fee.setVerificationStatus(
                                    feeRec.verificationStatus() != null
                                            ? feeRec.verificationStatus()
                                            : VerificationStatus.NEEDS_REVIEW
                            );
                            feeRepository.save(fee);
                            upsertedFees++;
                        }
                    }
                }
            }
        }

        return new IngestionReport(
                records.size(),
                createdColleges,
                updatedProfiles,
                upsertedCourses,
                upsertedFees,
                rejectedRecords,
                errors
        );
    }

    private String validateRecord(CollegeIngestionRecord record, int index) {
        if (record == null) {
            return "Record[" + index + "]: null record";
        }
        if (isBlank(record.collegeSlug()) || !SLUG_PATTERN.matcher(record.collegeSlug().trim().toLowerCase(Locale.ROOT)).matches()) {
            return "Record[" + index + "]: invalid collegeSlug";
        }
        if (isBlank(record.collegeName())) {
            return "Record[" + index + "]: collegeName is required";
        }
        if (isBlank(record.state()) || isBlank(record.city())) {
            return "Record[" + index + "]: state and city are required";
        }
        if (!isValidHttpsUrl(record.sourceUrl())) {
            return "Record[" + index + "]: sourceUrl must be a valid https:// URL";
        }
        if (isBlank(record.sourceType()) || record.dateCollected() == null) {
            return "Record[" + index + "]: sourceType and dateCollected are required";
        }
        if (record.courses() != null) {
            for (int c = 0; c < record.courses().size(); c++) {
                CollegeIngestionRecord.CourseRecord course = record.courses().get(c);
                if (course == null || isBlank(course.courseName()) || isBlank(course.degree())) {
                    return "Record[" + index + "].courses[" + c + "]: courseName and degree are required";
                }
                if (!isValidHttpsUrl(course.sourceUrl()) || isBlank(course.sourceType()) || course.dateCollected() == null) {
                    return "Record[" + index + "].courses[" + c + "]: valid https:// sourceUrl, sourceType, and dateCollected are required";
                }
                if (course.fees() != null) {
                    for (int f = 0; f < course.fees().size(); f++) {
                        CollegeIngestionRecord.FeeRecord fee = course.fees().get(f);
                        if (fee == null || isBlank(fee.academicYear())) {
                            return "Record[" + index + "].courses[" + c + "].fees[" + f + "]: academicYear is required";
                        }
                        if (!isValidHttpsUrl(fee.sourceUrl()) || isBlank(fee.sourceType()) || fee.dateCollected() == null) {
                            return "Record[" + index + "].courses[" + c + "].fees[" + f + "]: valid https:// sourceUrl, sourceType, and dateCollected are required";
                        }
                    }
                }
            }
        }
        return null;
    }

    private static boolean isValidHttpsUrl(String url) {
        if (isBlank(url)) {
            return false;
        }
        try {
            URI uri = URI.create(url.trim());
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && !uri.getHost().isBlank();
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
